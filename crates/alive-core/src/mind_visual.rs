//! One projection of the existing objective grade and evidence-backed distinctions.
//! It never changes expected loss, accuracy, ratings, SAN or imported annotations.
use super::*;
use sha2::{Digest, Sha256};
pub const CRITERION: &str = "ccl-review-visual-2";
fn style(key: &str) -> (&'static str, &'static str, &'static str, &'static str) {
    match key {
        "super_brilliant" => ("Super brilhante", "!!!", "05", "#f850a0"),
        "brilliant" => ("Brilhante", "!!", "02", "#00d0a0"),
        "best" => ("Melhor lance", "!", "16", "#0090c8"),
        "excellent" => ("Excelente", "★", "03", "#80b850"),
        "very_good" => ("Muito bom", "+", "04", "#80b850"),
        "theory" => ("Lance teórico", "Livro", "09", "#d8a880"),
        "inaccuracy" => ("Imprecisão", "?!", "11", "#ffc800"),
        "mistake" => ("Erro", "?", "14", "#ff6800"),
        "blunder" => ("Capivarada", "??", "15", "#d82020"),
        "forced" => ("Forçado", "↦", "08", "#80b850"),
        "extraordinary_defense" => ("Defesa extraordinária", "↦", "08", "#80b850"),
        _ => ("Bom", "✓", "06", "#80b850"),
    }
}
pub fn catalogue() -> Value {
    json!(["super_brilliant","brilliant","best","excellent","very_good","good","theory","forced","inaccuracy","mistake","blunder","extraordinary_defense"].iter().map(|key|{let(label,symbol,id,color)=style(key);json!({"key":key,"label":label,"symbol":symbol,"icon":format!("review-icon-{id}-128.png"),"color":color})}).collect::<Vec<_>>())
}
pub fn build(e: &Value) -> Value {
    let c = &e["classification"];
    let quality = string(c, "key");
    let negative = ["inaccuracy", "mistake", "blunder"].contains(&quality);
    let distinction = if negative || quality == "forced" {
        None
    } else {
        ["super_brilliant", "brilliant", "extraordinary_defense"]
            .iter()
            .find_map(|key| list(&e["badges"]).iter().find(|b| b["key"] == *key))
    };
    let theoretical = e["opening_transition"].is_object();
    let primary = distinction.map(|b| string(b, "key")).unwrap_or(
        if theoretical && !negative && !["best", "forced"].contains(&quality) {
            "theory"
        } else {
            quality
        },
    );
    let (label, symbol, id, color) = style(primary);
    let explanation = if let Some(b) = distinction {
        string(b, "text").to_owned()
    } else if primary == "theory" {
        format!("A posição anterior, a jogada e a posição seguinte constam da referência {} — {}. A referência de abertura é separada da avaliação objetiva da busca.",string(&e["opening_transition"],"eco"),string(&e["opening_transition"],"name"))
    } else {
        match quality{
        "best"=>"Primeira escolha da busca disponível, sem perda acima dos limiares do classificador. Isso não demonstra genialidade nem intenção.",
        "excellent"=>"A busca mantém a expectativa com perda até 0,5 ponto percentual e até 15 centipeões, quando a comparação em centipeões é aplicável.",
        "very_good"=>"A perda de expectativa observada é de até 1,5 ponto percentual, segundo o orçamento desta análise.",
        "inaccuracy"=>"A busca identificou perda de expectativa a partir de 4,5 pontos percentuais. A avaliação pode mudar com aprofundamento.",
        "mistake"=>"A busca identificou perda de expectativa a partir de 11 pontos percentuais. Confira a resposta e as alternativas calculadas.",
        "blunder"=>"A busca encontrou perda relevante ou mudança na confirmação de mate. A classificação usa a perspectiva de quem jogou.",
        "forced"=>"Esta posição tinha somente um lance legal. Forçado é contexto, não uma distinção de brilhantismo.",
        _=>"A qualidade utiliza a perda de expectativa pela perspectiva de quem jogou, com os limiares e limites da análise existente."
    }.to_owned()
    };
    let revision_data = json!({"criterion":CRITERION,"quality":c,"distinction":distinction.map(|b|json!({"key":b["key"],"criterion":b["criterion"],"lines":b["proof"]["lines"],"branches":b["proof"]["branches"]})),"transition":e["opening_transition"],"stage":e["stage"]});
    let revision = format!("{:x}", Sha256::digest(revision_data.to_string().as_bytes()));
    json!({"schema":1,"criterion":CRITERION,"primary_key":primary,"quality_key":quality,"quality":c,"distinction":distinction,"label":label,"symbol":symbol,"icon":format!("review-icon-{id}-128.png"),"color":color,"explanation":explanation,"evidence":{"special":distinction.map(|b|&b["proof"]),"search_before":e["before"],"search_after":e["after"],"opening_transition":e["opening_transition"]},"confidence":c["confidence"],"stage":e["stage"],"preliminary":e["stage"]!="refined"||c["confidence"]=="preliminary","revision":revision,"analysis_budget":e["analysis_budget"],"opening":{"position_recognized":e["opening"],"transition":e["opening_transition"],"theoretical_move_confirmed":theoretical},"human_difficulty_measured":false})
}
pub fn attach(e: &mut Value) {
    e["visual"] = build(e);
}
pub fn refresh_review(mut r: Value) -> Value {
    if let Some(entries)=r["entries"].as_array_mut(){for e in entries {
        if e["classification"]["key"]=="blunder"{e["classification"]["label"]=json!("Capivarada ??");}
        if e["visual"]["criterion"]!=CRITERION{attach(e);}
    }}
    r
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cached_category_name_refresh_preserves_original_evidence() {
        let original=json!({"entries":[{"classification":{"key":"blunder","label":"Erro grave ??","expected_loss":0.3,"confidence":"moderate"},"stage":"refined","badges":[],"visual":{"criterion":"ccl-review-visual-1","label":"Erro grave"}}]});
        let current=refresh_review(original.clone());
        assert_eq!(current["entries"][0]["visual"]["label"],"Capivarada");
        assert_eq!(current["entries"][0]["visual"]["symbol"],"??");
        assert_eq!(current["entries"][0]["classification"]["expected_loss"],0.3);
        assert_eq!(original["entries"][0]["classification"]["label"],"Erro grave ??");
    }
    #[test]
    fn precedence_and_single_primary_do_not_change_objective_grade() {
        let mut e = json!({"classification":{"key":"best","depth":18,"confidence":"moderate","expected_loss":0.0},"stage":"refined","badges":[{"key":"brilliant","text":"Proof"},{"key":"super_brilliant","criterion":"ccl-super-1","text":"More evidence"}],"opening_transition":{"eco":"A00","name":"Reference"}});
        let original = e["classification"].clone();
        attach(&mut e);
        assert_eq!(e["visual"]["primary_key"], "super_brilliant");
        assert_eq!(e["visual"]["symbol"], "!!!");
        assert_eq!(e["classification"], original);
        e["classification"]["key"] = json!("blunder");
        attach(&mut e);
        assert_eq!(e["visual"]["primary_key"], "blunder");
        assert!(e["visual"]["distinction"].is_null());
        assert_eq!(e["visual"]["opening"]["theoretical_move_confirmed"], true);
        e["badges"] = json!([]);
        e["classification"]["key"] = json!("best");
        attach(&mut e);
        assert_eq!(e["visual"]["primary_key"], "best");
        assert_eq!(e["visual"]["symbol"], "!");
        e["classification"]["key"] = json!("excellent");
        attach(&mut e);
        assert_eq!(e["visual"]["primary_key"], "theory");
        e["opening_transition"] = Value::Null;
        attach(&mut e);
        assert_eq!(e["visual"]["primary_key"], "excellent");
        assert_eq!(e["visual"]["symbol"], "★");
    }
}
