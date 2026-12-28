//! Additional board motifs. Geometry is labelled explicitly and never proves a forced win.
use super::mind_semantic::{name, value};
use super::*;
use shakmaty::{Chess, Color, Move, Position, Role, Square};

fn square(file: i32, rank: i32) -> Option<Square> {
    if !(0..8).contains(&file) || !(0..8).contains(&rank) {
        return None;
    }
    Some(Square::from_coords(
        shakmaty::File::new(file as u32),
        shakmaty::Rank::new(rank as u32),
    ))
}
fn emit(
    out: &mut Vec<Value>,
    concept: &str,
    kind: &str,
    text: String,
    squares: Vec<Square>,
    p: &Chess,
) {
    let coordinates = squares.iter().map(ToString::to_string).collect::<Vec<_>>();
    out.push(
        json!({"concept":concept,"kind":kind,"text":text,"squares":coordinates,
        "proof":{"type":"board_premises","fen":chess::fen(p),"squares":coordinates},
        "certainty":if kind=="fact"{"verified"}else{"conditional"}}),
    );
}
fn directions(role: Role) -> &'static [(i32, i32)] {
    match role {
        Role::Bishop => &[(1, 1), (1, -1), (-1, 1), (-1, -1)],
        Role::Rook => &[(1, 0), (-1, 0), (0, 1), (0, -1)],
        Role::Queen => &[
            (1, 1),
            (1, -1),
            (-1, 1),
            (-1, -1),
            (1, 0),
            (-1, 0),
            (0, 1),
            (0, -1),
        ],
        _ => &[],
    }
}
fn ring_attacks(p: &Chess, color: Color) -> Vec<Square> {
    let b = p.board();
    let Some(king) = b.king_of(color) else {
        return vec![];
    };
    b.attacks_from(king)
        .into_iter()
        .filter(|sq| b.attacks_to(*sq, !color, b.occupied()).any())
        .collect()
}

pub fn facts(p: &Chess, m: Move, q: &Chess) -> Vec<Value> {
    let mut out = vec![];
    let b = q.board();
    let us = p.turn();
    let from = m.from().unwrap();
    let to = m.to();
    if q.checkers().count() > 1 {
        let mut squares = q.checkers().into_iter().collect::<Vec<_>>();
        squares.push(b.king_of(q.turn()).unwrap());
        emit(&mut out,"double_check","fact","Há dois atacantes dando xeque simultaneamente; uma resposta legal precisa remover os dois xeques.".into(),squares,q);
    }
    for (attacker, pc) in b {
        for &(dx, dy) in directions(pc.role) {
            let mut occupied = vec![];
            let mut path = vec![attacker];
            let (mut x, mut y) = (attacker.file() as i32 + dx, attacker.rank() as i32 + dy);
            while let Some(s) = square(x, y) {
                path.push(s);
                if b.piece_at(s).is_some() {
                    occupied.push(s);
                    if occupied.len() == 2 {
                        break;
                    }
                }
                x += dx;
                y += dy;
            }
            if occupied.len() != 2 || (!path.contains(&from) && !path.contains(&to)) {
                continue;
            }
            let (front, back) = (occupied[0], occupied[1]);
            let (a, z) = (b.piece_at(front).unwrap(), b.piece_at(back).unwrap());
            if a.color != pc.color && z.color == a.color {
                emit(&mut out,"xray","geometric",format!("O {} em {attacker} tem uma linha de raios X até {back}, atualmente bloqueada pela peça em {front}. A peça de trás ainda não é uma captura disponível nessa linha.",name(pc.role)),vec![attacker,front,back],q);
                if a.role == Role::King || value(a.role) > value(z.role) {
                    emit(&mut out,"skewer","geometric",format!("O {} em {attacker} alinha {} em {front} e {} em {back}: configuração de espeto. A retirada da peça da frente abre a linha; ganho forçado exige verificar as respostas.",name(pc.role),name(a.role),name(z.role)),vec![attacker,front,back],q);
                } else if z.role != Role::King && value(z.role) > value(a.role) {
                    emit(&mut out,"relative_pin","geometric",format!("O {} em {front} está entre o {} em {attacker} e a peça de maior valor em {back}. É uma cravada relativa: a peça pode mover legalmente, mas pode expor a de trás.",name(a.role),name(pc.role)),vec![attacker,front,back],q);
                }
            } else if a.color == pc.color
                && z.color != pc.color
                && directions(a.role).contains(&(dx, dy))
            {
                emit(&mut out,"battery","geometric",format!("{} em {attacker} e {} em {front} formam uma bateria alinhada até {back}. A peça da frente ainda bloqueia a de trás.",name(pc.role),name(a.role)),vec![attacker,front,back],q);
            }
        }
    }
    // Only report an overload configuration when the same piece is the sole geometric defender.
    let mut defended: std::collections::BTreeMap<Square, Vec<Square>> =
        std::collections::BTreeMap::new();
    for (target, pc) in b {
        if pc.role == Role::King
            || value(pc.role) < 300
            || b.attacks_to(target, !pc.color, b.occupied()).is_empty()
        {
            continue;
        }
        let defenders = b.attacks_to(target, pc.color, b.occupied());
        if defenders.count() == 1 {
            defended
                .entry(defenders.first().unwrap())
                .or_default()
                .push(target);
        }
    }
    for (defender, targets) in defended {
        if targets.len() < 2 {
            continue;
        }
        let mut squares = vec![defender];
        squares.extend(targets.iter().copied());
        emit(&mut out,"overload","geometric",format!("A peça em {defender} é a única defensora geométrica de {} peças atacadas ({}). É uma configuração de possível sobrecarga; isso não demonstra que ambas as defesas falhem.",targets.len(),targets.iter().map(ToString::to_string).collect::<Vec<_>>().join(", ")),squares,q);
    }
    let legal = q.legal_moves();
    for (s, pc) in b {
        if pc.color != q.turn()
            || matches!(pc.role, Role::King | Role::Pawn)
            || b.attacks_to(s, !pc.color, b.occupied()).is_empty()
        {
            continue;
        }
        let escapes = legal
            .iter()
            .filter(|r| r.from() == Some(s))
            .collect::<Vec<_>>();
        let safe = escapes.iter().any(|r| {
            let mut end = q.clone();
            end.play_unchecked(**r);
            end.board()
                .attacks_to(r.to(), !pc.color, end.board().occupied())
                .is_empty()
        });
        if !safe {
            emit(&mut out,"trapped_piece","heuristic",format!("O {} em {s} está atacado e não possui deslocamento legal para uma casa sem ataque geométrico. Isso indica mobilidade restrita; capturas, bloqueios e recursos táticos podem salvá-lo.",name(pc.role)),vec![s],q);
        }
    }
    if let Some(pc) = b
        .piece_at(to)
        .filter(|pc| pc.color == us && pc.role == Role::Knight)
    {
        let advanced = if us.is_white() {
            to.rank() as i32 >= 3
        } else {
            to.rank() as i32 <= 4
        };
        let pawns = b.by_role(Role::Pawn);
        let own = pawns & b.by_color(us);
        let enemy = pawns & b.by_color(!us);
        let support = own.into_iter().any(|s| b.attacks_from(s).contains(to));
        let challenge = enemy.into_iter().any(|s| {
            (s.file() as i32 - to.file() as i32).abs() == 1
                && if us.is_white() {
                    s.rank() as i32 > to.rank() as i32
                } else {
                    (s.rank() as i32) < to.rank() as i32
                }
        });
        if advanced && support && !challenge {
            emit(&mut out,"outpost","heuristic",format!("O {} em {to} ocupa uma casa avançada apoiada por peão, sem peões adversários nas colunas vizinhas à frente. É uma configuração de posto avançado, não uma garantia de permanência.",name(pc.role)),vec![to],q);
        }
    }
    if p.is_check() && !m.is_capture() && m.role() != Role::King {
        emit(&mut out,"interposition","fact",format!("O lance para {to} elimina o xeque por interposição de uma peça na linha de ataque."),vec![from,to,b.king_of(us).unwrap()],q);
    }
    for color in [Color::White, Color::Black] {
        let old = ring_attacks(p, color);
        let new = ring_attacks(q, color);
        if old.len() != new.len() {
            let king = b.king_of(color).unwrap();
            let mut squares = vec![king];
            squares.extend(new.iter().copied());
            emit(&mut out,"king_safety","geometric",format!("Na vizinhança do rei em {king}, {} casas passam a estar atacadas geometricamente, contra {} antes. A mudança descreve pressão, não uma conclusão de mate.",new.len(),old.len()),squares,q);
        }
    }
    let kings = (
        b.king_of(Color::White).unwrap(),
        b.king_of(Color::Black).unwrap(),
    );
    let (dx, dy) = (
        (kings.0.file() as i32 - kings.1.file() as i32).abs(),
        (kings.0.rank() as i32 - kings.1.rank() as i32).abs(),
    );
    if (dx == 0 && dy == 2) || (dy == 0 && dx == 2) {
        let middle = square(
            (kings.0.file() as i32 + kings.1.file() as i32) / 2,
            (kings.0.rank() as i32 + kings.1.rank() as i32) / 2,
        )
        .unwrap();
        if b.piece_at(middle).is_none() && super::mind_semantic::phase(q) == "Final" {
            emit(&mut out,"opposition","fact",format!("Os reis em {} e {} estão em oposição direta, separados pela casa vazia {middle}. O valor desse alinhamento depende dos peões e da vez de jogar.",kings.0,kings.1),vec![kings.0,middle,kings.1],q);
        }
    }
    // A blocking move can interrupt support without establishing any forced tactical gain.
    if !m.is_castle() {
        for (s, pc) in p.board() {
            if pc.color == us || directions(pc.role).is_empty() {
                continue;
            }
            for (target, victim) in p.board() {
                if victim.color != pc.color
                    || target == s
                    || victim.role == Role::King
                    || !p.board().attacks_from(s).contains(target)
                {
                    continue;
                }
                if shakmaty::attacks::between(s, target).contains(to)
                    && !b.attacks_from(s).contains(target)
                {
                    emit(&mut out,"interference","geometric",format!("A peça em {to} interrompe a linha do {} em {s}, que antes apoiava {target}. A interrupção geométrica não prova uma combinação vencedora.",name(pc.role)),vec![s,to,target],q);
                }
            }
        }
    }
    out.truncate(20);
    out
}

/// Identify a concrete motif witnessed by a legal principal variation, without claiming it is forced.
pub fn sequence(p: &Chess, moves: &[String]) -> Vec<Value> {
    if moves.len() < 3 {
        return vec![];
    }
    let mut board = p.clone();
    let mut positions = vec![board.clone()];
    let mut parsed = vec![];
    for text in moves.iter().take(8) {
        let Ok(m) = chess::mv(&board, text) else {
            return vec![];
        };
        parsed.push(m);
        board.play_unchecked(m);
        positions.push(board.clone());
    }
    let (a, r, c) = (parsed[0], parsed[1], parsed[2]);
    let mut out = vec![];
    if c.is_capture() {
        let target = c.to();
        let defender = r.from().unwrap();
        let old = p.board();
        let pressure = positions[1].is_check()
            || positions[1].board().attacks_from(a.to()).contains(defender)
            || (r.is_capture() && r.to() == a.to());
        if pressure
            && old.color_at(target) == Some(!p.turn())
            && old.attacks_from(defender).contains(target)
            && !positions[2].board().attacks_from(r.to()).contains(target)
        {
            emit(&mut out,"deflection","calculated",format!("Na variante calculada, a peça de {defender} vai a {} e deixa de apoiar {target}; em seguida ocorre a captura nessa casa. É um desvio demonstrado nessa linha, sem afirmar que todas as respostas sejam forçadas.",r.to()),vec![defender,r.to(),target],p);
            if a.is_capture()
                && r.is_capture()
                && r.to() == a.to()
                && old.attacks_from(defender).contains(a.to())
            {
                emit(&mut out,"overload","calculated",format!("Nessa variante, a defensora em {defender} recaptura em {} e deixa {target} para a captura seguinte. A linha demonstra duas responsabilidades da mesma peça; outras defesas precisam ser comparadas.",a.to()),vec![defender,a.to(),target],p);
            }
        }
    }
    if r.is_capture()
        && r.to() == a.to()
        && matches!(r.role(), Role::Queen | Role::Rook | Role::King)
        && (positions[3].is_check() || c.to() == r.to())
    {
        emit(&mut out,"attraction","calculated",format!("Na linha calculada, a captura em {} atrai a peça adversária para essa casa, seguida de {}. A sequência legal é uma demonstração da variante, não prova que a captura seja obrigatória.",r.to(),shakmaty::san::SanPlus::from_move(positions[2].clone(),c)),vec![a.from().unwrap(),a.to(),r.from().unwrap(),c.to()],p);
    }
    for f in &mut out {
        f["proof"] = json!({"type":"legal_variation","fen":chess::fen(p),"moves":moves.iter().take(3).collect::<Vec<_>>(),"forced":false});
        f["certainty"] = json!("line_witness");
    }
    out
}
