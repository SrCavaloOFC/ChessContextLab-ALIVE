use super::*;
pub fn expected(e: &Value, white: bool) -> f64 {
    let v = if flag(e, "terminal") {
        match e["winner"].as_bool() {
            None => 0.5,
            Some(w) => {
                if w {
                    1.
                } else {
                    0.
                }
            }
        }
    } else if let Some(m) = e["mate"].as_i64() {
        if m > 0 {
            1.
        } else {
            0.
        }
    } else if let Some(wdl) = e["wdl"].as_array().filter(|a| a.len() == 3) {
        let sum = wdl.iter().filter_map(Value::as_f64).sum::<f64>();
        if sum > 0. {
            (wdl[0].as_f64().unwrap_or(0.) + wdl[1].as_f64().unwrap_or(0.) / 2.) / sum
        } else {
            0.5
        }
    } else {
        1. / (1. + (-(integer(e, "cp", 0).clamp(-10000, 10000) as f64) / 240.).exp())
    };
    if white {
        v
    } else {
        1. - v
    }
}
pub fn classify(a: &Value, b: &Value, white: bool, same: bool, legal: usize) -> Value {
    let before = expected(a, white);
    let after = expected(b, white);
    let loss = (before - after).max(0.);
    let cp_loss = if [a,b].iter().any(|e|e["mate"].is_number()||flag(e,"terminal")){None}else{a["cp"]
        .as_i64()
        .zip(b["cp"].as_i64())
        .map(|(x, y)| ((x - y) * if white { 1 } else { -1 }).max(0))};
    let sign = if white { 1 } else { -1 };
    let winning = |e: &Value| {
        e["mate"].as_i64().is_some_and(|m| m * sign > 0)
            || (flag(e, "terminal") && e["winner"].as_bool() == Some(white))
    };
    let losing = |e: &Value| {
        e["mate"].as_i64().is_some_and(|m| m * sign < 0)
            || (flag(e, "terminal") && e["winner"].as_bool() == Some(!white))
    };
    let mate_lost = winning(a) && !winning(b);
    let permits_mate = losing(b) && !losing(a);
    let key = if legal == 1 {
        "forced"
    } else if mate_lost || permits_mate || loss >= 0.22 {
        "blunder"
    } else if loss >= 0.11 {
        "mistake"
    } else if loss >= 0.045 {
        "inaccuracy"
    } else if same {
        "best"
    } else if loss <= 0.005 && cp_loss.is_some_and(|n| n <= 15) {
        "excellent"
    } else if loss <= 0.015 {
        "very_good"
    } else {
        "good"
    };
    let label = match key {
        "forced" => "Forçado",
        "blunder" => "Erro grave ??",
        "mistake" => "Erro ?",
        "inaccuracy" => "Imprecisão ?!",
        "best" => "Melhor ★",
        "excellent" => "Excelente !",
        "very_good" => "Muito bom",
        _ => "Bom ✓",
    };
    let mut tags = vec![];
    if mate_lost {
        tags.push("Mate não confirmado após o lance")
    };
    if permits_mate {
        tags.push("Permite mate na busca")
    };
    if before >= 0.85 && after < 0.6 {
        tags.push("Vantagem desperdiçada na busca")
    };
    let depth = integer(a, "depth", 0).min(if flag(b, "terminal") {
        integer(a, "depth", 0)
    } else {
        integer(b, "depth", 0)
    });
    json!({"key":key,"label":label,"tags":tags,"expected_loss":loss,"cp_loss":cp_loss,"depth":depth,"confidence":if depth>=14{"moderate"}else{"preliminary"},"same_best":same})
}
