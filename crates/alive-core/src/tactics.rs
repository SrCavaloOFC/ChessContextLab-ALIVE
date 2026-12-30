use super::*;
use rusqlite::{params, params_from_iter, types::Value as SqlValue, OptionalExtension};
use shakmaty::{Chess, Color, Position};
use std::{io::Read, sync::atomic::AtomicBool};

impl Alive {
    pub fn puzzle(&self, key: &str) -> Result<Value> {
        self.db.query_row("SELECT id,fen,line,rating,themes,mate,url FROM bank.puzzles WHERE id=?",[key],|r|{let line:String=r.get(2)?;Ok(json!({"id":r.get::<_,String>(0)?,"fen":r.get::<_,String>(1)?,"line":line.split_whitespace().collect::<Vec<_>>(),"rating":r.get::<_,i64>(3)?,"themes":r.get::<_,String>(4)?,"mate":r.get::<_,i64>(5)?,"url":r.get::<_,String>(6)?}))}).map_err(|_|"Problema não encontrado.".into())
    }
    pub fn day_id(&self, day: &str) -> Result<String> {
        self.day_key(day, true)
    }
    pub fn day_preview_id(&self, day: &str) -> Result<String> {
        self.day_key(day, false)
    }
    fn day_key(&self, day: &str, persist: bool) -> Result<String> {
        let parsed = time::Date::parse(
            day,
            time::macros::format_description!("[year]-[month]-[day]"),
        )
        .map_err(error)?;
        if let Some(pid) = self
            .db
            .query_row("SELECT pid FROM daily WHERE day=?", [day], |r| {
                r.get::<_, String>(0)
            })
            .optional()
            .map_err(error)?
        {
            return Ok(pid);
        }
        let n: i64 = self
            .db
            .query_row("SELECT count(*) FROM bank.puzzles", [], |r| r.get(0))
            .map_err(error)?;
        if n == 0 {
            return Err("Importe primeiro uma coleção tática.".into());
        }
        let ordinal = parsed.to_julian_day() as i64 - 1721425;
        let pid: String = self
            .db
            .query_row(
                "SELECT id FROM bank.puzzles ORDER BY id LIMIT 1 OFFSET ?",
                [(ordinal + 1729).rem_euclid(n)],
                |r| r.get(0),
            )
            .map_err(error)?;
        if persist {
            self.db
                .execute("INSERT INTO daily(day,pid) VALUES(?,?)", params![day, pid])
                .map_err(error)?;
        }
        Ok(pid)
    }
    fn choose_puzzle(
        &self,
        mode: &str,
        theme: &str,
        band: &str,
        source: &str,
        target: Option<i64>,
        avoid: &[String],
    ) -> Result<Option<String>> {
        if theme.is_empty()
            && source.is_empty()
            && (band.is_empty() || band == "any")
            && target.is_none()
        {
            let ceiling: i64 = self
                .db
                .query_row("SELECT coalesce(max(rowid),0) FROM bank.puzzles", [], |r| {
                    r.get(0)
                })
                .map_err(error)?;
            for _ in 0..if ceiling > 0 { 16 } else { 0 } {
                let pid: Option<String> = self
                    .db
                    .query_row(
                        "SELECT id FROM bank.puzzles WHERE rowid=?",
                        [1 + random(ceiling as usize) as i64],
                        |r| r.get(0),
                    )
                    .optional()
                    .map_err(error)?;
                if let Some(pid) = pid {
                    if avoid.contains(&pid) {
                        continue;
                    }
                    let tried: i64 = self
                        .db
                        .query_row("SELECT count(*) FROM attempts WHERE pid=?", [&pid], |r| {
                            r.get(0)
                        })
                        .map_err(error)?;
                    if mode != "rated" || tried == 0 {
                        return Ok(Some(pid));
                    }
                }
            }
        }
        let (lo, hi) = match band {
            "easy" => (0, 1199),
            "medium" => (1200, 1799),
            "hard" => (1800, 5000),
            _ => (0, 5000),
        };
        let (table, key) = if theme.is_empty() {
            ("bank.puzzles", "id")
        } else {
            ("bank.by_theme", "pid")
        };
        let mut clause = " WHERE rating BETWEEN ? AND ?".to_string();
        let mut args = vec![SqlValue::Integer(lo), SqlValue::Integer(hi)];
        if !theme.is_empty() {
            clause.push_str(" AND theme=?");
            args.push(SqlValue::Text(theme.into()));
        }
        if source == "favorites" {
            clause.push_str(&format!(" AND {key} IN (SELECT pid FROM favorites)"));
        }
        if source == "errors" {
            clause.push_str(&format!(
                " AND {key} IN (SELECT pid FROM attempts WHERE result IN ('wrong','timeout'))"
            ));
        }
        if let Some(target) = target {
            clause.push_str(" AND rating>=?");
            args.push(SqlValue::Integer(target));
        }
        if !avoid.is_empty() {
            clause.push_str(&format!(
                " AND {key} NOT IN ({})",
                vec!["?"; avoid.len()].join(",")
            ));
            args.extend(avoid.iter().cloned().map(SqlValue::Text));
        }
        if target.is_some() {
            let mut stmt = self
                .db
                .prepare(&format!(
                    "SELECT {key} FROM {table}{clause} ORDER BY rating LIMIT 12"
                ))
                .map_err(error)?;
            let rows = stmt
                .query_map(params_from_iter(args.iter()), |r| r.get::<_, String>(0))
                .map_err(error)?
                .collect::<rusqlite::Result<Vec<_>>>()
                .map_err(error)?;
            return Ok(rows.get(random(rows.len())).cloned());
        }
        let n: i64 = self
            .db
            .query_row(
                &format!("SELECT count(*) FROM {table}{clause}"),
                params_from_iter(args.iter()),
                |r| r.get(0),
            )
            .map_err(error)?;
        if n == 0 {
            return Ok(None);
        }
        self.db
            .query_row(
                &format!("SELECT {key} FROM {table}{clause} LIMIT 1 OFFSET ?"),
                params_from_iter(
                    args.into_iter()
                        .chain([SqlValue::Integer(random(n as usize) as i64)]),
                ),
                |r| r.get(0),
            )
            .optional()
            .map_err(error)
    }
    fn attempt_finish(&self, a: &mut Value, result: &str) -> Result<()> {
        self.attempt_outcome(a,result,false)
    }
    fn attempt_outcome(&self, a: &mut Value, result: &str, keep_open: bool) -> Result<()> {
        // Persist the first grade and its attempt marker atomically, including
        // when a request is interrupted before its response reaches the UI.
        let transaction=self.db.unchecked_transaction().map_err(error)?;
        self.attempt_outcome_inner(a,result,keep_open)?;
        transaction.commit().map_err(error)
    }
    fn attempt_outcome_inner(&self, a: &mut Value, result: &str, keep_open: bool) -> Result<()> {
        if !a["result"].is_null() {
            return Ok(());
        }
        // The first scored outcome remains immutable. Learning retries must
        // neither charge a second loss nor turn feedback into a rated success.
        if !a["gradedResult"].is_null(){
            if !keep_open{a["result"]=json!(result);}
            if !keep_open && matches!(result,"timeout"|"abandoned"|"assisted"){
                if a["session"].is_object(){a["session"]["end"]=json!(true);}
                if a["series"].is_object(){a["series"]["ended"]=json!(true);}
            }
            return self.put("attempt",a);
        }
        let p = self.puzzle(string(a, "pid"))?;
        let now = stamp();
        let elapsed = ((now - a["start"].as_f64().unwrap_or(now)).max(0.) * 100.).round() / 100.;
        let rating: i64 = self
            .db
            .query_row(
                "SELECT rating FROM attempts ORDER BY id DESC LIMIT 1",
                [],
                |r| r.get(0),
            )
            .optional()
            .map_err(error)?
            .unwrap_or(1200);
        let n: i64 = self
            .db
            .query_row(
                "SELECT count(*) FROM attempts WHERE pid=?",
                [string(a, "pid")],
                |r| r.get(0),
            )
            .map_err(error)?;
        let eligible = a["mode"] == "rated" && n == 0;
        let expected = 1. / (1. + 10f64.powf((integer(&p, "rating", 1200) - rating) as f64 / 400.));
        let delta = if eligible {
            match result {
                "wrong"=>-10,
                "assisted"=>-15,
                "solved" if integer(a,"hints",0)>0||flag(a,"assisted")=>0,
                "solved"=>(32. * (1. - expected)).round() as i64,
                _=>(-32. * expected * if result == "abandoned" { 0.65 } else { 1. }).round() as i64,
            }
        } else {
            0
        };
        let delta = delta.max(100 - rating);
        self.db.execute("INSERT INTO attempts(pid,mode,stamp,result,seconds,hints,delta,rating,themes,difficulty,competitive) VALUES(?,?,?,?,?,?,?,?,?,?,?)",params![string(a,"pid"),string(a,"mode"),now,result,elapsed,integer(a,"hints",0),delta,rating+delta,string(&p,"themes"),integer(&p,"rating",1200),eligible]).map_err(error)?;
        if self.prefs()?["spaced"].as_bool().unwrap_or(true)
            && result != "assisted"
            && !matches!(string(a, "mode"), "race" | "survival")
        {
            let old = self
                .db
                .query_row(
                    "SELECT step,misses FROM repetition WHERE pid=?",
                    [string(a, "pid")],
                    |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
                )
                .optional()
                .map_err(error)?;
            let solved = result == "solved";
            let hints = integer(a, "hints", 0);
            if old.is_some() || !solved || hints != 0 {
                let (mut step, mut misses) = old.unwrap_or((-1, 0));
                if !solved || hints != 0 {
                    step = 0;
                    misses += i64::from(!solved);
                } else if elapsed > 50. + integer(&p, "rating", 0) as f64 / 20. {
                    step = step.max(0);
                } else {
                    step = (step + 1).min(4);
                }
                let days = [1, 3, 7, 14, 30][step as usize];
                self.db
                    .execute(
                        "REPLACE INTO repetition VALUES(?,?,?,?)",
                        params![string(a, "pid"), now + (days * 86400) as f64, step, misses],
                    )
                    .map_err(error)?;
            }
        }
        merge(
            a,
            &json!({"result":if keep_open{Value::Null}else{json!(result)},"gradedResult":result,"delta":delta,"ratingAfter":rating+delta,"competitive":eligible}),
        );
        if keep_open { a["assisted"]=json!(true); }
        if a["mode"] == "daily" && result == "solved" && !flag(a, "assisted") && a["day"] == date()
        {
            let n = self
                .db
                .execute(
                    "UPDATE daily SET seconds=? WHERE day=? AND seconds IS NULL",
                    params![elapsed, string(a, "day")],
                )
                .map_err(error)?;
            a["completed"] = json!(n > 0);
        }
        if a["session"].is_object() {
            let s = &mut a["session"];
            s["completed"] = json!(integer(s, "completed", 0) + 1);
            s["correct"] = json!(integer(s, "correct", 0) + i64::from(result == "solved"));
            s["end"] = json!(
                integer(s, "completed", 0) >= integer(s, "size", 0)
                    || matches!(result, "assisted" | "abandoned") && !keep_open
            );
        }
        let mode = string(a, "mode").to_owned();
        if a["series"].is_object() {
            let s = &mut a["series"];
            s["solved"] = json!(integer(s, "solved", 0) + i64::from(result == "solved"));
            s["errors"] = json!(integer(s, "errors", 0) + i64::from(result != "solved"));
            s["ended"] = json!(
                matches!(result, "timeout" | "abandoned" | "assisted") && !keep_open
                    || mode == "survival" && integer(s, "errors", 0) >= integer(s, "lives", 3)
            );
            self.db
                .execute(
                    "INSERT OR REPLACE INTO runs VALUES(?,?,?,?,?,?)",
                    params![
                        string(s, "id"),
                        mode,
                        integer(s, "limit", 0),
                        integer(s, "solved", 0),
                        integer(s, "errors", 0),
                        s["start"].as_f64().unwrap_or(now)
                    ],
                )
                .map_err(error)?;
        }
        self.put("attempt", a)
    }
    fn attempt_setup(&self, d: &Value) -> Result<Value> {
        let mut old = self.kv("attempt")?;
        if let Some(a) = old.as_mut() {
            if a["result"].is_null() {
                self.attempt_finish(a, "abandoned")?;
            }
        }
        let now = stamp();
        let mut d = d.clone();
        let mut mode = d["mode"].as_str().unwrap_or("rated").to_owned();
        if ![
            "spaced", "rated", "free", "daily", "race", "survival", "weak",
        ]
        .contains(&mode.as_str())
        {
            return Err("Modalidade inválida.".into());
        }
        let size = integer(&d, "size", 0);
        if !(0..=500).contains(&size) {
            return Err("Escolha entre 1 e 500 problemas ou uma sessão livre.".into());
        }
        let mut session = Value::Null;
        if matches!(mode.as_str(), "free" | "weak" | "rated") && !flag(&d, "retry") {
            if flag(&d, "next")
                && old.as_ref().is_some_and(|a| {
                    a["mode"] == mode && a["session"].is_object() && !flag(&a["session"], "end")
                })
            {
                session = old.as_ref().unwrap()["session"].clone();
                d = session["options"].clone();
            } else if size > 0 {
                session = json!({"size":size,"completed":0,"correct":0,"end":false,"options":d});
            }
        }
        let day = d["day"]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .unwrap_or_else(date);
        let mut limit = integer(&d, "limit", 0);
        if !(0..=3600).contains(&limit) {
            return Err("Tempo inválido.".into());
        }
        let mut series = Value::Null;
        let pid = match mode.as_str() {
            "spaced" => {
                limit = 0;
                self.db
                    .query_row(
                        "SELECT pid FROM repetition WHERE due<=? ORDER BY due LIMIT 1",
                        [now],
                        |r| r.get::<_, String>(0),
                    )
                    .map_err(|_| "Nenhuma revisão vencida.")?
            }
            "daily" => {
                limit = 0;
                if day > date() {
                    return Err("Desafio futuro.".into());
                }
                self.day_id(&day)?
            }
            "race" | "survival" => {
                let lives = integer(&d, "lives", 3);
                if !(1..=10).contains(&lives) {
                    return Err("Escolha de 1 a 10 erros.".into());
                }
                series = json!({"id":id(),"start":now,"limit":limit,"errors":0,"solved":0,"seen":[],"lives":lives,"ended":false});
                if flag(&d, "next")
                    && old
                        .as_ref()
                        .is_some_and(|a| a["mode"] == mode && a["series"].is_object())
                {
                    series = old.as_ref().unwrap()["series"].clone();
                    limit = integer(&series, "limit", 0);
                }
                if flag(&series, "ended")
                    || limit > 0 && now >= series["start"].as_f64().unwrap_or(now) + limit as f64
                {
                    let mut a = old.ok_or("Série encerrada.")?;
                    series["ended"] = json!(true);
                    a["series"] = series;
                    self.put("attempt", &a)?;
                    return Ok(a);
                }
                let target = (mode == "survival").then(|| integer(&series, "target", 400));
                let seen = texts(&series["seen"])?;
                let pid = self
                    .choose_puzzle(
                        &mode,
                        "",
                        "any",
                        "",
                        target,
                        &seen[seen.len().saturating_sub(300)..],
                    )?
                    .ok_or("Sem problema disponível.")?;
                series["seen"].as_array_mut().unwrap().push(json!(pid));
                series["target"] = json!(integer(&self.puzzle(&pid)?, "rating", 0) + 1);
                pid
            }
            "free" if d["pid"].is_string() => {
                let pid = string(&d, "pid");
                let n: i64 = self
                    .db
                    .query_row("SELECT count(*) FROM attempts WHERE pid=?", [pid], |r| {
                        r.get(0)
                    })
                    .map_err(error)?;
                if n == 0 {
                    return Err("Tentativa não encontrada.".into());
                }
                pid.to_owned()
            }
            _ if flag(&d, "retry") && old.is_some() => {
                mode = "free".into();
                string(old.as_ref().unwrap(), "pid").to_owned()
            }
            _ => {
                let theme = if mode == "weak" {
                    string(&self.stats()?, "weak").to_owned()
                } else {
                    string(&d, "theme").to_owned()
                };
                if mode == "weak" && theme.is_empty() {
                    return Err(
                        "Resolva alguns problemas para identificar um tema de treino.".into(),
                    );
                }
                let avoid = old
                    .as_ref()
                    .map(|a| vec![string(a, "pid").to_owned()])
                    .unwrap_or_default();
                self.choose_puzzle(
                    &mode,
                    &theme,
                    string(&d, "band"),
                    string(&d, "source"),
                    None,
                    &avoid,
                )?
                .or(self.choose_puzzle(
                    &mode,
                    &theme,
                    string(&d, "band"),
                    string(&d, "source"),
                    None,
                    &[],
                )?)
                .ok_or("Nenhum problema corresponde à seleção.")?
            }
        };
        let p = self.puzzle(&pid)?;
        let previous: i64 = self
            .db
            .query_row("SELECT count(*) FROM attempts WHERE pid=?", [&pid], |r| {
                r.get(0)
            })
            .map_err(error)?;
        let a = json!({"pid":pid,"token":id()[..16],"mode":mode,"day":day,"line":p["line"],"done":[],"hints":0,"eligible":mode=="rated"&&previous==0,"start":now,"deadline":if limit>0{Some(series["start"].as_f64().unwrap_or(now)+limit as f64)}else{None},"series":series,"session":session});
        self.put("attempt", &a)?;
        Ok(a)
    }
    fn public_attempt(&self, a: &mut Value) -> Result<Value> {
        let now = stamp();
        if a["deadline"].as_f64().is_some_and(|d| now >= d) {
            if a["result"].is_null() {
                self.attempt_finish(a, "timeout")?;
            }
            if a["series"].is_object() {
                a["series"]["ended"] = json!(true);
                self.put("attempt", a)?;
            }
        }
        let p = self.puzzle(string(a, "pid"))?;
        let (b, frames) = chess::move_line(string(&p, "fen"), &texts(&a["done"])?, false)?;
        if a["feedback"].is_object() && !a["feedback"]["steps"].is_array() {
            let old = &a["feedback"];
            let mate = if integer(&p,"mate",0)>0 { (integer(&p,"mate",0)-list(&a["done"]).len() as i64/2).max(1) } else { 0 };
            let visual = super::training_feedback::explain(&b,string(old,"uci"),string(old,"verdict"),old["actual"].is_object().then_some(&old["actual"]),old["reference"].is_object().then_some(&old["reference"]),mate)?;
            for field in ["plainWhy","steps","mateLimit"] { a["feedback"][field]=visual[field].clone(); }
            self.put("attempt",a)?;
        }
        let mut state = a.clone();
        merge(&mut state, &p);
        state.as_object_mut().unwrap().remove("line");
        state.as_object_mut().unwrap().remove("feedbackKey");
        state["now"] = json!(now);
        state["current"] = json!(chess::fen(&b));
        state["frames"] = json!(frames);
        state["check"] = chess::check(&b);
        state["legal"] = json!(if a["result"].is_null() {
            chess::legal(&b)
        } else {
            vec![]
        });
        state["favorite"] = json!(
            self.db
                .query_row(
                    "SELECT count(*) FROM favorites WHERE pid=?",
                    [string(a, "pid")],
                    |r| r.get::<_, i64>(0)
                )
                .map_err(error)?
                > 0
        );
        if flag(a, "revealed") || a["result"] == "solved" {
            state["solution"] = a["line"].clone();
            state["san"] = json!(chess::variation_san(
                &chess::board(string(&p, "fen"), false)?,
                &texts(&a["line"])?
            )?);
        } else {
            state["url"] = json!("");
        }
        Ok(state)
    }
    pub fn tactic_state(&self) -> Result<Value> {
        if let Some(mut a) = self.kv("attempt")? {
            self.public_attempt(&mut a)
        } else {
            Ok(Value::Null)
        }
    }
    pub fn tactic(&mut self, cmd: &str, d: &Value) -> Result<Value> {
        self.no_game()?;
        if cmd == "state" {
            return self.tactic_state();
        }
        if cmd == "start" {
            let _ = self.tactic_state()?;
            let mut a = self.attempt_setup(d)?;
            return self.public_attempt(&mut a);
        }
        let mut a = self
            .kv("attempt")?
            .ok_or("O problema mudou. Reabra o treino.")?;
        if a["token"] != d["token"] {
            return Err("O problema mudou. Reabra o treino.".into());
        }
        if d["revision"].is_number() && integer(d,"revision",0)!=integer(&a,"revision",0){return Err("A posição mudou. Aguarde a recuperação do problema.".into());}
        self.public_attempt(&mut a)?;
        match cmd {
            "resume" if a["result"]=="wrong" => {
                a["gradedResult"]=json!("wrong");a["result"]=Value::Null;a["assisted"]=json!(true);
                a["note"]=json!("Continue desta posição. Os lances corretos e a pontuação da primeira tentativa foram preservados.");
            }
            "favorite" => {
                if self
                    .db
                    .execute("DELETE FROM favorites WHERE pid=?", [string(&a, "pid")])
                    .map_err(error)?
                    == 0
                {
                    self.db
                        .execute("INSERT INTO favorites VALUES(?)", [string(&a, "pid")])
                        .map_err(error)?;
                }
            }
            "reveal" => {
                a["hints"]=json!(integer(&a,"hints",0).max(1));
                self.attempt_outcome(&mut a, "assisted",true)?;
                a["assisted"]=json!(true);a["eligible"]=json!(false);
                a["revealed"] = json!(true);
            }
            "assist" => {
                a["hints"]=json!(integer(&a,"hints",0).max(1));
                self.attempt_outcome(&mut a, "assisted",true)?;
                a["assisted"] = json!(true);
                a["eligible"]=json!(false);
            }
            "abandon" => self.attempt_finish(&mut a, "abandoned")?,
            _ if a["result"].is_null() => {
                let k = list(&a["done"]).len();
                let mut line = texts(&a["line"])?;
                match cmd {
                    "hint" => {
                        for key in ["feedback","feedbackKey","note","uncertain","rejectedMove"]{a.as_object_mut().unwrap().remove(key);}
                        a["hints"] = json!(integer(&a, "hints", 0) + 1);
                        let u = line.get(k).ok_or("Linha completa")?;
                        a["hint"] = json!(&u[..if a["hint"].is_null() { 2 } else { u.len() }]);
                        self.attempt_outcome(&mut a,"assisted",true)?;
                        a["assisted"]=json!(true);a["eligible"]=json!(false);
                    }
                    "move" => {
                        let p = self.puzzle(string(&a, "pid"))?;
                        let (b, _) =
                            chess::move_line(string(&p, "fen"), &texts(&a["done"])?, false)?;
                        let u = string(d, "uci");
                        chess::mv(&b, u)?;
                        let previous_feedback=a["feedback"].clone();let previous_key=a["feedbackKey"].clone();
                        for key in ["hint", "uncertain", "note", "feedback", "feedbackKey", "rejectedMove"] {
                            a.as_object_mut().unwrap().remove(key);
                        }
                        let mut ok = Some(true);
                        if line.get(k).is_none_or(|v| v != u) {
                            let mate = if integer(&p, "mate", 0) > 0 {
                                ((line.len() - k + 1) / 2) as i64
                            } else {
                                0
                            };
                            a["rejectedMove"]=json!(u);
                            let prefs=self.prefs()?;let key=format!("{k}:{u}:{}:{}:{}:{}",self.settings,prefs["engine_path"],prefs["syzygy"],flag(d,"deeper"));
                            let (accepted, alternative, note, feedback) = if !flag(d,"deeper")&&previous_key==key && previous_feedback.is_object(){
                                let mut cached=previous_feedback;cached["cached"]=json!(true);
                                (if cached["verdict"]=="inferior"{Some(false)}else{None},None,string(&cached,"why").to_owned(),cached)
                            }else if mate==1 {
                                let mut after=b.clone();after.play_unchecked(chess::mv(&b,u)?);
                                let accepted=after.is_checkmate();
                                let f=super::training_feedback::explain(&b,u,if accepted{"accepted"}else{"inferior"},None,None,mate)?;
                                (Some(accepted),accepted.then(||vec![u.to_owned()]),string(&f,"why").to_owned(),f)
                            }else{self.alternative(&b, &line[k..], u, mate,flag(d,"deeper"))?};
                            ok = accepted;
                            a["note"] = json!(note);
                            if accepted!=Some(true){a["feedback"]=feedback;a["feedbackKey"]=json!(key);}
                            if let Some(alt) = alternative {
                                line.truncate(k);
                                line.extend(alt);
                                a["line"] = json!(line);
                            }
                            if ok.is_none() {
                                a["uncertain"] = json!(true);a["assisted"]=json!(true);a["eligible"]=json!(false);a["hints"]=json!(integer(&a,"hints",0).max(1));
                            }
                        }
                        if ok == Some(false) {
                            a["retryCount"]=json!(integer(&a,"retryCount",0)+1);
                            // Score the first attempt exactly as before, then
                            // keep this token/FEN/prefix available for practice.
                            self.attempt_outcome(&mut a,"wrong",true)?;
                            a["eligible"]=json!(false);a["hints"]=json!(integer(&a,"hints",0).max(1));
                        } else if ok == Some(true) {
                            a["done"]
                                .as_array_mut()
                                .unwrap()
                                .extend(line[k..line.len().min(k + 2)].iter().map(|u| json!(u)));
                            if list(&a["done"]).len() == line.len() {
                                self.attempt_finish(&mut a, "solved")?;
                            }
                        }
                    }
                    _ => return Err("Comando desconhecido.".into()),
                }
            }
            _ => {}
        }
        a["revision"]=json!(integer(&a,"revision",0)+1);
        self.put("attempt", &a)?;
        self.public_attempt(&mut a)
    }
    fn alternative(
        &mut self,
        b: &Chess,
        line: &[String],
        uci: &str,
        mate: i64,
        deeper: bool,
    ) -> Result<(Option<bool>, Option<Vec<String>>, String, Value)> {
        let mut test = b.clone();
        test.play_unchecked(chess::mv(b, uci)?);
        let roots = vec![uci.to_owned(), line[0].clone()];
        let depth = integer(&self.settings, "depth", 14).max(16) as u32;
        let ms = if deeper{1800}else{integer(&self.settings, "search_ms", 600).clamp(250,700)} as u64;
        let lines = self.engine(false)?.analyse_roots(
            b,
            &chess::fen(b),
            &[],
            ms,
            depth,
            20,
            2,
            &roots,
            &AtomicBool::new(false),
        );
        let lines = match lines {
            Ok(v) => v,
            Err(e) => return Ok((None, None, e,Value::Null)),
        };
        let actual = lines
            .iter()
            .find(|e| e.pv.first().is_some_and(|v| v == uci));
        let reference = lines.iter().find(|e| e.pv.first() == line.first());
        let (Some(actual), Some(reference)) = (actual, reference) else {
            return Ok((None, None, "Busca incompleta. Tente novamente desta posição.".into(),Value::Null));
        };
        let a = chess::variation(b, actual, b.turn());
        let r = chess::variation(b, reference, b.turn());
        let depth = actual.depth.min(reference.depth);
        let conclude=|decision:Option<bool>,branch:Option<Vec<String>>,extra:&str|->Result<(Option<bool>,Option<Vec<String>>,String,Value)>{
            let mut feedback=super::training_feedback::explain(b,uci,match decision{Some(true)=>"accepted",Some(false)=>"inferior",None=>"uncertain"},Some(&a),Some(&r),mate)?;
            if !extra.is_empty(){feedback["why"]=json!(format!("{} {extra}",string(&feedback,"why")));}
            Ok((decision,branch,string(&feedback,"why").to_owned(),feedback))
        };
        if test.is_checkmate(){return conclude(Some(true),Some(vec![uci.into()]),"");}
        let am=integer(&a,"mate",0);
        if mate>0{
            if am>0&&am<=mate{
                let (after,_)=chess::move_line(&chess::fen(b),&actual.pv,false)?;
                if after.is_checkmate()&&actual.pv.len()<=((2*mate-1)as usize){
                    if mate<=3&&prove_mate(&test,b.turn(),2*mate-2,&mut 18000)!=Some(true){return conclude(None,None,"As defesas não foram confirmadas no limite de busca.");}
                    return conclude(Some(true),Some(actual.pv.clone()),"");
                }
            }
            if mate==1||test.is_game_over()||am<0||am>mate&&depth>=12{return conclude(Some(false),None,"");}
            return conclude(None,None,"");
        }
        let score=|v:&Value|v["cp"].as_i64().unwrap_or_else(||integer(v,"mate",0).signum()*100000);
        let (av,rv)=(score(&a),score(&r));
        if depth<10{return conclude(None,None,"");}
        if rv-av>=100||rv>=100&&av<=0{return conclude(Some(false),None,"");}
        if rv-av<=30&&(av>=100||rv<100&&av>=-25){
            let mut length=line.len().min(actual.pv.len());if length%2==0{length=length.saturating_sub(1);}
            if length<line.len()&&am==0{return conclude(None,None,"");}
            let (orig,_)=chess::move_line(&chess::fen(b),line,false)?;
            let (branch,_)=chess::move_line(&chess::fen(b),&actual.pv[..length],false)?;
            if chess::material(&orig,b.turn())>chess::material(b,b.turn())&&chess::material(&branch,b.turn())<=chess::material(b,b.turn())&&am<=0{return conclude(None,None,"Ganho material ainda não confirmado.");}
            return conclude(Some(true),Some(actual.pv[..length].to_vec()),"");
        }
        conclude(None,None,"")
    }
    pub fn attempts(&self, page: i64) -> Result<Value> {
        let mut stmt=self.db.prepare("SELECT pid,mode,result,stamp,seconds,delta,rating,difficulty,competitive FROM attempts ORDER BY id DESC LIMIT 21 OFFSET ?").map_err(error)?;
        let mut rows=stmt.query_map([page.max(0)*20],|r|Ok(json!({"pid":r.get::<_,String>(0)?,"mode":r.get::<_,String>(1)?,"result":r.get::<_,String>(2)?,"stamp":r.get::<_,f64>(3)?,"seconds":r.get::<_,f64>(4)?,"delta":r.get::<_,i64>(5)?,"rating":r.get::<_,i64>(6)?,"difficulty":r.get::<_,i64>(7)?,"competitive":r.get::<_,i64>(8)?}))).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        let more = rows.len() > 20;
        rows.truncate(20);
        Ok(json!({"items":rows,"more":more}))
    }
    pub fn import_csv(&mut self, reader: impl Read, notify: impl Fn(Value)) -> Result<Value> {
        let mut reader = csv::Reader::from_reader(reader);
        let headers = reader.headers().map_err(error)?.clone();
        let columns = ["PuzzleId", "FEN", "Moves", "Rating"];
        if !columns.iter().all(|key| {
            headers
                .iter()
                .any(|h| h.trim_start_matches('\u{feff}') == *key)
        }) {
            return Err("CSV inválido. Use o cabeçalho do Lichess e separador vírgula.".into());
        }
        let tx = self.db.transaction().map_err(error)?;
        let (mut added, mut duplicate, mut ignored) = (0, 0, 0);
        notify(json!({"added":0,"duplicate":0,"ignored":0}));
        for row in reader.records() {
            if (added + duplicate + ignored) % 100 == 0 {
                notify(json!({"added":added,"duplicate":duplicate,"ignored":ignored}));
            }
            let Some(row) = row.ok() else {
                ignored += 1;
                continue;
            };
            let get = |key: &str| {
                headers
                    .iter()
                    .position(|s| s.trim_start_matches('\u{feff}') == key)
                    .and_then(|i| row.get(i))
                    .unwrap_or("")
            };
            let pid = get("PuzzleId").trim();
            let rating = get("Rating").parse::<i64>().unwrap_or(0);
            let line = get("Moves")
                .split_whitespace()
                .map(str::to_owned)
                .collect::<Vec<_>>();
            if pid.is_empty()
                || pid.len() > 60
                || !pid
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
                || !(100..=5000).contains(&rating)
                || line.len() < 2
                || line.len() > 100
                || line.len() % 2 != 0
            {
                ignored += 1;
                continue;
            }
            let parsed: Result<_> = (|| {
                let original = chess::board(get("FEN"), false)?;
                let (start, _) = chess::move_line(get("FEN"), &line[..1], false)?;
                let (end, _) = chess::move_line(get("FEN"), &line, false)?;
                let mut tags = get("Themes")
                    .split_whitespace()
                    .filter(|t| catalog()["themes"][*t].is_string())
                    .map(str::to_owned)
                    .collect::<std::collections::BTreeSet<_>>();
                if tags.contains("fork") {
                    tags.insert("double".into());
                }
                if tags.contains("deflection") {
                    let mut position = original.clone();
                    let mut overloaded = false;
                    for (i, uci) in line.iter().enumerate() {
                        let m = chess::mv(&position, uci)?;
                        let mut after = position.clone();
                        after.play_unchecked(m);
                        if i > 0 && i % 2 == 0 && i + 1 < line.len() {
                            if let (Some(from), Some(target)) = (
                                m.from(),
                                line[i + 1]
                                    .get(2..4)
                                    .and_then(|s| s.parse::<shakmaty::Square>().ok()),
                            ) {
                                if position
                                    .board()
                                    .piece_at(target)
                                    .is_some_and(|piece| piece.color == position.turn())
                                    && position.board().attacks_from(from).contains(target)
                                    && (m.is_capture() || after.is_check())
                                    && !after.board().attacks_from(m.to()).contains(target)
                                {
                                    overloaded = true;
                                }
                            }
                        }
                        position = after;
                    }
                    if overloaded {
                        tags.insert("overload".into());
                    }
                }
                if chess::material(&end, start.turn()) > chess::material(&start, start.turn()) {
                    tags.insert("gain".into());
                }
                let mate = if end.is_checkmate() {
                    line.len() / 2
                } else {
                    0
                };
                if (get("Themes")
                    .split_whitespace()
                    .any(|t| t == "mate" || t.starts_with("mateIn")))
                    && mate == 0
                {
                    return Err("Mate não confirmado".into());
                }
                if mate > 0 {
                    tags.insert(if mate >= 4 {
                        "mate4".into()
                    } else {
                        format!("mateIn{mate}")
                    });
                }
                let _ = original;
                Ok((chess::fen(&start), tags, mate))
            })();
            let Ok((initial, tags, mate)) = parsed else {
                ignored += 1;
                continue;
            };
            let url = get("GameUrl");
            let url = if url.starts_with("https://lichess.org/") && url.len() < 120 {
                url
            } else {
                ""
            };
            let n = tx
                .execute(
                    "INSERT OR IGNORE INTO bank.puzzles VALUES(?,?,?,?,?,?,?)",
                    params![
                        pid,
                        initial,
                        line[1..].join(" "),
                        rating,
                        tags.iter().cloned().collect::<Vec<_>>().join(" "),
                        mate as i64,
                        url
                    ],
                )
                .map_err(error)?;
            if n == 1 {
                for theme in tags {
                    tx.execute(
                        "INSERT OR IGNORE INTO bank.by_theme VALUES(?,?,?)",
                        params![theme, rating, pid],
                    )
                    .map_err(error)?;
                }
                added += 1;
            } else {
                duplicate += 1;
            }
        }
        tx.commit().map_err(error)?;
        Ok(json!({"added":added,"duplicate":duplicate,"ignored":ignored}))
    }
}
fn prove_mate(p: &Chess, attacker: Color, left: i64, budget: &mut i64) -> Option<bool> {
    *budget -= 1;
    if *budget < 0 {
        return None;
    }
    if p.is_checkmate() {
        return Some(p.turn() != attacker);
    }
    if left <= 0 || p.is_game_over() || p.turn() != attacker && p.halfmoves() >= 100 {
        return Some(false);
    }
    let ours = p.turn() == attacker;
    let mut uncertain = false;
    for m in p.legal_moves() {
        let mut q = p.clone();
        q.play_unchecked(m);
        match prove_mate(&q, attacker, left - 1, budget) {
            Some(value) if value == ours => return Some(ours),
            None => uncertain = true,
            _ => {}
        }
    }
    if uncertain {
        None
    } else {
        Some(!ours)
    }
}
