use serde::{Deserialize, Serialize};
use shakmaty::{
    fen::Fen, san::SanPlus, uci::UciMove, CastlingMode, Chess, Color, EnPassantMode, Position,
};
use std::time::{SystemTime, UNIX_EPOCH};
pub type Result<T> = std::result::Result<T, String>;
pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Clock {
    pub base: u64,
    pub increment: u64,
    pub remaining: [u64; 2],
    pub since: u64,
    history: Vec<[u64; 2]>,
}

impl Clock {
    fn elapsed(&self, now: u64) -> u64 {
        now.saturating_sub(self.since)
    }
    fn side(color: Color) -> usize {
        if color == Color::White {
            0
        } else {
            1
        }
    }
}
#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Game {
    pub id: String,
    pub revision: u64,
    pub created: u64,
    pub mode: String,
    pub white: String,
    pub black: String,
    pub side: String,
    pub skill: u8,
    pub initial: String,
    pub chess960: bool,
    pub moves: Vec<String>,
    pub sans: Vec<String>,
    pub fens: Vec<String>,
    pub result: String,
    pub finished: bool,
    #[serde(default)]
    pub clock: Option<Clock>,
    #[serde(default)]
    pub parent_game: Option<String>,
    #[serde(default)]
    pub fork_ply: Option<usize>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct View {
    #[serde(flatten)]
    pub game: Game,
    pub fen: String,
    pub legal: Vec<String>,
    pub turn: String,
    pub check: bool,
}
pub fn fen(p: &Chess) -> String {
    Fen::from_position(p, EnPassantMode::Legal).to_string()
}
pub fn board(initial: &str, c960: bool) -> Result<Chess> {
    initial
        .parse::<Fen>()
        .map_err(|e| e.to_string())?
        .into_position(if c960 {
            CastlingMode::Chess960
        } else {
            CastlingMode::Standard
        })
        .map_err(|e| format!("FEN inválida: {e}"))
}
impl Game {
    pub fn is_context_mode(mode: &str) -> bool {
        [
            "context",
            "reaction",
            "tactical",
            "defense",
            "turnaround",
            "chaos",
            "mystery",
        ]
        .contains(&mode)
    }
    pub fn uses_engine(&self) -> bool {
        ["bot", "ending", "branch"].contains(&self.mode.as_str())
            || Self::is_context_mode(&self.mode)
    }
    pub fn new(
        mode: &str,
        side: &str,
        skill: u8,
        initial: Option<&str>,
        c960: bool,
    ) -> Result<Self> {
        if !["local", "bot", "analysis", "ending", "branch"].contains(&mode)
            && !Self::is_context_mode(mode)
        {
            return Err("Modalidade ainda não migrada para Rust".into());
        }
        if !["white", "black"].contains(&side) || skill > 20 {
            return Err("Cor ou nível inválido".into());
        }
        let pos = if let Some(f) = initial {
            board(f, c960)?
        } else if c960 {
            let bytes = uuid::Uuid::new_v4().into_bytes();
            chess960(u16::from_le_bytes([bytes[0], bytes[1]]) % 960)?
        } else {
            Chess::default()
        };
        Ok(Self {
            id: uuid::Uuid::new_v4().to_string(),
            revision: 0,
            created: now(),
            mode: mode.into(),
            white: if side == "white" || mode == "local" {
                "Você".into()
            } else {
                if Self::is_context_mode(mode) {
                    "Adversário"
                } else {
                    "Stockfish"
                }
                .into()
            },
            black: if side == "black" || mode == "local" {
                "Você".into()
            } else {
                if Self::is_context_mode(mode) {
                    "Adversário"
                } else {
                    "Stockfish"
                }
                .into()
            },
            side: side.into(),
            skill,
            initial: fen(&pos),
            chess960: c960,
            moves: vec![],
            sans: vec![],
            fens: vec![],
            result: if pos.is_checkmate() {
                if pos.turn() == Color::White {
                    "0-1"
                } else {
                    "1-0"
                }
            } else if pos.is_game_over() {
                "1/2-1/2"
            } else {
                "*"
            }
            .into(),
            finished: pos.is_game_over(),
            clock: None,
            parent_game: None,
            fork_ply: None,
        })
    }
    pub fn start_clock(&mut self, base: u64, increment: u64) -> Result<()> {
        if base > 10800 || increment > 180 || (base == 0 && increment != 0) {
            return Err("Controle de tempo inválido".into());
        }
        if base > 0 && !self.finished {
            self.clock = Some(Clock {
                base: base * 1000,
                increment: increment * 1000,
                remaining: [base * 1000; 2],
                since: now_millis(),
                history: vec![],
            });
        }
        Ok(())
    }

    pub fn expire_clock(&mut self) -> Result<bool> {
        if self.finished || self.clock.is_none() {
            return Ok(false);
        }
        let pos = self.position(self.moves.len())?;
        let clock = self.clock.as_mut().unwrap();
        let side = Clock::side(pos.turn());
        if clock.elapsed(now_millis()) < clock.remaining[side] {
            return Ok(false);
        }
        clock.remaining[side] = 0;
        self.result = if pos.has_insufficient_material(!pos.turn()) {
            "1/2-1/2"
        } else if side == 0 {
            "0-1"
        } else {
            "1-0"
        }
        .into();
        self.finished = true;
        self.revision += 1;
        Ok(true)
    }
    pub fn position(&self, ply: usize) -> Result<Chess> {
        if ply > self.moves.len() {
            return Err("Posição fora da partida".into());
        }
        let mut p = board(&self.initial, self.chess960)?;
        for u in &self.moves[..ply] {
            let m = u
                .parse::<UciMove>()
                .map_err(|e| e.to_string())?
                .to_move(&p)
                .map_err(|e| e.to_string())?;
            p.play_unchecked(m)
        }
        Ok(p)
    }
    pub fn view(&self) -> Result<View> {
        let p = self.position(self.moves.len())?;
        Ok(View {
            game: self.clone(),
            fen: fen(&p),
            legal: if self.finished {
                vec![]
            } else {
                p.legal_moves()
                    .into_iter()
                    .map(|m| UciMove::from_move(m, p.castles().mode()).to_string())
                    .collect()
            },
            turn: if p.turn() == Color::White {
                "white"
            } else {
                "black"
            }
            .into(),
            check: p.is_check(),
        })
    }
    pub fn push(&mut self, text: &str) -> Result<()> {
        if self.finished {
            return Err("Partida encerrada".into());
        }
        if self.expire_clock()? {
            return Ok(());
        }
        let mut p = self.position(self.moves.len())?;
        let m = if let Ok(u) = text.parse::<UciMove>() {
            u.to_move(&p).map_err(|e| e.to_string())?
        } else {
            text.parse::<SanPlus>()
                .map_err(|e| e.to_string())?
                .san
                .to_move(&p)
                .map_err(|e| e.to_string())?
        };
        if self.expire_clock()? {
            return Ok(());
        }
        if let Some(clock) = self.clock.as_mut() {
            let time = now_millis();
            let side = Clock::side(p.turn());
            clock.history.push(clock.remaining);
            clock.remaining[side] =
                clock.remaining[side].saturating_sub(clock.elapsed(time)) + clock.increment;
            clock.since = time;
        }
        self.sans.push(SanPlus::from_move(p.clone(), m).to_string());
        self.moves
            .push(UciMove::from_move(m, p.castles().mode()).to_string());
        p.play_unchecked(m);
        self.fens.push(fen(&p));
        self.revision += 1;
        if p.is_checkmate() {
            self.result = if p.turn() == Color::White {
                "0-1"
            } else {
                "1-0"
            }
            .into();
            self.finished = true
        } else if p.is_stalemate() || p.is_insufficient_material() || p.halfmoves() >= 150 {
            self.result = "1/2-1/2".into();
            self.finished = true
        } else {
            let key = fen(&p)
                .split_whitespace()
                .take(4)
                .collect::<Vec<_>>()
                .join(" ");
            let repeats = self
                .fens
                .iter()
                .chain(std::iter::once(&self.initial))
                .filter(|f| f.split_whitespace().take(4).collect::<Vec<_>>().join(" ") == key)
                .count();
            if repeats >= 5 {
                self.result = "1/2-1/2".into();
                self.finished = true
            }
        }
        Ok(())
    }
    pub fn finish(&mut self, resign: bool) {
        if self.finished {
            return;
        }
        if let Ok(pos) = self.position(self.moves.len()) {
            if let Some(clock) = self.clock.as_mut() {
                let side = Clock::side(pos.turn());
                clock.remaining[side] =
                    clock.remaining[side].saturating_sub(clock.elapsed(now_millis()));
            }
        }
        if resign {
            let white = if self.mode == "local" {
                self.position(self.moves.len())
                    .map(|p| p.turn() == Color::White)
                    .unwrap_or(true)
            } else {
                self.side == "white"
            };
            self.result = if white { "0-1" } else { "1-0" }.into()
        }
        self.finished = true;
        self.revision += 1
    }
    pub fn rewind(&mut self, ply: usize) -> Result<()> {
        if self.finished || ply > self.moves.len() {
            return Err("Não é possível desfazer nesta partida".into());
        }
        if let Some(clock) = self.clock.as_mut() {
            if let Some(remaining) = clock.history.get(ply) {
                clock.remaining = *remaining;
            }
            if ply == 0 {
                clock.remaining = [clock.base; 2];
            }
            clock.history.truncate(ply);
            clock.since = now_millis();
        }
        self.moves.truncate(ply);
        self.sans.truncate(ply);
        self.fens.truncate(ply);
        self.revision += 1;
        self.result = "*".into();
        Ok(())
    }
    pub fn pgn(&self) -> String {
        let quote = |s: &str| serde_json::to_string(&s.replace(['\n', '\r'], " ")).unwrap();
        let mut out = format!(
            "[Event \"Chess Context Lab Rust\"]\n[White {}]\n[Black {}]\n[Result {}]\n",
            quote(&self.white),
            quote(&self.black),
            quote(&self.result)
        );
        if self.initial != fen(&Chess::default()) {
            out += &format!("[SetUp \"1\"]\n[FEN {}]\n", quote(&self.initial))
        }
        if self.chess960 {
            out += "[Variant \"Chess960\"]\n"
        }
        out.push('\n');
        let p = board(&self.initial, self.chess960).unwrap();
        let mut number = p.fullmoves().get();
        for (i, san) in self.sans.iter().enumerate() {
            let white = (i % 2 == 0) == (p.turn() == Color::White);
            if white {
                out += &format!("{number}. ")
            } else if i == 0 {
                out += &format!("{number}... ")
            }
            out += san;
            out.push(' ');
            if !white {
                number += 1
            }
        }
        out += &self.result;
        out
    }
}

pub fn chess960(mut index: u16) -> Result<Chess> {
    if index >= 960 {
        return Err("Índice de Chess960 inválido".into());
    }
    let mut rank = [' '; 8];
    rank[(index % 4 * 2 + 1) as usize] = 'B';
    index /= 4;
    rank[(index % 4 * 2) as usize] = 'B';
    index /= 4;
    let empty = |rank: &[char; 8]| {
        rank.iter()
            .enumerate()
            .filter_map(|(i, c)| (*c == ' ').then_some(i))
            .collect::<Vec<_>>()
    };
    rank[empty(&rank)[(index % 6) as usize]] = 'Q';
    index /= 6;
    let slots = empty(&rank);
    let pairs = [
        (0, 1),
        (0, 2),
        (0, 3),
        (0, 4),
        (1, 2),
        (1, 3),
        (1, 4),
        (2, 3),
        (2, 4),
        (3, 4),
    ];
    let (a, b) = pairs[index as usize];
    rank[slots[a]] = 'N';
    rank[slots[b]] = 'N';
    let slots = empty(&rank);
    for (i, piece) in slots.into_iter().zip(['R', 'K', 'R']) {
        rank[i] = piece;
    }
    let white: String = rank.iter().collect();
    let rights: String = rank
        .iter()
        .enumerate()
        .filter_map(|(i, c)| (*c == 'R').then_some((b'A' + i as u8) as char))
        .collect();
    board(
        &format!(
            "{}/pppppppp/8/8/8/8/PPPPPPPP/{} w {}{} - 0 1",
            white.to_ascii_lowercase(),
            white,
            rights,
            rights.to_ascii_lowercase()
        ),
        true,
    )
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_chess960_positions_are_legal_and_distinct() {
        let mut positions = std::collections::HashSet::new();
        for index in 0..960 {
            let pos = chess960(index).unwrap();
            let initial = fen(&pos);
            assert!(positions.insert(initial.clone()));
            assert!(board(&initial, true).is_ok());
        }
    }
    #[test]
    fn clock_charges_moves_restores_on_undo_and_flags() {
        let mut game = Game::new("local", "white", 0, None, false).unwrap();
        game.start_clock(30, 2).unwrap();
        game.clock.as_mut().unwrap().since -= 1000;
        game.push("e4").unwrap();
        let clock = game.clock.as_ref().unwrap();
        assert!((30_500..=31_000).contains(&clock.remaining[0]));
        assert_eq!(clock.remaining[1], 30_000);
        game.rewind(0).unwrap();
        assert_eq!(game.clock.as_ref().unwrap().remaining, [30_000; 2]);
        game.clock.as_mut().unwrap().since -= 31_000;
        assert!(game.expire_clock().unwrap());
        assert!(game.finished);
        assert_eq!(game.result, "0-1");
    }
    #[test]
    fn legal_mate() {
        let mut g = Game::new("local", "white", 0, None, false).unwrap();
        for m in ["f2f3", "e7e5", "g2g4", "d8h4"] {
            g.push(m).unwrap()
        }
        assert_eq!(g.result, "0-1");
        assert_eq!(g.sans[3], "Qh4#");
        assert!(g.view().unwrap().legal.is_empty())
    }
    #[test]
    fn reject_illegal() {
        let mut g = Game::new("local", "white", 0, None, false).unwrap();
        assert!(g.push("e2e5").is_err());
        assert!(g.moves.is_empty())
    }
    #[test]
    fn promotion() {
        let mut g = Game::new(
            "local",
            "white",
            0,
            Some("6k1/4P3/8/8/8/8/8/6K1 w - - 0 1"),
            false,
        )
        .unwrap();
        g.push("e7e8q").unwrap();
        assert!(g.sans[0].contains("=Q"))
    }
    #[test]
    fn castle_and_ep() {
        let mut g = Game::new("local", "white", 0, None, false).unwrap();
        for m in ["e4", "a6", "e5", "d5", "exd6"] {
            g.push(m).unwrap()
        }
        assert!(!g.fens.last().unwrap().starts_with("invalid"));
        let g2 = Game::new(
            "local",
            "white",
            0,
            Some("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"),
            false,
        )
        .unwrap();
        assert!(g2.view().unwrap().legal.contains(&"e1g1".to_string()))
    }
}
