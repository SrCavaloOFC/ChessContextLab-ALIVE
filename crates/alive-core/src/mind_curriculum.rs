//! Persisted curricula link actual positions and activities; completion never asserts mastery.
use super::*;
use rusqlite::{params, OptionalExtension};
use std::collections::{BTreeSet, HashSet};

pub fn load(a: &Alive, key: &str) -> Result<Value> {
    let raw: Option<String> =
        a.db.query_row("SELECT body FROM mind_plans WHERE id=?", [key], |r| {
            r.get(0)
        })
        .optional()
        .map_err(error)?;
    let plan = decode(&raw.ok_or("Plano não encontrado.")?)?;
    if plan["kind"] != "curriculum" {
        return Err("Este plano não é um currículo de vários dias.".into());
    }
    Ok(plan)
}

pub fn journey(a: &Alive) -> Result<Value> {
    let mut stmt=a.db.prepare("SELECT body FROM mind_plans WHERE json_extract(body,'$.kind')='curriculum' ORDER BY stamp DESC LIMIT 50").map_err(error)?;
    let raw=stmt.query_map([],|r|r.get::<_,String>(0)).map_err(error)?;
    let mut plans=vec![];let (mut verified,mut reflections,mut pending,mut due)=(0,0,0,0);
    for r in raw {
        let p=decode(&r.map_err(error)?)?;
        for day in list(&p["days"]) {
            for step in list(&day["activities"]) {
                if flag(step,"completed") {
                    if flag(&step["completion"],"verified_activity") {verified+=1;}else{reflections+=1;}
                }else{pending+=1;if day["due"].as_f64().is_some_and(|t|t<=stamp()){due+=1;}}
            }
        }
        plans.push(json!({"id":p["id"],"days":p["duration_days"],"completed":p["completed_activities"],"stamp":p["stamp"]}));
    }
    let attempts=a.db.query_row("SELECT count(*),coalesce(sum(json_extract(body,'$.verdict')='accepted'),0),coalesce(sum(hints=0 AND coalesce(json_extract(body,'$.solution_revealed'),0)=0 AND json_extract(body,'$.verdict')='accepted'),0) FROM mind_attempts",[],|r|Ok(json!({"total":r.get::<_,i64>(0)?,"accepted":r.get::<_,i64>(1)?,"without_recorded_hints":r.get::<_,i64>(2)?}))).map_err(error)?;
    let questions=a.db.query_row("SELECT count(*),coalesce(sum(ok),0) FROM events5 WHERE kind='mind_coach' OR (kind='investigate' AND json_extract(detail,'$.origin')='mind')",[],|r|Ok(json!({"total":r.get::<_,i64>(0)?,"correct":r.get::<_,i64>(1)?}))).map_err(error)?;
    let educational=a.db.query_row("SELECT count(*),coalesce(sum(finished),0),coalesce(sum(json_extract(body,'$.aids')),0) FROM sessions WHERE json_extract(body,'$.mode')='education'",[],|r|Ok(json!({"sessions":r.get::<_,i64>(0)?,"finished":r.get::<_,i64>(1)?,"assistance_requests":r.get::<_,i64>(2)?}))).map_err(error)?;
    let mut stmt=a.db.prepare("SELECT game,ply,note,intent,star FROM mind_notes WHERE length(note)>0 OR length(intent)>0 OR star=1 ORDER BY rowid DESC LIMIT 6").map_err(error)?;
    let notes=stmt.query_map([],|r|Ok(json!({"game":r.get::<_,String>(0)?,"ply":r.get::<_,i64>(1)?,"note":r.get::<_,String>(2)?,"intent":r.get::<_,String>(3)?,"star":r.get::<_,bool>(4)?}))).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
    Ok(json!({"plans":plans,"plan_limit":50,"verified_activities":verified,"reflections":reflections,"pending":pending,"due":due,"attempts":attempts,"review_assistance":super::mind_hints::summary(a)?,"questions":questions,"educational":educational,"notes":notes,"daily":a.kv("mind_daily")?,"mastery_claimed":false,"note":"Atividades e respostas registradas, separadas de desempenho competitivo. Ausência de dica registrada não comprova que a solução nunca foi vista."}))
}

pub fn daily(a: &mut Alive,d: &Value,memory: &Value) -> Result<Value> {
    let today=date();
    let mut challenge=a.kv("mind_daily")?.filter(|v|v["date"]==today).unwrap_or(Value::Null);
    if challenge.is_null() {
        let pool=sources(a,memory,"observation")?;
        let seed=today.bytes().fold(0usize,|n,b|n.wrapping_mul(31).wrapping_add(b as usize));
        let source=pool.get(seed%pool.len().max(1)).cloned().unwrap_or(json!({"kind":"academy","lesson":seed%list(&catalog()["lessons"]).len()}));
        challenge=json!({"date":today,"created":stamp(),"source":source,"attempts":0,"correct":false,"review_context":true,"mastery":false});
    }
    if challenge["source"]["kind"]=="academy" {
        let lesson=a.experience(&json!({"cmd":"lesson","id":challenge["source"]["lesson"]}))?;
        a.put("mind_daily",&challenge)?;
        return Ok(json!({"action":"academy","challenge":challenge,"lesson":lesson}));
    }
    let question=super::mind::request(a,&json!({"cmd":"coachChallenge","id":challenge["source"]["game"],"ply":challenge["source"]["ply"],"coach":d["coach"].as_str().unwrap_or("auto"),"daily":true}))?;
    challenge["token"]=question["token"].clone();a.put("mind_daily",&challenge)?;
    Ok(json!({"action":"question","challenge":challenge,"question":question}))
}
fn persist(a: &Alive, plan: &Value) -> Result<()> {
    a.db.execute(
        "INSERT OR REPLACE INTO mind_plans VALUES(?,?,?)",
        params![
            string(plan, "id"),
            plan["stamp"].as_f64().unwrap_or(stamp()),
            plan.to_string()
        ],
    )
    .map_err(error)?;
    Ok(())
}
fn lesson_for(concept: &str) -> usize {
    match concept {
        "check" | "mate_threat" | "interposition" | "king_safety" | "trapped_piece" => 5,
        "double_attack" | "pin" | "skewer" | "overload" | "deflection" | "attraction" => 3,
        "promotion" | "passed_pawn" | "opposition" | "zugzwang" | "fortress" => 6,
        "open_file" | "semiopen_file" | "space" | "coordination" => 4,
        "development" | "center" | "castling" => 2,
        _ => 1,
    }
}
pub(super) fn sources(a: &Alive, memory: &Value, concept: &str) -> Result<Vec<Value>> {
    let mut result = vec![];
    let mut seen = HashSet::new();
    for game in list(&memory["games"]).iter().take(20) {
        let key = string(game, "id");
        let Some(review) = super::mind::get_review(a, key)? else {
            continue;
        };
        let wanted = list(&memory["examples"])
            .iter()
            .chain(list(&memory["exercises"]).iter())
            .filter(|v| v["game"] == key)
            .map(|v| integer(v, "ply", 0))
            .collect::<BTreeSet<_>>();
        let mut entries = list(&review["entries"]).iter().collect::<Vec<_>>();
        entries.sort_by_key(|e| {
            (
                !list(&e["facts"]).iter().any(|f| f["concept"] == concept),
                !wanted.contains(&integer(e, "ply", 0)),
                !["mistake", "blunder"].contains(&string(&e["classification"], "key")),
                integer(e, "ply", 0),
            )
        });
        let original = a.get_game(key)?;
        for e in entries.into_iter().take(6) {
            let ply = integer(e, "ply", 0);
            if !seen.insert((key.to_owned(), ply)) {
                continue;
            }
            let matches = list(&e["facts"]).iter().any(|f| f["concept"] == concept);
            let erroneous = ["mistake", "blunder"].contains(&string(&e["classification"], "key"));
            result.push(json!({"kind":"game","game":key,"ply":ply,"san":e["san"],"phase":e["phase"],"fen":e["fen_before"],"attributed":super::mind_learning::eligible(&original),"concept":if matches{concept}else{"observation"},"error":erroneous}));
        }
    }
    result.sort_by_key(|s| (s["concept"] != concept, !flag(s, "error")));
    result.truncate(60);
    Ok(result)
}
pub fn schedule(
    key: &str,
    start: f64,
    days: i64,
    minutes: i64,
    pool: &[Value],
    concept: &str,
) -> Vec<Value> {
    let lesson = lesson_for(concept);
    let lesson_count = list(&catalog()["lessons"]).len();
    (0..days).map(|day|{
        let source=pool.get(day as usize%pool.len().max(1)).cloned();
        let kind=if source.is_some(){if day%3==0{"observe"}else if day%3==1{"retry"}else{"blind"}}else{"academy"};
        let day_concept=source.as_ref().map(|s|s["concept"].clone()).unwrap_or(json!(concept));
        let first=json!({"id":format!("{key}:{day}:position"),"type":kind,"source":source.unwrap_or(json!({"kind":"academy","lesson":(lesson+day as usize+1)%lesson_count})),"completed":false});
        let mut activities=vec![first,json!({"id":format!("{key}:{day}:academy"),"type":"academy","source":{"kind":"academy","lesson":lesson},"completed":false}),json!({"id":format!("{key}:{day}:reflection"),"type":"reflection","prompt":"Descreva o que mudou na posição e uma verificação que pretende repetir. Este registro não comprova domínio.","completed":false})];
        if minutes>=20&&!pool.is_empty(){activities.insert(1,json!({"id":format!("{key}:{day}:study"),"type":"study","source":pool[day as usize%pool.len()],"completed":false}));}
        json!({"day":day+1,"due":start+day as f64*86400.,"concept":day_concept,"activities":activities})
    }).collect()
}
pub fn create(a: &Alive, d: &Value, memory: &Value) -> Result<Value> {
    if ["duration_days","minutes"].iter().any(|k|!d[*k].is_null()&&d[*k].as_i64().is_none()){return Err("Use números inteiros para dias e minutos.".into());}
    let days = integer(d, "duration_days", 7);
    let minutes = integer(d, "minutes", 10);
    if !(1..=90).contains(&days) || ![5, 10, 20, 30, 60].contains(&minutes) {
        return Err("Use de 1 a 90 dias e 5/10/20/30/60 minutos por sessão.".into());
    }
    let mut motifs = list(&memory["longitudinal"]["motifs"])
        .iter()
        .filter(|v| integer(&v["observed"], "errors", 0) > 0)
        .collect::<Vec<_>>();
    motifs.sort_by(|a, b| {
        let score = |v: &Value| {
            (integer(&v["observed"], "errors", 0) as f64 + 1.)
                / (integer(&v["observed"], "moves", 0) as f64 + 2.)
        };
        score(b).total_cmp(&score(a))
    });
    let concept = motifs
        .first()
        .map(|m| string(m, "concept"))
        .unwrap_or("observation");
    let pool = sources(a, memory, concept)?;
    let key = id();
    let start = stamp();
    let plan = json!({"id":key,"kind":"curriculum","version":1,"stamp":start,"duration_days":days,"minutes":minutes,"sample":memory["sample"],"attributed_sample":memory["longitudinal"]["attributed_games"],"limited_sample":memory["longitudinal"]["insufficient_sample"],"concept":concept,"positions":pool,"days":schedule(&key,start,days,minutes,&pool,concept),"completed_activities":0,"mastery_claimed":false,"instructions":"As posições vêm das revisões selecionadas. Sem posições pessoais, usa aulas existentes da Academia, explicitamente identificadas. Conclusão de atividades não comprova evolução causal nem domínio."});
    persist(a, &plan)?;
    Ok(plan)
}
fn locate(plan: &Value, key: &str) -> Result<(usize, usize)> {
    for (day, d) in list(&plan["days"]).iter().enumerate() {
        for (i, step) in list(&d["activities"]).iter().enumerate() {
            if step["id"] == key {
                return Ok((day, i));
            }
        }
    }
    Err("Atividade não encontrada neste plano.".into())
}
pub fn activity(a: &mut Alive, d: &Value) -> Result<Value> {
    let mut plan = load(a, string(d, "plan"))?;
    let (di, si) = locate(&plan, string(d, "step"))?;
    let step = plan["days"][di]["activities"][si].clone();
    if flag(&step,"completed") { return Err("Esta atividade já foi registrada. Escolha outra atividade ou crie um novo plano.".into()); }
    let source = &step["source"];
    plan["days"][di]["activities"][si]["started"] = json!(stamp());
    persist(a, &plan)?;
    match string(&step, "type") {
        "observe" | "blind" => {
            let question = super::mind::request(
                a,
                &json!({"cmd":if step["type"]=="blind"{"blindChallenge"}else{"coachChallenge"},"id":source["game"],"ply":source["ply"],"coach":d["coach"].as_str().unwrap_or("helena"),"plan":plan["id"],"step":step["id"]}),
            )?;
            Ok(json!({"action":"question","question":question}))
        }
        "retry" => Ok(json!({"action":"review","source":source,"mode":"retry"})),
        "academy" => {
            let lesson = a.experience(&json!({"cmd":"lesson","id":source["lesson"]}))?;
            Ok(json!({"action":"academy","lesson":lesson}))
        }
        "study" => {
            let result = super::mind::request(
                a,
                &json!({"cmd":"saveStudy","id":source["game"],"ply":source["ply"],"note":format!("Posição do currículo MIND {} — dia {}",string(&plan,"id"),di+1)}),
            )?;
            mark(
                a,
                &mut plan,
                di,
                si,
                json!({"kind":"study_saved","verified_activity":true,"mastery":false}),
            )?;
            Ok(json!({"action":"study_saved","result":result}))
        }
        "reflection" => Ok(json!({"action":"reflection","prompt":step["prompt"]})),
        _ => Err("Tipo de atividade incompatível.".into()),
    }
}
fn mark(a: &Alive, plan: &mut Value, di: usize, si: usize, proof: Value) -> Result<()> {
    let step = &mut plan["days"][di]["activities"][si];
    step["completed"] = json!(true);
    step["completed_at"] = json!(stamp());
    step["completion"] = proof;
    let n = list(&plan["days"])
        .iter()
        .flat_map(|d| list(&d["activities"]))
        .filter(|s| flag(s, "completed"))
        .count();
    plan["completed_activities"] = json!(n);
    persist(a, plan)
}
pub fn complete(a: &mut Alive, d: &Value) -> Result<Value> {
    let mut plan = load(a, string(d, "plan"))?;
    let (di, si) = locate(&plan, string(d, "step"))?;
    let step = plan["days"][di]["activities"][si].clone();
    if flag(&step, "completed") {
        return Ok(plan);
    }
    let started = step["started"]
        .as_f64()
        .ok_or("Inicie a atividade antes de concluí-la.")?;
    let proof = match string(&step, "type") {
        "reflection" => {
            let note = limit_text(&d["note"], 2000);
            if note.trim().len() < 5 {
                return Err("Registre sua reflexão antes de concluir.".into());
            }
            json!({"kind":"self_report","note":note,"verified_activity":false,"mastery":false})
        }
        "observe" | "blind" => {
            let mut stmt=a.db.prepare("SELECT id,detail FROM events5 WHERE stamp>=? AND ok=1 AND kind IN ('mind_coach','investigate') ORDER BY id DESC").map_err(error)?;
            let mut found = None;
            let rows = stmt
                .query_map([started], |r| {
                    Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))
                })
                .map_err(error)?;
            for row in rows {
                let (id, raw) = row.map_err(error)?;
                let evidence = decode(&raw)?;
                if evidence["plan"] == plan["id"] && evidence["step"] == step["id"] {
                    found = Some(id);
                    break;
                }
            }
            json!({"kind":"graded_question","event":found.ok_or("Responda corretamente à pergunta desta atividade primeiro.")?,"verified_activity":true,"mastery":false})
        }
        "retry" => {
            let attempt:Option<i64>=a.db.query_row("SELECT id FROM mind_attempts WHERE game=? AND ply=? AND stamp>=? AND json_extract(body,'$.verdict')='accepted' ORDER BY id DESC LIMIT 1",params![string(&step["source"],"game"),integer(&step["source"],"ply",0),started],|r|r.get(0)).optional().map_err(error)?;
            json!({"kind":"accepted_attempt","attempt":attempt.ok_or("Faça uma nova tentativa aceita nesta posição primeiro.")?,"verified_activity":true,"mastery":false})
        }
        "academy" => {
            let index = integer(&step["source"], "lesson", -1) as usize;
            let lesson = list(&catalog()["lessons"])
                .get(index)
                .ok_or("Aula ausente.")?;
            let completed:Option<i64>=a.db.query_row("SELECT id FROM events5 WHERE kind='academy_answer' AND item=? AND ok=1 AND stamp>=? ORDER BY id DESC LIMIT 1",params![lesson[0].as_str().unwrap_or(""),started],|r|r.get(0)).optional().map_err(error)?;
            json!({"kind":"academy_answer","event":completed.ok_or("Conclua a aula desta atividade primeiro.")?,"topic":lesson[0],"verified_activity":true,"mastery":false})
        }
        _ => return Err("Conclua esta atividade pelo seu botão de ação.".into()),
    };
    mark(a, &mut plan, di, si, proof)?;
    Ok(plan)
}
