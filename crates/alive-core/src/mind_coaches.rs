use super::*;
pub fn catalogue() -> Value {
    serde_json::from_str(include_str!("mind_coaches.json")).expect("coach catalogue")
}
pub fn explain(e: &Value, c: &Value, level: &str) -> Value {
    let focus = list(&c["focus"]);
    let mut facts = list(&e["facts"]).iter().enumerate().collect::<Vec<_>>();
    facts.sort_by_key(|(index, f)| {
        (
            focus.iter().position(|v| v == &f["concept"]).unwrap_or(99),
            *index,
        )
    });
    let n = match level {
        "beginner" => 1,
        "advanced" => 5,
        "master" => 8,
        _ => 3,
    };
    let chosen = facts.iter().take(n).collect::<Vec<_>>();
    let mut text = chosen
        .iter()
        .map(|(_, f)| string(f, "text"))
        .collect::<Vec<_>>()
        .join(" ");
    text.push(' ');
    text.push_str(string(c, "question"));
    if ["nexus", "akira", "elena", "marcus"].contains(&string(c, "id")) {
        if let Some(reply) = e["after"]["best_san"].as_str() {
            text.push_str(&format!(" A busca indica a resposta {reply}."));
        }
    }
    if c["id"] == "nexus" {
        text.push_str(&format!(
            " Profundidade alcançada: {}. Confiança {}.",
            integer(&e["classification"], "depth", 0),
            string(&e["classification"], "confidence")
        ));
    }
    json!({"coach":c["id"],"intro":c["intro"],"text":text,"question":c["question"],"evidence_ids":chosen.iter().map(|(i,_)|*i).collect::<Vec<_>>(),"expression":if ["mistake","blunder"].contains(&string(&e["classification"],"key")){"attention"}else{"focused"},"limits":"Ataques geométricos e trocas locais não provam perda forçada. Avaliações e classificações podem mudar com mais profundidade."})
}
