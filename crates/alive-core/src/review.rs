use super::*;
use shakmaty::{Chess, Color, Position, Role};

fn compare(ply: usize, record: &Value, before: &Value, after: &Value, p: &Chess) -> Value {
    let same = record["uci"] == before["uci"];
    let (a, b) = (before["cp"].as_i64(), after["cp"].as_i64());
    let (m1, m2) = (integer(before, "mate", 0), integer(after, "mate", 0));
    let mut loss = a.zip(b).map(|(a, b)| (a - b).max(0));
    let mut missed = Value::Null;
    let level = if same {
        if loss.is_some() {
            loss = Some(0);
        }
        "best"
    } else if m1 > 0 && m2 <= 0 {
        missed = json!("Mate perdido");
        "blunder"
    } else if m2 < 0 && m1 >= 0 {
        "blunder"
    } else {
        match loss {
            None => "good",
            Some(n) if n <= 30 => "good",
            Some(n) if n <= 80 => "inaccuracy",
            Some(n) if n <= 160 => "mistake",
            _ => "blunder",
        }
    };
    if !same && missed.is_null() && (loss.is_some_and(|n| n >= 80) || level == "blunder") {
        let gain = integer(before, "gain", 0);
        let played_gain = integer(after, "balance", 0) - integer(before, "balance", 0)
            + integer(after, "gain", 0);
        if gain > 0 && gain > played_gain {
            missed = json!(format!("Ganho material possível (+{gain})"));
        } else if a.is_some_and(|n| n >= 100) && b.is_none_or(|n| n < 100) {
            missed = json!("Vantagem desperdiçada");
        }
    }
    let label = match level {
        "best" => "Melhor lance",
        "good" => "Preciso",
        "inaccuracy" => "Imprecisão",
        "mistake" => "Erro",
        _ => "Erro grave",
    };
    let phase = if p.board().occupied().count() <= 10 {
        "Final"
    } else if p.fullmoves().get() <= 10 {
        "Abertura"
    } else {
        "Meio-jogo"
    };
    let mut category = missed.as_str().unwrap_or(phase).to_owned();
    let best = string(before, "best");
    let mut why = format!("A busca preferiu {best}.");
    if level == "best" {
        why = "Seu lance foi a primeira escolha da busca.".into();
    } else if missed == "Mate perdido" {
        why = "A busca encontrou mate antes do lance e não o confirmou depois.".into();
    } else if let Ok(m) = chess::mv(p, string(after, "uci")) {
        if m.is_capture() {
            let role = p.board().role_at(m.to()).unwrap_or(Role::Pawn);
            let piece = match role {
                Role::Pawn => "peão",
                Role::Knight => "cavalo",
                Role::Bishop => "bispo",
                Role::Rook => "torre",
                Role::Queen => "dama",
                Role::King => "rei",
            };
            why = format!(
                "Na variante do motor, {} captura {piece} em {}.",
                string(after, "best"),
                m.to()
            );
            if p.board()
                .attacks_to(m.to(), !p.turn(), p.board().occupied())
                .is_empty()
            {
                category = "Peça sem defesa".into();
                why.push_str(" Nenhuma peça da sua cor controla essa casa após o seu lance.");
            } else {
                category = "Captura na resposta".into();
                why.push_str(" A casa tem defesa. Confira a sequência de trocas na variante.");
            }
        } else {
            let mut q = p.clone();
            q.play_unchecked(m);
            if q.is_check() {
                category = "Resposta com xeque".into();
                why = format!(
                    "A resposta {} dá xeque e obriga a resolver a ameaça ao rei.",
                    string(after, "best")
                );
            } else {
                why.push_str(&format!(
                    " Após {}, a resposta indicada é {}.",
                    string(record, "san"),
                    string(after, "best")
                ));
            }
        }
    }
    json!({"ply":ply,"played":record["san"],"best":before["best"],"best_uci":before["uci"],"line":before["line"],"depth":before["depth"],"loss":loss,"label":label,"level":level,"missed":missed,"alternatives":before["alternatives"],"before":before["text"],"after":after["text"],"phase":phase,"category":category,"why":why,"reply":after["line"].as_str().unwrap_or("")})
}
pub fn work(state: State, key: String) {
    let prepared: Result<_> = (|| {
        let mut a = state.lock().map_err(error)?;
        let job = a.jobs.get_mut(&key).ok_or("Tarefa ausente")?;
        if job["status"] != "scheduled" {
            return Err("Tarefa já iniciada".into());
        }
        job["status"] = json!("running");
        let token = string(job, "token").to_owned();
        let settings = job["settings"].clone();
        let g = a.get_game(&key)?;
        let prefs = a.prefs()?;
        let path = if string(&prefs, "engine_path").is_empty() {
            a.resources
                .join("engine/stockfish/stockfish-windows-x86-64.exe")
        } else {
            PathBuf::from(string(&prefs, "engine_path"))
        };
        let signal = a.review_cancel.get(&key).cloned().ok_or("Tarefa ausente")?;
        Ok((g, settings, prefs, path, token, signal))
    })();
    let Ok((mut g, settings, prefs, path, token, signal)) = prepared else {
        return;
    };
    let result: Result<Value> = (|| {
        let time = stamp();
        let mut engine = Engine::spawn(&path)?;
        engine.set_background(true);
        engine.configure(
            integer(&settings, "threads", 2).min(4) as u32,
            integer(&settings, "hash", 128).min(512) as u32,
            &endtables::engine_path(string(&prefs, "syzygy")),
        )?;
        let initial = g["source"]["initial"].as_str().unwrap_or(chess::INITIAL);
        let mut p = chess::board(initial, flag(&g, "chess960"))?;
        let side = if flag(&g, "side") {
            Color::White
        } else {
            Color::Black
        };
        let history = list(&g["history"]);
        let mut entries = vec![];
        let mut scores = vec![];
        let mut previous = None;
        let mut previous_board = p.clone();
        let cancelled = || {
            state
                .lock()
                .ok()
                .and_then(|a| a.jobs.get(&key).cloned())
                .is_none_or(|j| j["token"] != token || flag(&j, "cancel"))
        };
        let evaluate = |engine: &mut Engine, p: &Chess, side: Color| -> Result<Value> {
            if chess::outcome(p, None).is_some() {
                return chess::evaluation(p, &[], side);
            }
            let count = if p.turn() == side {
                integer(&settings, "multipv", 2) as usize
            } else {
                1
            };
            let lines = engine.analyse_lines(
                p,
                &chess::fen(p),
                &[],
                integer(&settings, "search_ms", 1200) as u64,
                integer(&settings, "depth", 14) as u32,
                20,
                count,
                &signal,
            )?;
            chess::evaluation(p, &lines, side)
        };
        for i in 0..=history.len() {
            if cancelled() {
                return Err("Análise interrompida.".into());
            }
            let current = evaluate(&mut engine, &p, side)?;
            scores.push(json!({"text":current["text"],"cp":current["cp"],"mate":current["mate"]}));
            if let Some(prev) = previous.take() {
                if flag(&g, "local") || p.turn() != side {
                    let (before, after) = if flag(&g, "local") && p.turn() == side {
                        (
                            evaluate(&mut engine, &previous_board, !side)?,
                            evaluate(&mut engine, &p, !side)?,
                        )
                    } else {
                        (prev, current.clone())
                    };
                    entries.push(compare(i, &history[i - 1], &before, &after, &p));
                }
            }
            previous = Some(current);
            if let Ok(mut a) = state.lock() {
                if let Some(job) = a.jobs.get_mut(&key) {
                    job["done"] = json!(i + 1);
                }
            }
            if i < history.len() {
                previous_board = p.clone();
                p.play_unchecked(chess::mv(&p, string(&history[i], "uci"))?);
            }
        }
        let losses = entries
            .iter()
            .filter_map(|e| e["loss"].as_f64())
            .collect::<Vec<_>>();
        Ok(
            json!({"entries":entries,"seconds":(stamp()-time).max(0.),"scores":scores,"depth":settings["depth"],"engine":engine.name,"cp_count":losses.len(),"accuracy":stats::accuracy(&entries),"average":if losses.is_empty(){None}else{Some((losses.iter().sum::<f64>()/losses.len() as f64*10.).round()/10.)}}),
        )
    })();
    if let Ok(mut a) = state.lock() {
        if a.jobs.get(&key).is_none_or(|j| j["token"] != token) {
            return;
        }
        let cancelled = a.jobs.remove(&key).is_some_and(|j| flag(&j, "cancel"));
        a.review_cancel.remove(&key);
        if a.get_game(&key)
            .is_ok_and(|old| old["revision"] == g["revision"])
        {
            match result {
                Ok(result) if !cancelled => {
                    if !g["review"].is_null() {
                        let _ = a.db.execute(
                            "INSERT INTO reviews VALUES(?,?,?)",
                            rusqlite::params![key, stamp(), g["review"].to_string()],
                        );
                    }
                    g["review"] = result;
                    g["analysis_error"] = json!("");
                }
                Err(e) => g["analysis_error"] = json!(e),
                _ => g["analysis_error"] = json!("Análise interrompida."),
            };
            let _ = a.save_game(&mut g);
        }
    }
}
