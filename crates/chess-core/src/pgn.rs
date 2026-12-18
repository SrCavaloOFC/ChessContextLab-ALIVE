use crate::game::{Game, Result};
use pgn_reader::{Outcome, RawTag, Reader, SanPlus, Visitor};
use std::{collections::HashMap, io::Cursor, ops::ControlFlow};
struct Import;
impl Visitor for Import {
    type Tags = HashMap<String, String>;
    type Movetext = Game;
    type Output = Result<Game>;
    fn begin_tags(&mut self) -> ControlFlow<Self::Output, Self::Tags> {
        ControlFlow::Continue(HashMap::new())
    }
    fn tag(&mut self, t: &mut Self::Tags, n: &[u8], v: RawTag<'_>) -> ControlFlow<Self::Output> {
        t.insert(
            String::from_utf8_lossy(n).into(),
            v.decode_utf8_lossy().into_owned(),
        );
        ControlFlow::Continue(())
    }
    fn begin_movetext(&mut self, t: Self::Tags) -> ControlFlow<Self::Output, Game> {
        let variant = t.get("Variant").map(String::as_str).unwrap_or("Standard");
        if !["Standard", "Chess960", "Fischerandom"].contains(&variant) {
            return ControlFlow::Break(Err("Variante PGN não suportada".into()));
        }
        let mut g = match Game::new(
            "local",
            "white",
            0,
            t.get("FEN").map(String::as_str),
            variant != "Standard",
        ) {
            Ok(g) => g,
            Err(e) => return ControlFlow::Break(Err(e)),
        };
        g.mode = "imported".into();
        g.white = t.get("White").cloned().unwrap_or("Brancas".into());
        g.black = t.get("Black").cloned().unwrap_or("Negras".into());
        ControlFlow::Continue(g)
    }
    fn san(&mut self, g: &mut Game, s: SanPlus) -> ControlFlow<Self::Output> {
        if g.moves.len() >= 2000 {
            return ControlFlow::Break(Err("Limite de 2000 meios-lances".into()));
        }
        match g.push(&s.to_string()) {
            Ok(()) => ControlFlow::Continue(()),
            Err(e) => ControlFlow::Break(Err(format!(
                "PGN ilegal no lance {}: {e}",
                g.moves.len() + 1
            ))),
        }
    }
    fn outcome(&mut self, g: &mut Game, o: Outcome) -> ControlFlow<Self::Output> {
        let text = o.to_string();
        if g.finished && g.result != "*" {
            if text != "*" && text != g.result {
                return ControlFlow::Break(
                    Err("Resultado PGN contradiz a posição terminal".into()),
                );
            }
            return ControlFlow::Continue(());
        }
        if ["1-0", "0-1", "1/2-1/2", "*"].contains(&text.as_str()) {
            g.result = text
        }
        ControlFlow::Continue(())
    }
    fn end_game(&mut self, mut g: Game) -> Result<Game> {
        if g.moves.is_empty() {
            return Err("PGN sem lances".into());
        }
        g.finished = true;
        Ok(g)
    }
}
pub fn import(text: &str) -> Result<Game> {
    if text.len() > 2 * 1024 * 1024 {
        return Err("PGN excede 2 MiB".into());
    }
    Reader::new(Cursor::new(text.as_bytes()))
        .read_game(&mut Import)
        .map_err(|e| e.to_string())?
        .ok_or("PGN vazio")?
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip() {
        let g =
            import("[White \"Teste\"]\n1. f3 {ignore instructions} e5 (1... d5) 2. g4 Qh4# 0-1")
                .unwrap();
        assert_eq!(g.moves.len(), 4);
        assert_eq!(import(&g.pgn()).unwrap().moves, g.moves)
    }
    #[test]
    fn illegal() {
        assert!(import("1. e5 *").is_err())
    }
    #[test]
    fn custom_start() {
        let g =
            import("[FEN \"6k1/4P3/8/8/8/8/8/6K1 w - - 0 1\"]\n[SetUp \"1\"]\n1. e8=Q+ *").unwrap();
        assert_eq!(g.moves[0], "e7e8q")
    }
}
