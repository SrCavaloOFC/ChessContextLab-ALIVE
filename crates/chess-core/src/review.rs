use crate::{
    engine::{Engine, Eval},
    game::{fen, Game, Result},
};
use serde::{Deserialize, Serialize};
use shakmaty::{san::SanPlus, uci::UciMove, Color, Position};
use std::sync::atomic::{AtomicBool, Ordering};
#[derive(Clone, Serialize, Deserialize)]
pub struct Evidence {
    pub ply: usize,
    pub mover: String,
    pub played: String,
    pub uci: String,
    pub fen_before: String,
    pub fen_after: String,
    pub before: Eval,
    pub after: Eval,
    pub label: String,
    pub expected_loss: f64,
    pub cp_loss: Option<i32>,
    pub facts: Vec<String>,
    pub arrows: Vec<[String; 2]>,
    pub confidence: String,
}
pub fn classify(a: &Eval, b: &Eval, white: bool, same: bool, forced: bool) -> (String, f64) {
    let loss = if same {
        0.
    } else {
        (a.expectation(white) - b.expectation(white)).max(0.)
    };
    let sign = if white { 1 } else { -1 };
    let lost_mate = a.mate.is_some_and(|m| m * sign > 0) && !b.mate.is_some_and(|m| m * sign > 0);
    let allowed = b.mate.is_some_and(|m| m * sign < 0) && !a.mate.is_some_and(|m| m * sign < 0);
    let label = if forced {
        "Forçado"
    } else if same {
        "Melhor ★"
    } else if lost_mate || allowed || loss >= 0.22 {
        "Erro grave ??"
    } else if loss >= 0.11 {
        "Erro ?"
    } else if loss >= 0.045 {
        "Imprecisão ?!"
    } else if loss <= 0.015 {
        "Muito bom"
    } else {
        "Bom ✓"
    };
    (label.into(), loss)
}
pub fn review(
    engine: &mut Engine,
    g: &Game,
    cancel: &AtomicBool,
    mut publish: impl FnMut(Evidence) -> Result<()>,
) -> Result<()> {
    if !g.finished {
        return Err("Assistência indisponível durante partida ativa".into());
    }
    let mut p = g.position(0)?;
    let mut previous = engine.analyse(&p, &g.initial, &[], 150, 14, 20, cancel)?;
    for (i, u) in g.moves.iter().enumerate() {
        if cancel.load(Ordering::Relaxed) {
            return Err("Revisão cancelada".into());
        }
        let m = u
            .parse::<UciMove>()
            .map_err(|e| e.to_string())?
            .to_move(&p)
            .map_err(|e| e.to_string())?;
        let before_fen = fen(&p);
        let played = SanPlus::from_move(p.clone(), m).to_string();
        let white = p.turn() == Color::White;
        let forced = p.legal_moves().len() == 1;
        let mut q = p.clone();
        q.play_unchecked(m);
        let after = engine.analyse(&q, &g.initial, &g.moves[..=i], 150, 14, 20, cancel)?;
        let same = previous.pv.first() == Some(u);
        let (label, loss) = classify(&previous, &after, white, same, forced);
        let mut facts = vec![];
        let mut arrows = vec![];
        if m.is_capture() {
            facts.push(format!("{played} realiza uma captura legal em {}.", m.to()))
        }
        if m.promotion().is_some() {
            facts.push("O peão promove na casa de chegada.".into())
        }
        if q.is_checkmate() {
            facts.push("O lance dá xeque-mate: não há resposta legal ao xeque.".into())
        } else if q.is_check() {
            facts.push("O lance dá xeque; a resposta precisa eliminar o xeque.".into())
        }
        if let Some(reply) = after.pv.first() {
            if let Ok(uci) = reply.parse::<UciMove>() {
                if let Ok(rm) = uci.to_move(&q) {
                    let mut response = q.clone();
                    response.play_unchecked(rm);
                    if response.is_checkmate() {
                        facts.insert(
                            0,
                            format!(
                                "A resposta legal {} dá xeque-mate ao rei das {}.",
                                after.san.first().cloned().unwrap_or_default(),
                                if white { "brancas" } else { "negras" }
                            ),
                        );
                        if let Some(from) = rm.from() {
                            arrows.push([from.to_string(), rm.to().to_string()])
                        }
                    } else if rm.is_capture() {
                        facts.push(format!("Na variante do motor, {} é uma captura legal. Isso, sozinho, não prova ganho material.",after.san.first().cloned().unwrap_or_default()));
                        if let Some(from) = rm.from() {
                            arrows.push([from.to_string(), rm.to().to_string()])
                        }
                    }
                }
            }
        }
        if facts.is_empty() {
            facts.push(format!(
                "{played} muda a posição. Não foi confirmado um motivo tático adicional."
            ))
        }
        if let Some(best) = previous.san.first() {
            if !same {
                facts.push(format!(
                    "A busca prefere {best}; compare a variante legal antes de concluir por quê."
                ))
            }
        }
        let cp_loss = if let (Some(a), Some(b)) = (previous.cp, after.cp) {
            Some(if same {
                0
            } else {
                ((a - b) * if white { 1 } else { -1 }).max(0)
            })
        } else {
            None
        };
        let e = Evidence {
            ply: i + 1,
            mover: if white { "white" } else { "black" }.into(),
            played,
            uci: u.clone(),
            fen_before: before_fen,
            fen_after: fen(&q),
            before: previous,
            after: after.clone(),
            label,
            expected_loss: loss,
            cp_loss,
            facts,
            arrows,
            confidence: if after.depth >= 14 {
                "moderada"
            } else {
                "preliminar"
            }
            .into(),
        };
        publish(e)?;
        previous = after;
        p = q;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn e(cp: i32) -> Eval {
        Eval {
            cp: Some(cp),
            mate: None,
            depth: 14,
            nodes: 0,
            table_hits: 0,
            pv: vec![],
            san: vec![],
            wdl: None,
            millis: 0,
            resources:crate::engine::ResourceUse::default(),
        }
    }
    #[test]
    fn perspective() {
        assert_eq!(
            classify(&e(0), &e(700), false, false, false).0,
            "Erro grave ??"
        );
        assert_eq!(
            classify(&e(0), &e(-700), true, false, false).0,
            "Erro grave ??"
        )
    }
    #[test]
    fn saturation() {
        assert!(
            classify(&e(0), &e(-100), true, false, false).1
                > classify(&e(1500), &e(1400), true, false, false).1
        )
    }
    #[test]
    fn same_is_not_punished_for_noise() {
        assert_eq!(classify(&e(50), &e(20), true, true, false).1, 0.)
    }
}
