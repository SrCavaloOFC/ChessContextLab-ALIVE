//! Positional descriptions retain their geometric or heuristic qualification.
use super::mind_semantic::{name, value};
use super::*;
use shakmaty::{Bitboard, Chess, Color, EnPassantMode, Move, Position, Role, Square};

fn mate_moves(p: &Chess) -> Vec<String> {
    p.legal_moves()
        .into_iter()
        .filter_map(|m| {
            let mut q = p.clone();
            q.play_unchecked(m);
            q.is_checkmate()
                .then(|| shakmaty::uci::UciMove::from_move(m, p.castles().mode()).to_string())
        })
        .collect()
}
fn planning(p: &Chess, m: Move, q: &Chess) -> Vec<Value> {
    let mut out = vec![];
    let us = p.turn();
    let to = m.to();
    let b = q.board();
    // A concrete occupied square, rather than an unbounded claim about a plan.
    if matches!(m.role(), Role::Knight | Role::Bishop) && !m.is_castle() {
        let enemy_pawns = b.by_role(Role::Pawn) & b.by_color(!us);
        let advanced = if us.is_white() {
            to.rank() as u32 >= 4
        } else {
            to.rank() as u32 <= 3
        };
        let challenge = enemy_pawns.into_iter().any(|pawn| {
            (pawn.file() as i32 - to.file() as i32).abs() == 1
                && if us.is_white() {
                    pawn.rank() > to.rank()
                } else {
                    pawn.rank() < to.rank()
                }
        });
        if advanced && enemy_pawns.any() && !challenge {
            add(&mut out,"weak_square","heuristic",format!("A casa {to}, ocupada pelo {}, não pode ser atacada por um avanço simples dos peões adversários existentes nas colunas vizinhas. É uma indicação estrutural de casa fraca: capturas de peões, trocas e outras peças podem mudar esse quadro.",name(m.role())),vec![to],q);
            out.last_mut().unwrap()["proof"] = json!({"type":"pawn_structure","fen":chess::fen(q),"square":to.to_string(),"defending_color":chess::color(!us),"pawn_capture_changes_structure":true,"permanent":false});
        }
    }
    if m.is_capture() && m.promotion().is_none() {
        let recaptures = q
            .legal_moves()
            .into_iter()
            .filter(|r| r.is_capture() && r.to() == to && r.promotion().is_none())
            .collect::<Vec<_>>();
        if let Some(reply) = recaptures.first() {
            let gain = m.capture().map(value).unwrap_or(100) - value(m.role());
            let witness = vec![
                shakmaty::uci::UciMove::from_move(m, p.castles().mode()).to_string(),
                shakmaty::uci::UciMove::from_move(*reply, q.castles().mode()).to_string(),
            ];
            if gain > 0 {
                add(&mut out,"favorable_trade","calculated",format!("Se o adversário recapturar em {to}, a troca imediata de {} por {} deixa um saldo material de +{:.2} peões para quem iniciou a captura. É um saldo dessa troca local; outras respostas e lances intermediários não estão resolvidos por esse número.",name(m.role()),name(m.capture().unwrap_or(Role::Pawn)),gain as f64/100.),vec![m.from().unwrap(),to,reply.from().unwrap()],q);
                out.last_mut().unwrap()["proof"] = json!({"type":"legal_variation","fen":chess::fen(p),"moves":witness,"forced":false,"local_material_gain_cp":gain});
            }
            if !matches!(m.role(), Role::Pawn | Role::King)
                && !matches!(m.capture(), Some(Role::Pawn | Role::King) | None)
            {
                add(&mut out,"simplification","calculated",format!("A captura e a recaptura legal {} retiram duas peças que não são peões. Essa variante demonstra uma possibilidade de simplificação; reduzir material não garante melhorar a posição nem vencer o final.",shakmaty::san::SanPlus::from_move(q.clone(),*reply)),vec![m.from().unwrap(),to,reply.from().unwrap()],q);
                out.last_mut().unwrap()["proof"] = json!({"type":"legal_variation","fen":chess::fen(p),"moves":witness,"forced":false,"non_pawn_pieces_removed":2});
            }
        }
    }
    // Compare a declared counterfactual with all legal immediate replies. A
    // hypothetical pass is not inserted into the actual move history.
    if !p.is_check()
        && !q.is_check()
        && !m.is_capture()
        && p.to_setup(EnPassantMode::Always).ep_square.is_none()
    {
        if let Ok(alternate) = p.clone().swap_turn() {
            let old = mate_moves(&alternate);
            if !old.is_empty() && mate_moves(q).is_empty() {
                add(&mut out,"prophylaxis","calculated",format!("O lance elimina o mate imediato nesta comparação: se fosse possível passar a vez na posição anterior, o adversário teria {} opção(ões) legal(is) de mate em um; depois deste lance, nenhuma resposta legal dá mate imediato. Passar não é uma jogada legal. Esse efeito preventivo não revela a intenção do jogador nem prova defesa suficiente a longo prazo.",old.len()),vec![m.from().unwrap(),to,b.king_of(us).unwrap()],q);
                out.last_mut().unwrap()["proof"] = json!({"type":"immediate_mate_prevention","fen":chess::fen(p),"counterfactual_fen":chess::fen(&alternate),"after_fen":chess::fen(q),"mate_moves_before":old,"mate_moves_after":[],"pass_is_legal_move":false,"player_intention_inferred":false,"long_term_safety_proven":false});
            }
        }
    }
    out
}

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
    let mut out = planning(p, m, q);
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
