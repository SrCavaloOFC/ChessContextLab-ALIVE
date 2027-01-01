//! A deliberately narrow, finite proof criterion, not a measure of human difficulty.
use super::*;
use shakmaty::{uci::UciMove, Chess, Color, Move, Position, Role};
use std::{
    collections::HashMap,
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};

pub const CRITERION: &str = "ccl-super-1";
const HORIZON: u8 = 5;
pub struct Limits {
    pub nodes: usize,
    pub milliseconds: u64,
}
struct Budget<'a> {
    limit: Limits,
    visited: usize,
    start: Instant,
    cancel: &'a AtomicBool,
}
impl Budget<'_> {
    fn tick(&mut self) -> std::result::Result<(), &'static str> {
        if self.cancel.load(Ordering::Relaxed) {
            return Err("cancelled");
        }
        self.visited += 1;
        if self.visited > self.limit.nodes
            || self.start.elapsed() >= Duration::from_millis(self.limit.milliseconds)
        {
            return Err("budget_exhausted");
        }
        Ok(())
    }
}
enum Outcome {
    Win(Value, u8),
    NoMate,
    Incomplete(&'static str),
}
fn key(p: &Chess) -> String {
    chess::fen(p)
        .split_whitespace()
        .take(4)
        .collect::<Vec<_>>()
        .join(" ")
}
fn uci(p: &Chess, m: Move) -> String {
    UciMove::from_move(m, p.castles().mode()).to_string()
}
fn material(p: &Chess, side: Color) -> i64 {
    p.board()
        .into_iter()
        .map(|(_, piece)| {
            super::mind_semantic::value(piece.role) * if piece.color == side { 1 } else { -1 }
        })
        .sum()
}
fn solve(
    p: &Chess,
    side: Color,
    left: u8,
    budget: &mut Budget<'_>,
    seen: &mut HashMap<String, usize>,
) -> Outcome {
    if let Err(reason) = budget.tick() {
        return Outcome::Incomplete(reason);
    }
    let position = key(p);
    let count = seen.get(&position).copied().unwrap_or(0) + 1;
    if count >= 3 || p.halfmoves() >= 100 {
        return Outcome::NoMate;
    }
    seen.insert(position.clone(), count);
    let result = solve_inner(p, side, left, budget, seen);
    if count == 1 {
        seen.remove(&position);
    } else {
        seen.insert(position, count - 1);
    }
    result
}
fn solve_inner(
    p: &Chess,
    side: Color,
    left: u8,
    budget: &mut Budget<'_>,
    seen: &mut HashMap<String, usize>,
) -> Outcome {
    if p.is_checkmate() {
        return if p.turn() != side {
            Outcome::Win(
                json!({"fen":chess::fen(p),"terminal":"mate","winner":chess::color(side)}),
                0,
            )
        } else {
            Outcome::NoMate
        };
    }
    if left == 0 || p.is_game_over() {
        return Outcome::NoMate;
    }
    let mut moves = p.legal_moves().into_iter().collect::<Vec<_>>();
    moves.sort_by_cached_key(|m| {
        let mut q = p.clone();
        q.play_unchecked(*m);
        (!q.is_check(), !m.is_capture(), uci(p, *m))
    });
    let mut incomplete = None;
    if p.turn() == side {
        let mut winning = Vec::new();
        for m in &moves {
            let mut q = p.clone();
            q.play_unchecked(*m);
            match solve(&q, side, left - 1, budget, seen) {
                Outcome::Win(tree, distance) => winning.push((*m, tree, distance)),
                Outcome::NoMate => {}
                Outcome::Incomplete(reason) => {
                    incomplete = Some(reason);
                    break;
                }
            }
        }
        if let Some(reason) = incomplete {
            return Outcome::Incomplete(reason);
        }
        if winning.is_empty() {
            return Outcome::NoMate;
        }
        winning.sort_by_key(|(m, _, n)| (*n, uci(p, *m)));
        let alternatives = winning
            .iter()
            .map(|(m, _, _)| uci(p, *m))
            .collect::<Vec<_>>();
        let (m, next, n) = winning.remove(0);
        Outcome::Win(
            json!({"fen":chess::fen(p),"turn":"attacker","legal_count":moves.len(),"winning_moves":alternatives,"move":uci(p,m),"san":shakmaty::san::SanPlus::from_move(p.clone(),m).to_string(),"next":next}),
            n + 1,
        )
    } else {
        let mut branches = Vec::new();
        let mut distance = 0;
        for m in &moves {
            let mut q = p.clone();
            q.play_unchecked(*m);
            match solve(&q, side, left - 1, budget, seen) {
                Outcome::NoMate => return Outcome::NoMate,
                Outcome::Incomplete(reason) => {
                    incomplete = Some(reason);
                    break;
                }
                Outcome::Win(tree, n) => {
                    distance = distance.max(n);
                    branches.push(json!({"move":uci(p,*m),"san":shakmaty::san::SanPlus::from_move(p.clone(),*m).to_string(),"next":tree}));
                }
            }
        }
        if let Some(reason) = incomplete {
            return Outcome::Incomplete(reason);
        }
        Outcome::Win(
            json!({"fen":chess::fen(p),"turn":"defender","legal_count":moves.len(),"branches":branches}),
            distance + 1,
        )
    }
}
fn counts(g: &Value, ply: usize) -> HashMap<String, usize> {
    let mut seen = HashMap::new();
    if let Ok(mut p) = chess::board(
        g["source"]["initial"].as_str().unwrap_or(chess::INITIAL),
        flag(g, "chess960"),
    ) {
        *seen.entry(key(&p)).or_insert(0) += 1;
        for r in list(&g["history"]).iter().take(ply.saturating_sub(1)) {
            let Ok(m) = chess::mv(&p, string(r, "uci")) else {
                break;
            };
            p.play_unchecked(m);
            *seen.entry(key(&p)).or_insert(0) += 1;
        }
    }
    seen
}
fn line(tree: &Value, moves: &mut Vec<String>) {
    if tree["turn"] == "attacker" {
        moves.push(string(tree, "move").to_owned());
        line(&tree["next"], moves);
    } else if let Some(branch) = list(&tree["branches"]).first() {
        moves.push(string(branch, "move").to_owned());
        line(&branch["next"], moves);
    }
}

/// A complete defensive strategy certificate within five plies. Root alternatives
/// are excluded at that horizon only; no claim about all longer wins is made.
pub fn detect(
    p: &Chess,
    m: Move,
    q: &Chess,
    a: &Value,
    b: &Value,
    c: &Value,
    stage: &str,
    g: &Value,
    ply: usize,
    limits: Limits,
    cancel: &AtomicBool,
) -> Value {
    let mut result = json!({"criterion":CRITERION,"status":"not_candidate","confirmed":false,"human_difficulty_measured":false});
    if p.is_game_over()
        || p.legal_moves().len() < 2
        || m.is_castle()
        || m.promotion().is_some()
        || matches!(m.role(), Role::King | Role::Pawn)
        || !q.is_check()
        || q.is_game_over()
    {
        return result;
    }
    let offer = super::mind_semantic::value(m.role());
    let taken = m.capture().map(super::mind_semantic::value).unwrap_or(0);
    let replies = q.legal_moves();
    let accepted = replies
        .iter()
        .filter(|r| {
            r.is_capture()
                && r.to() == m.to()
                && r.capture().map(super::mind_semantic::value).unwrap_or(0) > taken + 100
        })
        .copied()
        .collect::<Vec<_>>();
    if offer < 320 || accepted.is_empty() {
        return result;
    }
    result["status"] = json!("not_confirmed");
    result["candidate"] = json!(true);
    if stage != "refined" || integer(c, "depth", 0) < 14 {
        result["reason"] = json!("qualified_refinement_required");
        return result;
    }
    if ["inaccuracy", "mistake", "blunder", "forced"].contains(&string(c, "key"))
        || !flag(c, "same_best")
        || c["expected_loss"].as_f64().unwrap_or(1.) > 0.015
    {
        result["reason"] = json!("search_quality_not_supported");
        return result;
    }
    if flag(a, "draw_claim_available") || flag(b, "draw_claim_available") || p.halfmoves() > 94 {
        result["reason"] = json!("draw_claim_or_rule_horizon");
        return result;
    }
    let mut budget = Budget {
        limit: limits,
        visited: 0,
        start: Instant::now(),
        cancel,
    };
    let mut history = counts(g, ply);
    let tree = match solve(q, p.turn(), HORIZON - 1, &mut budget, &mut history) {
        Outcome::Win(tree, 4) => tree,
        Outcome::Win(_, _) => {
            result["reason"] = json!("shorter_pattern_not_super");
            return result;
        }
        Outcome::NoMate => {
            result["reason"] = json!("not_verified_against_every_defence");
            return result;
        }
        Outcome::Incomplete(reason) => {
            result["reason"] = json!(reason);
            result["visited_nodes"] = json!(budget.visited);
            return result;
        }
    };
    let baseline = material(p, p.turn());
    let mut acceptances = Vec::new();
    let mut second_offers = true;
    for reply in &accepted {
        let reply_uci = uci(q, *reply);
        let branch = list(&tree["branches"])
            .iter()
            .find(|v| v["move"] == reply_uci)
            .unwrap();
        let next = &branch["next"];
        let mut position = q.clone();
        position.play_unchecked(*reply);
        let loss = baseline - material(&position, p.turn());
        if loss < 200 || list(&next["winning_moves"]).len() != 1 {
            result["reason"] = json!("precise_delayed_compensation_not_proven");
            return result;
        }
        let Ok(continuation) = chess::mv(&position, string(next, "move")) else {
            result["reason"] = json!("invalid_certificate");
            return result;
        };
        position.play_unchecked(continuation);
        if position.is_checkmate() || baseline - material(&position, p.turn()) < 200 {
            result["reason"] = json!("immediate_compensation_not_super");
            return result;
        }
        let second = position.is_check()
            && !matches!(continuation.role(), Role::Pawn | Role::King)
            && !position.legal_moves().is_empty()
            && position.legal_moves().iter().all(|r| {
                r.is_capture()
                    && r.to() == continuation.to()
                    && r.capture().map(super::mind_semantic::value).unwrap_or(0)
                        > continuation
                            .capture()
                            .map(super::mind_semantic::value)
                            .unwrap_or(0)
                            + 100
            });
        second_offers &= second;
        acceptances.push(json!({"reply":reply_uci,"san":branch["san"],"material_loss_cp":loss,"precise_continuation":next["move"],"precise_continuation_san":next["san"],"winning_continuations_within_horizon":1,"material_still_offered":true,"second_offer":second}));
    }
    if replies.len() < 2 && !second_offers {
        result["reason"] = json!("additional_distinction_not_proven");
        return result;
    }
    let mut alternatives = Vec::new();
    for other in p.legal_moves().into_iter().filter(|other| *other != m) {
        let mut end = p.clone();
        end.play_unchecked(other);
        match solve(&end, p.turn(), HORIZON - 1, &mut budget, &mut history) {
            Outcome::Win(_, _) => {
                result["reason"] = json!("other_mate_within_same_horizon");
                return result;
            }
            Outcome::Incomplete(reason) => {
                result["reason"] = json!(reason);
                result["visited_nodes"] = json!(budget.visited);
                return result;
            }
            Outcome::NoMate => {
                alternatives.push(json!({"move":uci(p,other),"mate_within_horizon":false}))
            }
        }
    }
    let mut lines = Vec::new();
    for branch in list(&tree["branches"]) {
        let mut moves = vec![uci(p, m), string(branch, "move").to_owned()];
        line(&branch["next"], &mut moves);
        let mut position = p.clone();
        let mut san = Vec::new();
        let mut positions = vec![chess::fen(p)];
        for u in &moves {
            let mov = chess::mv(&position, u).unwrap();
            san.push(shakmaty::san::SanPlus::from_move(position.clone(), mov).to_string());
            position.play_unchecked(mov);
            positions.push(chess::fen(&position));
        }
        lines.push(json!({"reply":branch["move"],"accepted":accepted.iter().any(|r|uci(q,*r)==branch["move"]),"moves":moves,"san":san,"positions":positions}));
    }
    let proof = json!({"kind":"complete_defensive_strategy_tree","criterion":CRITERION,"horizon_plies":HORIZON,"attacker":chess::color(p.turn()),"offered":{"role":super::mind_semantic::name(m.role()),"from":m.from().map(|s|s.to_string()),"to":m.to().to_string(),"value_cp":offer,"captured_cp":taken},"acceptances":acceptances,"legal_defences":replies.len(),"refusals":replies.iter().filter(|r|!accepted.contains(r)).map(|r|uci(q,*r)).collect::<Vec<_>>(),"additional_evidence":if second_offers{"second_material_offer"}else{"multiple_verified_defences"},"root_alternatives":alternatives,"root_unique_within_horizon":true,"tree":tree,"lines":lines,"nodes":budget.visited,"node_limit":budget.limit.nodes,"elapsed_ms":budget.start.elapsed().as_millis(),"time_limit_ms":budget.limit.milliseconds,"engine_depth_before":a["depth"],"engine_depth_after":b["depth"],"repetition_context_checked":true,"independent_engine_confirmation":false,"longer_alternatives_excluded":false,"human_difficulty_measured":false});
    let defences=if replies.len()==1 {"A única resposta legal foi verificada".to_owned()}else{format!("Todas as {} respostas legais foram verificadas",replies.len())};
    json!({"criterion":CRITERION,"status":"confirmed","confirmed":true,"proof":proof,"text":format!("Sacrifício de {} em {}: a oferta aceita mantém perda material até a continuação precisa. {defences} numa estratégia de mate em até três lances. As outras alternativas não produzem mate neste horizonte; isso não exclui vitórias mais longas. Não mede dificuldade humana nem intenção.",super::mind_semantic::name(m.role()),m.to()),"human_difficulty_measured":false})
}

pub fn enrich(
    e: &mut Value,
    p: &Chess,
    q: &Chess,
    g: &Value,
    ply: usize,
    settings: &Value,
    cancel: &AtomicBool,
) {
    let Ok(m) = chess::mv(p, string(e, "uci")) else {
        return;
    };
    let milliseconds = (integer(settings, "search_ms", 350) as u64 / 2).clamp(30, 250);
    let nodes = if milliseconds >= 200 { 100000 } else { 50000 };
    let detected = detect(
        p,
        m,
        q,
        &e["before"],
        &e["after"],
        &e["classification"],
        string(e, "stage"),
        g,
        ply,
        Limits {
            nodes,
            milliseconds,
        },
        cancel,
    );
    if flag(&detected, "confirmed") {
        e["badges"].as_array_mut().unwrap().push(json!({"key":"super_brilliant","label":"Super brilhante !!!","text":detected["text"],"proof":detected["proof"],"criterion":CRITERION}));
    }
    e["super_analysis"] = detected;
}

#[cfg(test)]
mod tests {
    use super::*;
    const KNIGHT: &str = "4r1rk/2pb2pp/2pp1p2/p7/P1q1PN2/4PQR1/2P3PP/5RK1 w - - 0 31";
    const QUEEN: &str = "4rr1k/p4qpp/1p6/2pp4/6Q1/2P5/PP2RPPP/4R1K1 b - - 1 22";
    fn run(
        fen: &str,
        u: &str,
        stage: &str,
        depth: i64,
        nodes: usize,
        cancel: bool,
        bad: bool,
    ) -> Value {
        let p = chess::board(fen, false).unwrap();
        let m = chess::mv(&p, u).unwrap();
        let mut q = p.clone();
        q.play_unchecked(m);
        let sign = if p.turn().is_white() { 1 } else { -1 };
        let a = json!({"mate":3*sign,"depth":depth,"best":u});
        let b = if bad {
            json!({"cp":-600*sign,"depth":depth})
        } else {
            json!({"mate":2*sign,"depth":depth})
        };
        let c = super::super::mind_classification::classify(
            &a,
            &b,
            p.turn().is_white(),
            true,
            p.legal_moves().len(),
        );
        detect(
            &p,
            m,
            &q,
            &a,
            &b,
            &c,
            stage,
            &json!({"source":{"initial":fen},"history":[]}),
            1,
            Limits {
                nodes,
                milliseconds: 5000,
            },
            &AtomicBool::new(cancel),
        )
    }
    #[test]
    fn exceptional_knight_and_queen_offers_have_legal_complete_defence_certificates() {
        for (fen, u, evidence) in [
            (KNIGHT, "f4g6", "second_material_offer"),
            (QUEEN, "f7f2", "multiple_verified_defences"),
        ] {
            let result = run(fen, u, "refined", 18, 100000, false, false);
            assert_eq!(result["confirmed"], true, "{result}");
            let proof = &result["proof"];
            assert_eq!(proof["horizon_plies"], 5);
            assert_eq!(proof["additional_evidence"], evidence);
            assert_eq!(proof["human_difficulty_measured"], false);
            assert_eq!(proof["longer_alternatives_excluded"], false);
            let p = chess::board(fen, false).unwrap();
            assert_eq!(
                list(&proof["root_alternatives"]).len() + 1,
                p.legal_moves().len()
            );
            for line in list(&proof["lines"]) {
                let moves = texts(&line["moves"]).unwrap();
                let (end, history) = chess::move_line(fen, &moves, false).unwrap();
                assert!(end.is_checkmate());
                assert_eq!(end.turn(), !p.turn());
                assert_eq!(history.len(), moves.len());
                assert_eq!(line["positions"][0], fen);
            }
        }
        let result = run(QUEEN, "f7f2", "refined", 18, 100000, false, false);
        assert_eq!(result["proof"]["refusals"], json!(["g1h1"]));
        assert_eq!(result["proof"]["acceptances"][0]["reply"], "e2f2");
        assert_eq!(
            result["proof"]["acceptances"][0]["precise_continuation"],
            "e8e1"
        );
    }
    #[test]
    fn low_search_budget_cancellation_and_conflicting_quality_cannot_award_super() {
        for (stage, depth, nodes, cancel, bad, reason) in [
            (
                "quick",
                18,
                100000,
                false,
                false,
                "qualified_refinement_required",
            ),
            (
                "refined",
                10,
                100000,
                false,
                false,
                "qualified_refinement_required",
            ),
            ("refined", 18, 1, false, false, "budget_exhausted"),
            ("refined", 18, 100000, true, false, "cancelled"),
            (
                "refined",
                18,
                100000,
                false,
                true,
                "search_quality_not_supported",
            ),
        ] {
            let result = run(KNIGHT, "f4g6", stage, depth, nodes, cancel, bad);
            assert_eq!(result["confirmed"], false);
            assert_eq!(result["reason"], reason, "{result}");
        }
    }
    #[test]
    fn ordinary_moves_wrong_offers_short_brilliants_and_long_mates_are_not_super() {
        for (fen, u) in [
            (chess::INITIAL, "e2e4"),
            (
                "4r1rk/2pb2pp/2pp1p2/p7/P1q1PN2/4PQ2/2P3PP/5RK1 w - - 0 31",
                "f4g6",
            ),
            ("5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1", "d5g8"),
            ("8/4Rp1k/p5pp/3q4/6P1/P3Q2P/5P1K/3r4 b - - 0 41", "d1h1"),
            ("4k3/8/8/8/8/4q3/4Q3/4K3 w - - 0 1", "e2e3"),
        ] {
            let result = run(fen, u, "refined", 24, 100000, false, false);
            assert_eq!(result["confirmed"], false, "{fen} {result}");
        }
    }
}
