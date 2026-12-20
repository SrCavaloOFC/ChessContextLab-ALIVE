//! Descriptive game reports keep denominators, legal sources and search limits.
use super::*;
use std::collections::{BTreeMap, BTreeSet};

fn error(e: &Value) -> bool {
    ["inaccuracy", "mistake", "blunder"].contains(&string(&e["classification"], "key"))
}
fn loss(e: &Value) -> Option<f64> {
    e["classification"]["expected_loss"]
        .as_f64()
        .filter(|v| v.is_finite())
        .map(|v| v.clamp(0., 1.))
}
fn anchor(e: &Value) -> Value {
    json!({"ply":e["ply"],"san":e["san"],"mover":e["mover"],"classification":e["classification"]["key"]})
}
fn counts(es: &[&Value]) -> Value {
    let losses = es.iter().filter_map(|e| loss(e)).collect::<Vec<_>>();
    let cp = es
        .iter()
        .filter_map(|e| e["classification"]["cp_loss"].as_f64())
        .collect::<Vec<_>>();
    let mean = |values: &[f64]| {
        if values.is_empty() {
            Value::Null
        } else {
            json!(values.iter().sum::<f64>() / values.len() as f64)
        }
    };
    let accuracy = if losses.is_empty() {
        Value::Null
    } else {
        json!(
            (1000. * losses.iter().map(|v| (-5. * v).exp()).sum::<f64>() / losses.len() as f64)
                .round()
                / 10.
        )
    };
    let mut distribution = BTreeMap::<&str, usize>::new();
    for e in es {
        *distribution
            .entry(string(&e["classification"], "key"))
            .or_default() += 1;
    }
    json!({"moves":es.len(),"errors":es.iter().filter(|e|error(e)).count(),"expected_loss_samples":losses.len(),"mean_expected_loss":mean(&losses),"accuracy":accuracy,"cp_loss_samples":cp.len(),"mean_cp_loss":mean(&cp),"classification_counts":distribution,"preliminary":es.iter().filter(|e|e["classification"]["confidence"]=="preliminary"||integer(&e["classification"],"depth",0)<14).count()})
}
pub fn build(entries: &[Value], g: &Value, complete: bool) -> Value {
    let mut phases = vec![];
    for phase in ["Abertura", "Meio-jogo", "Final"] {
        let es = entries
            .iter()
            .filter(|e| e["phase"] == phase)
            .collect::<Vec<_>>();
        if es.is_empty() {
            continue;
        }
        let sides = ["white", "black"]
            .into_iter()
            .map(|side| {
                let own = es
                    .iter()
                    .copied()
                    .filter(|e| e["mover"] == side)
                    .collect::<Vec<_>>();
                (side, counts(&own))
            })
            .collect::<BTreeMap<_, _>>();
        phases.push(json!({"phase":phase,"observed":counts(&es),"sides":sides,"positions":es.iter().take(8).map(|e|anchor(e)).collect::<Vec<_>>()}));
    }
    let opening = entries.iter().rev().find_map(|e| {
        e["opening"]
            .as_object()
            .map(|_| json!({"position":anchor(e),"reference":e["opening"],"quality_verdict":false}))
    });
    let recognized = entries.iter().filter(|e| e["opening"].is_object()).count();
    let endings = entries
        .iter()
        .filter(|e| e["phase"] == "Final")
        .collect::<Vec<_>>();
    let exact = endings
        .iter()
        .filter(|e| list(&e["facts"]).iter().any(|f| f["kind"] == "tablebase"))
        .map(|e| anchor(e))
        .collect::<Vec<_>>();
    let mut motifs = BTreeMap::<String, (usize, usize, Vec<Value>)>::new();
    for e in entries {
        let concepts = list(&e["facts"])
            .iter()
            .map(|f| string(f, "concept"))
            .filter(|name| !name.is_empty())
            .collect::<BTreeSet<_>>();
        for concept in concepts {
            let row = motifs.entry(concept.to_owned()).or_default();
            row.0 += 1;
            row.1 += usize::from(error(e));
            if row.2.len() < 6 {
                row.2.push(anchor(e));
            }
        }
    }
    let names = super::mind_semantic::concepts();
    let mut themes=motifs.into_iter().map(|(concept,(moves,errors,positions))|{
        let label=list(&names).iter().find(|v|v[0]==concept).and_then(|v|v[1].as_str()).unwrap_or(&concept).to_owned();
        json!({"concept":concept,"label":label,"moves":moves,"errors":errors,"positions":positions,"causal":false})
    }).collect::<Vec<_>>();
    themes.sort_by(|a, b| {
        integer(b, "errors", 0)
            .cmp(&integer(a, "errors", 0))
            .then(integer(b, "moves", 0).cmp(&integer(a, "moves", 0)))
            .then(string(a, "concept").cmp(string(b, "concept")))
    });
    let recommendations = themes
        .iter()
        .filter(|row| {
            integer(row, "errors", 0) > 0
                && !matches!(string(row, "concept"), "relocation" | "opening_theory")
        })
        .take(3)
        .cloned()
        .collect::<Vec<_>>();
    let checked = entries
        .iter()
        .filter(|e| flag(&e["position_before"], "check"))
        .collect::<Vec<_>>();
    let defended = checked
        .iter()
        .filter(|e| loss(e).is_some_and(|v| v < 0.045))
        .count();
    let chances = entries
        .iter()
        .filter(|e| {
            list(&e["position_before"]["legal"]).len() > 1
                && (list(&e["position_before"]["captures"])
                    .iter()
                    .any(|c| integer(c, "exchange_cp", 0) >= 100)
                    || e["before"]["mate"]
                        .as_i64()
                        .is_some_and(|m| m * if e["mover"] == "white" { 1 } else { -1 } > 0))
        })
        .collect::<Vec<_>>();
    let preserved = chances
        .iter()
        .filter(|e| loss(e).is_some_and(|v| v <= 0.015))
        .count();
    let missed = chances
        .iter()
        .filter(|e| loss(e).is_some_and(|v| v >= 0.11))
        .count();
    let mut conversions = vec![];
    for side in ["white", "black"] {
        let first = entries.iter().find(|e| {
            e["mover"] == side
                && super::mind_classification::expected(&e["before"], side == "white") >= 0.85
        });
        let known = ["1-0", "0-1", "1/2-1/2"].contains(&string(g, "result"));
        let won = if first.is_some() && known {
            json!(g["result"] == if side == "white" { "1-0" } else { "0-1" })
        } else {
            Value::Null
        };
        conversions.push(json!({"side":side,"observed_advantage":first.map(anchor),"converted":won,"result":g["result"],"forced_win_proven":false}));
    }
    let mut swings=entries.iter().filter_map(|e|{
        let before=super::mind_classification::expected(&e["before"],true);let after=super::mind_classification::expected(&e["after"],true);let delta=after-before;
        (delta.abs()>=0.11).then(||json!({"position":anchor(e),"expected_before_white":before,"expected_after_white":after,"change_white":delta,"depth":e["classification"]["depth"],"search_based":true}))
    }).collect::<Vec<_>>();
    swings.sort_by(|a, b| {
        b["change_white"]
            .as_f64()
            .unwrap()
            .abs()
            .total_cmp(&a["change_white"].as_f64().unwrap().abs())
    });
    swings.truncate(5);
    json!({"complete":complete,"coverage":entries.len(),"total":list(&g["history"]).len(),"phases":phases,
        "opening":{"last_reference":opening,"recognized_positions":recognized,"note":"Reconhecimento local por posição; não é uma nota de qualidade da abertura."},
        "endgame":{"moves":endings.len(),"exact_positions":exact,"note":"Somente fatos marcados tablebase são resultados exatos; demais descrições e avaliações têm os limites da busca."},
        "themes":themes,"recommendations":recommendations,"turning_points":swings,
        "defense":{"in_check_moves":checked.len(),"small_search_loss":defended,"positions":checked.iter().take(8).map(|e|anchor(e)).collect::<Vec<_>>(),"note":"Amostra restrita a posições em xeque; perda de expectativa abaixo de 4,5 pontos percentuais não comprova defesa perfeita."},
        "opportunities":{"positions":chances.iter().take(12).map(|e|anchor(e)).collect::<Vec<_>>(),"candidates":chances.len(),"preserved_search_value":preserved,"missed_search_value":missed,"note":"Candidatas: captura legal com saldo local de pelo menos um peão ou mate favorável na busca, com mais de uma jogada legal. Preservação até 1,5 pp de perda; perda relevante a partir de 11 pp. Não é prova de ganho forçado."},
        "conversion":conversions,
        "methodology":{"accuracy":"100 * média(exp(-5 * perda_de_expectativa)), arredondada a uma casa decimal","cp_loss":"Média somente onde ambas as avaliações fornecem centipawns; mates ficam fora dessa média.","expected_score":"Estimativa derivada de WDL ou centipawns do motor; não é probabilidade pessoal de vitória.","causal":false,"human_elo_estimated":false}})
}
