//! Offline position recognition. An opening name is context, never a move-quality verdict.
use super::*;
use shakmaty::{Chess, Move, Position, uci::UciMove};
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

#[derive(Clone)]
struct Edge { eco:String, name:String, file:&'static str, row:usize, at:usize, total:usize }
fn position_key(p:&Chess)->String {chess::fen(p).split_whitespace().take(4).collect::<Vec<_>>().join(" ")}
fn edge_key(p:&Chess,m:Move,q:&Chess)->String {format!("{}|{}|{}",position_key(p),UciMove::from_move(m,p.castles().mode()),position_key(q))}
fn transitions()->&'static HashMap<String,Edge>{
    static EDGES:OnceLock<HashMap<String,Edge>>=OnceLock::new();
    EDGES.get_or_init(||{
        let mut edges=HashMap::<String,Edge>::new();
        for (file,text) in [
            ("a.tsv",include_str!("../../../data/chess-openings/a.tsv")),
            ("b.tsv",include_str!("../../../data/chess-openings/b.tsv")),
            ("c.tsv",include_str!("../../../data/chess-openings/c.tsv")),
            ("d.tsv",include_str!("../../../data/chess-openings/d.tsv")),
            ("e.tsv",include_str!("../../../data/chess-openings/e.tsv"))
        ]{
            let mut reader=csv::ReaderBuilder::new().delimiter(b'\t').from_reader(text.as_bytes());
            for (row,record) in reader.records().enumerate(){
                let Ok(record)=record else{continue;};if record.len()!=3{continue;}
                let Ok(game)=ccl_core::pgn::import(&record[2])else{continue;};
                let Ok(mut p)=chess::board(&game.initial,game.chess960)else{continue;};
                for (at,u) in game.moves.iter().enumerate(){
                    let Ok(m)=chess::mv(&p,u)else{break;};let mut q=p.clone();q.play_unchecked(m);
                    let key=edge_key(&p,m,&q);let candidate=Edge{eco:record[0].to_owned(),name:record[1].to_owned(),file,row:row+2,at:at+1,total:game.moves.len()};
                    // Prefer a reference ending at this transition, then a shorter
                    // continuation. Never infer that future book moves were played.
                    let rank=|e:&Edge|(e.total-e.at,e.total,e.file,e.row);
                    if edges.get(&key).is_none_or(|old|rank(&candidate)<rank(old)){edges.insert(key,candidate);}
                    p=q;
                }
            }
        }
        edges
    })
}
pub fn transition(p:&Chess,m:Move,q:&Chess,chess960:bool)->Option<Value>{
    if chess960{return None;}
    let edge=transitions().get(&edge_key(p,m,q))?;
    Some(json!({"kind":"catalogue_transition","criterion":"ccl-opening-transition-1","before":position_key(p),"uci":UciMove::from_move(m,p.castles().mode()).to_string(),"after":position_key(q),"eco":edge.eco,"name":edge.name,"reference_file":edge.file,"reference_row":edge.row,"reference_ply":edge.at,"reference_length":edge.total,"source":"lichess-org/chess-openings","commit":COMMIT,"license":"CC0-1.0","quality_verdict":false,"theoretical_move_confirmed":true}))
}

#[cfg(test)]mod transition_tests{
    use super::*;
    #[test]fn edges_require_the_actual_recorded_transition_and_support_transposed_positions(){
        let play=|moves:&[&str]|chess::move_line(chess::INITIAL,&moves.iter().map(|s|s.to_string()).collect::<Vec<_>>(),false).unwrap().0;
        let before=play(&["e2e4"]);let m=chess::mv(&before,"c7c5").unwrap();let mut q=before.clone();q.play_unchecked(m);let edge=transition(&before,m,&q,false).unwrap();assert_eq!(edge["theoretical_move_confirmed"],true);assert_eq!(edge["quality_verdict"],false);
        let detour=play(&["e2e4","e7e5","g1f3","b8c6","f3g1","c6b8"]);let standard=play(&["e2e4","e7e5"]);assert_eq!(position_key(&detour),position_key(&standard));let m=chess::mv(&detour,"g1f3").unwrap();let mut q=detour.clone();q.play_unchecked(m);assert!(transition(&detour,m,&q,false).is_some());assert!(transition(&detour,m,&q,true).is_none());
        let uncommon=play(&["e2e3","c7c6","e3e4"]);let m=chess::mv(&uncommon,"c6c5").unwrap();let mut q=uncommon.clone();q.play_unchecked(m);assert!(recognize(&q,false).is_some());assert!(transition(&uncommon,m,&q,false).is_none());
    }
}
