//! Positional descriptions retain their geometric or heuristic qualification.
use super::mind_semantic::{name, value};
use super::*;
use shakmaty::{Bitboard, Chess, Color, Move, Position, Role, Square};

fn add(
    out: &mut Vec<Value>,
    concept: &str,
    kind: &str,
    text: String,
    squares: Vec<Square>,
    q: &Chess,
) {
    out.push(json!({"concept":concept,"kind":kind,"text":text,
        "squares":squares.iter().map(ToString::to_string).collect::<Vec<_>>(),
        "certainty":if kind=="fact"{"verified"}else{"conditional"},
        "proof":{"type":"board_premises","fen":chess::fen(q)}}));
}
fn controlled_half(p: &Chess, color: Color) -> Bitboard {
    let mut controlled = Bitboard::EMPTY;
    for (s, pc) in p.board() {
        if pc.color == color {
            controlled |= p.board().attacks_from(s);
        }
    }
    controlled
        .into_iter()
        .filter(|s| {
            if color.is_white() {
                s.rank() as u32 >= 4
            } else {
                (s.rank() as u32) < 4
            }
        })
        .collect()
}
pub fn facts(p: &Chess, m: Move, q: &Chess) -> Vec<Value> {
    let mut out = vec![];
    let b = q.board();
    let us = p.turn();
    let from = m.from().unwrap();
    let to = m.to();
    if q.is_check() && q.checkers().into_iter().any(|s| s != to) {
        let mut squares = q.checkers().into_iter().collect::<Vec<_>>();
        squares.push(b.king_of(q.turn()).unwrap());
        add(&mut out,"discovered_check","fact","Uma linha que estava bloqueada foi aberta, e uma peça diferente da que se deslocou passou a dar xeque.".into(),squares,q);
    }
    if q.is_checkmate() {
        let king = b.king_of(q.turn()).unwrap();
        let home = if q.turn().is_white() { 0 } else { 7 };
        if king.rank() as u32 == home
            && q.checkers().into_iter().any(|s| {
                s.rank() == king.rank() && matches!(b.role_at(s), Some(Role::Rook | Role::Queen))
            })
        {
            add(&mut out,"back_rank_mate","fact",format!("Xeque-mate na última fileira: o rei em {king} não possui resposta legal ao ataque horizontal de torre ou dama."),vec![king],q);
        }
    }
    if m.is_capture() {
        let captured = if m.is_en_passant() {
            Square::from_coords(to.file(), from.rank())
        } else {
            to
        };
        for (target, pc) in p.board() {
            if target == captured
                || pc.color == us
                || pc.role == Role::King
                || !p.board().attacks_from(captured).contains(target)
            {
                continue;
            }
            let before = p
                .board()
                .attacks_to(target, pc.color, p.board().occupied())
                .count();
            let after = b.attacks_to(target, pc.color, b.occupied()).count();
            if b.piece_at(target) == Some(pc) && after < before {
                add(&mut out,"remove_defender","fact",format!("A captura em {captured} remove uma defensora de {target}; o número de defensoras geométricas cai de {before} para {after}. Isso, isoladamente, não garante ganhar a peça."),vec![captured,target],q);
            }
        }
    }
    if !m.is_castle() {
        for (s, pc) in b {
            if pc.color != us || !matches!(pc.role, Role::Bishop | Role::Rook | Role::Queen) {
                continue;
            }
            let distant = (b.attacks_from(s) & b.by_color(!us))
                .into_iter()
                .filter(|t| {
                    (t.file() as i32 - s.file() as i32)
                        .abs()
                        .max((t.rank() as i32 - s.rank() as i32).abs())
                        >= 4
                })
                .collect::<Vec<_>>();
            if s == to && !distant.is_empty() {
                let mut squares = vec![s];
                squares.extend(distant.iter().copied());
                add(&mut out,"long_range","geometric",format!("O {} em {s} ataca geometricamente {} à longa distância. O alcance não assegura uma captura legal ou vantajosa.",name(pc.role),distant.iter().map(ToString::to_string).collect::<Vec<_>>().join(", ")),squares,q);
            }
        }
        let before = (p.board().attacks_from(from) & !p.board().by_color(us)).count();
        let after = (b.attacks_from(to) & !b.by_color(us)).count();
        if before != after {
            add(&mut out,"mobility","geometric",format!("A mobilidade geométrica da peça muda de {before} para {after} casas não ocupadas por peças próprias. Cravadas e segurança do rei ainda podem restringir jogadas legais."),vec![from,to],q);
        }
        let supported = (b.attacks_from(to) & b.by_color(us))
            .into_iter()
            .filter(|s| b.role_at(*s) != Some(Role::King))
            .collect::<Vec<_>>();
        if supported.len() >= 2 {
            let mut squares = vec![to];
            squares.extend(supported.iter().copied());
            add(&mut out,"coordination","geometric",format!("A peça em {to} apoia geometricamente {} peças próprias: {}. É uma descrição de coordenação, sem concluir que as defesas sejam suficientes.",supported.len(),supported.iter().map(ToString::to_string).collect::<Vec<_>>().join(", ")),squares,q);
        }
        let material_taken = m.capture().map(value).unwrap_or(0)
            + m.promotion().map(|r| value(r) - 100).unwrap_or(0);
        if let Some(reply) = q
            .legal_moves()
            .into_iter()
            .filter(|r| r.is_capture() && r.to() == to)
            .max_by_key(|r| super::mind_semantic::exchange(q, *r, 5))
        {
            let exposure = super::mind_semantic::exchange(q, reply, 5) - material_taken;
            if exposure >= 100 {
                add(&mut out,"sacrifice","hypothesis",format!("O lance oferece material: a captura legal {} permite ao adversário um saldo local de até +{:.2} peões, descontado o material que acabou de ser capturado. A compensação depende da busca; essa oferta não recebe automaticamente o rótulo Brilhante.",shakmaty::san::SanPlus::from_move(q.clone(),reply),exposure as f64/100.),vec![from,to,reply.from().unwrap()],q);
            }
        }
    }
    let old_space = controlled_half(p, us);
    let space = controlled_half(q, us);
    if old_space.count().abs_diff(space.count()) >= 3 {
        add(&mut out,"space","geometric",format!("As peças dessa cor atacam geometricamente {} casas na metade adversária do tabuleiro, contra {} antes. Esse indicador de espaço não substitui a avaliação da posição.",space.count(),old_space.count()),space.into_iter().collect(),q);
    }
    for (s, pc) in b {
        if pc.role == Role::King {
            continue;
        }
        let attacks = b.attacks_to(s, !pc.color, b.occupied()).count();
        let defenses = b.attacks_to(s, pc.color, b.occupied()).count();
        if attacks > defenses && attacks > 0 && (s == to || b.attacks_from(to).contains(s)) {
            add(&mut out,"underdefended","geometric",format!("A peça em {s} possui {attacks} atacantes e {defenses} defensoras geométricas. Contagem de ataques não prova perda de material: valores e legalidade das trocas importam."),vec![s],q);
        }
    }
    if m.role() == Role::Pawn || m.is_capture() {
        for color in [Color::White, Color::Black] {
            let own = b.by_role(Role::Pawn) & b.by_color(color);
            let enemy = b.by_role(Role::Pawn) & b.by_color(!color);
            for s in own {
                let next_rank = s.rank() as i32 + if color.is_white() { 1 } else { -1 };
                if !(0..8).contains(&next_rank) {
                    continue;
                }
                let next = Square::from_coords(s.file(), shakmaty::Rank::new(next_rank as u32));
                let adjacent = own
                    .into_iter()
                    .filter(|t| (t.file() as i32 - s.file() as i32).abs() == 1)
                    .collect::<Vec<_>>();
                let all_ahead = !adjacent.is_empty()
                    && adjacent.iter().all(|t| {
                        if color.is_white() {
                            t.rank() > s.rank()
                        } else {
                            t.rank() < s.rank()
                        }
                    });
                let controlled = enemy.into_iter().any(|t| b.attacks_from(t).contains(next));
                let supported = own.into_iter().any(|t| b.attacks_from(t).contains(next));
                if all_ahead && controlled && !supported && b.piece_at(next).is_none() {
                    add(&mut out,"backward_pawn","heuristic",format!("O peão em {s} está atrás dos peões próprios das colunas vizinhas e sua casa de avanço {next} é controlada por peão adversário, sem apoio de outro peão. É uma configuração de peão atrasado, sujeita a recursos concretos."),vec![s,next],q);
                }
            }
        }
    }
    out.truncate(14);
    out
}
