//! Persistent review assistance, with progressive payloads and legal miniatures.
use super::*;
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use shakmaty::Position;
pub fn state(a: &Alive, game: &str, ply: i64) -> Result<Value> {
    let raw:Option<String>=a.db.query_row("SELECT json_object('level',level,'requests',requests,'solution_revealed',json(CASE WHEN solution_revealed=1 THEN 'true' ELSE 'false' END),'stamp',stamp) FROM mind_hints WHERE game=? AND ply=?",params![game,ply],|row|row.get(0)).optional().map_err(error)?;
    let mut state = if let Some(raw) = raw {
        decode(&raw)?
    } else {
        json!({"level":0,"requests":0,"solution_revealed":false})
    };
    let (legacy,revealed):(i64,i64)=a.db.query_row("SELECT coalesce(max(hints),0),coalesce(max(json_extract(body,'$.solution_revealed')),0) FROM mind_attempts WHERE game=? AND ply=?",params![game,ply],|row|Ok((row.get(0)?,row.get(1)?))).map_err(error)?;
    state["level"] = json!(integer(&state, "level", 0).max(legacy).clamp(0, 6));
    state["solution_revealed"] =
        json!(flag(&state, "solution_revealed") || revealed != 0 || legacy >= 6);
    Ok(state)
}
pub fn record(a: &Alive, game: &str, ply: i64, level: i64, revealed: bool) -> Result<Value> {
    a.db.execute("INSERT INTO mind_hints(game,ply,level,requests,solution_revealed,stamp) VALUES(?,?,?,1,?,?) ON CONFLICT(game,ply) DO UPDATE SET level=max(level,excluded.level),requests=requests+1,solution_revealed=max(solution_revealed,excluded.solution_revealed),stamp=excluded.stamp",params![game,ply,level,revealed,stamp()]).map_err(error)?;
    state(a, game, ply)
}
pub fn summary(a: &Alive) -> Result<Value> {
    let raw:String=a.db.query_row("SELECT json_object('positions',count(*),'requests',coalesce(sum(requests),0),'solution_positions',coalesce(sum(solution_revealed),0),'independence_proven',json('false')) FROM mind_hints",[],|row|row.get(0)).map_err(error)?;
    decode(&raw)
}
pub fn request(a: &Alive, g: &Value, d: &Value) -> Result<Value> {
    let ply = integer(d, "ply", 0);
    if ply < 1 || ply as usize > list(&g["history"]).len() {
        return Err("Selecione um movimento válido para pedir ajuda.".into());
    }
    let game = string(g, "id");
    if d["cmd"] == "hintState" {
        return state(a, game, ply);
    }
    let e = super::mind::entry(a, g, ply as usize)?;
    if d["cmd"] == "reviewExposure" {
        return record(a, game, ply, 6, true);
    }
    let level = integer(d, "level", 0);
    if !(1..=6).contains(&level) {
        return Err("Escolha um nível de dica entre 1 e 6.".into());
    }
    let key=format!("{:x}",Sha256::digest(json!({"rules":super::mind::RULES,"format":"review-hints-1","fen":e["fen_before"],"best":e["before"]["best"],"depth":e["before"]["depth"],"after_best":e["after"]["best"]}).to_string().as_bytes()));
    if let Some(expected) = d["evidence"].as_str().filter(|v| !v.is_empty()) {
        if expected != key {
            return Err(
                "A análise foi refinada. Reabra a tentativa para reiniciar as dicas desta posição."
                    .into(),
            );
        }
    }
    let mut hint = json!({"level":level,"evidence":key,"fen":e["fen_before"],"text":"Antes de decidir, quais são os xeques, capturas e ameaças?","squares":[],"region":[],"positions":[],"line":[],"solution_revealed":false,"notice":"Ajuda registrada em contexto de revisão; não comprova solução independente nem altera rating."});
    let p = super::mind::board_at(g, ply as usize - 1)?;
    if level >= 2 {
        let best = string(&e["before"], "best");
        let m = chess::mv(&p, best)?;
        let source = m.from().unwrap().to_string();
        let mut q = p.clone();
        q.play_unchecked(m);
        if level == 2 {
            let facts = super::mind_semantic::facts(&p, m, &q);
            let concepts = super::mind_semantic::concepts();
            let concept = facts
                .iter()
                .find(|f| {
                    !["relocation", "opening_theory", "mobility", "space"]
                        .contains(&string(f, "concept"))
                })
                .map(|f| string(f, "concept"))
                .unwrap_or("activity");
            let label = list(&concepts)
                .iter()
                .find(|c| c[0] == concept)
                .and_then(|c| c[1].as_str())
                .unwrap_or("Observação");
            hint["text"]=json!(format!("Investigue este conceito na alternativa calculada: {label}. Compare as respostas antes de escolher."));
            hint["concept"] = json!(concept);
        } else if level == 3 {
            let files = if source.as_bytes()[0] <= b'd' {
                "abcd"
            } else {
                "efgh"
            };
            let ranks = if source.as_bytes()[1] <= b'4' {
                "1234"
            } else {
                "5678"
            };
            hint["region"] = json!(files
                .chars()
                .flat_map(|file| ranks.chars().map(move |rank| format!("{file}{rank}")))
                .collect::<Vec<_>>());
            hint["text"]=json!(format!("Observe a região das colunas {} a {} e fileiras {} a {}. A marcação cobre 16 casas, sem indicar ainda a peça exata.",&files[..1],&files[3..],&ranks[..1],&ranks[3..]));
        } else if level == 4 {
            hint["squares"] = json!([source]);
            hint["text"]=json!(format!("Observe o {} em {source}. Qual destino resolve o problema sem ignorar as respostas?",super::mind_semantic::name(m.role())));
        } else if level == 5 {
            // The original move's reply is shown on its own board, not passed
            // off as a reply legal before that original move has happened.
            let actual = super::mind::board_at(g, ply as usize)?;
            let response = string(&e["after"], "best");
            let candidate = chess::mv(&actual, response).ok().map(|reply| {
                let mut next = actual.clone();
                next.play_unchecked(reply);
                (reply, next)
            });
            if let Some((reply, next)) =
                candidate.filter(|(reply, next)| reply.is_capture() || next.is_check())
            {
                hint["text"]=json!("Resposta de xeque/captura na variante após o lance original. A demonstração é separada; não afirma que essa resposta seja forçada ou que a captura garanta ganho.");
                hint["positions"] = json!([chess::fen(&actual), chess::fen(&next)]);
                hint["line"] =
                    json!([shakmaty::san::SanPlus::from_move(actual.clone(), reply).to_string()]);
                hint["demo_kind"] = json!("reply_after_original_move");
            } else {
                hint["text"]=json!("Não há uma resposta imediata de xeque/captura identificada neste critério. Compare as defesas e as variantes antes de concluir que existe uma ameaça.");
            }
        } else {
            let line = list(&e["before"]["lines"])
                .first()
                .ok_or("Variante ainda não disponível.")?;
            let mut board = p.clone();
            let mut positions = vec![chess::fen(&board)];
            for text in texts(&line["moves"])? {
                let movement = chess::mv(&board, &text)?;
                board.play_unchecked(movement);
                positions.push(chess::fen(&board));
            }
            hint["text"]=json!(format!("Solução indicada pela busca: {}. A variante é calculada, não disputada e não comprova que todas as respostas sejam forçadas.",string(&e["before"],"best_san")));
            hint["positions"] = json!(positions);
            hint["line"] = line["san"].clone();
            hint["demo_kind"] = json!("calculated_solution");
            hint["solution"] = json!({"uci":best,"san":e["before"]["best_san"]});
            hint["solution_revealed"] = json!(true);
        }
    }
    hint["assistance"] = record(a, game, ply, level, level == 6)?;
    Ok(hint)
}
