//! Short feedback uses legal PV witnesses and the existing MIND board facts.
use super::*;
use shakmaty::{san::SanPlus, Chess, Position, Role, Square};

fn piece_name(role: Role) -> String {
    format!(
        "{} {}",
        if matches!(role, Role::Queen | Role::Rook) {
            "a"
        } else {
            "o"
        },
        super::mind_semantic::name(role)
    )
}

fn visual_steps(p: &Chess, line: &[String]) -> Result<Vec<Value>> {
    let mut position = p.clone();
    let mut steps = vec![];
    for uci in line {
        let m = chess::mv(&position, uci)?;
        let from: Square = uci[..2].parse().map_err(error)?;
        let to: Square = uci[2..4].parse().map_err(error)?;
        let own = position.turn() == p.turn();
        let before = chess::fen(&position);
        let san = SanPlus::from_move(position.clone(), m).to_string();
        let mut text = if m.is_castle() {
            format!(
                "{} faz o roque: o rei sai de {from} e vai para {to}, junto com a torre.",
                if own { "Você" } else { "O adversário" }
            )
        } else {
            format!(
                "{} move {} de {from} para {to}.",
                if own { "Você" } else { "O adversário" },
                piece_name(m.role())
            )
        };
        let captured = if m.is_en_passant() {
            Some(Role::Pawn)
        } else {
            m.capture()
        };
        let capture_square = captured.map(|_| {
            if m.is_en_passant() {
                format!("{}{}", &uci[2..3], &uci[1..2])
            } else {
                to.to_string()
            }
        });
        if let Some(role) = captured {
            text.push_str(&format!(
                " Nesse movimento, captura {} {}{}.",
                piece_name(role),
                if own { "do adversário" } else { "do seu lado" },
                if m.is_en_passant() {
                    " por en passant, retirando o peão da casa ao lado"
                } else {
                    ""
                }
            ));
        }
        if let Some(role) = m.promotion() {
            text.push_str(&format!(
                " O peão se transforma em {}.",
                super::mind_semantic::name(role)
            ));
        }
        position.play_unchecked(m);
        if position.is_checkmate() {
            text.push_str(" É xeque-mate: o rei não tem defesa legal.");
        } else if position.is_check() {
            text.push_str(" O rei fica em xeque e precisa de uma resposta.");
        }
        steps.push(json!({"uci":uci,"san":san,"from":from.to_string(),"to":to.to_string(),"role":super::mind_semantic::name(m.role()),"actor":if own{"player"}else{"opponent"},"description":text,"before":before,"fen":chess::fen(&position),"capture":captured.map(super::mind_semantic::name),"captureSquare":capture_square,"promotion":m.promotion().map(super::mind_semantic::name),"castle":m.is_castle(),"check":chess::check(&position),"mate":position.is_checkmate()}));
    }
    Ok(steps)
}

pub fn explain(
    p: &Chess,
    uci: &str,
    verdict: &str,
    actual: Option<&Value>,
    reference: Option<&Value>,
    mate: i64,
) -> Result<Value> {
    let played = SanPlus::from_move(p.clone(), chess::mv(p, uci)?).to_string();
    let mut q = p.clone();
    q.play_unchecked(chess::mv(p, uci)?);
    let mut line = actual
        .and_then(|a| texts(&a["moves"]).ok())
        .unwrap_or_else(|| vec![uci.into()]);
    if line.first().map(String::as_str) != Some(uci) {
        return Err("A análise não corresponde à sua jogada.".into());
    }
    if actual.is_none() && !q.is_game_over() {
        if let Some(m) = chess::legal(&q).first() {
            line.push(m.clone());
        }
    }
    let depth = actual.map(|a| integer(a, "depth", 0)).unwrap_or(0);
    let mut reasons = vec![];
    if verdict == "accepted" {
        reasons.push("Alternativa aceita nesta análise.".to_owned());
    } else if verdict == "uncertain" {
        reasons.push("A análise ainda é inconclusiva; não há evidência suficiente para classificar sua jogada como inferior.".to_owned());
    } else if q.is_stalemate() {
        reasons.push("Seu lance deixa o adversário sem jogadas legais e sem xeque: é afogamento, portanto empate.".into());
    } else if q.is_insufficient_material() {
        reasons.push(
            "Esse lance deixa material insuficiente para dar mate: a posição é de empate.".into(),
        );
    } else if verdict == "inferior" && mate == 1 {
        reasons.push("O objetivo é dar mate em um lance. Sua jogada não dá mate: o adversário ainda tem uma resposta legal.".into());
    } else if verdict == "inferior" && mate > 0 {
        reasons.push(format!("A busca não confirmou com essa jogada o mate no limite de {mate} lance(s), ao contrário da continuação de referência."));
    } else if verdict == "inferior" && reference.is_some_and(|r| integer(r, "mate", 0) > 0) {
        reasons.push(format!("A busca encontra uma oportunidade de mate em até {} lance(s) em outras continuações; com sua escolha, esse mate no mesmo prazo não foi confirmado.",integer(reference.unwrap(),"mate",0)));
    } else if verdict == "inferior" && actual.is_some_and(|a| integer(a, "mate", 0) < 0) {
        reasons.push(
            "A busca encontra uma continuação de mate contra o seu lado após essa escolha.".into(),
        );
    }
    let mut plain = reasons.clone();
    let mut facts = vec![];
    if let Some(reply) = line.get(1) {
        let m = chess::mv(&q, reply)?;
        let san = SanPlus::from_move(q.clone(), m).to_string();
        let mut end = q.clone();
        end.play_unchecked(m);
        if m.is_capture() || end.is_check() {
            facts = super::mind_semantic::facts(&q, m, &end)
                .into_iter()
                .filter(|f| ["mate", "capture", "check"].contains(&string(f, "concept")))
                .take(2)
                .collect();
        }
        reasons.push(format!("Após {played}, o adversário pode responder {san}."));
        for fact in &facts {
            reasons.push(string(fact, "text").to_owned());
        }
    }
    let shown = line.iter().take(6).cloned().collect::<Vec<_>>();
    let steps = visual_steps(p, &shown)?;
    if let Some(first) = steps.first() {
        plain.push(string(first, "description").to_owned());
    }
    if let Some(reply) = steps.get(1) {
        plain.push(format!(
            "Veja uma resposta possível: {}",
            string(reply, "description")
        ));
    }
    let (end, _) = chess::move_line(&chess::fen(p), &shown, false)?;
    let loss = chess::material(p, p.turn()) - chess::material(&end, p.turn());
    if loss > 0 {
        reasons.push(format!("Nessa variante legal, seu saldo material cai em {loss} ponto(s) no trecho mostrado. Isso descreve a linha calculada, não todas as defesas possíveis."));
        plain.push(format!("Na sequência mostrada, você termina com {loss} ponto(s) de material a menos. Acompanhe a continuação para observar as trocas."));
    }
    if let (Some(a), Some(r)) = (actual, reference) {
        reasons.push(format!("Na busca de profundidade {depth}, sua opção recebe {} e a referência {} (avaliações para o seu lado).",string(a,"text"),string(r,"text")));
    }
    if verdict != "accepted" {
        reasons.push(
            "Tente outra jogada desta mesma posição; os lances anteriores foram mantidos.".into(),
        );
        plain.push(
            "Agora tente outra jogada da mesma posição. Seus lances corretos continuam salvos."
                .into(),
        );
    }
    let summary = reference
        .map(|r| json!({"cp":r["cp"],"mate":r["mate"],"text":r["text"],"depth":r["depth"]}));
    Ok(
        json!({"verdict":verdict,"uci":uci,"played":played,"fen":chess::fen(p),"why":reasons.join(" "),"plainWhy":plain.join(" "),"steps":steps,"mateLimit":mate,"actual":actual,"reference":summary,"depth":depth,"facts":facts,"line":shown,"source":if actual.is_some(){"stockfish"}else{"legal_board"},"forced":false}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn visual_reply_names_the_actual_attacker_and_capture_without_notation() {
        let p = Chess::default();
        let original = chess::fen(&p);
        let line = ["e2e4", "d7d5", "e4d5", "d8d5"].map(str::to_owned);
        let steps = visual_steps(&p, &line).unwrap();
        assert_eq!(steps[3]["actor"], "opponent");
        assert_eq!(steps[3]["role"], "dama");
        assert_eq!(steps[3]["capture"], "peão");
        assert_eq!(steps[3]["captureSquare"], "d5");
        assert!(string(&steps[3], "description").contains("dama de d8 para d5"));
        assert!(!string(&steps[3], "description").contains("Qxd5"));
        assert_eq!(chess::fen(&p), original);
    }
    #[test]
    fn visual_steps_preserve_special_move_geometry() {
        for (fen, uci, capture, promotion, castle) in [
            (
                "7k/8/8/3pP3/8/8/8/6K1 w - d6 0 1",
                "e5d6",
                Some("d5"),
                None,
                false,
            ),
            (
                "7k/P7/8/8/8/8/8/6K1 w - - 0 1",
                "a7a8n",
                None,
                Some("cavalo"),
                false,
            ),
            ("4k3/8/8/8/8/8/8/4K2R w K - 0 1", "e1g1", None, None, true),
        ] {
            let p = chess::board(fen, false).unwrap();
            let s = visual_steps(&p, &[uci.to_owned()]).unwrap();
            assert_eq!(s[0]["captureSquare"].as_str(), capture);
            assert_eq!(s[0]["promotion"].as_str(), promotion);
            assert_eq!(s[0]["castle"], castle);
            assert_eq!(
                s[0]["fen"],
                chess::fen(&chess::move_line(fen, &[uci.to_owned()], false).unwrap().0)
            );
        }
    }
    #[test]
    fn feedback_distinguishes_draw_from_failure_to_mate() {
        let p = chess::board("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1", false).unwrap();
        let f = explain(&p, "f7e6", "inferior", None, None, 1).unwrap();
        assert!(string(&f, "why").contains("afogamento"));
        assert_eq!(f["source"], "legal_board");
    }
    #[test]
    fn unknown_and_invalid_variations_cannot_become_proven_losses() {
        let p = Chess::default();
        let a = json!({"moves":["e2e4","e7e5"],"depth":6,"cp":0,"text":"0,00"});
        let f = explain(&p, "e2e4", "uncertain", Some(&a), None, 0).unwrap();
        assert_eq!(f["verdict"], "uncertain");
        assert_eq!(f["forced"], false);
        assert!(string(&f, "why").contains("não há evidência suficiente"));
        assert!(explain(&p, "d2d4", "inferior", Some(&a), None, 0).is_err());
        assert!(explain(
            &p,
            "e2e4",
            "inferior",
            Some(&json!({"moves":["e2e4","e7e5","e2e3"]})),
            None,
            0
        )
        .is_err());
    }
}
