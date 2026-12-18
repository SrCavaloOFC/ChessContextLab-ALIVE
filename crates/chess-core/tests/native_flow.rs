use ccl_core::{engine::Engine, game::Game, pgn, review, store::Store};
use std::{path::PathBuf, sync::atomic::AtomicBool};
fn engine() -> Engine {
    let path = std::env::var_os("CCL_TEST_ENGINE")
        .map(PathBuf::from)
        .unwrap_or_else(|| {
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("../../src-tauri/resources/engine/stockfish/stockfish-windows-x86-64.exe")
        });
    Engine::spawn(&path).expect("Stockfish empacotado deve estar disponível")
}
#[test]
fn stockfish_review_mate_and_persistence() {
    let temp = tempfile::tempdir().unwrap();
    let mut store = Store::open(temp.path()).unwrap();
    let g = pgn::import("[White \"MVP Rust\"]\n1. f3 e5 2. g4 Qh4# 0-1").unwrap();
    store.save(&g).unwrap();
    let mut engine = engine();
    assert!(engine.name.contains("Stockfish"));
    let mut entries = vec![];
    review::review(&mut engine, &g, &AtomicBool::new(false), |e| {
        store.review_save(&g.id, e.ply, &serde_json::to_value(&e).unwrap())?;
        entries.push(e);
        Ok(())
    })
    .unwrap();
    assert_eq!(entries.len(), 4);
    assert_eq!(entries[2].label, "Erro grave ??");
    assert_eq!(entries[2].arrows[0], ["d8", "h4"]);
    assert!(entries[2].facts[0].contains("xeque-mate"));
    assert!(entries[0].before.wdl.is_some());
    assert_eq!(store.get(&g.id).unwrap().moves, g.moves);
    assert_eq!(store.reviews(&g.id).unwrap().len(), 4);
    assert_eq!(pgn::import(&g.pgn()).unwrap().moves, g.moves);
    store.note(&g.id, 3, "Evitar mate em h4").unwrap();
    assert!(store.backup().unwrap().is_file());
    drop(store);
    store = Store::open(temp.path()).unwrap();
    assert_eq!(store.notes(&g.id).unwrap().len(), 1)
}
#[test]
fn engine_bot_move_and_cancellation() {
    let mut engine = engine();
    let mut g = Game::new("bot", "white", 2, None, false).unwrap();
    g.push("e4").unwrap();
    let p = g.position(1).unwrap();
    engine
        .analyse(
            &p,
            &g.initial,
            &g.moves,
            100,
            10,
            2,
            &AtomicBool::new(false),
        )
        .unwrap();
    let best = engine.last_best.clone();
    assert!(g.view().unwrap().legal.contains(&best));
    g.push(&best).unwrap();
    assert_eq!(g.moves.len(), 2);
    let cancel = AtomicBool::new(true);
    assert!(engine
        .analyse(
            &g.position(2).unwrap(),
            &g.initial,
            &g.moves,
            100,
            10,
            20,
            &cancel
        )
        .is_err());
    assert!(engine
        .analyse(
            &g.position(2).unwrap(),
            &g.initial,
            &g.moves,
            100,
            10,
            20,
            &AtomicBool::new(false)
        )
        .is_ok())
}
#[test]
fn import_legacy_copies_without_modifying_source() {
    use rusqlite::Connection;
    let src = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let path = src.path().join("old.sqlite3");
    {
        let db = Connection::open(&path).unwrap();
        db.execute_batch("CREATE TABLE sessions(id TEXT PRIMARY KEY,finished INTEGER,body TEXT);PRAGMA user_version=5;").unwrap();
        let raw = serde_json::json!({"source":{"tags":{"White":"Antigo","Black":"Bot"}},"mode":"bot","side":true,"history":[{"uci":"e2e4"},{"uci":"e7e5"}],"result":"*"});
        db.execute("INSERT INTO sessions VALUES('old',1,?)", [raw.to_string()])
            .unwrap();
    }
    let before = std::fs::read(&path).unwrap();
    let mut store = Store::open(target.path()).unwrap();
    assert_eq!(store.import_legacy(&path).unwrap(), 1);
    assert_eq!(store.import_legacy(&path).unwrap(), 0);
    assert_eq!(store.history().unwrap()[0].moves.len(), 2);
    assert_eq!(std::fs::read(&path).unwrap(), before)
}
#[test]
fn active_games_cannot_be_reviewed() {
    let g = Game::new("local", "white", 0, None, false).unwrap();
    let mut engine = engine();
    assert!(review::review(&mut engine, &g, &AtomicBool::new(false), |_| Ok(())).is_err())
}

#[test]
fn chess960_castling_is_legal() {
    let mut g = Game::new(
        "local",
        "white",
        0,
        Some("rk1r4/pppppppp/8/8/8/8/PPPPPPPP/RK1R4 w ADad - 0 1"),
        true,
    )
    .unwrap();
    assert!(g.view().unwrap().legal.contains(&"b1d1".to_string()));
    g.push("b1d1").unwrap();
    assert!(g.fens[0].split('/').last().unwrap().starts_with("R4RK1"))
}
#[test]
fn terminal_result_cannot_be_fabricated() {
    assert!(pgn::import("1. f3 e5 2. g4 Qh4# 1-0").is_err());
    assert_eq!(pgn::import("1. f3 e5 2. g4 Qh4# *").unwrap().result, "0-1")
}
#[test]
fn newer_rust_schema_is_preserved() {
    let t = tempfile::tempdir().unwrap();
    {
        let db = rusqlite::Connection::open(t.path().join("chess-rust.sqlite3")).unwrap();
        db.execute_batch("PRAGMA user_version=99").unwrap();
    }
    assert!(Store::open(t.path()).is_err());
    let db = rusqlite::Connection::open(t.path().join("chess-rust.sqlite3")).unwrap();
    let v: i64 = db
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap();
    assert_eq!(v, 99)
}
