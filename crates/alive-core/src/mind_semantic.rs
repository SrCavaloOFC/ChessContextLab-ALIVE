//! Board facts and bounded, legal exchanges. Geometric attacks are never proof of a loss.
use super::*;
use shakmaty::{Chess, Color, Move, Position, Role, Square};

pub fn concepts() -> Value {
    json!([
        ["capture", "Captura"],
        ["castling", "Roque"],
        ["promotion", "Promoção"],
        ["mate", "Xeque-mate"],
        ["check", "Xeque"],
        ["development", "Desenvolvimento"],
        ["opening_theory", "Referência de abertura"],
        ["center", "Centro"],
        ["double_attack", "Ataque duplo"],
        ["activity", "Atividade"],
        ["pin", "Cravada absoluta"],
        ["relative_pin", "Cravada relativa"],
        ["skewer", "Espeto"],
        ["xray", "Raios X"],
        ["discovered_attack", "Ataque descoberto"],
        ["discovered_check", "Xeque descoberto"],
        ["double_check", "Xeque duplo"],
        ["legal_capture", "Captura legal favorável nas trocas locais"],
        ["engine_capture", "Captura na variante"],
        ["isolated_pawn", "Peão isolado"],
        ["doubled_pawn", "Peões dobrados"],
        ["backward_pawn", "Peão atrasado"],
        ["passed_pawn", "Peão passado"],
        ["open_file", "Coluna aberta"],
        ["semiopen_file", "Coluna semiaberta"],
        ["exchange", "Trocas locais"],
        ["mate_threat", "Resposta de mate"],
        ["back_rank_mate", "Mate de corredor"],
        ["tablebase", "Resultado Syzygy"],
        ["battery", "Bateria"],
        ["overload", "Sobrecarga"],
        ["deflection", "Desvio"],
        ["attraction", "Atração"],
        ["interference", "Interferência"],
        ["remove_defender", "Remoção do defensor"],
        ["trapped_piece", "Mobilidade restrita"],
        ["outpost", "Posto avançado"],
        ["weak_square", "Casa fraca estrutural"],
        ["prophylaxis", "Prevenção de mate imediato"],
        ["favorable_trade", "Troca material favorável local"],
        ["simplification", "Possibilidade de simplificação"],
        ["interposition", "Interposição"],
        ["king_safety", "Segurança do rei"],
        ["opposition", "Oposição"],
        ["long_range", "Longo alcance"],
        ["mobility", "Mobilidade"],
        ["coordination", "Coordenação"],
        ["sacrifice", "Oferta de material"],
        ["space", "Espaço"],
        ["underdefended", "Contagem de ataques e defesas"],
        ["key_squares", "Casas-chave"],
        ["rook_behind_passer", "Torre atrás do passado"],
        ["fortress", "Fortaleza verificada"],
        ["zugzwang", "Zugzwang verificado"],
        ["relocation", "Deslocamento"]
    ])
}

pub fn value(r: Role) -> i64 {
    match r {
        Role::Pawn => 100,
        Role::Knight => 320,
        Role::Bishop => 330,
        Role::Rook => 500,
        Role::Queen => 900,
        Role::King => 0,
    }
}
pub fn name(r: Role) -> &'static str {
    match r {
        Role::Pawn => "peão",
        Role::Knight => "cavalo",
        Role::Bishop => "bispo",
        Role::Rook => "torre",
        Role::Queen => "dama",
        Role::King => "rei",
    }
}
pub fn exchange(p: &Chess, m: Move, budget: u8) -> i64 {
    let gain = if m.is_en_passant() {
        100
    } else {
        m.capture().map(value).unwrap_or(0)
    } + m.promotion().map(|r| value(r) - 100).unwrap_or(0);
    let mut q = p.clone();
    q.play_unchecked(m);
    if budget == 0 {
        return gain;
    }
    let reply = q
        .legal_moves()
        .into_iter()
        .filter(|r| r.is_capture() && r.to() == m.to())
        .map(|r| exchange(&q, r, budget - 1))
        .max()
        .unwrap_or(0)
        .max(0);
    gain - reply
}
pub fn snapshot(p: &Chess) -> Value {
    let b = p.board();
    let mut pieces = json!({});
    let mut attacked = vec![];
    let mut undefended = vec![];
    let mut mat = json!({"white":0,"black":0});
    for (sq, pc) in b {
        let side = chess::color(pc.color);
        let key = sq.to_string();
        pieces[&key] = json!({"piece":pc.char().to_string(),"name":name(pc.role),"color":side});
        mat[side] = json!(integer(&mat, side, 0) + value(pc.role));
        let attackers = b.attacks_to(sq, !pc.color, b.occupied());
        let defenders = b.attacks_to(sq, pc.color, b.occupied());
        if defenders.is_empty() && pc.role != Role::King {
            undefended.push(key.clone())
        }
        if attackers.any() {
            attacked.push(json!({"square":key,"piece":pc.char().to_string(),"attackers":attackers.into_iter().map(|s|s.to_string()).collect::<Vec<_>>(),"defenders":defenders.into_iter().map(|s|s.to_string()).collect::<Vec<_>>(),"kind":"geometric"}))
        }
    }
    let captures=p.legal_moves().into_iter().filter(|m|m.is_capture()).map(|m|json!({"uci":chess::notation(p,&shakmaty::san::SanPlus::from_move(p.clone(),m).to_string()).unwrap_or_default(),"san":shakmaty::san::SanPlus::from_move(p.clone(),m).to_string(),"source":m.from().unwrap().to_string(),"target":m.to().to_string(),"exchange_cp":exchange(p,m,5),"kind":"local_exchange"})).collect::<Vec<_>>();
    json!({"pieces":pieces,"material":mat,"attacked":attacked,"undefended":undefended,"captures":captures,"check":p.is_check(),"legal":chess::legal(p)})
}
pub fn phase(p: &Chess) -> &'static str {
    let material = p
        .board()
        .into_iter()
        .filter(|(_, pc)| !matches!(pc.role, Role::Pawn | Role::King))
        .map(|(_, pc)| value(pc.role))
        .sum::<i64>();
    let home = [
        Square::B1,
        Square::C1,
        Square::F1,
        Square::G1,
        Square::B8,
        Square::C8,
        Square::F8,
        Square::G8,
    ]
    .iter()
    .filter(|s| matches!(p.board().role_at(**s), Some(Role::Knight | Role::Bishop)))
    .count();
    if material <= 2600 {
        "Final"
    } else if home >= 4 && material >= 5000 {
        "Abertura"
    } else {
        "Meio-jogo"
    }
}
fn add(out: &mut Vec<Value>, concept: &str, kind: &str, text: String, squares: Vec<String>) {
    out.push(json!({"concept":concept,"kind":kind,"text":text,"squares":squares}));
}
fn aligned(role: Role, a: Square, b: Square) -> bool {
    let df = (a.file() as i32 - b.file() as i32).abs();
    let dr = (a.rank() as i32 - b.rank() as i32).abs();
    match role {
        Role::Bishop => df == dr,
        Role::Rook => df == 0 || dr == 0,
        Role::Queen => df == dr || df == 0 || dr == 0,
        _ => false,
    }
}
pub fn facts(p: &Chess, m: Move, q: &Chess) -> Vec<Value> {
    let mut out = vec![];
    let from = m.from().unwrap();
    let to = m.to();
    let role = m.role();
    let us = p.turn();
    let b = q.board();
    let src = from.to_string();
    let dst = to.to_string();
    if m.is_en_passant() {
        let captured = Square::from_coords(to.file(), from.rank());
        add(
            &mut out,
            "capture",
            "fact",
            format!("O peão de {src} captura en passant o peão em {captured} e chega a {dst}."),
            vec![src.clone(), captured.to_string(), dst.clone()],
        );
    } else if m.is_capture() {
        add(
            &mut out,
            "capture",
            "fact",
            format!(
                "{} de {src} captura {} em {dst}{}.",
                name(role),
                name(m.capture().unwrap_or(Role::Pawn)),
                if m.is_en_passant() {
                    " por en passant"
                } else {
                    ""
                }
            ),
            vec![src.clone(), dst.clone()],
        );
    }
    if m.is_castle() {
        add(&mut out,"castling","fact","O roque movimenta o rei e a torre. A segurança depende das linhas adversárias restantes.".into(),vec![src.clone(),dst.clone()]);
    }
    if let Some(r) = m.promotion() {
        add(
            &mut out,
            "promotion",
            "fact",
            format!("O peão promove a {} em {dst}.", name(r)),
            vec![dst.clone()],
        );
    }
    if q.is_check() {
        add(
            &mut out,
            if q.is_checkmate() { "mate" } else { "check" },
            "fact",
            if q.is_checkmate() {
                "O lance dá xeque-mate: não existe resposta legal ao xeque.".into()
            } else {
                "O lance dá xeque. A resposta precisa eliminar o ataque ao rei.".into()
            },
            vec![b.king_of(q.turn()).unwrap().to_string()],
        );
    }
    if !m.is_castle() {
        if matches!(role, Role::Knight | Role::Bishop)
            && matches!(from.rank() as u8, 0 | 7)
            && !matches!(to.rank() as u8, 0 | 7)
        {
            add(
                &mut out,
                "development",
                "fact",
                format!(
                    "O {} sai da fileira inicial e passa a atuar em {dst}.",
                    name(role)
                ),
                vec![src.clone(), dst.clone()],
            );
        }
        let central = b
            .attacks_from(to)
            .into_iter()
            .filter(|s| [Square::D4, Square::E4, Square::D5, Square::E5].contains(s))
            .map(|s| s.to_string())
            .collect::<Vec<_>>();
        if !central.is_empty() {
            add(
                &mut out,
                "center",
                "geometric",
                format!(
                    "A peça em {dst} controla geometricamente {}.",
                    central.join(", ")
                ),
                std::iter::once(dst.clone()).chain(central).collect(),
            );
        }
        let targets = b
            .attacks_from(to)
            .into_iter()
            .filter(|s| {
                b.piece_at(*s)
                    .is_some_and(|pc| pc.color != us && pc.role != Role::Pawn)
            })
            .map(|s| s.to_string())
            .collect::<Vec<_>>();
        if targets.len() >= 2 {
            add(&mut out,"double_attack","geometric",format!("A peça em {dst} ataca {}. É um ataque duplo geométrico; o cálculo ainda precisa verificar as respostas.",targets.join(", ")),std::iter::once(dst.clone()).chain(targets).collect());
        }
        let before_attacks = p.board().attacks_from(from).count();
        let after_attacks = b.attacks_from(to).count();
        if after_attacks >= before_attacks + 4 {
            add(&mut out,"activity","heuristic",format!("A peça em {dst} alcança {} casas geometricamente, contra {} antes. Isso sugere maior atividade, sem provar vantagem.",after_attacks,before_attacks),vec![dst.clone()]);
        }
    }
    for (s, pc) in b {
        if matches!(pc.role, Role::Bishop | Role::Rook | Role::Queen) {
            if let Some(king) = b.king_of(!pc.color) {
                if aligned(pc.role, s, king) {
                    let between = shakmaty::attacks::between(s, king) & b.occupied();
                    if between.count() == 1 {
                        let pinned = between.first().unwrap();
                        if b.color_at(pinned) == Some(!pc.color) {
                            add(&mut out,"pin","fact",format!("{} em {} é o único bloqueador entre {} em {} e o rei em {}. Movê-lo fora dessa linha exporia o rei.",name(b.role_at(pinned).unwrap()),pinned,name(pc.role),s,king),vec![s.to_string(),pinned.to_string(),king.to_string()]);
                        }
                    }
                }
            }
            let old = p.board().attacks_from(s);
            let new = b.attacks_from(s);
            if pc.color == us && Some(s) != m.from() {
                let newly = (new & !old & b.by_color(!us))
                    .into_iter()
                    .filter(|t| b.role_at(*t) != Some(Role::Pawn))
                    .map(|s| s.to_string())
                    .collect::<Vec<_>>();
                if !newly.is_empty() {
                    add(&mut out,"discovered_attack","geometric",format!("A mudança de ocupação abre a linha do {} em {} até {}. A legalidade das capturas depende da vez e da segurança do rei.",name(pc.role),s,newly.join(", ")),std::iter::once(s.to_string()).chain(newly).collect());
                }
            }
        }
    }
    let mut candidates = q
        .legal_moves()
        .into_iter()
        .filter(|m| m.is_capture())
        .map(|m| (exchange(q, m, 5), m))
        .filter(|(v, _)| *v > 0)
        .collect::<Vec<_>>();
    candidates.sort_by_key(|(v, _)| -v);
    for (gain, r) in candidates.into_iter().take(2) {
        add(&mut out,"legal_capture","local_exchange",format!("A resposta legal {} captura em {}. Nas trocas locais dessa casa, o saldo é +{:.2} peões; lances intermediários e compensação exigem cálculo.",shakmaty::san::SanPlus::from_move(q.clone(),r),r.to(),gain as f64/100.),vec![r.from().unwrap().to_string(),r.to().to_string()]);
    }
    for color in [Color::White, Color::Black] {
        let pawns = b.by_role(Role::Pawn) & b.by_color(color);
        let enemy = b.by_role(Role::Pawn) & b.by_color(!color);
        for s in pawns {
            let file = s.file() as i32;
            let rank = s.rank() as i32;
            // Describe changed pawn structure, rather than repeat unrelated pawns on every move.
            if role != Role::Pawn && !m.is_capture() {
                continue;
            }
            if !pawns
                .into_iter()
                .any(|t| (t.file() as i32 - file).abs() == 1)
            {
                add(
                    &mut out,
                    "isolated_pawn",
                    "fact",
                    format!(
                        "O peão {} em {s} não possui peões da mesma cor nas colunas vizinhas.",
                        if color.is_white() { "branco" } else { "negro" }
                    ),
                    vec![s.to_string()],
                );
            }
            if pawns.into_iter().any(|t| t != s && t.file() == s.file()) {
                add(
                    &mut out,
                    "doubled_pawn",
                    "fact",
                    format!(
                        "Há peões {} dobrados na coluna {}.",
                        if color.is_white() {
                            "brancos"
                        } else {
                            "negros"
                        },
                        s.file()
                    ),
                    vec![s.to_string()],
                );
            }
            if !enemy.into_iter().any(|t| {
                (t.file() as i32 - file).abs() <= 1
                    && if color.is_white() {
                        t.rank() as i32 > rank
                    } else {
                        (t.rank() as i32) < rank
                    }
            }) {
                add(&mut out,"passed_pawn","fact",format!("O peão em {s} é passado pela estrutura de peões. Isso não garante promoção."),vec![s.to_string()]);
            }
        }
    }
    if matches!(role, Role::Rook | Role::Queen) && !m.is_castle() {
        let pawns = b.by_role(Role::Pawn) & shakmaty::Bitboard::from_file(to.file());
        if pawns.is_empty() {
            add(
                &mut out,
                "open_file",
                "fact",
                format!("A coluna {} da peça em {dst} não contém peões.", to.file()),
                vec![dst.clone()],
            );
        } else if (pawns & b.by_color(us)).is_empty() {
            add(
                &mut out,
                "semiopen_file",
                "fact",
                format!(
                    "A coluna {} não contém peões da cor da peça em {dst}.",
                    to.file()
                ),
                vec![dst.clone()],
            );
        }
    }
    if m.is_capture() {
        add(&mut out,"exchange","local_exchange",format!("O saldo das trocas legais na casa {dst}, com limite de cinco recapturas, é {:+.2} peões. Essa conta ignora recursos intermediários.",exchange(p,m,5) as f64/100.),vec![dst.clone()]);
    }
    out.extend(super::mind_patterns::facts(p, m, q));
    out.extend(super::mind_strategy::facts(p, m, q));
    if phase(q) == "Final" {
        out.extend(super::mind_endgames::facts(q));
    }
    if out.is_empty() {
        add(&mut out,"relocation","fact",format!("O {} se desloca de {src} para {dst}. Nenhum motivo adicional foi confirmado pelos detectores nesta posição.",name(role)),vec![src,dst]);
    }
    out
}
