//! Conservative contextual labels with explicit, bounded criteria of our own.
use super::*;
use shakmaty::{Chess, Move, Position, Role};

fn mate_one(p: &Chess) -> Option<Move> {
    if p.is_game_over() || p.halfmoves() >= 100 { return None; }
    p.legal_moves().into_iter().find(|m| {
        let mut q = p.clone(); q.play_unchecked(*m); q.is_checkmate()
    })
}
fn badge(key: &str, label: &str, text: &str, proof: Value) -> Value {
    json!({"key":key,"label":label,"text":text,"proof":proof,"criterion":"ccl-context-1"})
}
pub fn labels(p: &Chess, m: Move, q: &Chess, a: &Value, b: &Value, c: &Value) -> Vec<Value> {
    let mut out = vec![];
    let before = super::mind_classification::expected(a, p.turn().is_white());
    let after = super::mind_classification::expected(b, p.turn().is_white());
    let sign = if p.turn().is_white() { 1 } else { -1 };
    let lost_mate = a["mate"].as_i64().is_some_and(|n| n * sign > 0)
        && !b["mate"].as_i64().is_some_and(|n| n * sign > 0)
        && !(flag(b,"terminal") && b["winner"].as_bool() == Some(p.turn().is_white()));
    let search_proof = json!({"kind":"search_comparison","before_expected":before,"after_expected":after,"depth":c["depth"],"confidence":c["confidence"],"forced":false});
    if before >= 0.85 && after < 0.6 {
        out.push(badge("wasted_win","Vitória desperdiçada na busca","A expectativa da busca caiu de pelo menos 85% para menos de 60%. Esses limiares não são uma probabilidade pessoal nem prova de vitória anterior.",search_proof.clone()));
    } else if lost_mate || before >= 0.65 && before - after >= 0.11 {
        out.push(badge("missed_opportunity","Oportunidade perdida na busca","Uma continuação mais favorável foi identificada na busca anterior. O diagnóstico depende da profundidade e pode mudar com novo cálculo.",search_proof));
    }
    // Claimable repetition or the 50-move rule invalidates an unconditional mate argument.
    if flag(a,"draw_claim_available") || flag(b,"draw_claim_available") || p.halfmoves() > 96 {
        return out;
    }
    if ["inaccuracy","mistake","blunder"].contains(&string(c,"key")) { return out; }
    let legal = p.legal_moves();
    let replies = q.legal_moves();
    // A deliberately narrow brilliant-move criterion: a non-obvious material offer
    // in check, every reply captures that offered piece, then a verified mate in one.
    // Every branch is enumerated; a PV, an exchange score, or depth alone is insufficient.
    if legal.len() > 1 && !m.is_castle() && q.is_check() && !replies.is_empty()
        && super::mind_semantic::value(m.promotion().unwrap_or(m.role())) >= 320
        && !matches!(m.role(),Role::King | Role::Pawn) && mate_one(p).is_none()
        && replies.iter().all(|r| r.is_capture() && r.to()==m.to()
            && super::mind_semantic::value(r.capture().unwrap_or(Role::Pawn))
                > m.capture().map(super::mind_semantic::value).unwrap_or(0)+100)
    {
        let mut branches = vec![];
        for r in &replies {
            let mut t = q.clone(); t.play_unchecked(*r);
            let Some(finish) = mate_one(&t) else { branches.clear(); break; };
            branches.push(json!({"reply":chess::notation(q,&shakmaty::san::SanPlus::from_move(q.clone(),*r).to_string()).unwrap(),"mate":chess::notation(&t,&shakmaty::san::SanPlus::from_move(t.clone(),finish).to_string()).unwrap()}));
        }
        if branches.len()==replies.len() {
            out.push(badge("brilliant","Brilhante · sacrifício com mate verificado","Critério próprio e restrito: oferta de peça, sem mate em um anterior, com captura forçada da oferta e mate em um contra cada resposta legal. Não mede dificuldade humana nem exige que seja o único lance vencedor.",json!({"kind":"complete_legal_tree","mate_plies":3,"legal_alternatives":legal.len(),"branches":branches,"forced":true,"human_difficulty_measured":false})));
        }
    }
    // Verify only the one-ply defensive distinction. Do not extrapolate it to
    // a forced draw, a unique long-term defence, or a won position.
    if p.is_check() && legal.len()>1 && before>=0.3 && after>=0.3
        && !q.is_game_over() && mate_one(q).is_none()
    {
        let mut alternatives = vec![];
        for other in legal.into_iter().filter(|other| *other!=m) {
            let mut t = p.clone(); t.play_unchecked(other);
            let Some(mate) = mate_one(&t) else { alternatives.clear(); break; };
            alternatives.push(json!({"move":chess::notation(p,&shakmaty::san::SanPlus::from_move(p.clone(),other).to_string()).unwrap(),"mate":chess::notation(&t,&shakmaty::san::SanPlus::from_move(t.clone(),mate).to_string()).unwrap()}));
        }
        if alternatives.len()+1==p.legal_moves().len() {
            out.push(badge("extraordinary_defense","Defesa extraordinária · evita mate em um","Entre as respostas legais ao xeque, somente esta evita mate imediato. A distinção foi enumerada; ela não prova empate nem exclui um mate mais longo.",json!({"kind":"complete_legal_tree","horizon_plies":2,"alternatives":alternatives,"forced_draw":false})));
        }
    }
    out
}
pub fn stability(earlier: &Value, later: &Value, previous_settings: &Value, settings: &Value) -> Value {
    let deeper = integer(settings,"depth",0)>integer(previous_settings,"depth",0)
        && integer(settings,"search_ms",0)>=integer(previous_settings,"search_ms",0)
        && integer(&later["classification"],"depth",0)>integer(&earlier["classification"],"depth",0);
    let same_best = earlier["before"]["best"]==later["before"]["best"];
    let drift = (super::mind_classification::expected(&earlier["before"],true)
        - super::mind_classification::expected(&later["before"],true)).abs();
    json!({"kind":if deeper {"deeper_comparison"} else {"same_or_incomparable_budget"},"same_best":same_best,"expected_drift":drift,"same_class":earlier["classification"]["key"]==later["classification"]["key"],"stable_observation":deeper&&same_best&&drift<=0.04,"independent_repetition":false,"note":"Comparação de duas passagens do mesmo motor, sem inferência estatística. Orçamentos iguais não comprovam estabilidade adicional."})
}
