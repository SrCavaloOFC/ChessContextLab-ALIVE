//! Offline position recognition. An opening name is context, never a move-quality verdict.
use super::*;
use shakmaty::Chess;
use std::{collections::HashMap, sync::OnceLock};

pub const COMMIT: &str = "48a8c0e733facfdc9a3723fe882e51ec28014074";
fn book() -> &'static HashMap<String, (String, String)> {
    static BOOK: OnceLock<HashMap<String, (String, String)>> = OnceLock::new();
    BOOK.get_or_init(|| {
        let raw: Value = serde_json::from_str(include_str!("../../../data/chess-openings/book.json"))
            .expect("validated bundled opening names");
        assert_eq!(raw["commit"], COMMIT);
        list(&raw["positions"])
            .iter()
            .map(|row| {
                (
                    row[0].as_str().unwrap().to_owned(),
                    (row[1].as_str().unwrap().to_owned(), row[2].as_str().unwrap().to_owned()),
                )
            })
            .collect()
    })
}
pub fn recognize(p: &Chess, chess960: bool) -> Option<Value> {
    if chess960 { return None; }
    let key = chess::fen(p).split_whitespace().take(4).collect::<Vec<_>>().join(" ");
    let (eco, name) = book().get(&key)?;
    Some(json!({"eco":eco,"name":name,"position":key,"source":"lichess-org/chess-openings","commit":COMMIT,"license":"CC0-1.0","quality_verdict":false}))
}
pub fn fact(opening: &Value) -> Value {
    json!({"concept":"opening_theory","kind":"reference","text":format!("A posição coincide com {} — {} no catálogo local de aberturas. A coincidência, inclusive por transposição, não garante a qualidade do lance nem que toda continuação seja teórica.",string(opening,"eco"),string(opening,"name")),"squares":[],"proof":opening})
}
