//! Descriptive longitudinal evidence; associations and small samples are never causal claims.
use super::*;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Default, Clone, serde::Serialize)]
struct Counts {
    moves: u64,
    errors: u64,
    loss_sum: f64,
    preliminary: u64,
}
impl Counts {
    fn add(&mut self, e: &Value) {
        self.moves += 1;
        self.errors += u64::from(
            ["inaccuracy", "mistake", "blunder"].contains(&string(&e["classification"], "key")),
        );
        self.loss_sum += e["classification"]["expected_loss"]
            .as_f64()
            .unwrap_or(0.)
            .clamp(0., 1.);
        self.preliminary += u64::from(integer(&e["classification"], "depth", 0) < 14);
    }
    fn merge(&mut self, v: &Value) {
        self.moves += integer(v, "moves", 0).max(0) as u64;
        self.errors += integer(v, "errors", 0).max(0) as u64;
        self.loss_sum += v["loss_sum"].as_f64().unwrap_or(0.);
        self.preliminary += integer(v, "preliminary", 0).max(0) as u64;
    }
    fn report(&self) -> Value {
        let mut v = serde_json::to_value(self).unwrap();
        v["error_rate"] = if self.moves == 0 {
            Value::Null
        } else {
            json!(self.errors as f64 / self.moves as f64)
        };
        v["mean_expected_loss"] = if self.moves == 0 {
            Value::Null
        } else {
            json!(self.loss_sum / self.moves as f64)
        };
        v
    }
}
pub fn eligible(g: &Value) -> bool {
    !flag(g, "local")
        && !flag(g, "assisted")
        && integer(g, "aids", 0) == 0
        && !flag(&g["setup"], "assisted")
        && g["mode"] != "education"
}
pub fn played_stamp(g: &Value) -> Option<f64> {
    g["stamp"].as_f64().or_else(|| {
        g["stamp"].as_str().and_then(|text| {
            time::OffsetDateTime::parse(text, &time::format_description::well_known::Rfc3339)
                .ok()
                .map(|date| date.unix_timestamp_nanos() as f64 / 1_000_000_000.)
        })
    })
}
pub fn observe(g: &Value, r: &Value) -> Value {
    let mut counts = Counts::default();
    let mut phases = BTreeMap::<String, Counts>::new();
    let mut concepts = BTreeMap::<String, Counts>::new();
    let mut examples = vec![];
    let mut pressure = Counts::default();
    let mut advantage = false;
    let side = if flag(g, "side") { "white" } else { "black" };
    if eligible(g) {
        for e in list(&r["entries"]).iter().filter(|e| e["mover"] == side) {
            if !e["classification"]["expected_loss"].is_number() {
                continue;
            }
            counts.add(e);
            phases
                .entry(string(e, "phase").to_owned())
                .or_default()
                .add(e);
            let tags = list(&e["facts"])
                .iter()
                .map(|f| string(f, "concept"))
                .filter(|s| *s != "relocation")
                .collect::<BTreeSet<_>>();
            for tag in tags {
                concepts.entry(tag.to_owned()).or_default().add(e);
                if ["inaccuracy", "mistake", "blunder"]
                    .contains(&string(&e["classification"], "key"))
                    && examples.len() < 80
                {
                    examples.push(json!({"game":g["id"],"ply":e["ply"],"concept":tag,"san":e["san"],"phase":e["phase"],"classification":e["classification"]["key"],"association_only":true}));
                }
            }
            if super::mind_classification::expected(&e["before"], flag(g, "side")) >= 0.85 {
                advantage = true;
            }
            let record = list(&g["history"]).get(integer(e, "ply", 1).saturating_sub(1) as usize);
            if record.is_some_and(|h| h["before"][side].as_f64().is_some_and(|t| t <= 15.)) {
                pressure.add(e);
            }
        }
    }
    let cohort = json!([
        g["mode"],
        g["bot"],
        g["setup"]["level"],
        g["clock"]["base"],
        g["clock"]["inc"],
        r["settings"]["depth"],
        r["settings"]["search_ms"]
    ])
    .to_string();
    let player_won = g["result"] == if flag(g, "side") { "1-0" } else { "0-1" };
    let conversion = if advantage && ["1-0", "0-1", "1/2-1/2"].contains(&string(g, "result")) {
        Some(player_won)
    } else {
        None
    };
    json!({"game":g["id"],"stamp":played_stamp(g),"eligible":eligible(g),"cohort":cohort,"counts":counts.report(),
        "phases":phases.iter().map(|(k,v)|(k.clone(),v.report())).collect::<BTreeMap<_,_>>(),
        "concepts":concepts.iter().map(|(k,v)|(k.clone(),v.report())).collect::<BTreeMap<_,_>>(),
        "examples":examples,"time_pressure":pressure.report(),"conversion":conversion})
}
pub fn longitudinal(observations: &[Value]) -> Value {
    let mut total = Counts::default();
    let mut phases = BTreeMap::<String, Counts>::new();
    let mut concepts = BTreeMap::<String, Counts>::new();
    let mut concept_games = BTreeMap::<String, usize>::new();
    let mut pressure = Counts::default();
    let mut cohorts = BTreeMap::<String, (Counts, usize)>::new();
    let (mut conversions, mut converted) = (0, 0);
    let mut attributed = observations
        .iter()
        .filter(|v| flag(v, "eligible") && integer(&v["counts"], "moves", 0) > 0)
        .collect::<Vec<_>>();
    attributed.sort_by(|a, b| {
        a["stamp"]
            .as_f64()
            .unwrap_or(0.)
            .total_cmp(&b["stamp"].as_f64().unwrap_or(0.))
    });
    for row in &attributed {
        total.merge(&row["counts"]);
        pressure.merge(&row["time_pressure"]);
        if let Some(yes) = row["conversion"].as_bool() {
            conversions += 1;
            converted += usize::from(yes);
        }
        for (k, v) in row["phases"].as_object().into_iter().flatten() {
            phases.entry(k.clone()).or_default().merge(v);
        }
        for (k, v) in row["concepts"].as_object().into_iter().flatten() {
            concepts.entry(k.clone()).or_default().merge(v);
            if integer(v, "errors", 0) > 0 {
                *concept_games.entry(k.clone()).or_default() += 1;
            }
        }
        let (count, n) = cohorts.entry(string(row, "cohort").to_owned()).or_default();
        count.merge(&row["counts"]);
        *n += 1;
    }
    let mid = attributed.len() / 2;
    let mut matched = BTreeMap::<String, (Vec<&Value>, Vec<&Value>)>::new();
    for (i, row) in attributed.iter().enumerate() {
        if !row["stamp"].is_number() {
            continue;
        }
        let v = matched.entry(string(row, "cohort").to_owned()).or_default();
        if i < mid {
            v.0.push(row);
        } else {
            v.1.push(row);
        }
    }
    let mut comparisons = vec![];
    for (cohort, (old, new)) in matched {
        let (mut a, mut b) = (Counts::default(), Counts::default());
        for v in &old {
            a.merge(&v["counts"]);
        }
        for v in &new {
            b.merge(&v["counts"]);
        }
        let comparable = old.len() >= 5 && new.len() >= 5 && a.moves >= 20 && b.moves >= 20;
        let delta = if comparable {
            Some(b.loss_sum / b.moves as f64 - a.loss_sum / a.moves as f64)
        } else {
            None
        };
        comparisons.push(json!({"cohort":cohort,"older_games":old.len(),"recent_games":new.len(),"older":a.report(),"recent":b.report(),"comparable":comparable,"mean_loss_change":delta,"causal":false,"statistical_significance_established":false}));
    }
    let phase_report=phases.iter().map(|(name,counts)|json!({"phase":name,"observed":counts.report(),"sufficient_coverage":counts.moves>=10})).collect::<Vec<_>>();
    let blind=concepts.iter().map(|(concept,counts)|{
        let games=concept_games.get(concept).copied().unwrap_or(0);
        let examples=attributed.iter().flat_map(|r|list(&r["examples"])).filter(|e|e["concept"]==concept.as_str()).take(12).cloned().collect::<Vec<_>>();
        json!({"concept":concept,"observed":counts.report(),"error_games":games,"recurrent":counts.errors>=3&&games>=3,"association_only":true,"examples":examples})
    }).collect::<Vec<_>>();
    let comparable = comparisons.iter().any(|c| flag(c, "comparable"));
    json!({"reviewed_games":observations.len(),"attributed_games":attributed.len(),"counts":total.report(),"phases":phase_report,"motifs":blind,
        "cohorts":cohorts.iter().map(|(key,(c,n))|json!({"key":key,"games":n,"observed":c.report()})).collect::<Vec<_>>(),
        "comparisons":comparisons,"time_pressure":pressure.report(),"conversion":{"opportunities":conversions,"converted":converted},
        "insufficient_sample":attributed.len()<10||!comparable,"has_comparable_cohort":comparable,"note":"Indicadores descritivos. Motivos associados a erros não provam sua causa. Partidas locais, importadas e assistidas não são atribuídas ao jogador. Comparações separam adversário, controle de tempo e configuração de análise; não demonstram evolução causal ou significância estatística."})
}
