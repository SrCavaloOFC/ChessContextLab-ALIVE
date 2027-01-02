//! Neutral, context-bound analysis of a selected review move. No game or score writes.
use super::*;
use sha2::Digest;
use shakmaty::Position;
use std::sync::atomic::Ordering;
fn selection(a: &mut Alive, viewer: &str, generation: i64) -> bool {
    let now = stamp();
    a.review_selections
        .retain(|_, (_, seen)| *seen > now - 3600.);
    if !a.review_selections.contains_key(viewer) && a.review_selections.len() >= 128 {
        if let Some(oldest) = a
            .review_selections
            .iter()
            .min_by(|a, b| a.1 .1.total_cmp(&b.1 .1))
            .map(|(key, _)| key.clone())
        {
            a.review_selections.remove(&oldest);
        }
    }
    let current = a
        .review_selections
        .entry(viewer.to_owned())
        .or_insert((generation, now));
    if generation < current.0 {
        return false;
    }
    *current = (generation, now);
    true
}
pub(super) fn line(g: &Value, d: &Value) -> Result<Value> {
    let anchor = integer(d, "anchor", 0);
    if anchor < 0 || anchor as usize > list(&g["history"]).len() {
        return Err("Origem da variante inválida.".into());
    }
    let path = texts(&d["moves"])?;
    if path.len() > 64 {
        return Err("Uma variante permite até 64 meios-lances.".into());
    }
    let start = super::mind::board_at(g, anchor as usize)?;
    let mut p = start.clone();
    let mut records = vec![];
    let mut positions = vec![chess::fen(&p)];
    for u in path {
        if p.is_game_over() {
            return Err("A variante excede o fim da partida.".into());
        }
        let u = chess::notation(&p, &u)?;
        let m = chess::mv(&p, &u)?;
        let san = shakmaty::san::SanPlus::from_move(p.clone(), m).to_string();
        p.play_unchecked(m);
        records.push(json!({"uci":u,"san":san,"fen":chess::fen(&p),"check":chess::check(&p)}));
        positions.push(chess::fen(&p));
    }
    Ok(
        json!({"anchor":anchor,"records":records,"positions":positions,"legal":chess::legal(&p),"fen":chess::fen(&p),"context":"variant","rules":super::mind::RULES}),
    )
}
pub(super) fn study(a: &mut Alive, d: &Value) -> Result<Value> {
    let initial = if string(d,"fen").is_empty(){chess::INITIAL}else{string(d,"fen")};
    let moves = texts(&d["moves"])?;
    if moves.len()>1000{return Err("Analise até 1000 meios-lances por linha.".into());}
    let (_,history)=chess::move_line(initial,&moves,flag(d,"chess960"))?;
    let identity=format!("analysis-{:x}",sha2::Sha256::digest(json!([initial,moves,flag(d,"chess960")]).to_string().as_bytes()));
    let g=json!({"id":identity,"source":{"initial":initial},"history":history,"finished":true,"analysis_only":true,"chess960":flag(d,"chess960")});
    let mut request=d.clone();
    request.as_object_mut().unwrap().remove("moves");
    prepare(a,&g,&request)
}
pub(super) fn prepare(a: &mut Alive, g: &Value, d: &Value) -> Result<Value> {
    let viewer = string(d, "viewer");
    if viewer.is_empty()
        || viewer.len() > 64
        || !viewer
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-')
    {
        return Err("Identificador de revisão inválido.".into());
    }
    let generation = integer(d, "generation", 0).max(0);
    if !selection(a, viewer, generation) {
        return Err("Seleção substituída por uma revisão mais recente.".into());
    }
    let mut analysed = g.clone();
    let (ply, context) = if d["moves"].is_array() {
        let geometry = line(g, d)?;
        let records = list(&geometry["records"]);
        if records.is_empty() {
            return Err("Experimente um lance antes de analisar.".into());
        }
        let anchor = integer(d, "anchor", 0) as usize;
        let mut history = list(&g["history"])[..anchor].to_vec();
        history.extend(records.iter().cloned());
        let ply = history.len();
        analysed["history"] = json!(history);
        (ply, geometry)
    } else {
        let ply = integer(d, "ply", 0);
        if ply < 1 || ply as usize > list(&g["history"]).len() {
            return Err("Selecione um movimento válido.".into());
        }
        (
            ply as usize,
            json!({"context":if flag(g,"analysis_only"){"study"}else{"original"},"ply":ply,"fen":chess::fen(&super::mind::board_at(g,ply as usize)?)}),
        )
    };
    let s = super::mind::settings(d)?;
    let fingerprint=format!("{:x}",sha2::Sha256::digest(json!({"game":g["id"],"initial":g["source"]["initial"],"history":&list(&analysed["history"])[..ply],"rules":super::mind::RULES,"settings":s}).to_string().as_bytes()));
    // Cancellation belongs to this viewer, not to the full review or another window.
    for (key, j) in a.jobs.iter_mut() {
        if j["kind"] == "mind-move" && j["viewer"] == viewer && j["status"] != "done" {
            if let Some(cancel) = a.review_cancel.get(key) {
                cancel.store(true, Ordering::Relaxed);
            }
            if j["status"] == "queued" {
                j["status"] = json!("done");
                j["error"] = json!("Seleção substituída.");
            }
        }
    }
    let key = format!("mind:move:{}", id());
    let mut request = d.clone();
    request["ply"] = json!(ply);
    request["uci"] = analysed["history"][ply - 1]["uci"].clone();
    let token = super::mind::enqueue(a, key.clone(), &analysed, "mind-move", &request)?;
    let job = a.jobs.get_mut(&key).unwrap();
    job["priority"] = json!(if flag(d,"background"){1}else{-10});
    job["viewer"] = json!(viewer);
    job["selection_generation"] = json!(generation);
    job["analysis_game"] = analysed;
    job["context"] = context.clone();
    job["fingerprint"] = json!(fingerprint);
    Ok(json!({"token":token,"fingerprint":fingerprint,"context":context}))
}
pub(super) fn task(a: &Alive, d: &Value) -> Result<Value> {
    let j = a
        .jobs
        .values()
        .find(|j| {
            j["kind"] == "mind-move" && j["token"] == d["token"] && j["viewer"] == d["viewer"]
        })
        .ok_or("Análise de lance ausente. Selecione novamente.")?;
    let mut result = j["result"].clone();
    if let Some(e) = result.get_mut("entry") {
        let available = super::mind::catalogue(a)?;
        let c = if d["coach"] == "auto" {
            super::mind_coaches::automatic(e, &available)
        } else {
            super::mind::coach(a, d["coach"].as_str().unwrap_or("helena"))?
        };
        e["explanation"] =
            super::mind_coaches::explain(e, &c, d["level"].as_str().unwrap_or("intermediate"));
        e["explanation"]["automatic"] = json!(d["coach"] == "auto");
    }
    Ok(
        json!({"status":j["status"],"result":result,"error":j["error"],"fingerprint":j["fingerprint"],"context":j["context"]}),
    )
}
pub(super) fn cancel(a: &mut Alive, d: &Value) -> Result<Value> {
    let viewer = string(d, "viewer");
    if viewer.is_empty()
        || viewer.len() > 64
        || !viewer
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-')
    {
        return Err("Identificador de revisão inválido.".into());
    }
    let generation = integer(
        d,
        "generation",
        a.review_selections.get(viewer).map(|v| v.0).unwrap_or(0),
    )
    .max(0);
    selection(a, viewer, generation);
    for (key, j) in a.jobs.iter_mut() {
        if j["kind"] == "mind-move"
            && j["viewer"] == d["viewer"]
            && integer(j, "selection_generation", 0) <= generation
        {
            if let Some(s) = a.review_cancel.get(key) {
                s.store(true, Ordering::Relaxed);
            }
            if j["status"] == "queued" {
                j["status"] = json!("done");
                j["error"] = json!("Seleção cancelada.");
            }
        }
    }
    Ok(json!({"ok":true}))
}
pub(super) fn run(s: &mut super::mind::Search<'_>, job: &Value) -> Result<Value> {
    let ply = integer(job, "ply", 0) as usize;
    let p = super::mind::board_at(s.g, ply - 1)?;
    let q = super::mind::board_at(s.g, ply)?;
    let mut quick = job["settings"].clone();
    quick["depth"] = json!(integer(&quick, "depth", 14).min(10));
    quick["search_ms"] = json!(integer(&quick, "search_ms", 350).min(120));
    quick["multipv"] = json!(2);
    let mut previous = Value::Null;
    let mut result = Value::Null;
    for (stage, settings) in [("quick", &quick), ("refined", &job["settings"])] {
        if s.cancel.load(Ordering::Relaxed) {
            return Err("Seleção cancelada.".into());
        }
        let before = s.evaluate(&p, ply - 1, settings, flag(job, "force"))?;
        let after = s.evaluate(&q, ply, settings, flag(job, "force"))?;
        let mut e = super::mind::evidence(
            &p,
            &q,
            &s.g["history"][ply - 1],
            &before,
            &after,
            ply,
            stage,
            flag(s.g, "chess960"),
        )?;
        super::mind::enrich_entry(&mut e, &p, &q, s.g, ply, settings, &s.cancel);
        if s.cancel.load(Ordering::Relaxed) {
            return Err("Seleção cancelada.".into());
        }
        if previous.is_object() {
            e["previous_visual"] = previous["visual"].clone();
            e["previous_classification"] = previous["classification"].clone();
        }
        result = json!({"entry":e,"context":job["context"],"fingerprint":job["fingerprint"],"complete":stage=="refined","rules":super::mind::RULES});
        previous = e;
        let merged = {
            let mut a = s.state.lock().map_err(error)?;
            if let Some(j) = a.jobs.values_mut().find(|j| j["token"] == job["token"]) {
                j["result"] = result.clone();
            }
            let mut r = super::mind::current_review(&a, string(s.g, "id"))?.unwrap_or(Value::Null);
            if job["context"]["context"] == "original"
                && r["rules"] == super::mind::RULES
                && r["settings"] == job["settings"]
            {
                let entries = r["entries"].as_array_mut().unwrap();
                if let Some(old) = entries.iter_mut().find(|e| e["ply"] == ply) {
                    if old["stage"] != "refined" || stage == "refined" {
                        *old = previous.clone();
                    }
                } else {
                    entries.push(previous.clone());
                    entries.sort_by_key(|e| integer(e, "ply", 0));
                }
                r["summary"] = super::mind::summary(&r, s.g);
                Some(r)
            } else {
                None
            }
        };
        if let Some(r) = merged {
            super::mind::persist(
                s.state,
                &format!("mind:review:{}", string(s.g, "id")),
                &r,
                s.g,
            )?;
        }
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn variants_are_legal_independent_and_keep_the_original() {
        let (_, h) =
            chess::move_line(chess::INITIAL, &["e2e4".into(), "e7e5".into()], false).unwrap();
        let g = json!({"id":"immutable","history":h,"source":{"initial":chess::INITIAL}});
        let original = g.clone();
        let x = line(&g, &json!({"anchor":1,"moves":["c5","Nf3","d6"]})).unwrap();
        assert_eq!(x["records"][0]["uci"], "c7c5");
        assert_eq!(x["records"].as_array().unwrap().len(), 3);
        assert_eq!(x["positions"].as_array().unwrap().len(), 4);
        assert_eq!(g, original);
        assert!(line(&g, &json!({"anchor":1,"moves":["e2e4"]})).is_err());
        assert!(line(&g, &json!({"anchor":3,"moves":["d4"]})).is_err());
    }
}
