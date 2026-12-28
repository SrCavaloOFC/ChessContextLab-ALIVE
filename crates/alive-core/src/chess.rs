use super::*;
use ccl_core::engine::Eval;
use shakmaty::{san::SanPlus, uci::UciMove, Chess, Color, Move, Position, Role, Square};
use std::sync::atomic::AtomicBool;
pub const INITIAL: &str = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
pub fn board(fen: &str, c960: bool) -> Result<Chess> {
    ccl_core::game::board(fen, c960)
}
pub fn fen(p: &Chess) -> String {
    ccl_core::game::fen(p)
}
pub fn shredder_fen(p: &Chess) -> String {
    let text = fen(p);
    let mut fields = text
        .split_whitespace()
        .map(str::to_owned)
        .collect::<Vec<_>>();
    let rights = p.to_setup(shakmaty::EnPassantMode::Legal).castling_rights;
    let mut value = String::new();
    for color in [Color::White, Color::Black] {
        for square in (rights & color.backrank()).into_iter().rev() {
            let file = (b'a' + square.file() as u8) as char;
            value.push(if color.is_white() {
                file.to_ascii_uppercase()
            } else {
                file
            });
        }
    }
    fields[2] = if value.is_empty() { "-".into() } else { value };
    fields.join(" ")
}
pub fn color(c: Color) -> &'static str {
    if c == Color::White {
        "white"
    } else {
        "black"
    }
}
pub fn legal(p: &Chess) -> Vec<String> {
    p.legal_moves()
        .into_iter()
        .map(|m| UciMove::from_move(m, p.castles().mode()).to_string())
        .collect()
}
pub fn mv(p: &Chess, text: &str) -> Result<Move> {
    text.parse::<UciMove>()
        .map_err(error)?
        .to_move(p)
        .map_err(|_| "Lance ilegal.".into())
}
pub fn notation(p: &Chess, text: &str) -> Result<String> {
    let m = if let Ok(m) = mv(p, text) {
        m
    } else {
        text.parse::<SanPlus>()
            .map_err(error)?
            .san
            .to_move(p)
            .map_err(error)?
    };
    Ok(UciMove::from_move(m, p.castles().mode()).to_string())
}
pub fn check(p: &Chess) -> Value {
    if p.is_check() {
        json!(p.board().king_of(p.turn()).unwrap().to_string())
    } else {
        Value::Null
    }
}
pub fn move_line(initial: &str, moves: &[String], c960: bool) -> Result<(Chess, Vec<Value>)> {
    let mut p = board(initial, c960)?;
    let mut history = vec![];
    for u in moves {
        if p.is_game_over() {
            return Err("A linha excede o fim da partida.".into());
        }
        let m = mv(&p, u)?;
        let san = SanPlus::from_move(p.clone(), m).to_string();
        p.play_unchecked(m);
        history.push(json!({"uci":u,"san":san,"fen":fen(&p),"check":check(&p)}));
    }
    Ok((p, history))
}
pub fn replay(g: &Value) -> Result<Chess> {
    let moves = list(&g["history"])
        .iter()
        .map(|m| string(m, "uci").to_owned())
        .collect::<Vec<_>>();
    Ok(move_line(
        g["source"]["initial"].as_str().unwrap_or(INITIAL),
        &moves,
        flag(g, "chess960"),
    )?
    .0)
}
pub fn material(p: &Chess, side: Color) -> i64 {
    let b = p.board();
    [
        (Role::Pawn, 1),
        (Role::Knight, 3),
        (Role::Bishop, 3),
        (Role::Rook, 5),
        (Role::Queen, 9),
    ]
    .iter()
    .map(|(r, v)| {
        *v * ((b.by_role(*r) & b.by_color(side)).count() as i64
            - (b.by_role(*r) & b.by_color(!side)).count() as i64)
    })
    .sum()
}
pub fn outcome(p: &Chess, g: Option<&Value>) -> Option<(&'static str, &'static str)> {
    if p.is_checkmate() {
        return Some(if p.turn() == Color::White {
            ("0-1", "Xeque-mate · Negras venceram")
        } else {
            ("1-0", "Xeque-mate · Brancas venceram")
        });
    }
    if p.is_stalemate() {
        return Some(("1/2-1/2", "Empate · rei afogado"));
    }
    if p.is_insufficient_material() {
        return Some(("1/2-1/2", "Empate · material insuficiente"));
    }
    if p.halfmoves() >= 100 {
        return Some(("1/2-1/2", "Empate · regra dos 50 lances"));
    }
    if let Some(g) = g {
        let now = fen(p);
        let key = now.split_whitespace().take(4).collect::<Vec<_>>();
        let count = std::iter::once(g["source"]["initial"].as_str().unwrap_or(INITIAL))
            .chain(list(&g["history"]).iter().filter_map(|m| m["fen"].as_str()))
            .filter(|f| f.split_whitespace().take(4).eq(key.iter().copied()))
            .count();
        if count >= 3 {
            return Some(("1/2-1/2", "Empate · repetição tripla"));
        }
    }
    None
}
pub fn variation_san(p: &Chess, moves: &[String]) -> Result<String> {
    let mut p = p.clone();
    let mut out = vec![];
    for (i, u) in moves.iter().enumerate() {
        let m = mv(&p, u)?;
        let num = p.fullmoves().get();
        let san = SanPlus::from_move(p.clone(), m);
        if p.turn() == Color::White {
            out.push(format!("{num}. {san}"));
        } else if i == 0 {
            out.push(format!("{num}...{san}"));
        } else {
            out.push(san.to_string());
        }
        p.play_unchecked(m);
    }
    Ok(out.join(" "))
}
pub fn export_pgn(
    initial: &str,
    moves: &[String],
    tags: &Value,
    result: &str,
    c960: bool,
) -> Result<String> {
    let p = board(initial, c960)?;
    let mut out = String::new();
    for (key, default) in [
        ("Event", "?"),
        ("Site", "?"),
        ("Date", "????.??.??"),
        ("Round", "?"),
        ("White", "?"),
        ("Black", "?"),
    ] {
        let v = tags[key]
            .as_str()
            .unwrap_or(default)
            .replace(['\n', '\r'], " ")
            .replace('"', "'");
        out.push_str(&format!("[{key} \"{v}\"]\n"));
    }
    out.push_str(&format!("[Result \"{result}\"]\n"));
    if initial != INITIAL {
        out.push_str(&format!("[FEN \"{initial}\"]\n[SetUp \"1\"]\n"));
    }
    if c960 {
        out.push_str("[Variant \"Chess960\"]\n");
    }
    out.push_str(&format!("\n{} {result}", variation_san(&p, moves)?));
    Ok(out)
}
pub fn eval_text(cp: Option<i32>, mate: Option<i32>) -> String {
    if let Some(cp) = cp {
        format!("{:+.2}", cp as f64 / 100.).replace('.', ",")
    } else if let Some(mate) = mate {
        format!("M{mate:+}")
    } else {
        "—".into()
    }
}
pub fn variation(p: &Chess, e: &Eval, side: Color) -> Value {
    let sign = if side == Color::White { 1 } else { -1 };
    let cp = e.cp.map(|n| n * sign);
    let mate = e.mate.map(|n| n * sign);
    json!({"moves":e.pv,"san":variation_san(p,&e.pv).unwrap_or_default(),"depth":e.depth,"cp":cp,"mate":mate,"text":eval_text(cp,mate),"tbhits":e.table_hits})
}
pub fn evaluation(p: &Chess, lines: &[Eval], side: Color) -> Result<Value> {
    let baseline = material(p, side);
    if let Some((result, _)) = outcome(p, None) {
        let mate = if result == "1/2-1/2" {
            None
        } else {
            Some(if (result == "1-0") == side.is_white() {
                1
            } else {
                -1
            })
        };
        return Ok(
            json!({"balance":baseline,"cp":if mate.is_none(){Some(0)}else{None},"mate":mate,"text":if mate==Some(1){"Mate a favor"}else if mate==Some(-1){"Mate contra"}else{"½–½"}}),
        );
    }
    let best = lines.first().ok_or("Avaliação indisponível.")?;
    let mut q = p.clone();
    let mut balances = vec![];
    for u in &best.pv {
        q.play_unchecked(mv(&q, u)?);
        balances.push(material(&q, side) - baseline);
    }
    let mut result = variation(p, best, side);
    let gain = if balances.len() > 1 {
        balances[balances.len() - 2..]
            .iter()
            .min()
            .copied()
            .unwrap_or(0)
    } else {
        0
    };
    merge(
        &mut result,
        &json!({"balance":baseline,"alternatives":lines.iter().map(|e|variation(p,e,side)).collect::<Vec<_>>(),"best":best.san.first(),"uci":best.pv.first(),"line":variation_san(p,&best.pv)?,"gain":gain}),
    );
    Ok(result)
}
impl Alive {
    pub fn lines(
        &mut self,
        p: &Chess,
        history: &[String],
        initial: &str,
        count: usize,
        ms: Option<u64>,
        depth: Option<u32>,
        skill: u8,
        review: bool,
    ) -> Result<Vec<Eval>> {
        let time = ms.unwrap_or(integer(&self.settings, "search_ms", 1200) as u64);
        let depth = depth.unwrap_or(integer(&self.settings, "depth", 14) as u32);
        let threads = integer(&self.settings, "threads", 2) as u32;
        let hash = integer(&self.settings, "hash", 128) as u32;
        let prefs = self.prefs()?;
        let e = self.engine(review)?;
        e.configure(
            if review { threads.min(4) } else { threads },
            if review { hash.min(512) } else { hash },
            &endtables::engine_path(string(&prefs, "syzygy")),
        )?;
        e.analyse_lines(
            p,
            initial,
            history,
            time,
            depth,
            skill,
            count,
            &AtomicBool::new(false),
        )
    }
    pub fn bot_move(
        &mut self,
        p: &Chess,
        bot: Option<usize>,
        history: &[String],
        initial: &str,
        remaining: Option<f64>,
    ) -> Result<String> {
        let settings = self.settings.clone();
        let prefs = self.prefs()?;
        let engine = self.engine(false)?;
        bot_reply(
            engine, &settings, &prefs, p, bot, history, initial, remaining,
        )
    }
    pub fn inspect(&mut self, d: &Value) -> Result<Value> {
        self.no_game()?;
        let initial = if string(d, "fen").is_empty() {
            INITIAL.to_owned()
        } else {
            string(d, "fen").to_owned()
        };
        let mut initial = initial;
        let mut moves = if d["moves"].is_null() {
            vec![]
        } else {
            texts(&d["moves"])?
        };
        if let Some(pgn) = d["pgn"].as_str() {
            let game = ccl_core::pgn::import(pgn)?;
            if game.chess960 {
                return Err("PGN inválido ou sem lances.".into());
            }
            initial = game.initial;
            moves = game.moves;
        }
        let (p, history) = move_line(&initial, &moves, false)?;
        let result = outcome(&p, None).map(|v| v.0).unwrap_or("*");
        let mut out = json!({"initial":initial,"history":history,"legal":if result=="*"{legal(&p)}else{vec![]},"side":color(p.turn()),"fen":fen(&p),"result":result,"check":check(&p)});
        if flag(d, "export") {
            out["pgn"] = json!(export_pgn(&initial, &moves, &json!({}), result, false)?);
        }
        if flag(d, "search") && result == "*" {
            let count = integer(&self.settings, "multipv", 2) as usize;
            let lines = self.lines(&p, &moves, &initial, count, None, None, 20, true)?;
            out["lines"] = json!(lines
                .iter()
                .map(|e| variation(&p, e, Color::White))
                .collect::<Vec<_>>());
            out["table"] = json!(endtables::probe(&p, string(&self.prefs()?, "syzygy")));
        }
        Ok(out)
    }
}
fn style(p: &Chess, m: Move, kind: &str, history: &[String]) -> f64 {
    let us = p.turn();
    let src = m.from().unwrap_or(m.to());
    let dst = m.to();
    let role = m.role();
    let flag = |b: bool| if b { 1.0 } else { 0.0 };
    let capture = flag(m.is_capture());
    let castle = flag(m.is_castle());
    let dev = flag(
        matches!(role, Role::Knight | Role::Bishop)
            && matches!(src.rank(), shakmaty::Rank::First | shakmaty::Rank::Eighth),
    );
    let forward =
        (dst.rank() as i32 - src.rank() as i32) as f64 * if us.is_white() { 1. } else { -1. };
    let central = 4.
        - [Square::D4, Square::E4, Square::D5, Square::E5]
            .iter()
            .map(|s| dst.distance(*s))
            .min()
            .unwrap_or(0) as f64;
    let recapture = flag(
        history
            .last()
            .is_some_and(|u| u.get(2..4) == Some(dst.to_string().as_str())),
    );
    let mut q = p.clone();
    q.play_unchecked(m);
    let b = q.board();
    let covered = flag(b.attacks_to(dst, us, b.occupied()).any());
    let risk = flag(role != Role::King && b.attacks_to(dst, !us, b.occupied()).any());
    let check = flag(q.is_check());
    let king = b.king_of(!us).unwrap_or(Square::E8);
    let attack = shakmaty::attacks::king_attacks(king)
        .into_iter()
        .filter(|sq| b.attacks_to(*sq, us, b.occupied()).any())
        .count() as f64;
    match kind {
        "attack" => forward * 0.6 + check * 2. + capture,
        "guard" => 3. * castle + covered - risk,
        "center" => central + covered,
        "tactic" => 2. * capture + 2. * check + flag(m.is_promotion()),
        "wild" => random(500) as f64 / 100. - 2. - central * 0.45,
        "end" => {
            2. * capture
                + 3. * flag(role == Role::King && b.occupied().count() < 14)
                + flag(role == Role::Pawn)
        }
        "king" => 2. * check + attack - dst.distance(king) as f64 * 0.35,
        "offer" => {
            risk * (1. + flag(matches!(role, Role::Bishop | Role::Rook | Role::Queen)))
                + check
                + attack * 0.25
        }
        "develop" => 3. * dev + 3. * castle,
        "counter" => 3. * recapture + check + capture,
        "care" => covered - 2. * risk + castle + capture,
        _ => 0.4 * central + covered + dev + castle - risk,
    }
}

pub fn bot_reply(
    engine: &mut Engine,
    settings: &Value,
    prefs: &Value,
    p: &Chess,
    bot: Option<usize>,
    history: &[String],
    initial: &str,
    remaining: Option<f64>,
) -> Result<String> {
    bot_reply_cancellable(engine,settings,prefs,p,bot,history,initial,remaining,&AtomicBool::new(false))
}

pub fn bot_reply_cancellable(
    engine: &mut Engine, settings: &Value, prefs: &Value, p: &Chess,
    bot: Option<usize>, history: &[String], initial: &str, remaining: Option<f64>,
    cancel: &AtomicBool,
) -> Result<String> {
    engine.configure(
        integer(settings, "threads", 2) as u32,
        integer(settings, "hash", 128) as u32,
        &endtables::engine_path(string(prefs, "syzygy")),
    )?;
    let time = integer(settings, "search_ms", 1200) as u64;
    let depth = integer(settings, "depth", 14) as u32;
    let budget = |ms: u64| {
        remaining
            .map(|r| ms.min(((r / 12.) * 1000.).max(10.) as u64))
            .unwrap_or(ms)
    };
    if let Some(i) = bot.filter(|i| *i < 31) {
        let b = &catalog()["bots"][i];
        let level =
            (integer(b, "group", 0) + integer(settings, "bot_offset", 0)).clamp(0, 6) as usize;
        let n = [10, 8, 6, 5, 4, 3, 3][level];
        let lines = engine.analyse_lines(
            p,
            initial,
            history,
            budget(time.min([140, 190, 270, 390, 630, 950, 1400][level])),
            depth.min([3, 5, 7, 10, 13, 16, 22][level]),
            20,
            n,
            cancel,
        )?;
        let score = |e: &Eval| {
            let sign = if p.turn().is_white() { 1 } else { -1 };
            e.cp.map(|v| v * sign)
                .unwrap_or_else(|| 10000 * (e.mate.unwrap_or(0) * sign).signum())
        };
        let best = lines.iter().map(score).max().ok_or("Sem lance")?;
        let mut options = vec![];
        for e in &lines {
            if let Some(u) = e.pv.first() {
                let m = mv(p, u)?;
                let cp = score(e);
                let loss = if best > 9000 && cp < 9000 && level < 4 {
                    220 + (-cp).max(0)
                } else {
                    best - cp
                };
                if loss < [900, 610, 410, 210, 115, 62, 29][level] {
                    let temp = [235., 140., 84., 43., 24., 13., 6.][level]
                        * (1.08 - (integer(b, "rating", 0) % 100) as f64 / 500.);
                    let weight = (-(loss as f64) / temp
                        + 0.68 * style(p, m, string(b, "kind"), history))
                    .max(-150.)
                    .exp();
                    options.push((u.clone(), weight));
                }
            }
        }
        let sum = options.iter().map(|(_, w)| w).sum::<f64>();
        let mut lottery = random(1_000_000) as f64 / 1_000_000. * sum;
        for (u, w) in options {
            lottery -= w;
            if lottery <= 0. {
                return Ok(u);
            }
        }
        return lines
            .first()
            .and_then(|e| e.pv.first())
            .cloned()
            .ok_or("Sem lance".into());
    }
    let skill = if bot == Some(31) {
        20
    } else {
        integer(settings, "skill", 10) as u8
    };
    engine.analyse_lines(
        p,
        initial,
        history,
        budget(time),
        depth,
        skill,
        1,
        cancel,
    )?;
    Ok(engine.last_best.clone())
}
