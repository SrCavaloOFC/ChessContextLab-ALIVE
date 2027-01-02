//! MIND review uses the existing serial analysis queue; games and legacy reviews remain immutable.
use super::*;
use super::{mind_classification as classify, mind_coaches as coaches, mind_semantic as semantic};
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use shakmaty::{Chess, Position};
use std::sync::atomic::{AtomicBool, Ordering};
const VERSION: &str = env!("CARGO_PKG_VERSION");
pub(super) const RULES: &str = "mind-evidence-8";
pub fn initialize(db: &Connection, root: &std::path::Path) -> Result<()> {
    let exists: bool = db
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE name='mind_schema')",
            [],
            |r| r.get(0),
        )
        .map_err(error)?;
    if !exists {
        let backup = root
            .join("backups")
            .join(format!("pre-mind-{}.sqlite3", id()));
        db.backup(rusqlite::MAIN_DB, &backup, None).map_err(error)?;
        db.execute_batch(include_str!("mind_schema.sql"))
            .map_err(error)?;
    }
    let version: i64 = db
        .query_row("SELECT version FROM mind_schema", [], |r| r.get(0))
        .map_err(error)?;
    if version != 1 {
        return Err("Esquema MIND não suportado. Dados preservados.".into());
    }
    let extended: bool = db
        .query_row(
            "SELECT count(*)=3 FROM sqlite_master WHERE name IN ('mind_custom_coaches','mind_plans','mind_hints')",
            [],
            |r| r.get(0),
        )
        .map_err(error)?;
    if !extended {
        db.backup(
            rusqlite::MAIN_DB,
            root.join("backups")
                .join(format!("pre-mind-rust-{}.sqlite3", id())),
            None,
        )
        .map_err(error)?;
        db.execute_batch("BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS mind_custom_coaches(id TEXT PRIMARY KEY,body TEXT); CREATE TABLE IF NOT EXISTS mind_plans(id TEXT PRIMARY KEY,stamp REAL,body TEXT); CREATE TABLE IF NOT EXISTS mind_hints(game TEXT,ply INTEGER,level INTEGER,requests INTEGER,solution_revealed INTEGER,stamp REAL,PRIMARY KEY(game,ply)); COMMIT;").map_err(error)?;
    }
    // A shutdown preserves partial evidence, but never leaves a phantom running job.
    db.execute_batch("CREATE INDEX IF NOT EXISTS mind_attempt_position ON mind_attempts(game,ply);").map_err(error)?;
    db.execute("UPDATE mind_reviews SET body=json_set(body,'$.stage','interrupted') WHERE json_extract(body,'$.complete')=0 AND json_extract(body,'$.stage')!='interrupted'",[]).map_err(error)?;
    Ok(())
}
fn profiles() -> Value {
    json!({"eco":{"threads":1,"hash":32,"depth":10,"search_ms":100,"multipv":2},"balanced":{"threads":2,"hash":128,"depth":14,"search_ms":350,"multipv":3},"high":{"threads":4,"hash":256,"depth":18,"search_ms":900,"multipv":3},"deep":{"threads":4,"hash":512,"depth":22,"search_ms":2000,"multipv":3}})
}
pub(super) fn settings(d: &Value) -> Result<Value> {
    let p = profiles();
    let profile = d["profile"].as_str().unwrap_or("balanced");
    if profile == "custom" {
        let v = &d["settings"];
        let mut result = json!({});
        for (key, lo, hi) in [
            ("threads", 1, 4),
            ("hash", 16, 512),
            ("depth", 6, 28),
            ("search_ms", 50, 5000),
            ("multipv", 1, 5),
        ] {
            let n = v[key]
                .as_i64()
                .ok_or("Preencha todos os limites do perfil personalizado.")?;
            if !(lo..=hi).contains(&n) {
                return Err(format!("Limite de {key} fora do intervalo."));
            };
            result[key] = json!(n)
        }
        return Ok(result);
    };
    if p[profile].is_null() {
        return Err("Perfil de cálculo desconhecido.".into());
    };
    Ok(p[profile].clone())
}
pub fn board_at(g: &Value, ply: usize) -> Result<Chess> {
    let history = list(&g["history"]);
    if ply > history.len() {
        return Err("Meio-lance inválido.".into());
    }
    let mut p = chess::board(
        g["source"]["initial"].as_str().unwrap_or(chess::INITIAL),
        flag(g, "chess960"),
    )?;
    for record in history.iter().take(ply) {
        p.play_unchecked(chess::mv(&p, string(record, "uci"))?)
    }
    Ok(p)
}
pub(super) fn get_review(a: &Alive, game: &str) -> Result<Option<Value>> {
    let raw: Option<String> =
        a.db.query_row(
            "SELECT body FROM mind_reviews WHERE game=? ORDER BY stamp DESC,id DESC LIMIT 1",
            [game],
            |r| r.get(0),
        )
        .optional()
        .map_err(error)?;
    raw.map(|s| decode(&s).map(super::mind_visual::refresh_review)).transpose()
}
pub(super) fn current_review(a: &Alive, game: &str) -> Result<Option<Value>> {
    let key = format!("mind:review:{game}");
    if let Some(r) = a
        .jobs
        .get(&key)
        .map(|j| j["result"].clone())
        .filter(|r| r.is_object())
    {
        Ok(Some(super::mind_visual::refresh_review(r)))
    } else {
        get_review(a, game)
    }
}
pub(super) fn catalogue(a: &Alive) -> Result<Value> {
    let mut result = coaches::catalogue().as_array().unwrap().clone();
    let mut stmt =
        a.db.prepare("SELECT body FROM mind_custom_coaches ORDER BY id")
            .map_err(error)?;
    let rows = stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(error)?;
    for r in rows {
        result.push(decode(&r.map_err(error)?)?)
    }
    Ok(json!(result))
}
pub(super) fn coach(a: &Alive, key: &str) -> Result<Value> {
    list(&catalogue(a)?)
        .iter()
        .find(|c| c["id"] == key)
        .cloned()
        .ok_or_else(|| "Treinador não encontrado.".into())
}
pub(super) fn entry(a: &Alive, g: &Value, ply: usize) -> Result<Value> {
    let current=current_review(a,string(g,"id"))?.unwrap_or(Value::Null);
    if let Some(e)=list(&current["entries"]).iter().find(|e|integer(e,"ply",0)==ply as i64) {return Ok(e.clone());}
    // A new profile can temporarily have fewer entries than the saved review.
    // Reuse only a current-rules witness for this exact immutable game position.
    let before=chess::fen(&board_at(g,ply.saturating_sub(1))?);
    let after=chess::fen(&board_at(g,ply)?);
    for r in rows(a,"SELECT body FROM mind_reviews WHERE game=? ORDER BY stamp DESC LIMIT 8",[string(g,"id")])? {
        if r["version"]!=VERSION || r["rules"]!=RULES {continue;}
        if let Some(e)=list(&r["entries"]).iter().find(|e|integer(e,"ply",0)==ply as i64&&e["fen_before"]==before&&e["fen_after"]==after) {
            let mut e=e.clone();e["previous_analysis"]=json!(true);e["source_profile"]=r["profile"].clone();return Ok(e);
        }
    }
    Err("Aguarde a análise deste lance.".into())
}
fn rows(a: &Alive, sql: &str, args: impl rusqlite::Params) -> Result<Vec<Value>> {
    let mut s = a.db.prepare(sql).map_err(error)?;
    let it = s
        .query_map(args, |r| r.get::<_, String>(0))
        .map_err(error)?;
    it.map(|r| decode(&r.map_err(error)?)).collect()
}
pub(super) fn persist(state: &State, key: &str, r: &Value, g: &Value) -> Result<()> {
    let mut a = state.lock().map_err(error)?;
    if let Some(job) = a.jobs.get_mut(key) {
        job["result"] = r.clone();
        job["done"] = json!(list(&r["entries"]).len())
    }
    a.db.execute(
        "INSERT OR REPLACE INTO mind_reviews VALUES(?,?,?,?)",
        params![
            string(r, "id"),
            string(g, "id"),
            r["started"].as_f64(),
            r.to_string()
        ],
    )
    .map_err(error)?;
    Ok(())
}
pub(super) fn serialize(p: &Chess, lines: &[ccl_core::engine::Eval]) -> Result<Value> {
    let mut values = vec![];
    for e in lines {
        let mut q = p.clone();
        let mut moves = vec![];
        let mut sans = vec![];
        for u in e.pv.iter().take(16) {
            let m = chess::mv(&q, u)?;
            sans.push(shakmaty::san::SanPlus::from_move(q.clone(), m).to_string());
            moves.push(u.clone());
            q.play_unchecked(m)
        }
        if !moves.is_empty() {
            values.push(json!({"cp":e.cp,"mate":e.mate,"depth":e.depth,"nodes":e.nodes,"tbhits":e.table_hits,"wdl":e.wdl,"moves":moves,"san":sans,"seconds":e.millis as f64/1000.,"resources":e.resources}))
        }
    }
    let mut result = values.first().cloned().ok_or("Motor sem variante legal.")?;
    result["best"] = result["moves"][0].clone();
    result["best_san"] = result["san"][0].clone();
    result["terminal"] = json!(false);
    result["lines"] = json!(values);
    Ok(result)
}
pub(super) fn repetitions(p: &Chess, g: &Value, ply: usize) -> usize {
    let f = chess::fen(p);
    let canonical = |text: &str| {
        text.split_whitespace()
            .take(4)
            .collect::<Vec<_>>()
            .join(" ")
    };
    let key = canonical(&f);
    std::iter::once(g["source"]["initial"].as_str().unwrap_or(chess::INITIAL))
        .chain(
            list(&g["history"])
                .iter()
                .take(ply)
                .filter_map(|r| r["fen"].as_str()),
        )
        .filter(|f| canonical(f) == key)
        .count()
}
fn terminal(p: &Chess, g: &Value, ply: usize) -> Option<Value> {
    let repeats = repetitions(p, g, ply);
    if p.is_game_over() || p.halfmoves() >= 150 || repeats >= 5 {
        Some(
            json!({"terminal":true,"winner":if p.is_checkmate(){Some((!p.turn()).is_white())}else{None},"cp":if p.is_checkmate(){None}else{Some(0)},"mate":null,"depth":0,"nodes":0,"seconds":0,"wdl":null,"lines":[],"tbhits":0,"draw_claim_available":p.halfmoves()>=100||repeats>=3}),
        )
    } else {
        None
    }
}
pub(super) struct Search<'a> {
    pub(super) state: &'a State,
    engine: Engine,
    pub(super) g: &'a Value,
    pub(super) cancel: Arc<AtomicBool>,
    identity: Value,
}
impl Search<'_> {
    pub(super) fn evaluate(&mut self, p: &Chess, ply: usize, s: &Value, force: bool) -> Result<Value> {
        if self.cancel.load(Ordering::Relaxed) {
            return Err("Análise interrompida; evidências já calculadas preservadas.".into());
        }
        if let Some(end) = terminal(p, self.g, ply) {
            return Ok(end);
        }
        let history = list(&self.g["history"])
            .iter()
            .take(ply)
            .map(|r| string(r, "uci").to_owned())
            .collect::<Vec<_>>();
        let root = self.g["source"]["initial"]
            .as_str()
            .unwrap_or(chess::INITIAL);
        let key=format!("{:x}",Sha256::digest(json!({"rules":RULES,"identity":self.identity,"root":root,"history":history,"fen":chess::fen(p),"chess960":flag(self.g,"chess960"),"settings":s}).to_string().as_bytes()));
        if !force {
            let a = self.state.lock().map_err(error)?;
            let raw: Option<String> =
                a.db.query_row("SELECT body FROM mind_cache WHERE key=?", [&key], |r| {
                    r.get(0)
                })
                .optional()
                .map_err(error)?;
            if let Some(raw) = raw {
                let mut e = decode(&raw)?;
                e["cached"] = json!(true);
                return Ok(e);
            }
        }
        let lines = self.engine.analyse_lines(
            p,
            root,
            &history,
            integer(s, "search_ms", 350) as u64,
            integer(s, "depth", 14) as u32,
            20,
            integer(s, "multipv", 3) as usize,
            &self.cancel,
        )?;
        if self.cancel.load(Ordering::Relaxed) {
            return Err("Análise interrompida; evidências já calculadas preservadas.".into());
        }
        let mut e = serialize(p, &lines)?;
        e["draw_claim_available"] = json!(p.halfmoves() >= 100 || repetitions(p, self.g, ply) >= 3);
        e["tablebase"] = json!(endtables::probe(p, string(&self.identity, "tables")));
        e["endgame_facts"] = json!(super::mind_endgames::tablebase(
            p,
            string(&self.identity, "tables")
        ));
        let a = self.state.lock().map_err(error)?;
        a.db.execute(
            "INSERT OR REPLACE INTO mind_cache VALUES(?,?)",
            params![key, e.to_string()],
        )
        .map_err(error)?;
        Ok(e)
    }
}
pub(super) fn evidence(
    p: &Chess,
    q: &Chess,
    record: &Value,
    a: &Value,
    b: &Value,
    ply: usize,
    stage: &str,
    chess960: bool,
) -> Result<Value> {
    let m = chess::mv(p, string(record, "uci"))?;
    let white = p.turn().is_white();
    let classification = classify::classify(
        a,
        b,
        white,
        a["best"] == record["uci"],
        p.legal_moves().len(),
    );
    let mut facts = semantic::facts(p, m, q);
    let opening = super::mind_openings::recognize(q, chess960);
    let opening_transition = super::mind_openings::transition(p,m,q,chess960);
    if let Some(ref named) = opening { facts.push(super::mind_openings::fact(named)); }
    let sequence = std::iter::once(string(record, "uci").to_owned())
        .chain(
            list(&b["moves"])
                .iter()
                .filter_map(Value::as_str)
                .map(str::to_owned),
        )
        .collect::<Vec<_>>();
    facts.extend(super::mind_patterns::sequence(p, &sequence));
    facts.extend(list(&b["endgame_facts"]).iter().cloned());
    if let Some(text) = b["tablebase"].as_str().filter(|s| s.contains("WDL exato")) {
        facts.push(json!({"concept":"tablebase","kind":"tablebase","text":text,"squares":[]}));
    }
    let mut threats = vec![];
    if let Some(u) = b["best"].as_str() {
        let reply = chess::mv(q, u)?;
        let mut end = q.clone();
        end.play_unchecked(reply);
        let source = reply.from().unwrap().to_string();
        let target = reply.to().to_string();
        let san = shakmaty::san::SanPlus::from_move(q.clone(), reply).to_string();
        if end.is_checkmate() {
            facts.insert(0,json!({"concept":"mate_threat","kind":"calculated","text":format!("A resposta legal {san} dá xeque-mate: não existe resposta legal ao xeque."),"squares":[source,target]}));
            threats.push(json!({"source":source,"target":target,"kind":"mate","uci":u}));
        } else if reply.is_capture() {
            facts.insert(0,json!({"concept":"engine_capture","kind":"calculated","text":format!("Na variante calculada, a resposta é {san}. A captura legal, isoladamente, não prova ganho material forçado."),"squares":[source,target]}));
        }
    }
    let mut badges = super::mind_special::labels(p, m, q, a, b, &classification);
    if let Some(ref transition) = opening_transition {
        badges.insert(0,json!({"key":"theory","label":"Lance teórico · transição catalogada","text":"A posição anterior, a jogada e a posição seguinte constam de uma referência local. Isso não torna um erro objetivamente bom.","proof":transition,"criterion":"ccl-opening-transition-1"}));
    } else if let Some(ref named)=opening {
        badges.insert(0,json!({"key":"opening_position","label":"Posição de abertura reconhecida","text":"A posição foi reconhecida; a transição jogada não foi confirmada na referência. Não é uma classificação de qualidade nem confirmação de lance teórico.","proof":named}));
    }
    let before = semantic::snapshot(p);
    let after = semantic::snapshot(q);
    let gained = facts
        .iter()
        .filter(|f| {
            ["capture", "promotion", "development", "center", "open_file"]
                .contains(&string(f, "concept"))
        })
        .map(|f| f["text"].clone())
        .collect::<Vec<_>>();
    let allowed = facts
        .iter()
        .filter(|f| {
            ["mate_threat", "legal_capture", "engine_capture"].contains(&string(f, "concept"))
        })
        .map(|f| f["text"].clone())
        .collect::<Vec<_>>();
    let mut lost = if classification["expected_loss"].as_f64().unwrap_or(0.) >= 0.045 {
        vec![json!(format!("Perda de expectativa na busca: {:.1} pontos percentuais. Isso não é probabilidade pessoal de vitória.",classification["expected_loss"].as_f64().unwrap()*100.))]
    } else {
        vec![]
    };
    let mut defense_reductions=vec![];
    for (square,piece) in p.board(){
        if piece.color!=p.turn()||piece.role==shakmaty::Role::King||q.board().piece_at(square)!=Some(piece){continue;}
        let old=p.board().attacks_to(square,p.turn(),p.board().occupied()).count();
        let new=q.board().attacks_to(square,p.turn(),q.board().occupied()).count();
        if new<old{defense_reductions.push(json!({"square":square.to_string(),"role":super::mind_semantic::name(piece.role),"value":super::mind_semantic::value(piece.role),"before":old,"after":new,"kind":"geometric","material_loss_proven":false}));}
    }
    defense_reductions.sort_by_key(|v|-integer(v,"value",0));defense_reductions.truncate(3);
    for reduced in &defense_reductions{lost.push(json!(format!("O {} em {} passa de {} para {} defensoras geométricas. Isso não comprova perda da peça: legalidade e sequência de trocas importam.",string(reduced,"role"),string(reduced,"square"),reduced["before"],reduced["after"])));}
    let strategic=facts.iter().filter(|f|["weak_square","prophylaxis","favorable_trade","simplification","outpost","king_safety","coordination","space","backward_pawn","passed_pawn"].contains(&string(f,"concept"))).take(8).cloned().collect::<Vec<_>>();
    let mut result=json!({"ply":ply,"fen_before":chess::fen(p),"fen_after":chess::fen(q),"uci":record["uci"],"san":shakmaty::san::SanPlus::from_move(p.clone(),m).to_string(),"mover":chess::color(p.turn()),"perspective":"white","phase":semantic::phase(p),"before":a,"after":b,"classification":classification,"badges":badges,"opening":opening,"opening_transition":opening_transition,"facts":facts,"threats":threats,"position_before":before,"position_after":after,"consequences":{"gained":gained,"lost":lost,"allowed":allowed,"alternative":a["best_san"],"alternative_line":list(&a["lines"]).first(),"strategic":strategic,"defense_reductions":defense_reductions,"intention_inferred":false},"stage":stage});
    result["destination"]=json!(m.castling_side().map(|side|side.king_to(p.turn())).unwrap_or(m.to()).to_string());
    super::mind_visual::attach(&mut result);Ok(result)
}
pub(super) fn enrich_entry(e:&mut Value,p:&Chess,q:&Chess,g:&Value,ply:usize,settings:&Value,cancel:&AtomicBool){
    e["analysis_budget"]=json!({"requested":settings,"before_resources":e["before"]["resources"],"after_resources":e["after"]["resources"],"before_depth":e["before"]["depth"],"after_depth":e["after"]["depth"]});
    super::mind_super::enrich(e,p,q,g,ply,settings,cancel);super::mind_visual::attach(e);
}
pub(super) fn summary(r: &Value, g: &Value) -> Value {
    let entries = list(&r["entries"]);
    let mut counts = json!({});
    let mut accuracy = json!({});
    let mut average = json!({});
    let mut phases = json!({});
    let mut critical = vec![];
    let mut visual_counts=json!({});let mut by_side=json!({"white":{},"black":{}});
    for descriptor in list(&super::mind_visual::catalogue()){let k=string(descriptor,"key");visual_counts[k]=json!(0);by_side["white"][k]=json!(0);by_side["black"][k]=json!(0);}
    for e in entries {
        let key = string(&e["classification"], "key");
        counts[key] = json!(integer(&counts, key, 0) + 1);
        let main=e["visual"]["primary_key"].as_str().unwrap_or(key);visual_counts[main]=json!(integer(&visual_counts,main,0)+1);let side=string(e,"mover");if ["white","black"].contains(&side){by_side[side][main]=json!(integer(&by_side[side],main,0)+1);}
        let phase = string(e, "phase");
        if phases[phase].is_null() {
            phases[phase] = json!([])
        };
        phases[phase].as_array_mut().unwrap().push(e["ply"].clone());
        if ["inaccuracy", "mistake", "blunder"].contains(&key)
            || list(&e["facts"]).iter().any(|f| {
                ["mate", "promotion", "double_attack", "discovered_attack"]
                    .contains(&string(f, "concept"))
            })
        {
            critical.push(e["ply"].clone())
        }
    }
    for side in ["white", "black"] {
        let es = entries
            .iter()
            .filter(|e| e["mover"] == side)
            .collect::<Vec<_>>();
        accuracy[side] = if es.is_empty() {
            Value::Null
        } else {
            json!(
                (1000.
                    * es.iter()
                        .map(|e| (-5.
                            * e["classification"]["expected_loss"].as_f64().unwrap_or(0.))
                        .exp())
                        .sum::<f64>()
                    / es.len() as f64)
                    .round()
                    / 10.
            )
        };
        let losses = es
            .iter()
            .filter_map(|e| e["classification"]["cp_loss"].as_f64())
            .collect::<Vec<_>>();
        average[side] = if losses.is_empty() {
            Value::Null
        } else {
            json!(losses.iter().sum::<f64>() / losses.len() as f64)
        }
    }
    json!({"counts":counts,"visual":{"counts":visual_counts,"by_side":by_side,"legend":super::mind_visual::catalogue(),"criterion":super::mind_visual::CRITERION,"preliminary":!flag(r,"complete")},"accuracy":accuracy,"average_cp":average,"phases":phases,"critical":critical,"coverage":entries.len(),"total":list(&g["history"]).len(),"result":g["result"],"partial_game":g["result"]=="*","context":super::mind_report::build(entries,g,flag(r,"complete"))})
}
fn fingerprint(path: &std::path::Path, tables: &str) -> Result<Value> {
    let digest = format!("{:x}", Sha256::digest(std::fs::read(path).map_err(error)?));
    let mut files = vec![];
    if let Ok(entries) = std::fs::read_dir(tables) {
        for item in entries.flatten() {
            let p = item.path();
            if p.extension()
                .and_then(|s| s.to_str())
                .is_some_and(|s| ["rtbw", "rtbz"].contains(&s.to_lowercase().as_str()))
            {
                if let Ok(m) = item.metadata() {
                    files.push(format!(
                        "{}:{}:{:?}",
                        p.display(),
                        m.len(),
                        m.modified().ok()
                    ));
                }
            }
        }
    }
    files.sort();
    Ok(json!({"engine_sha256":digest,"engine_path":path,"tables":tables,"table_files":files,"resource_policy":{"cpu_threads":ccl_core::budget::limits().cpu_threads,"hash_per_engine_mb":ccl_core::budget::limits().hash_per_engine_mb,"engine_processes":ccl_core::budget::limits().engine_processes}}))
}
pub fn work(state: State, key: String) {
    let prepared: Result<_> = (|| {
        let mut a = state.lock().map_err(error)?;
        let j = a.jobs.get_mut(&key).ok_or("Tarefa ausente")?;
        j["status"] = json!("running");
        let job = j.clone();
        let g = if job["kind"]=="mind-move" {job["analysis_game"].clone()} else {a.get_game(string(&job, "game"))?};
        let prefs = a.prefs()?;
        let path = if string(&prefs, "engine_path").is_empty() {
            a.resources
                .join("engine/stockfish/stockfish-windows-x86-64.exe")
        } else {
            PathBuf::from(string(&prefs, "engine_path"))
        };
        let signal = a.review_cancel.get(&key).cloned().ok_or("Tarefa ausente")?;
        Ok((job, g, prefs, path, signal))
    })();
    let Ok((job, g, prefs, path, signal)) = prepared else {
        return;
    };
    let start = stamp();
    let mut review = job["result"].clone();
    let mut paused=false;
    let result: Result<Value> = (|| {
        let mut engine = Engine::spawn(&path)?;
        engine.set_background(true);
        let s = &job["settings"];
        let tables = endtables::engine_path(string(&prefs, "syzygy"));
        engine.configure(
            integer(s, "threads", 2) as u32,
            integer(s, "hash", 128) as u32,
            &tables,
        )?;
        let identity = fingerprint(&path, &tables)?;
        let mut search = Search {
            state: &state,
            engine,
            g: &g,
            cancel: signal.clone(),
            identity,
        };
        if job["kind"] == "mind-attempt" {
            return investigate(&mut search, &job);
        }
        if job["kind"]=="mind-move" {return super::mind_focus::run(&mut search,&job);}
        review["engine"] = json!(search.engine.name);
        let mut quick = s.clone();
        quick["depth"] = json!(integer(s, "depth", 14).min(10));
        quick["search_ms"] = json!(integer(s, "search_ms", 350).min(120));
        quick["multipv"] = json!(2);
        let mut p = board_at(&g, 0)?;
        let mut previous = search.evaluate(&p, 0, &quick, flag(&job, "force"))?;
        review["stage"] = json!("quick");
        for (i, record) in list(&g["history"]).iter().enumerate() {
            let mut q = p.clone();
            q.play_unchecked(chess::mv(&p, string(record, "uci"))?);
            let ev = search.evaluate(&q, i + 1, &quick, flag(&job, "force"))?;
            if !list(&review["entries"]).iter().any(|e|e["ply"]==i+1){
                let mut e = evidence(&p, &q, record, &previous, &ev, i + 1, "quick", flag(&g, "chess960"))?;
                enrich_entry(&mut e,&p,&q,&g,i+1,&quick,&signal);
                review["entries"].as_array_mut().unwrap().push(e);
                review["entries"].as_array_mut().unwrap().sort_by_key(|e|integer(e,"ply",0));
            }
            review["seconds"] = json!(stamp() - start);
            review["summary"] = summary(&review, &g);
            persist(&state, &key, &review, &g)?;
            p = q;
            previous = ev;
            if state.lock().map_err(error)?.jobs.values().any(|j|j["kind"]=="mind-move"&&j["status"]=="queued") {paused=true;return Ok(review.clone());}
        }
        review["stage"] = json!("refining");
        persist(&state, &key, &review, &g)?;
        let mut p = board_at(&g, 0)?;
        let mut previous = search.evaluate(&p, 0, s, flag(&job, "force"))?;
        for (i, record) in list(&g["history"]).iter().enumerate() {
            let mut q = p.clone();
            q.play_unchecked(chess::mv(&p, string(record, "uci"))?);
            let ev = search.evaluate(&q, i + 1, s, flag(&job, "force"))?;
            if review["entries"][i]["stage"]=="refined" {p=q;previous=ev;continue;}
            let mut e = evidence(&p, &q, record, &previous, &ev, i + 1, "refined", flag(&g, "chess960"))?;
            enrich_entry(&mut e,&p,&q,&g,i+1,s,&signal);
            e["previous_classification"] = review["entries"][i]["classification"].clone();
            e["previous_visual"] = review["entries"][i]["visual"].clone();
            e["stability"] = super::mind_special::stability(&review["entries"][i], &e, &quick, s);
            review["entries"][i] = e;
            review["seconds"] = json!(stamp() - start);
            review["summary"] = summary(&review, &g);
            persist(&state, &key, &review, &g)?;
            p = q;
            previous = ev;
            if state.lock().map_err(error)?.jobs.values().any(|j|j["kind"]=="mind-move"&&j["status"]=="queued") {paused=true;return Ok(review.clone());}
        }
        review["complete"] = json!(true);
        review["stage"] = json!("complete");
        review["seconds"] = json!(stamp() - start);
        review["summary"] = summary(&review, &g);
        persist(&state, &key, &review, &g)?;
        // Automatic personal errors only for the recorded player's side; imported/local games have no attributed player.
        if super::mind_learning::eligible(&g) {
            let a = state.lock().map_err(error)?;
            for e in list(&review["entries"]) {
                if e["mover"] == if flag(&g, "side") { "white" } else { "black" }
                    && ["mistake", "blunder"].contains(&string(&e["classification"], "key"))
                {
                    a.db.execute(
                        "INSERT OR IGNORE INTO mind_exercises VALUES(?,?,?,-1)",
                        params![string(&g, "id"), integer(e, "ply", 0), stamp()],
                    )
                    .map_err(error)?;
                }
            }
        }
        Ok(review.clone())
    })();
    if job["kind"] == "mind-review" && result.is_err() {
        review["stage"] = json!("interrupted");
        review["seconds"] = json!(stamp() - start);
        let _ = persist(&state, &key, &review, &g);
    }
    if let Ok(mut a) = state.lock() {
        if let Some(j) = a.jobs.get_mut(&key) {
            j["status"] = json!(if paused {"queued"}else{"done"});
            match result {
                Ok(value) => j["result"] = value,
                Err(e) => j["error"] = json!(e),
            }
        }
        if !paused {a.review_cancel.remove(&key);}
    }
}
fn investigate(s: &mut Search<'_>, job: &Value) -> Result<Value> {
    let ply = integer(job, "ply", 0) as usize;
    let p = board_at(s.g, ply - 1)?;
    let u = string(job, "uci");
    let m = chess::mv(&p, u)?;
    let settings = &job["settings"];
    let reference = s.evaluate(&p, ply - 1, settings, false)?;
    let best = string(&reference, "best").to_owned();
    let roots = if best == u {
        vec![best.clone()]
    } else {
        vec![best.clone(), u.to_owned()]
    };
    let history = list(&s.g["history"])
        .iter()
        .take(ply - 1)
        .map(|r| string(r, "uci").to_owned())
        .collect::<Vec<_>>();
    let initial = s.g["source"]["initial"].as_str().unwrap_or(chess::INITIAL);
    let lines = s.engine.analyse_roots(
        &p,
        initial,
        &history,
        integer(settings, "search_ms", 900) as u64,
        integer(settings, "depth", 18) as u32,
        20,
        roots.len(),
        &roots,
        &s.cancel,
    )?;
    if s.cancel.load(Ordering::Relaxed) {
        return Err("Investigação interrompida.".into());
    }
    let compared = serialize(&p, &lines)?;
    let actual = list(&compared["lines"])
        .iter()
        .find(|l| l["moves"][0] == u)
        .ok_or("Busca não cobriu o lance escolhido.")?;
    let reference = list(&compared["lines"])
        .iter()
        .find(|l| l["moves"][0] == best)
        .ok_or("Busca não cobriu a referência.")?;
    let delta = (classify::expected(reference, p.turn().is_white())
        - classify::expected(actual, p.turn().is_white()))
    .max(0.);
    let depth = integer(reference, "depth", 0).min(integer(actual, "depth", 0));
    let verdict = if depth < 10 || delta > 0.015 && delta < 0.04 {
        "uncertain"
    } else if delta <= 0.015 {
        "accepted"
    } else {
        "inferior"
    };
    let mut q = p.clone();
    q.play_unchecked(m);
    let a = s.state.lock().map_err(error)?;
    let assistance=super::mind_hints::state(&a,string(s.g,"id"),ply as i64)?;
    let hints=integer(job,"hints",0).max(integer(&assistance,"level",0));
    let revealed=flag(&assistance,"solution_revealed");
    let mut result = json!({"verdict":verdict,"expected_loss":delta,"actual":actual,"reference":reference,"san":shakmaty::san::SanPlus::from_move(p.clone(),m).to_string(),"fen":chess::fen(&q),"facts":semantic::facts(&p,m,&q),"hints":hints,"assistance_requests":assistance["requests"],"solution_revealed":revealed,"without_recorded_hints":hints==0&&!revealed,"independent":false,"independence_proven":false,"review_context":true,"why":"Alternativas comparadas na mesma busca e perspectiva. Perda de expectativa até 1,5 ponto percentual é aceita; 1,5–4 pontos ou profundidade abaixo de 10 são inconclusivos. Revisão e ausência de dicas registradas não comprovam solução independente."});
    if job["context_session"].is_object() { result["context_session"]=job["context_session"].clone();result["context_assisted"]=json!(true);result["why"]=json!(format!("{} Contexto histórico fornecido: treino assistido, sem comprovação de reconhecimento independente.",string(&result,"why"))); }
    a.db.execute(
        "INSERT INTO mind_attempts(game,ply,stamp,uci,hints,body) VALUES(?,?,?,?,?,?)",
        params![
            string(s.g, "id"),
            ply as i64,
            stamp(),
            u,
            hints,
            result.to_string()
        ],
    )
    .map_err(error)?;
    if verdict != "uncertain" {
        let step: Option<i64> =
            a.db.query_row(
                "SELECT step FROM mind_exercises WHERE game=? AND ply=?",
                params![string(s.g, "id"), ply as i64],
                |r| r.get(0),
            )
            .optional()
            .map_err(error)?;
        if let Some(step) = step {
            let next = if verdict == "accepted" && hints == 0 && !revealed {
                (step + 1).clamp(0, 4)
            } else {
                0
            };
            a.db.execute(
                "UPDATE mind_exercises SET step=?,due=? WHERE game=? AND ply=?",
                params![
                    next,
                    stamp() + 86400. * [1., 3., 7., 14., 30.][next as usize],
                    string(s.g, "id"),
                    ply as i64
                ],
            )
            .map_err(error)?;
        }
    }
    Ok(result)
}
fn import(a: &mut Alive, raw: &str) -> Result<Value> {
    if raw.is_empty() || raw.len() > 500000 {
        return Err("Importe um PGN de até 500 KB.".into());
    }
    let parsed = ccl_core::pgn::import(raw)?;
    if parsed.moves.len() > 1000 {
        return Err("Importe até 1000 meios-lances.".into());
    }
    struct Tags;
    impl pgn_reader::Visitor for Tags {
        type Tags = Value;
        type Movetext = Value;
        type Output = Value;
        fn begin_tags(&mut self) -> std::ops::ControlFlow<Value, Value> {
            std::ops::ControlFlow::Continue(json!({}))
        }
        fn tag(
            &mut self,
            t: &mut Value,
            n: &[u8],
            v: pgn_reader::RawTag<'_>,
        ) -> std::ops::ControlFlow<Value> {
            t[String::from_utf8_lossy(n).as_ref()] =
                json!(v.decode_utf8_lossy().chars().take(500).collect::<String>());
            std::ops::ControlFlow::Continue(())
        }
        fn begin_movetext(&mut self, t: Value) -> std::ops::ControlFlow<Value, Value> {
            std::ops::ControlFlow::Continue(json!({"tags":t,"annotations":[],"ply":0}))
        }
        fn san(&mut self,t:&mut Value,_:pgn_reader::SanPlus)->std::ops::ControlFlow<Value>{
            t["ply"]=json!(integer(t,"ply",0)+1);std::ops::ControlFlow::Continue(())
        }
        fn nag(&mut self,t:&mut Value,n:pgn_reader::Nag)->std::ops::ControlFlow<Value>{
            let ply=t["ply"].clone();t["annotations"].as_array_mut().unwrap().push(json!({"ply":ply,"kind":"nag","value":n.0,"source":"original_pgn","engine_verdict":false}));std::ops::ControlFlow::Continue(())
        }
        fn comment(&mut self,t:&mut Value,c:pgn_reader::RawComment<'_>)->std::ops::ControlFlow<Value>{
            let ply=t["ply"].clone();let text=String::from_utf8_lossy(c.as_bytes()).chars().take(2000).collect::<String>();t["annotations"].as_array_mut().unwrap().push(json!({"ply":ply,"kind":"comment","text":text,"source":"original_pgn","engine_verdict":false}));std::ops::ControlFlow::Continue(())
        }
        fn end_game(&mut self, t: Value) -> Value {
            t
        }
    }
    let metadata = pgn_reader::Reader::new(std::io::Cursor::new(raw))
        .read_game(&mut Tags)
        .map_err(error)?
        .unwrap_or_else(|| json!({}));
    let tags=metadata["tags"].clone();
    let (_, history) = chess::move_line(&parsed.initial, &parsed.moves, parsed.chess960)?;
    let mut g = json!({"id":id(),"source":{"id":"mind-import","tags":tags,"moves":[],"initial":parsed.initial},"history":history,"finished":true,"result":parsed.result,"message":"PGN importado para revisão","mode":"custom","local":true,"chess960":parsed.chess960,"side":true,"review":null,"aids":0,"revision":0,"setup":{},"original_pgn":raw});
    g["source_annotations"]=metadata["annotations"].clone();
    a.save_game(&mut g)?;
    Ok(json!({"id":g["id"]}))
}
fn export_pgn(a: &Alive, g: &Value, c: &Value) -> Result<Value> {
    let r = current_review(a, string(g, "id"))?.unwrap_or(Value::Null);
    let mut p = board_at(g, 0)?;
    let original = chess::export_pgn(
        g["source"]["initial"].as_str().unwrap_or(chess::INITIAL),
        &list(&g["history"])
            .iter()
            .map(|r| string(r, "uci").to_owned())
            .collect::<Vec<_>>(),
        &g["source"]["tags"],
        string(g, "result"),
        flag(g, "chess960"),
    )?;
    let mut tags = g["source"]["tags"].clone();
    if !tags.is_object() {
        tags = json!({})
    }
    for (key, default) in [
        ("Event", "?"),
        ("Site", "?"),
        ("Date", "????.??.??"),
        ("Round", "?"),
        ("White", "Brancas"),
        ("Black", "Negras"),
    ] {
        if tags[key].is_null() {
            tags[key] = json!(default)
        }
    }
    tags["Result"] = g["result"].clone();
    let initial = g["source"]["initial"].as_str().unwrap_or(chess::INITIAL);
    if initial != chess::INITIAL {
        tags["FEN"] = json!(initial);
        tags["SetUp"] = json!("1")
    };
    if flag(g, "chess960") {
        tags["Variant"] = json!("Chess960")
    }
    let headers = tags
        .as_object()
        .unwrap()
        .iter()
        .filter(|(key, _)| {
            !key.is_empty()
                && key
                    .chars()
                    .all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
        })
        .map(|(key, v)| {
            format!(
                "[{key} \"{}\"]",
                v.as_str()
                    .unwrap_or("")
                    .replace('\\', "\\\\")
                    .replace('"', "\\\"")
                    .replace(['\r', '\n'], " ")
            )
        })
        .collect::<Vec<_>>()
        .join("\n");
    let clean = |s: &str| s.replace(['{', '}', '\r', '\n'], " ");
    let mut body = String::new();
    for (i, record) in list(&g["history"]).iter().enumerate() {
        let m = chess::mv(&p, string(record, "uci"))?;
        let e = list(&r["entries"])
            .iter()
            .find(|e| integer(e, "ply", 0) == i as i64 + 1);
        let prefix = format!(
            "{}{}",
            p.fullmoves(),
            if p.turn().is_white() { "." } else { "..." }
        );
        body.push_str(&format!(
            "{prefix} {}",
            shakmaty::san::SanPlus::from_move(p.clone(), m)
        ));
        if let Some(e) = e {
            let x = coaches::explain(e, c, "intermediate");
            let ev = &e["after"];
            let score = if let Some(m) = ev["mate"].as_i64() {
                format!(" [%eval #{m}]")
            } else if let Some(cp) = ev["cp"].as_f64() {
                format!(" [%eval {:.2}]", cp / 100.)
            } else {
                String::new()
            };
            body.push_str(&format!(
                " {{{} {}{}}}",
                clean(string(&e["classification"], "label")),
                clean(string(&x, "text")),
                score
            ));
            if let Some(line) = list(&e["before"]["lines"]).first() {
                let moves = texts(&line["moves"])?;
                if moves.first().map(String::as_str) != Some(string(record, "uci")) {
                    body.push_str(&format!(" ({})", chess::variation_san(&p, &moves)?));
                }
            }
        };
        body.push(' ');
        p.play_unchecked(m);
    }
    body.push_str(string(g, "result"));
    Ok(
        json!({"pgn":format!("{headers}\n\n{body}"),"original":g["original_pgn"].as_str().unwrap_or(&original)}),
    )
}
fn memory(a: &Alive, d: &Value) -> Result<Value> {
    let n = integer(d, "limit", 20).clamp(1, 100);
    let days = integer(d, "days", 36500).clamp(1, 36500);
    let cutoff = a
        .kv("mind_memory_since")?
        .and_then(|v| v.as_f64())
        .unwrap_or(0.)
        .max(stamp() - days as f64 * 86400.);
    let reviews = rows(
        a,
        "SELECT body FROM mind_reviews WHERE stamp>=? ORDER BY stamp DESC",
        [cutoff],
    )?;
    let mut seen = std::collections::HashSet::new();
    let mut games = vec![];
    let mut patterns = json!({});
    let mut examples = vec![];
    let mut observations = vec![];
    if ["from", "until"]
        .iter()
        .any(|key| !d[*key].is_null() && !d[*key].is_number())
        || d["from"].as_f64().is_some_and(|v| v < 0.)
    {
        return Err("Período inválido.".into());
    }
    let from = d["from"]
        .as_f64()
        .unwrap_or(0.)
        .max(stamp() - days as f64 * 86400.);
    let until = d["until"].as_f64().unwrap_or(f64::MAX);
    if from < 0. || until < from {
        return Err("Período inválido.".into());
    }
    let mut candidates = vec![];
    for r in reviews {
        let gid = string(&r, "game");
        if !seen.insert(gid.to_owned()) {
            continue;
        };
        let Ok(g) = a.get_game(gid) else { continue };
        if let Some(played) = super::mind_learning::played_stamp(&g) {
            if played < from || played > until {
                continue;
            }
        } else if days < 36500 || !d["from"].is_null() || !d["until"].is_null() {
            continue;
        }
        candidates.push((g, r));
    }
    candidates.sort_by(|(a, _), (b, _)| {
        super::mind_learning::played_stamp(b)
            .unwrap_or(0.)
            .total_cmp(&super::mind_learning::played_stamp(a).unwrap_or(0.))
    });
    for (g, r) in candidates.into_iter().take(n as usize) {
        let gid = string(&g, "id");
        observations.push(super::mind_learning::observe(&g, &r));
        games.push(json!({"id":gid,"stamp":g["stamp"],"result":g["result"],"reviewed":list(&r["entries"]).len(),"total":list(&g["history"]).len(),"accuracy":r["summary"]["accuracy"]}));
        if super::mind_learning::eligible(&g) {
            for e in list(&r["entries"]) {
                if e["mover"] != if flag(&g, "side") { "white" } else { "black" }
                    || !["inaccuracy", "mistake", "blunder"]
                        .contains(&string(&e["classification"], "key"))
                {
                    continue;
                };
                let mut concepts = list(&e["facts"])
                    .iter()
                    .map(|f| string(f, "concept"))
                    .filter(|c| {
                        [
                            "legal_capture",
                            "pin",
                            "double_attack",
                            "check",
                            "promotion",
                            "discovered_attack",
                        ]
                        .contains(c)
                    })
                    .collect::<Vec<_>>();
                concepts.sort();
                concepts.dedup();
                if concepts.is_empty() {
                    concepts.push("evaluation_loss")
                };
                for concept in concepts {
                    patterns[concept] = json!(integer(&patterns, concept, 0) + 1);
                    examples
                        .push(json!({"game":gid,"ply":e["ply"],"san":e["san"],"concept":concept}));
                }
            }
        }
        if games.len() >= n as usize {
            break;
        }
    }
    let exercises=rows(a,"SELECT json_object('game',game,'ply',ply,'due',due,'step',step) FROM mind_exercises ORDER BY due",[])?;
    let notes=rows(a,"SELECT json_object('game',game,'ply',ply,'note',note,'intent',intent,'star',star) FROM mind_notes WHERE length(note)>0 OR length(intent)>0 OR star=1",[])?;
    let visits = rows(
        a,
        "SELECT json_object('game',game,'coach',coach,'stamp',stamp) FROM mind_visits",
        [],
    )?;
    let attempts: i64 =
        a.db.query_row("SELECT count(*) FROM mind_attempts", [], |r| r.get(0))
            .map_err(error)?;
    Ok(
        json!({"concepts":semantic::concepts(),"sample":games.len(),"games":games,"patterns":patterns,"examples":examples,"exercises":exercises,"notes":notes,"visits":visits,"attempts":attempts,"assistance":super::mind_hints::summary(a)?,"plans":rows(a,"SELECT body FROM mind_plans ORDER BY stamp DESC",[])?,"longitudinal":super::mind_learning::longitudinal(&observations)}),
    )
}
pub(super) fn enqueue(a: &mut Alive, key: String, g: &Value, kind: &str, d: &Value) -> Result<String> {
    a.jobs
        .retain(|_, j| j["status"] != "done" || j["kind"]=="mind-move"&&j["submitted"].as_f64().unwrap_or(0.)>stamp()-600. || !string(j, "kind").starts_with("mind"));
    if a.jobs.values().filter(|j|j["kind"]=="mind-move").count()>64 {
        let mut done=a.jobs.iter().filter(|(_,j)|j["kind"]=="mind-move"&&j["status"]=="done").map(|(k,j)|(k.clone(),j["submitted"].as_f64().unwrap_or(0.))).collect::<Vec<_>>();
        done.sort_by(|a,b|a.1.total_cmp(&b.1));for(k,_)in done.iter().take(done.len().saturating_sub(32)){a.jobs.remove(k);}
    }
    if a.jobs
        .values()
        .filter(|j| ["queued", "scheduled", "running"].contains(&string(j, "status")))
        .count()
        >= 8
    {
        return Err("Aguarde as tarefas em andamento.".into());
    }
    let token = id();
    let s = if kind == "mind-attempt" {
        profiles()["high"].clone()
    } else {
        settings(d)?
    };
    let mut job = json!({"kind":kind,"game":g["id"],"status":"queued","priority":0,"submitted":stamp(),"token":token,"settings":s,"force":flag(d,"force"),"error":"","done":0});
    if kind == "mind-review" {
        job["result"] = json!({"id":id(),"game":g["id"],"version":VERSION,"rules":RULES,"profile":d["profile"].as_str().unwrap_or("balanced"),"settings":s,"entries":[],"complete":false,"stage":"queued","engine":null,"seconds":0,"started":stamp()});
    } else {
        let ply = integer(d, "ply", 0);
        if ply < 1 || ply as usize > list(&g["history"]).len() {
            return Err("Meio-lance inválido.".into());
        };
        let p = board_at(g, ply as usize - 1)?;
        job["uci"] = json!(chess::notation(&p, string(d, "uci"))?);
        job["ply"] = json!(ply);
        job["hints"] = json!(integer(d, "hints", 0).clamp(0, 6));
        job["result"] = Value::Null;
    }
    a.jobs.insert(key.clone(), job);
    a.review_cancel
        .insert(key, Arc::new(AtomicBool::new(false)));
    Ok(token)
}
pub fn request(a: &mut Alive, d: &Value) -> Result<Value> {
    if d["cmd"] == "education" { return super::mind_education::request(a, d); }
    if string(d,"cmd")=="cancelMove"{return super::mind_focus::cancel(a,d);}
    a.no_game()?;
    let cmd = string(d, "cmd");
    match cmd {
        "catalogue" => {
            return Ok(
                json!({"version":VERSION,"coaches":catalogue(a)?,"classifications":super::mind_visual::catalogue(),"profiles":profiles(),"concepts":semantic::concepts(),"usage":rows(a,"SELECT json_object('coach',coach,'sessions',count(*),'last_used',max(stamp)) FROM mind_visits GROUP BY coach",[])?}),
            )
        }
        "import" => return import(a, string(d, "pgn")),
        "classifyStudy" => return super::mind_focus::study(a,d),
        "memory" => return memory(a, d),
        "dailyCoach" => { let m=memory(a,d)?; return super::mind_curriculum::daily(a,d,&m); }
        "curriculum" => {
            let m = memory(a, d)?;
            return super::mind_curriculum::create(a, d, &m);
        }
        "planActivity" => return super::mind_curriculum::activity(a, d),
        "completeActivity" => return super::mind_curriculum::complete(a, d),
        "getPlan" => return super::mind_curriculum::load(a, string(d, "plan")),
        "clearMemory" => {
            a.db.execute_batch("BEGIN IMMEDIATE;DELETE FROM mind_visits;DELETE FROM mind_attempts;DELETE FROM mind_exercises;DELETE FROM mind_plans;DELETE FROM mind_hints;COMMIT;").map_err(error)?;
            a.remove("mind_daily")?;a.remove("education_evidence")?;
            a.put("mind_memory_since", &json!(stamp()))?;
            return Ok(json!({"ok":true}));
        }
        "task" => {
            let token = string(d, "token");
            let j = a
                .jobs
                .values()
                .find(|j| j["token"] == token && j["kind"] == "mind-attempt")
                .ok_or("Tarefa ausente. Investigue novamente.")?;
            return Ok(json!({"status":j["status"],"result":j["result"],"error":j["error"]}));
        }
        "moveTask" => return super::mind_focus::task(a,d),
        "cancelMove" => return super::mind_focus::cancel(a,d),
        "saveCoach" => {
            let mut c = d["coach"].clone();
            let name = limit_text(&c["name"], 50);
            if name.trim().is_empty() {
                return Err("Dê um nome ao treinador.".into());
            };
            let existing = string(&c, "id");
            let key = if existing.starts_with("custom-") {
                existing.to_owned()
            } else {
                format!("custom-{}", id())
            };
            if catalogue(a)?.as_array().unwrap().len() >= 32 && !existing.starts_with("custom-") {
                return Err("Limite de 20 treinadores personalizados.".into());
            };
            let base = coach(a, c["base"].as_str().unwrap_or("helena"))?;
            let methods = [
                "viktor", "elena", "arthur", "akira", "leonard", "nexus", "marcus", "sofia",
                "adrian", "helena", "darius", "elias",
            ];
            let preferred_method = c["method"]
                .as_str()
                .or(base["method"].as_str())
                .or(base["base"].as_str())
                .unwrap_or(string(&base, "id"));
            let method = if methods.contains(&preferred_method) {
                preferred_method
            } else {
                "helena"
            };
            let communication = c["communication"].as_str().unwrap_or("balanced");
            if !["balanced", "gentle", "direct", "technical"].contains(&communication) {
                return Err("Estilo de comunicação desconhecido.".into());
            }
            let details = c["details"].as_str().unwrap_or("intermediate");
            if !["beginner", "intermediate", "advanced", "master"].contains(&details) {
                return Err("Nível de explicação desconhecido.".into());
            }
            let supported = semantic::concepts();
            if list(&c["focus"]).len() > 8
                || list(&c["focus"])
                    .iter()
                    .any(|v| !list(&supported).iter().any(|s| s[0] == *v))
            {
                return Err("Selecione até oito especialidades reconhecidas.".into());
            }
            let focus = list(&c["focus"])
                .iter()
                .filter(|v| {
                    v.as_str()
                        .is_some_and(|s| list(&supported).iter().any(|row| row[0] == s))
                })
                .take(8)
                .cloned()
                .collect::<Vec<_>>();
            let avatar = string(&c, "avatar").to_owned();
            if !avatar.is_empty()
                && (![
                    "data:image/png;base64,",
                    "data:image/jpeg;base64,",
                    "data:image/webp;base64,",
                ]
                .iter()
                .any(|s| avatar.starts_with(s))
                    || avatar.len() > 300000)
            {
                return Err("Use uma imagem PNG/JPEG/WebP de até 220 KB.".into());
            };
            c = json!({"id":key,"name":name,"specialty":limit_text(&c["specialty"],80),"intro":limit_text(&c["intro"],250),"question":limit_text(&c["question"],200),"focus":if focus.is_empty(){base["focus"].clone()}else{json!(focus)},"avatar":avatar,"base":base["id"],"method":method,"rigor":integer(&c,"rigor",2).clamp(1,5),"details":details,"communication":communication,"question_frequency":integer(&c,"question_frequency",60).clamp(0,100),"demonstrations":flag(&c,"demonstrations"),"variants":c["variants"].as_bool().unwrap_or(true),"personality":limit_text(&c["personality"],200),"voice":limit_text(&c["voice"],200),"rate":c["rate"].as_f64().unwrap_or(1.).clamp(0.6,1.5)});
            a.db.execute(
                "INSERT OR REPLACE INTO mind_custom_coaches VALUES(?,?)",
                params![key, c.to_string()],
            )
            .map_err(error)?;
            return Ok(c);
        }
        "deleteCoach" => {
            let key = string(d, "coach");
            if !key.starts_with("custom-") {
                return Err("Os treinadores originais são preservados.".into());
            };
            a.db.execute("DELETE FROM mind_custom_coaches WHERE id=?", [key])
                .map_err(error)?;
            return Ok(json!({"ok":true}));
        }
        "plan" => {
            let m = memory(a, d)?;
            let duration = integer(d, "minutes", 10);
            if ![5, 10, 20, 30, 60].contains(&duration) {
                return Err("Escolha 5, 10, 20, 30 ou 60 minutos.".into());
            };
            let mut counts = m["patterns"]
                .as_object()
                .unwrap()
                .iter()
                .collect::<Vec<_>>();
            counts.sort_by_key(|(_, v)| -v.as_i64().unwrap_or(0));
            let target = counts
                .first()
                .map(|(k, _)| k.as_str())
                .unwrap_or("observation");
            let examples = super::mind_curriculum::sources(a, &m, target)?
                .into_iter().take((duration / 5).max(1) as usize).collect::<Vec<_>>();
            let fallback = if examples.is_empty() { super::mind_curriculum::schedule("short",stamp(),1,duration,&[],target)[0]["activities"].clone() } else { json!([]) };
            let plan = json!({"id":id(),"stamp":stamp(),"minutes":duration,"sample":m["sample"],"attributed_sample":m["longitudinal"]["attributed_games"],"concept":target,"positions":examples,"activities":fallback,"steps":["Verifique xeques, capturas e ameaças sem revelar a solução.","Pratique as posições indicadas ou as aulas da Academia. Revisões importadas e lances adversários são exemplos de estudo, não erros pessoais.","Compare sua decisão com a busca e descreva o que mudou."],"limited_sample":integer(&m["longitudinal"],"attributed_games",0)<5});
            a.db.execute(
                "INSERT INTO mind_plans VALUES(?,?,?)",
                params![string(&plan, "id"), stamp(), plan.to_string()],
            )
            .map_err(error)?;
            return Ok(plan);
        }
        _ => {}
    }
    let g = a.get_game(string(d, "id"))?;
    if !flag(&g, "finished") {
        return Err("Encerre a partida antes de revisar.".into());
    };
    let game = string(&g, "id");
    let key = format!("mind:review:{game}");
    let ply = integer(d, "ply", 0);
    match cmd {
        "reviewLine"=>super::mind_focus::line(&g,d),
        "classifyMove"=>super::mind_focus::prepare(a,&g,d),
        "start" => {
            if list(&g["history"]).is_empty() {
                return Err("A partida não possui lances para revisar.".into());
            };
            if let Some(j) = a.jobs.get(&key) {
                if ["queued", "scheduled", "running"].contains(&string(j, "status")) {
                    return Ok(json!({"token":j["token"]}));
                }
            };
            let s = settings(d)?;
            if !flag(d, "force") {
                if let Some(r) = get_review(a, game)? {
                    if flag(&r, "complete") && r["settings"] == s && r["version"]==VERSION && r["rules"]==RULES {
                        a.jobs.remove(&key);
                        a.review_cancel.remove(&key);
                        return Ok(json!({"token":null}));
                    }
                }
            };
            let token = enqueue(a, key, &g, "mind-review", d)?;
            Ok(json!({"token":token}))
        }
        "get" => {
            let auto = d["coach"] == "auto";
            let available = catalogue(a)?;
            let c = coach(
                a,
                if auto {
                    "helena"
                } else {
                    d["coach"].as_str().unwrap_or("helena")
                },
            )?;
            a.db.execute(
                "INSERT OR REPLACE INTO mind_visits VALUES(?,?,?)",
                params![game, if auto { "auto" } else { string(&c, "id") }, stamp()],
            )
            .map_err(error)?;
            let mut r = current_review(a, game)?.unwrap_or(Value::Null);
            if let Some(es) = r["entries"].as_array_mut() {
                for e in es {
                    let tutor = if auto {
                        coaches::automatic(e, &available)
                    } else {
                        c.clone()
                    };
                    e["explanation"] =
                        coaches::explain(e, &tutor, d["level"].as_str().unwrap_or("intermediate"));
                    e["explanation"]["automatic"] = json!(auto);
                }
            };
            let j = a.jobs.get(&key);
            let notes=rows(a,"SELECT json_object('ply',ply,'note',note,'intent',intent,'star',star) FROM mind_notes WHERE game=?",[game])?;
            Ok(
                json!({"review":r,"status":j.map(|j|j["status"].clone()).unwrap_or(json!("idle")),"error":j.map(|j|j["error"].clone()).unwrap_or(json!("")),"notes":notes}),
            )
        }
        "cancel" => {
            if let Some(j) = a.jobs.get_mut(&key) {
                if j["token"] == d["token"] {
                    if let Some(s) = a.review_cancel.get(&key) {
                        s.store(true, Ordering::Relaxed)
                    };
                    if j["status"] == "queued" {
                        j["status"] = json!("done");
                        j["error"] = json!("Revisão cancelada antes do início.");
                        j["result"]["stage"] = json!("interrupted");
                    }
                }
            };
            Ok(json!({"ok":true}))
        }
        "reviewHint"|"hintState"|"reviewExposure"=>super::mind_hints::request(a,&g,d),
        "investigate" => {
            if ply < 1 {
                return Err("Selecione um movimento.".into());
            };
            entry(a, &g, ply as usize)?;
            let k = format!("mind:attempt:{}", id());
            Ok(json!({"token":enqueue(a,k,&g,"mind-attempt",d)?}))
        }
        "demonstrate" => {
            let e = entry(a, &g, ply as usize)?;
            let line = list(&e["before"]["lines"])
                .get(integer(d, "line", 0) as usize)
                .ok_or("Variante ausente.")?;
            let mut p = board_at(&g, ply as usize - 1)?;
            let mut positions = vec![chess::fen(&p)];
            for u in texts(&line["moves"])? {
                p.play_unchecked(chess::mv(&p, &u)?);
                positions.push(chess::fen(&p))
            }
            super::mind_hints::record(a,game,ply,6,true)?;
            Ok(json!({"positions":positions}))
        }
        "debate" => {
            let e = entry(a, &g, ply as usize)?;
            let ids = texts(&d["coaches"])?;
            if ids.len() != 2 {
                return Err("Selecione dois treinadores.".into());
            };
            let perspectives = ids
                .iter()
                .map(|id| {
                    Ok(coaches::explain(
                        &e,
                        &coach(a, id)?,
                        d["level"].as_str().unwrap_or("intermediate"),
                    ))
                })
                .collect::<Result<Vec<_>>>()?;
            Ok(
                json!({"perspectives":perspectives,"note":"Perspectivas diferentes usam as mesmas evidências. Não simulamos discordâncias."}),
            )
        }
        "note" => {
            board_at(&g, ply as usize)?;
            a.db.execute(
                "INSERT OR REPLACE INTO mind_notes VALUES(?,?,?,?,?)",
                params![
                    game,
                    ply,
                    limit_text(&d["note"], 4000),
                    limit_text(&d["intent"], 2000),
                    flag(d, "star")
                ],
            )
            .map_err(error)?;
            Ok(json!({"ok":true}))
        }
        "coachChallenge" => {
            let e = entry(a, &g, ply as usize)?;
            let mut c = if d["coach"] == "auto" {
                coaches::automatic(&e, &catalogue(a)?)
            } else {
                coach(a, d["coach"].as_str().unwrap_or("helena"))?
            };
            c["question_frequency"] = json!(100);
            let teaching = coaches::explain(&e, &c, "beginner");
            let question = &teaching["exercise"];
            if question.is_null() {
                return Err(
                    "Nenhuma pergunta verificável foi identificada para essa posição.".into(),
                );
            }
            a.question("mind_coach",json!({"game":game,"ply":ply,"fen":e["fen_after"],"origin":"mind","coach":c["id"],"prompt":question["text"],"answer_kind":question["kind"],"options":question["options"],"plan":d["plan"],"step":d["step"],"review_context":true,"previous_analysis":flag(&e,"previous_analysis"),"source_profile":e["source_profile"],"daily":flag(d,"daily")}),question["answer"].clone(),"Resposta conferida com a posição e as evidências. Essa verificação em contexto de revisão não comprova domínio independente e não altera rating.".into())
        }
        "contextStart" => super::mind_context::start(a,&g,d),
        "contextResult" => super::mind_context::assess(a,&g),
        "exercise" => {
            let e = entry(a, &g, ply as usize)?;
            a.db.execute(
                "INSERT OR IGNORE INTO mind_exercises VALUES(?,?,?,-1)",
                params![game, integer(&e, "ply", 0), stamp()],
            )
            .map_err(error)?;
            Ok(json!({"ok":true}))
        }
        "export" => export_pgn(a, &g, &coach(a, d["coach"].as_str().unwrap_or("helena"))?),
        "saveStudy" => {
            let e = entry(a, &g, ply as usize)?;
            let name = format!(
                "MIND · {} · lance {ply}",
                string(&e["classification"], "label")
            );
            let line = e["before"]["lines"][0]["moves"]
                .as_array()
                .cloned()
                .unwrap_or_default();
            a.experience(&json!({"cmd":"newNote","fen":e["fen_before"],"line":line,"name":name,"note":limit_text(&d["note"],1500),"marks":[]}))
        }
        "blindChallenge" => {
            let e = entry(a, &g, ply as usize)?;
            let snap = &e["position_after"];
            let mut targets = list(&snap["attacked"])
                .iter()
                .filter(|pc| {
                    snap["pieces"][string(pc, "square")]["color"] == e["mover"]
                        && list(&pc["defenders"]).is_empty()
                })
                .map(|pc| string(pc, "square").to_owned())
                .collect::<Vec<_>>();
            targets.sort();
            targets.dedup();
            a.question("investigate",json!({"fen":e["fen_after"],"game":game,"ply":ply,"origin":"mind","plan":d["plan"],"step":d["step"]}),json!(targets),"Posição real da revisão. O critério é geométrico: estar atacado e sem defesa geométrica não prova perda forçada. A resposta não altera rating.".into())
        }
        "socratic" => {
            let e = entry(a, &g, ply as usize)?;
            let captures = list(&e["position_after"]["captures"]);
            let target = captures
                .iter()
                .filter(|c| integer(c, "exchange_cp", 0) > 0)
                .map(|c| c["target"].clone())
                .collect::<Vec<_>>();
            let answer = string(d, "square");
            let valid = answer.parse::<shakmaty::Square>().is_ok();
            if !valid {
                return Err("Selecione uma casa válida.".into());
            };
            Ok(
                json!({"correct":target.iter().any(|s|s==answer),"verifiable":!target.is_empty(),"why":if target.is_empty(){"Nenhuma captura local favorável foi identificada; resposta inconclusiva."}else{"A resposta considera capturas legais com saldo local positivo; não prova ganho forçado."}}),
            )
        }
        _ => Err("Comando MIND desconhecido.".into()),
    }
}
