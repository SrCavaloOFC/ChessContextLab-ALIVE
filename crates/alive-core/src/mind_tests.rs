use super::*;
use shakmaty::Position;
fn p(f: &str) -> shakmaty::Chess {
    chess::board(f, false).unwrap()
}
fn facts(f: &str, u: &str) -> Vec<Value> {
    let b = p(f);
    let m = chess::mv(&b, u).unwrap();
    let mut q = b.clone();
    q.play_unchecked(m);
    mind_semantic::facts(&b, m, &q)
}
#[test]
fn pinned_capture_never_becomes_a_threat() {
    let b = p("4k3/Q3r3/8/8/8/8/8/4R1K1 b - - 0 1");
    let s = mind_semantic::snapshot(&b);
    assert!(!list(&s["captures"]).iter().any(|v| v["uci"] == "e7a7"));
    assert!(!chess::legal(&b).contains(&"e7a7".to_owned()));
}
#[test]
fn defended_capture_is_not_free() {
    let b = p("6k1/8/4p3/3p4/2P5/8/8/6K1 w - - 0 1");
    assert_eq!(
        mind_semantic::exchange(&b, chess::mv(&b, "c4d5").unwrap(), 5),
        0
    );
}
#[test]
fn en_passant_counts_the_removed_pawn() {
    let b = p("6k1/8/8/3pP3/8/8/8/6K1 w - d6 0 1");
    assert_eq!(
        mind_semantic::exchange(&b, chess::mv(&b, "e5d6").unwrap(), 5),
        100
    );
}
#[test]
fn promotion_has_real_piece_and_square() {
    let fs = facts("6k1/4P3/8/8/8/8/8/6K1 w - - 0 1", "e7e8q");
    let f = fs.iter().find(|v| v["concept"] == "promotion").unwrap();
    assert!(string(f, "text").contains("dama em e8"));
}
#[test]
fn geometric_fork_is_qualified() {
    let fs = facts("4k3/8/8/1q3r2/8/8/2N5/6K1 w - - 0 1", "c2d4");
    let f = fs.iter().find(|v| v["concept"] == "double_attack").unwrap();
    assert_eq!(f["kind"], "geometric");
    assert!(string(f, "text").contains("cálculo"));
}
#[test]
fn no_automatic_brilliance_for_a_sacrifice() {
    let e = json!({"cp":0,"depth":15});
    let c = mind_classification::classify(&e, &e, true, false, 20);
    assert_ne!(c["key"], "brilliant");
}
#[test]
fn saturation_is_contextual() {
    let e = |n| json!({"cp":n,"depth":15});
    assert!(
        mind_classification::classify(&e(50), &e(-50), true, false, 20)["expected_loss"]
            .as_f64()
            .unwrap()
            > mind_classification::classify(&e(1500), &e(1400), true, false, 20)["expected_loss"]
                .as_f64()
                .unwrap()
    );
}
#[test]
fn mate_has_precedence_over_wdl() {
    let e = json!({"mate":-2,"wdl":[1000,0,0]});
    assert_eq!(mind_classification::expected(&e, true), 0.);
    assert_eq!(mind_classification::expected(&e, false), 1.);
}
#[test]
fn matching_initial_pv_cannot_hide_a_discovered_mate() {
    let a = json!({"cp":0,"depth":10});
    let b = json!({"mate":-3,"depth":18});
    assert_eq!(
        mind_classification::classify(&a, &b, true, true, 3)["key"],
        "blunder"
    );
}
#[test]
fn black_mate_and_checkmate_have_correct_perspective() {
    let a = json!({"mate":-1,"depth":18});
    let b = json!({"terminal":true,"winner":false});
    assert_eq!(
        mind_classification::classify(&a, &b, false, true, 3)["key"],
        "best"
    );
    assert_eq!(
        mind_classification::classify(&json!({"cp":0}), &a, true, false, 3)["key"],
        "blunder"
    );
}
#[test]
fn phases_use_material_and_development() {
    assert_eq!(
        mind_semantic::phase(&shakmaty::Chess::default()),
        "Abertura"
    );
    assert_eq!(
        mind_semantic::phase(&p("6k1/8/8/8/8/8/6P1/6K1 w - - 0 1")),
        "Final"
    );
}
#[test]
fn personalities_only_select_real_evidence() {
    let e = json!({"classification":{"key":"blunder","depth":15,"confidence":"moderate"},"after":{"best_san":"Qh4#"},"facts":[{"concept":"center","text":"A peça controla e4.","squares":["e4"]},{"concept":"mate_threat","text":"A resposta Qh4# dá mate.","squares":["d8","h4"]}]});
    let mut texts = std::collections::HashSet::new();
    for c in list(&mind_coaches::catalogue()) {
        let x = mind_coaches::explain(&e, c, "intermediate");
        texts.insert(x["text"].to_string());
        assert!(list(&x["evidence_ids"])
            .iter()
            .all(|i| i.as_u64().unwrap() < 2));
    }
    assert!(texts.len() >= 10);
}
