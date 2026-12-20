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
    let stale_cp=json!({"mate":-2,"cp":-9999,"wdl":[1000,0,0],"depth":18});
    assert!(mind_classification::classify(&json!({"cp":0,"depth":18}),&stale_cp,true,false,20)["cp_loss"].is_null());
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

#[test]
fn extended_motifs_have_concrete_board_or_legal_sequence_witnesses() {
    let cases: Value =
        serde_json::from_str(include_str!("../../../tests/mind-patterns.json")).unwrap();
    for case in list(&cases) {
        let board = p(string(case, "fen"));
        let moves = texts(&case["moves"]).unwrap();
        let values = if flag(case, "sequence") {
            mind_patterns::sequence(&board, &moves)
        } else {
            let m = chess::mv(&board, &moves[0]).unwrap();
            let mut after = board.clone();
            after.play_unchecked(m);
            if flag(case, "strategy") {
                mind_strategy::facts(&board, m, &after)
            } else {
                mind_patterns::facts(&board, m, &after)
            }
        };
        let found = values.iter().find(|v| v["concept"] == case["concept"]);
        assert!(
            found.is_some(),
            "Missing {} in {:?}",
            case["concept"],
            values
        );
        let fact = found.unwrap();
        assert!(fact["proof"].is_object());
        if flag(case, "sequence") {
            assert_eq!(fact["proof"]["forced"], false);
        }
    }
}

#[test]
fn pawn_challenge_prevents_outpost_claim() {
    let fs = facts("6k1/p6p/2p5/8/4P3/2N5/8/6K1 w - - 0 1", "c3d5");
    assert!(!fs.iter().any(|f| f["concept"] == "outpost"));
}

#[test]
fn strategic_planning_uses_legal_witnesses_and_declared_counterfactuals(){
    let cases:Value=serde_json::from_str(include_str!("../../../tests/mind-strategy.json")).unwrap();let mut observations=vec![];
    for case in list(&cases){
        let board=p(string(case,"fen"));let m=chess::mv(&board,string(case,"move")).unwrap();let mut after=board.clone();after.play_unchecked(m);
        let facts=mind_strategy::facts(&board,m,&after);let found=facts.iter().find(|f|f["concept"]==case["concept"]);
        assert_eq!(found.is_none(),flag(case,"absent"),"{}: {:?}",case["id"],facts);
        if let Some(fact)=found{
            assert!(fact["proof"].is_object());
            if fact["proof"]["type"]=="legal_variation"{assert_eq!(fact["proof"]["forced"],false);let mut witness=board.clone();for uci in texts(&fact["proof"]["moves"]).unwrap(){let movement=chess::mv(&witness,&uci).unwrap();witness.play_unchecked(movement);}}
            if fact["concept"]=="prophylaxis"{assert_eq!(fact["proof"]["pass_is_legal_move"],false);assert_eq!(fact["proof"]["player_intention_inferred"],false);assert_eq!(fact["proof"]["long_term_safety_proven"],false);assert!(!list(&fact["proof"]["mate_moves_before"]).is_empty());}
        }
        observations.push(json!({"case":case,"after_fen":chess::fen(&after),"fact":found}));
    }
    if let Some(path)=std::env::var_os("CCL_STRATEGY_REPORT"){std::fs::write(path,serde_json::to_vec_pretty(&json!({"status":"passed","observations":observations})).unwrap()).unwrap();}
}

#[test]
fn contextual_report_preserves_denominators_mate_limits_and_real_results(){
    let entry=|ply,color,phase,loss,cp:Value|json!({"ply":ply,"san":"test","mover":color,"phase":phase,"classification":{"key":if loss>=0.11{"mistake"}else{"best"},"expected_loss":loss,"cp_loss":cp,"depth":16},"before":{"cp":600},"after":{"cp":600},"position_before":{"check":false,"legal":["one","two"],"captures":[]},"facts":[]});
    let mut a=entry(1,"white","Abertura",0.,json!(0));a["opening"]=json!({"name":"Test source"});a["facts"]=json!([{"concept":"center"},{"concept":"center"}]);
    let mut b=entry(2,"black","Final",0.2,Value::Null);b["position_before"]["check"]=json!(true);b["before"]=json!({"mate":-2});b["after"]=json!({"mate":-1});b["facts"]=json!([{"concept":"tablebase","kind":"tablebase"}]);
    let partial=mind_report::build(&[a.clone(),b.clone()],&json!({"history":[1,2,3],"result":"*"}),false);
    assert_eq!(partial["coverage"],2);assert_eq!(partial["total"],3);assert_eq!(partial["complete"],false);
    assert_eq!(partial["phases"][0]["sides"]["black"]["moves"],0);assert_eq!(partial["phases"][0]["sides"]["black"]["accuracy"],Value::Null);
    assert_eq!(partial["phases"][1]["observed"]["cp_loss_samples"],0);assert_eq!(partial["phases"][1]["observed"]["mean_cp_loss"],Value::Null);
    assert_eq!(partial["defense"]["in_check_moves"],1);assert_eq!(partial["defense"]["small_search_loss"],0);
    assert_eq!(partial["opportunities"]["candidates"],1);assert_eq!(partial["opportunities"]["missed_search_value"],1);
    assert_eq!(partial["endgame"]["exact_positions"][0]["ply"],2);
    assert!(list(&partial["themes"]).iter().any(|theme|theme["concept"]=="center"&&theme["moves"]==1));
    assert!(list(&partial["conversion"]).iter().all(|v|v["converted"].is_null()));
    let finished=mind_report::build(&[a,b],&json!({"history":[1,2],"result":"0-1"}),true);
    assert_eq!(finished["conversion"][0]["converted"],false);assert_eq!(finished["conversion"][1]["converted"],true);
    assert_eq!(finished["methodology"]["causal"],false);assert_eq!(finished["methodology"]["human_elo_estimated"],false);
}

#[test]
fn consequences_distinguish_geometric_defense_loss_from_material_loss(){
    let board=p("6k1/8/8/8/8/8/8/2QR2K1 w - - 0 1");let m=chess::mv(&board,"d1d2").unwrap();let mut after=board.clone();after.play_unchecked(m);
    let score=json!({"cp":500,"best":"d1d2","best_san":"Rd2","depth":16,"lines":[]});
    let reply=json!({"cp":500,"best":"g8h8","best_san":"Kh8","depth":16,"lines":[]});
    let evidence=mind::evidence(&board,&after,&json!({"uci":"d1d2"}),&score,&reply,1,"refined",false).unwrap();
    let reduced=list(&evidence["consequences"]["defense_reductions"]).iter().find(|v|v["square"]=="c1").unwrap();
    assert_eq!(reduced["before"],1);assert_eq!(reduced["after"],0);assert_eq!(reduced["material_loss_proven"],false);
    assert_eq!(evidence["position_after"]["pieces"]["c1"]["piece"],"Q");assert_eq!(evidence["consequences"]["intention_inferred"],false);
}

#[test]
fn invalid_variation_cannot_support_a_tactical_story() {
    let board = p("6k1/4q3/8/8/8/3B4/8/6KR w - - 0 1");
    assert!(
        mind_patterns::sequence(&board, &["h1h7".into(), "e7e9".into(), "d3h7".into()]).is_empty()
    );
}

#[test]
fn ordinary_pawn_exchange_is_not_automatically_attraction() {
    let board = p("6k1/8/4p3/3p4/2P5/8/8/6K1 w - - 0 1");
    assert!(
        mind_patterns::sequence(&board, &["c4d5".into(), "e6d5".into(), "g1f1".into()]).is_empty()
    );
}

#[test]
fn back_rank_check_with_an_escape_is_not_called_mate() {
    let fs = facts("7k/8/7p/8/8/8/8/K3R3 w - - 0 1", "e1e8");
    assert!(!fs.iter().any(|f| f["concept"] == "back_rank_mate"));
}

#[test]
fn custom_teaching_controls_change_teaching_without_changing_evidence() {
    let e = json!({"ply":1,"uci":"e2e4","san":"e4","classification":{"key":"good","expected_loss":0.01},"facts":[{"concept":"space","kind":"heuristic","text":"Hipótese de espaço."},{"concept":"development","kind":"fact","text":"Mudança confirmada."}],"after":{"lines":[{"san":["e5","Nf3"],"moves":["e7e5","g1f3"]}]}});
    let original = e.clone();
    let c = json!({"id":"custom-test","base":"sofia","focus":["space"],"rigor":5,"question_frequency":0,"variants":false,"details":"beginner"});
    let x = mind_coaches::explain(&e, &c, "auto");
    assert_eq!(x["evidence_ids"], json!([1]));
    assert_eq!(x["method"], "sofia");
    assert_eq!(x["level"], "beginner");
    assert!(x["variant"].is_null());
    assert!(x["exercise"].is_null());
    assert_eq!(x["question"], "");
    assert_eq!(e, original);
}

#[test]
fn automatic_coach_selection_and_verified_questions_use_actual_position() {
    let board = p("6k1/8/8/8/8/8/4P3/6K1 w - - 0 1");
    let e = json!({"ply":1,"phase":"Final","uci":"g1f1","position_after":mind_semantic::snapshot(&board),"facts":[],"classification":{"key":"good"}});
    let mut coach = mind_coaches::automatic(&e, &mind_coaches::catalogue());
    assert_eq!(coach["id"], "leonard");
    coach["question_frequency"] = json!(100);
    let x = mind_coaches::explain(&e, &coach, "beginner");
    assert_eq!(x["exercise"]["kind"], "number");
    assert_eq!(x["exercise"]["answer"], 1);
    let guarded = json!({"facts":[{"concept":"mate_threat"}],"classification":{"key":"blunder"}});
    assert_eq!(
        mind_coaches::automatic(&guarded, &mind_coaches::catalogue())["id"],
        "akira"
    );
}

fn learning_observation(number: i64, bot: i64, loss: f64) -> Value {
    let g = json!({"id":format!("synthetic-test-{number}"),"stamp":number,"local":false,"side":true,"mode":"bot","bot":bot,"clock":{"base":60,"inc":0},"history":[],"setup":{"level":1200},"result":"1-0"});
    let es=(1..=10).map(|ply|json!({"ply":ply,"san":"e4","mover":"white","phase":"Meio-jogo","before":{"cp":0},"facts":[{"concept":"pin"}],"classification":{"depth":14,"key":if loss>=0.11{"mistake"}else{"good"},"expected_loss":loss}})).collect::<Vec<_>>();
    mind_learning::observe(
        &g,
        &json!({"entries":es,"settings":{"depth":14,"search_ms":350}}),
    )
}

#[test]
fn learning_compares_real_denominators_within_matching_cohorts() {
    let data = (0..12)
        .map(|n| learning_observation(n, 0, if n < 6 { 0.2 } else { 0.02 }))
        .collect::<Vec<_>>();
    let report = mind_learning::longitudinal(&data);
    assert_eq!(report["attributed_games"], 12);
    assert_eq!(report["counts"]["moves"], 120);
    assert_eq!(report["counts"]["errors"], 60);
    assert_eq!(report["comparisons"][0]["comparable"], true);
    assert!(
        report["comparisons"][0]["mean_loss_change"]
            .as_f64()
            .unwrap()
            < -0.17
    );
    assert_eq!(report["comparisons"][0]["causal"], false);
    assert_eq!(report["motifs"][0]["error_games"], 6);
    assert_eq!(report["motifs"][0]["recurrent"], true);
}

#[test]
fn changing_opponents_does_not_create_a_claim_of_improvement() {
    let data = (0..12)
        .map(|n| learning_observation(n, if n < 6 { 0 } else { 1 }, if n < 6 { 0.2 } else { 0.02 }))
        .collect::<Vec<_>>();
    let report = mind_learning::longitudinal(&data);
    assert_eq!(report["has_comparable_cohort"], false);
    assert_eq!(report["insufficient_sample"], true);
    assert!(list(&report["comparisons"])
        .iter()
        .all(|v| v["mean_loss_change"].is_null()));
}

#[test]
fn assisted_and_imported_sessions_never_become_personal_performance() {
    let e = json!({"mover":"white","phase":"Final","classification":{"key":"blunder","expected_loss":0.8,"depth":16}});
    for g in [
        json!({"side":true,"local":true}),
        json!({"side":true,"assisted":true}),
        json!({"side":true,"mode":"education"}),
    ] {
        let r = mind_learning::longitudinal(&[mind_learning::observe(
            &g,
            &json!({"entries":[e.clone()]}),
        )]);
        assert_eq!(r["attributed_games"], 0);
        assert!(r["counts"]["error_rate"].is_null());
    }
    let r = mind_learning::longitudinal(&[learning_observation(1, 0, 0.2)]);
    assert_eq!(r["motifs"][0]["recurrent"], false);
}

#[test]
fn longitudinal_dates_accept_the_existing_iso_session_format() {
    let a = json!({"stamp":"2026-12-20T12:00:00Z"});
    let b = json!({"stamp":"2026-12-20T09:00:00-03:00"});
    assert!(mind_learning::played_stamp(&a).is_some());
    assert_eq!(
        mind_learning::played_stamp(&a),
        mind_learning::played_stamp(&b)
    );
    assert!(mind_learning::played_stamp(&json!({"stamp":"unknown"})).is_none());
    assert!(!mind_learning::eligible(&json!({"aids":1})));
}

#[test]
fn curriculum_schedule_has_unique_actions_real_sources_and_no_mastery_claim() {
    let sources = vec![json!({"game":"authored-test","ply":1,"concept":"pin","kind":"game"})];
    let days = mind_curriculum::schedule("unit", 1000., 30, 20, &sources, "pin");
    assert_eq!(days.len(), 30);
    let ids = days
        .iter()
        .flat_map(|d| list(&d["activities"]).iter().map(|s| string(s, "id")))
        .collect::<std::collections::HashSet<_>>();
    assert_eq!(ids.len(), 120);
    assert_eq!(days[1]["activities"][0]["type"], "retry");
    assert_eq!(days[2]["activities"][0]["type"], "blind");
    assert_eq!(days[0]["activities"][0]["source"]["game"], "authored-test");
    let without = mind_curriculum::schedule("fallback", 1000., 7, 10, &[], "observation");
    assert_eq!(without[0]["activities"][0]["type"], "academy");
    assert_ne!(
        without[0]["activities"][0]["source"]["lesson"],
        without[0]["activities"][1]["source"]["lesson"]
    );
}

#[test]
fn incomplete_legacy_mind_extension_is_backed_up_and_repaired() {
    let root = std::env::temp_dir().join(format!("ccl-mind-migration-{}", id()));
    std::fs::create_dir_all(root.join("backups")).unwrap();
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("PRAGMA user_version=5;").unwrap();
    db.execute_batch(include_str!("mind_schema.sql")).unwrap();
    db.execute(
        "INSERT INTO mind_custom_coaches VALUES('custom-preserved','{}')",
        [],
    )
    .unwrap();
    db.execute_batch("DROP TABLE mind_plans;").unwrap();
    mind::initialize(&db, &root).unwrap();
    assert_eq!(
        db.query_row("SELECT count(*) FROM mind_custom_coaches", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        1
    );
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        5
    );
    assert!(std::fs::read_dir(root.join("backups"))
        .unwrap()
        .next()
        .is_some());
    assert!(db.prepare("SELECT * FROM mind_plans").is_ok());
}

#[test]
fn offline_opening_names_recognize_transpositions_without_quality_claims() {
    let moves = |items: &[&str]| chess::move_line(chess::INITIAL, &items.iter().map(|u| u.to_string()).collect::<Vec<_>>(), false).unwrap().0;
    let sicilian = moves(&["e2e4", "c7c5"]);
    let name = mind_openings::recognize(&sicilian, false).unwrap();
    assert!(string(&name,"name").contains("Sicilian"));
    assert_eq!(name["quality_verdict"],false);
    assert_eq!(name["commit"],mind_openings::COMMIT);
    assert!(mind_openings::recognize(&sicilian,true).is_none());
    let a = moves(&["g1f3","d7d5","d2d4","g8f6"]);
    let b = moves(&["d2d4","d7d5","g1f3","g8f6"]);
    assert_eq!(mind_openings::recognize(&a,false).unwrap(),mind_openings::recognize(&b,false).unwrap());
    assert!(mind_openings::recognize(&p("6k1/8/8/8/8/8/8/6K1 w - - 0 1"),false).is_none());
}

fn special(fen: &str, u: &str, a: Value, b: Value) -> Vec<Value> {
    let p = p(fen); let m = chess::mv(&p,u).unwrap();
    let mut q = p.clone(); q.play_unchecked(m);
    let c = mind_classification::classify(&a,&b,p.turn().is_white(),true,p.legal_moves().len());
    mind_special::labels(&p,m,&q,&a,&b,&c)
}
#[test]
fn brilliant_sacrifice_requires_a_complete_legal_mating_tree() {
    let e = json!({"mate":2,"depth":18});
    let f = "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1";
    let labels = special(f,"d5g8",e.clone(),e.clone());
    let label = labels.iter().find(|v| v["key"]=="brilliant").unwrap();
    assert_eq!(label["proof"]["branches"],json!([{"reply":"f8g8","mate":"h6f7"}]));
    assert_eq!(label["proof"]["human_difficulty_measured"],false);
    let mut claimed = e.clone(); claimed["draw_claim_available"] = json!(true);
    assert!(!special(f,"d5g8",e.clone(),claimed).iter().any(|v|v["key"]=="brilliant"));
    assert!(!special("5r1k/6pp/8/3Q4/8/8/8/6K1 w - - 0 1","d5g8",e.clone(),e.clone()).iter().any(|v|v["key"]=="brilliant"));
    assert!(!special("5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 97 1","d5g8",e.clone(),e).iter().any(|v|v["key"]=="brilliant"));
}
#[test]
fn extraordinary_defense_is_only_a_verified_immediate_mate_distinction() {
    let e = json!({"cp":0,"depth":18});
    let labels = special("8/8/2r5/8/5k2/1q1K4/8/4R3 w - - 0 1","d3e2",e.clone(),e.clone());
    let defense = labels.iter().find(|v| v["key"]=="extraordinary_defense").unwrap();
    assert_eq!(list(&defense["proof"]["alternatives"]).len(),2);
    assert_eq!(defense["proof"]["forced_draw"],false);
    assert!(!special(chess::INITIAL,"e2e4",e.clone(),e).iter().any(|v| v["key"]=="extraordinary_defense"));
}
#[test]
fn special_search_labels_disclose_provisional_origin_and_stability_does_not_invent_depth() {
    let labels = special(chess::INITIAL,"e2e4",json!({"cp":800,"depth":10}),json!({"cp":0,"depth":10}));
    assert_eq!(labels[0]["key"],"wasted_win");
    assert_eq!(labels[0]["proof"]["forced"],false);
    assert_eq!(labels[0]["proof"]["confidence"],"preliminary");
    let e = json!({"before":{"cp":0,"best":"e2e4"},"classification":{"depth":10,"key":"best"}});
    let s = json!({"depth":10,"search_ms":100});
    assert_eq!(mind_special::stability(&e,&e,&s,&s)["stable_observation"],false);
    let mut deeper = e.clone(); deeper["classification"]["depth"]=json!(14);
    assert_eq!(mind_special::stability(&e,&deeper,&s,&json!({"depth":14,"search_ms":350}))["stable_observation"],true);
}
