//! Endgame geometry plus narrowly verified Syzygy counterfactuals. A null move is never playable.
use super::*;
use shakmaty::{Chess, Color, EnPassantMode, Position, Role, Square};
use shakmaty_syzygy::Wdl;
use std::path::Path;

fn add(
    out: &mut Vec<Value>,
    concept: &str,
    kind: &str,
    text: String,
    squares: Vec<Square>,
    p: &Chess,
) {
    out.push(json!({"concept":concept,"kind":kind,"text":text,"squares":squares.iter().map(ToString::to_string).collect::<Vec<_>>(),"proof":{"fen":chess::fen(p),"type":"endgame_geometry"}}));
}
pub fn facts(p: &Chess) -> Vec<Value> {
    let b = p.board();
    let mut out = vec![];
    if b.occupied().count() > 10 {
        return out;
    }
    for color in [Color::White, Color::Black] {
        let pawns = b.by_role(Role::Pawn) & b.by_color(color);
        for pawn in pawns {
            let rank = if color.is_white() {
                pawn.rank() as u32
            } else {
                7 - pawn.rank() as u32
            };
            // Conventional key-square geometry for a non-rook pawn, without a promise of promotion.
            if b.occupied().count() == 3
                && !matches!(pawn.file(), shakmaty::File::A | shakmaty::File::H)
            {
                let target = (rank + if rank <= 3 { 2 } else { 1 }).min(7);
                let actual = if color.is_white() { target } else { 7 - target };
                let squares = (-1..=1)
                    .map(|d| {
                        Square::from_coords(
                            shakmaty::File::new((pawn.file() as i32 + d) as u32),
                            shakmaty::Rank::new(actual),
                        )
                    })
                    .collect::<Vec<_>>();
                add(&mut out,"key_squares","heuristic",format!("Para o peão em {pawn}, {} são casas-chave convencionais a investigar. A captura do peão, a vez e a regra dos 50 lances impedem concluir vitória somente por esse desenho.",squares.iter().map(ToString::to_string).collect::<Vec<_>>().join(", ")),squares,p);
            }
            let enemy = b.by_role(Role::Pawn) & b.by_color(!color);
            let passed = !enemy.into_iter().any(|s| {
                (s.file() as i32 - pawn.file() as i32).abs() <= 1
                    && if color.is_white() {
                        s.rank() > pawn.rank()
                    } else {
                        s.rank() < pawn.rank()
                    }
            });
            if passed {
                for rook in b.by_role(Role::Rook) & b.by_color(color) {
                    if rook.file() == pawn.file()
                        && (if color.is_white() {
                            rook.rank() < pawn.rank()
                        } else {
                            rook.rank() > pawn.rank()
                        })
                        && (shakmaty::attacks::between(rook, pawn) & b.occupied()).is_empty()
                    {
                        add(&mut out,"rook_behind_passer","fact",format!("A torre em {rook} está atrás do peão passado em {pawn}, sem outra peça entre ambos. A disposição fornece apoio; não garante promoção."),vec![rook,pawn],p);
                    }
                }
            }
        }
    }
    out
}
fn score(w: Wdl) -> i32 {
    match w {
        Wdl::Loss => -2,
        Wdl::BlessedLoss => -1,
        Wdl::Draw => 0,
        Wdl::CursedWin => 1,
        Wdl::Win => 2,
    }
}
fn wrong_bishop(p: &Chess) -> Option<Vec<Square>> {
    let b = p.board();
    if b.occupied().count() != 4 {
        return None;
    }
    let pawn = b.by_role(Role::Pawn).single_square()?;
    let bishop = b.by_role(Role::Bishop).single_square()?;
    let side = b.color_at(pawn)?;
    if b.color_at(bishop) != Some(side)
        || !matches!(pawn.file(), shakmaty::File::A | shakmaty::File::H)
    {
        return None;
    }
    let corner = Square::from_coords(
        pawn.file(),
        if side.is_white() {
            shakmaty::Rank::Eighth
        } else {
            shakmaty::Rank::First
        },
    );
    let parity = |s: Square| (s.file() as u32 + s.rank() as u32) % 2;
    if b.king_of(!side)? == corner && parity(bishop) != parity(corner) {
        Some(vec![bishop, pawn, corner])
    } else {
        None
    }
}
pub fn tablebase(p: &Chess, path: &str) -> Vec<Value> {
    let mut out = vec![];
    if path.is_empty()
        || p.board().occupied().count() > 5
        || p.is_game_over()
        || p.castles().castling_rights().any()
    {
        return out;
    }
    let Ok((tables, _)) = super::endtables::load(Path::new(path)) else {
        return out;
    };
    let Ok(wdl) = tables.probe_wdl_after_zeroing(p) else {
        return out;
    };
    if wdl == Wdl::Draw {
        if let Some(squares) = wrong_bishop(p) {
            add(&mut out,"fortress","tablebase","Configuração clássica de fortaleza do bispo errado: o rei defensor ocupa o canto de promoção do peão de torre, de cor oposta à do bispo. Syzygy confirma empate nesta posição; não é um detector geral de todas as fortalezas.".into(),squares,p);
            out.last_mut().unwrap()["proof"] =
                json!({"fen":chess::fen(p),"type":"syzygy_and_geometry","wdl_after_zeroing":0});
        }
    }
    if p.halfmoves() != 0 || p.is_check() || p.to_setup(EnPassantMode::Always).ep_square.is_some() {
        return out;
    }
    if let Ok(alternate) = p.clone().swap_turn() {
        if let Ok(other) = tables.probe_wdl_after_zeroing(&alternate) {
            let (actual, passed) = (score(wdl), -score(other));
            if [-2, 0, 2].contains(&actual) && [-2, 0, 2].contains(&passed) && passed > actual {
                add(&mut out,"zugzwang","tablebase",format!("Zugzwang verificado para {} nesta comparação Syzygy: com a vez atual o WDL é {actual}; se fosse possível passar a vez, seria {passed} para a mesma cor. Passar não é uma jogada legal. A verificação usa contador zerado, sem xeque nem en passant.",if p.turn().is_white(){"as brancas"}else{"as negras"}),vec![p.board().king_of(p.turn()).unwrap()],p);
                out.last_mut().unwrap()["proof"] = json!({"type":"syzygy_turn_counterfactual","fen":chess::fen(p),"alternate_fen":chess::fen(&alternate),"actual_wdl":actual,"pass_wdl_same_side":passed,"pass_is_legal_move":false,"halfmove_clock":0});
            }
        }
    }
    out
}
