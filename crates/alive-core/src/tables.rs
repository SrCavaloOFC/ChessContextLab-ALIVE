//! Table combinations stay in the existing profile KV and its backups.
use super::*;
use std::collections::HashSet;

fn choices(key: &str) -> Option<&'static [&'static str]> {
    match key {
        "pieces" => Some(&["lab", "flat", "ink", "entalhe", "skin-cristal", "skin-tecido", "skin-corte-real", "skin-ametista", "skin-titanio", "skin-nebula", "skin-perola", "skin-oficina", "skin-chamas", "skin-sorrisos", "skin-pixel", "skin-pergaminho", "skin-savana", "skin-contorno", "skin-imperial", "skin-jornal", "skin-ouro-fosco", "skin-cromo", "skin-diversao", "skin-oito-bits", "skin-neon", "skin-grafite-suave", "skin-torneio", "skin-traco-livre", "skin-contorno-autoral", "skin-comemorativa", "skin-bruxo"]),
        "squares" => Some(&["green", "walnut", "ice", "plum", "graphite", "emerald", "midnight", "ivory", "cup", "custom", "aurea", "obsidian", "aureaWalnut", "tournament", "board-safira-iluminada", "board-dourado", "board-pergaminho-areia", "board-cinza-classico", "board-oxido-dourado", "board-mel-claro", "board-aco-escovado", "board-ambar", "board-verde-floresta", "board-terracota", "board-raiz-de-nogueira", "board-metal-acetinado", "board-granito", "board-cinza-nevoa", "board-acacia", "board-rubi-e-onix", "board-pedra-antiga", "board-rosa-petala", "board-cristal", "board-cerejeira", "board-hachuras", "board-azul-classico", "board-carvalho", "board-verde-jardim", "board-couro", "board-azul-neve", "board-calcario", "board-nogueira-listrada", "board-quartzo-lilas", "board-grafite-azulado", "board-madeira-dourada", "board-rosa-coral", "board-fibra-de-carbono", "board-azul-vivo", "board-jade-contornado", "board-lavanda", "board-jade-lapidado", "board-marmore-azul", "board-colmeia", "board-canela", "board-pastel", "board-folhagem-geometrica", "board-carvalho-natural", "board-cortica", "board-safira", "board-dourado-suave", "board-marmore-dourado"]),
        "pack" => Some(&["standard", "metal", "marble", "original", "classic", "wood", "tournament", "digital", "minimal", "silent"]),
        "motionCharacter" => Some(&["precise", "tactile", "expressive"]),
        "tableAmbience" => Some(&["none", "rain", "soft"]),
        "flowMotion" => Some(&["instant", "competitive", "classic", "natural", "smooth", "cinematic", "custom"]),
        _ => None,
    }
}
fn component(key: &str, value: &Value) -> Result<()> {
    let valid = if let Some(options) = choices(key) {
        value.as_str().is_some_and(|v| options.contains(&v))
    } else {
        match key {
            "pieceScale" => value.as_i64().is_some_and(|v| (65..=100).contains(&v)),
            "shadows" | "edges" => value.is_boolean(),
            "lightColor" | "darkColor" => value.as_str().is_some_and(|s| s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|c| c.is_ascii_hexdigit())),
            _ => false,
        }
    };
    if valid { Ok(()) } else { Err(format!("Componente de mesa inválido: {key}")) }
}
pub fn validate_preferences(d: &Value) -> Result<()> {
    for key in ["pieces", "squares", "motionCharacter", "tableAmbience"] {
        if let Some(value) = d.get(key) { component(key, value)?; }
    }
    if let Some(value) = d.get("activeTable") {
        if !value.as_str().is_some_and(|s| s.is_empty() || ["aurea", "library", "observatory", "club"].contains(&s) || s.strip_prefix("personal:").is_some_and(|id| !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'))) {
            return Err("Identificação de mesa inválida.".into());
        }
    }
    if let Some(value) = d.get("tableCombinations") {
        let list = value.as_array().ok_or("Lista de combinações inválida.")?;
        if list.len() > 16 { return Err("Limite de 16 combinações pessoais.".into()); }
        let mut ids = HashSet::new();
        for item in list {
            let obj = item.as_object().ok_or("Combinação inválida.")?;
            if obj.len() != 3 || !obj.contains_key("id") || !obj.contains_key("name") || !obj.contains_key("components") { return Err("Campos de combinação inválidos.".into()); }
            let id = item["id"].as_str().ok_or("Identificação inválida.")?;
            if id.is_empty() || id.len() > 64 || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') || !ids.insert(id) { return Err("Identificação de combinação inválida ou repetida.".into()); }
            let name = item["name"].as_str().ok_or("Nome inválido.")?;
            if name.trim().is_empty() || name.chars().count() > 40 || name.chars().any(char::is_control) { return Err("Use um nome de 1 a 40 caracteres.".into()); }
            let fields = item["components"].as_object().ok_or("Componentes inválidos.")?;
            if fields.is_empty() { return Err("A combinação precisa de componentes.".into()); }
            for (key, value) in fields { component(key, value)?; }
        }
    }
    Ok(())
}
pub fn validate_selection(current: &Value, delta: &Value) -> Result<()> {
    let selection = delta.get("activeTable").or_else(|| current.get("activeTable")).and_then(Value::as_str).unwrap_or("");
    if let Some(id) = selection.strip_prefix("personal:") {
        let list = delta.get("tableCombinations").or_else(|| current.get("tableCombinations"));
        if !list.and_then(Value::as_array).is_some_and(|rows| rows.iter().any(|row| row["id"] == id)) { return Err("A combinação selecionada não existe. Selecione outra ou mantenha os componentes atuais.".into()); }
    }
    Ok(())
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn supplied_boards_are_valid_in_profiles_and_combinations() {
        let catalog: Value=serde_json::from_str(include_str!("../../../src-alive/resources/static/board-skins.json")).unwrap();
        let sets=catalog["sets"].as_array().unwrap();assert_eq!(sets.len(),47);
        for set in sets {
            let id=set["id"].as_str().unwrap();
            assert!(validate_preferences(&json!({"squares":id,"tableCombinations":[{"id":"board","name":"Tabuleiro","components":{"squares":id}}]})).is_ok());
        }
        assert_eq!(choices("squares").unwrap().len(),sets.len()+14);
        for id in ["board-../../outside","https://outside/board.png","unknown-board"] {assert!(validate_preferences(&json!({"squares":id})).is_err());}
    }
    #[test] fn supplied_skin_catalog_is_accepted_in_profiles_and_combinations() {
        let catalog: Value=serde_json::from_str(include_str!("../../../src-alive/resources/static/piece-skins.json")).unwrap();
        let sets=catalog["sets"].as_array().unwrap();assert_eq!(sets.len(),27);
        for set in sets {
            let id=set["id"].as_str().unwrap();assert_eq!(set["pieces"].as_object().unwrap().len(),12);
            assert!(validate_preferences(&json!({"pieces":id,"tableCombinations":[{"id":"skin","name":"Minha mesa","components":{"pieces":id}}]})).is_ok());
        }
        assert_eq!(choices("pieces").unwrap().len(),sets.len()+4);
        assert!(validate_preferences(&json!({"pieces":"skin-../../outside"})).is_err());
    }
    #[test] fn combinations_validate_before_any_profile_write() {
        let good = json!({"tableCombinations":[{"id":"sample-1","name":"Minha mesa","components":{"pieces":"entalhe","squares":"aurea","motionCharacter":"tactile","tableAmbience":"none","pack":"wood","pieceScale":91}}],"activeTable":"personal:sample-1"});
        assert!(validate_preferences(&good).is_ok());assert!(validate_selection(&json!({}), &good).is_ok());
        for bad in [json!({"motionCharacter":"bouncy"}),json!({"pieces":"external-file"}),json!({"tableCombinations":[{"id":"x","name":"","components":{"pieces":"lab"}}]}),json!({"tableCombinations":[{"id":"x","name":"X","components":{"aureaTheme":"pure"}}]})] { assert!(validate_preferences(&bad).is_err()); }
        assert!(validate_selection(&good,&json!({"tableCombinations":[]})).is_err());
        assert!(validate_selection(&good,&json!({"tableCombinations":[],"activeTable":""})).is_ok());
    }
}
