//! Context windows reuse finished games, Multiverse branches and MIND attempts.
//! No separate exercise bank, competitive rating or independent-recognition claim.
use super::*;

pub fn start(a: &mut Alive, original: &Value, d: &Value) -> Result<Value> {
    let target = integer(d, "ply", 0);
    let lookback = integer(d, "lookback", 4);
    if ![2, 4, 6].contains(&lookback) {
        return Err("Escolha um, dois ou três lances completos de contexto.".into());
    }
    if target < 1
        || target as usize > list(&original["history"]).len()
        || !flag(original, "finished")
        || flag(original, "chess960")
    {
        return Err("Escolha um lance analisado de uma partida padrão encerrada.".into());
    }
    let entry = super::mind::entry(a, original, target as usize)?;
    let mut first = (target - lookback).max(1);
    if first % 2 != target % 2 {
        first += 1;
    }
    let exposed = super::mind_hints::state(a, string(original, "id"), target)?;
    let metadata = json!({"origin_game":original["id"],"target_ply":target,"start_ply":first,"lookback":lookback,"window_plies":target-first,"review_context":true,"assisted":true,"independent":false,"prior_solution_revealed":exposed["solution_revealed"],"previous_analysis":entry["previous_analysis"]});
    let prefix = list(&original["history"])[first as usize - 1..target as usize - 1]
        .iter()
        .map(|m| m["uci"].clone())
        .collect::<Vec<_>>();
    a.db.execute_batch("SAVEPOINT mind_context_start")
        .map_err(error)?;
    let result = (|| {
        let state = a.start(
            &json!({"mode":"branch","parent":original["id"],"fork":first,"side":entry["mover"]}),
        )?;
        let mut child = a.get_game(string(&state, "id"))?;
        child["setup"]["contextExercise"] = metadata;
        child["source"]["moves"] = json!(prefix);
        child["source"]["tags"]["Event"] = json!("Exercício pessoal · contexto anterior");
        child["assisted"] = json!(true);
        a.save_game(&mut child)?;
        a.public_game(&child)
    })();
    match result {
        Ok(state) => {
            a.db.execute_batch("RELEASE mind_context_start")
                .map_err(error)?;
            Ok(state)
        }
        Err(e) => {
            a.db.execute_batch("ROLLBACK TO mind_context_start; RELEASE mind_context_start")
                .map_err(error)?;
            Err(e)
        }
    }
}
pub fn view(g: &Value) -> Value {
    let metadata = &g["setup"]["contextExercise"];
    if !metadata.is_object() {
        return Value::Null;
    }
    let expected = list(&g["source"]["moves"]);
    let played = list(&g["history"]);
    let prefix = expected.iter().zip(played).all(|(u, m)| *u == m["uci"]);
    let offset = integer(metadata, "window_plies", 0) as usize;
    let phase = if !prefix {
        "diverged"
    } else if played.len() < offset {
        "before"
    } else if played.len() == offset {
        "decision"
    } else {
        "after"
    };
    let mut result = metadata.clone();
    result["phase"] = json!(phase);
    result["target_reached"] = json!(prefix && played.len() >= offset);
    // Expected moves and the original solution stay out of the active state.
    result
}
pub fn assess(a: &mut Alive, child: &Value) -> Result<Value> {
    let metadata = &child["setup"]["contextExercise"];
    if !flag(child, "finished") || !metadata.is_object() {
        return Err("Encerre um exercício de contexto antes de compará-lo.".into());
    }
    let original = a.get_game(string(metadata, "origin_game"))?;
    let played = list(&child["history"]);
    let start = integer(metadata, "start_ply", 1) as usize;
    let target = integer(metadata, "target_ply", 1) as usize;
    let expected = &list(&original["history"])[start - 1..target - 1];
    let divergent = expected
        .iter()
        .zip(played)
        .position(|(reference, actual)| reference["uci"] != actual["uci"]);
    let index = divergent.unwrap_or(target - start);
    let Some(candidate) = played.get(index) else {
        return Ok(
            json!({"verdict":"uncertain","origin_game":original["id"],"target_ply":target,"why":"A sessão terminou antes de uma decisão comparável. Abra a revisão da ramificação para analisar o que foi jogado.","independent":false}),
        );
    };
    let assessed = start + index;
    if super::mind::entry(a, &original, assessed).is_err() {
        return Ok(
            json!({"verdict":"uncertain","why":"A análise original ainda não oferece evidência para essa decisão. Complete a revisão antes de comparar.","origin_game":original["id"],"assessed_ply":assessed,"independent":false}),
        );
    }
    let key = format!("mind:context-attempt:{}", id());
    // Historical lead-in is assistance and cannot advance an unassisted step.
    let token = super::mind::enqueue(
        a,
        key.clone(),
        &original,
        "mind-attempt",
        &json!({"ply":assessed,"uci":candidate["uci"],"hints":1}),
    )?;
    if let Some(job) = a.jobs.get_mut(&key) {
        job["context_session"] = json!({"game":child["id"],"origin_game":original["id"],"target_ply":target,"assessed_ply":assessed,"target_reached":divergent.is_none(),"assistance":"historical-context","independent":false});
    }
    Ok(
        json!({"token":token,"origin_game":original["id"],"assessed_ply":assessed,"target_ply":target,"uci":candidate["uci"],"target_reached":divergent.is_none(),"independent":false}),
    )
}
