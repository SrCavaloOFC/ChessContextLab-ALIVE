use super::*;
use rusqlite::{params, OptionalExtension};
use std::collections::BTreeMap;

pub fn accuracy(entries: &[Value]) -> Value {
    if entries.is_empty() {
        Value::Null
    } else {
        let sum = entries
            .iter()
            .map(|e| {
                e["loss"]
                    .as_f64()
                    .map(|l| 100. * (-l / 180.).exp())
                    .unwrap_or(if e["level"] == "blunder" { 0. } else { 100. })
            })
            .sum::<f64>();
        json!((sum / entries.len() as f64 * 10.).round() / 10.)
    }
}
fn result(g: &Value) -> &'static str {
    match string(g, "result") {
        "*" => "open",
        "1/2-1/2" => "draw",
        r if (r == "1-0") == flag(g, "side") => "win",
        _ => "loss",
    }
}
fn bucket() -> Value {
    json!({"win":0,"draw":0,"loss":0,"open":0})
}
fn increment(v: &mut Value, key: &str) {
    v[key] = json!(v[key].as_i64().unwrap_or(0) + 1);
}
impl Alive {
    pub fn metrics(&self, g: &Value) -> Result<()> {
        if flag(g, "assisted") || integer(g, "aids", 0)>0 || g["mode"]=="education" {
            self.db.execute("DELETE FROM performance WHERE id=?",[string(g,"id")]).map_err(error)?;
            return Ok(());
        }
        if !flag(g, "finished")
            || flag(g, "local")
            || matches!(
                string(g, "mode"),
                "odds" | "branch" | "custom" | "blindgame"
            )
        {
            return Ok(());
        }
        let entries = list(&g["review"]["entries"]);
        let times = list(&g["history"])
            .iter()
            .filter(|m| m["origin"] == "user")
            .filter_map(|m| m["seconds"].as_f64())
            .collect::<Vec<_>>();
        let data = json!({"mode":g["mode"],"bot":g["bot"],"result":result(g),"mate":string(g,"message").starts_with("Xeque-mate"),"accuracy":accuracy(entries),"moves":entries.len(),"blunders":entries.iter().filter(|e|e["level"]=="blunder").count(),"down":list(&g["review"]["scores"]).iter().any(|s|integer(s,"cp",0)<=-200),"duration":times.iter().sum::<f64>(),"measured":times.len()});
        self.db
            .execute(
                "REPLACE INTO performance VALUES(?,?)",
                params![string(g, "id"), data.to_string()],
            )
            .map_err(error)?;
        Ok(())
    }
    pub fn stats(&self) -> Result<Value> {
        let (mut solved, mut total, mut high, mut run, mut best, mut rating, mut peak) =
            (0i64, 0i64, 0i64, 0i64, 0i64, 1200i64, 1200i64);
        let mut curve = vec![];
        let mut themes = BTreeMap::<String, [i64; 2]>::new();
        let mut recent = BTreeMap::<String, Vec<i64>>::new();
        let mut modes = BTreeMap::<String, [i64; 2]>::new();
        let mut stmt = self
            .db
            .prepare(
                "SELECT result,mode,rating,difficulty,themes,competitive FROM attempts ORDER BY id",
            )
            .map_err(error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                    r.get::<_, i64>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, i64>(5)?,
                ))
            })
            .map_err(error)?;
        for r in rows {
            let (res, mode, score, difficulty, tags, ranked) = r.map_err(error)?;
            let right = i64::from(res == "solved");
            if ranked != 0 {
                rating = score;
                peak = peak.max(rating);
                curve.push(score);
            }
            if res == "assisted" {
                continue;
            }
            total += 1;
            solved += right;
            high += i64::from(right == 1 && difficulty >= 1800);
            run = if right == 1 { run + 1 } else { 0 };
            best = best.max(run);
            let pair = modes.entry(mode).or_default();
            pair[0] += right;
            pair[1] += 1;
            for tag in tags.split_whitespace() {
                let pair = themes.entry(tag.into()).or_default();
                pair[0] += right;
                pair[1] += 1;
                let seq = recent.entry(tag.into()).or_default();
                seq.push(right);
                if seq.len() > 20 {
                    seq.remove(0);
                }
            }
        }
        let weak = themes
            .iter()
            .filter(|(_, v)| v[0] < v[1])
            .min_by(|(a, _), (b, _)| {
                let x = &recent[*a];
                let y = &recent[*b];
                ((x.iter().sum::<i64>() + 1) as f64 / (x.len() + 2) as f64)
                    .total_cmp(&((y.iter().sum::<i64>() + 1) as f64 / (y.len() + 2) as f64))
            })
            .map(|(k, _)| k.clone())
            .unwrap_or_default();
        let mut daily = BTreeMap::<String, f64>::new();
        let mut stmt = self
            .db
            .prepare("SELECT day,seconds FROM daily WHERE seconds IS NOT NULL")
            .map_err(error)?;
        for r in stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, f64>(1)?)))
            .map_err(error)?
        {
            let (day, t) = r.map_err(error)?;
            daily.insert(day, t);
        }
        let fmt = time::macros::format_description!("[year]-[month]-[day]");
        let mut prev = None;
        let (mut seq, mut streak_record) = (0i64, 0i64);
        for day in daily.keys() {
            if let Ok(d) = time::Date::parse(day, fmt) {
                seq = if prev.is_some_and(|p| d - p == time::Duration::days(1)) {
                    seq + 1
                } else {
                    1
                };
                streak_record = streak_record.max(seq);
                prev = Some(d);
            }
        }
        let today = time::Date::parse(&date(), fmt).map_err(error)?;
        let streak = if prev.is_some_and(|p| today - p <= time::Duration::days(1)) {
            seq
        } else {
            0
        };
        let (mut won, mut mate, mut expert, mut clean, mut recovered) =
            (false, false, false, false, false);
        let mut acc = vec![];
        let (mut seconds, mut measured, mut blunders, mut analyzed) = (0., 0i64, 0i64, 0i64);
        let mut games = BTreeMap::<String, Value>::new();
        let mut bots = BTreeMap::<String, Value>::new();
        let mut stmt = self
            .db
            .prepare("SELECT metrics FROM performance")
            .map_err(error)?;
        for row in stmt
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(error)?
        {
            let m = decode(&row.map_err(error)?)?;
            let res = string(&m, "result");
            increment(
                games
                    .entry(string(&m, "mode").into())
                    .or_insert_with(bucket),
                res,
            );
            if let Some(bot) = m["bot"].as_i64() {
                increment(bots.entry(bot.to_string()).or_insert_with(bucket), res);
            }
            if res == "win" {
                won = true;
                mate |= flag(&m, "mate");
                recovered |= flag(&m, "down");
                expert |= m["bot"]
                    .as_u64()
                    .is_some_and(|i| integer(&catalog()["bots"][i as usize], "group", 0) >= 4);
            }
            if let Some(v) = m["accuracy"].as_f64() {
                acc.push(v);
                blunders += integer(&m, "blunders", 0);
                analyzed += integer(&m, "moves", 0);
                clean |= integer(&m, "blunders", 0) == 0 && res != "open";
            }
            seconds += m["duration"].as_f64().unwrap_or(0.);
            measured += integer(&m, "measured", 0);
        }
        let count = |sql: &str| {
            self.db
                .query_row(sql, [], |r| r.get::<_, i64>(0))
                .unwrap_or(0)
        };
        let trophies=[won,mate,solved>=100,best>=10,streak_record>=7,streak_record>=30,high>0,expert,clean,recovered,peak>1200,solved>=1000,count("SELECT count(*) FROM lessons")>=8,count("SELECT count(*) FROM decisions WHERE item LIKE 'drill-%' AND verdict='accepted'")>0,count("SELECT count(*) FROM sessions WHERE finished=1 AND json_extract(summary,'$.mode')='mirror' AND json_extract(summary,'$.result')!='*'")>0,count("SELECT count(*) FROM notebooks")>0,count("SELECT count(*) FROM events5 WHERE kind='memory' AND ok=1")>0,count("SELECT count(*) FROM branches JOIN sessions ON game=id WHERE finished=1 AND json_extract(summary,'$.plies')>0")>0,count("SELECT count(*) FROM sessions WHERE finished=1 AND json_extract(summary,'$.mode')='blindgame' AND json_extract(summary,'$.result')!='*' AND json_extract(summary,'$.plies')>1 AND json_extract(summary,'$.assisted')=0")>0,count("SELECT count(*) FROM performance WHERE json_extract(metrics,'$.mode')='bot' AND json_extract(metrics,'$.result')='win'")>0];
        for (i, granted) in trophies.into_iter().enumerate() {
            if granted {
                self.db
                    .execute(
                        "INSERT OR IGNORE INTO awards VALUES(?,?)",
                        params![i.to_string(), date()],
                    )
                    .map_err(error)?;
            }
        }
        let mut awards = BTreeMap::<String, String>::new();
        let mut stmt = self
            .db
            .prepare("SELECT name,day FROM awards")
            .map_err(error)?;
        for row in stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(error)?
        {
            let (n, d) = row.map_err(error)?;
            awards.insert(n, d);
        }
        let mut stmt = self
            .db
            .prepare("SELECT mode,limit_s,max(solved) FROM runs GROUP BY mode,limit_s")
            .map_err(error)?;
        let series=stmt.query_map([],|r|Ok(json!({"mode":r.get::<_,String>(0)?,"limit":r.get::<_,i64>(1)?,"best":r.get::<_,i64>(2)?}))).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        if curve.len() > 120 {
            curve.drain(..curve.len() - 120);
        }
        Ok(
            json!({"games":games,"bots":bots,"solved":solved,"total":total,"rate":rating,"peak":peak,"curve":curve,"categories":themes,"recent":recent,"weak":weak,"tactics":modes,"series":series,"daily":daily,"streak":streak,"record":streak_record,"consecutive":best,"awards":awards,"accuracy":if acc.is_empty(){None}else{Some((acc.iter().sum::<f64>()/acc.len() as f64*10.).round()/10.)},"blunders":blunders,"analyzed":analyzed,"mean":if measured==0{None}else{Some((seconds/measured as f64*10.).round()/10.)}}),
        )
    }
    pub fn duel_info(&self, bot: usize) -> Result<Value> {
        self.duel_since(bot, "")
    }
    pub fn duel_memory(&self, bot: usize) -> Result<Value> {
        let prefs=self.prefs()?;
        if prefs["flowMemory"]==false {return Ok(Value::Null);}
        let since=string(&prefs,"flowMemorySince");
        let mut value=self.duel_since(bot,since)?;
        value["since"]=json!(since);
        Ok(value)
    }
    fn duel_since(&self, bot: usize, since: &str) -> Result<Value> {
        if bot >= 32 {
            return Err("Rival desconhecido.".into());
        }
        let mut stmt=self.db.prepare("SELECT summary,metrics FROM sessions s JOIN performance p ON s.id=p.id WHERE json_extract(metrics,'$.bot')=? AND json_extract(metrics,'$.mode')='bot' AND s.stamp>=? ORDER BY s.stamp,s.rowid").map_err(error)?;
        let mut games = vec![];
        let (mut wins, mut losses, mut draws, mut chain, mut fall, mut record, mut down) =
            (0, 0, 0, 0, 0, 0, 0);
        for row in stmt
            .query_map(params![bot as i64,since], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
            })
            .map_err(error)?
        {
            let (g, m) = row.map_err(error)?;
            let g = decode(&g)?;
            let m = decode(&m)?;
            let res = string(&m, "result");
            if res == "open" {
                continue;
            }
            wins += i32::from(res == "win");
            losses += i32::from(res == "loss");
            draws += i32::from(res == "draw");
            chain = if res == "win" { chain + 1 } else { 0 };
            fall = if res == "loss" { fall + 1 } else { 0 };
            record = record.max(chain);
            down = down.max(fall);
            games.push(json!({"id":g["id"],"stamp":g["date"],"n":g["plies"],"result":res,"accuracy":m["accuracy"]}));
        }
        Ok(
            json!({"bot":bot,"wins":wins,"draws":draws,"losses":losses,"streak":record,"down":down,"first":games.first(),"firstWin":games.iter().find(|g|g["result"]=="win"),"latest":games.last(),"longest":games.iter().max_by_key(|g|integer(g,"n",0)),"best":games.iter().filter(|g|g["accuracy"].is_number()).max_by(|a,b|a["accuracy"].as_f64().unwrap().total_cmp(&b["accuracy"].as_f64().unwrap())),"recent":games.iter().rev().take(25).collect::<Vec<_>>(),"total":games.len()}),
        )
    }
    pub fn suggested(&self) -> Result<Value> {
        let pref = self.prefs()?;
        let mut n = integer(&pref, "rival5", -1);
        if !(0..32).contains(&n) {
            n=self.db.query_row("SELECT json_extract(metrics,'$.bot') FROM performance JOIN sessions USING(id) WHERE json_extract(metrics,'$.mode')='bot' AND json_extract(metrics,'$.result')!='open' ORDER BY stamp DESC LIMIT 1",[],|r|r.get(0)).optional().map_err(error)?.unwrap_or(-1);
        }
        if n < 0 {
            Ok(Value::Null)
        } else {
            self.duel_info(n as usize)
        }
    }
    pub fn adapt(&self, speed: &str) -> Result<(usize, String)> {
        if !["normal", "slow", "fast", "above", "below"].contains(&speed) {
            return Err("Ritmo de adaptação desconhecido.".into());
        }
        let n = match speed {
            "slow" => 20,
            "fast" => 5,
            _ => 10,
        };
        let mut stmt=self.db.prepare("SELECT metrics FROM performance p JOIN sessions s ON p.id=s.id WHERE json_extract(metrics,'$.mode')='bot' AND json_extract(metrics,'$.result')!='open' ORDER BY s.stamp DESC,s.rowid DESC LIMIT ?").map_err(error)?;
        let rows = stmt
            .query_map([n], |r| r.get::<_, String>(0))
            .map_err(error)?
            .map(|r| decode(&r.map_err(error)?))
            .collect::<Result<Vec<_>>>()?;
        let (mut group, note) = if rows.len() >= 3 {
            let score = rows
                .iter()
                .map(|r| match string(r, "result") {
                    "win" => 1.,
                    "draw" => 0.5,
                    _ => 0.,
                })
                .sum::<f64>()
                / rows.len() as f64;
            let avg = rows
                .iter()
                .map(|r| {
                    integer(
                        &catalog()["bots"][integer(r, "bot", 0) as usize],
                        "group",
                        0,
                    )
                    .min(6)
                })
                .sum::<i64>() as f64
                / rows.len() as f64;
            (
                (avg.round() as i64)
                    + if score >= 0.65 {
                        1
                    } else if score <= 0.35 {
                        -1
                    } else {
                        0
                    },
                format!(
                    "{} partidas recentes · {:.0}% dos pontos.",
                    rows.len(),
                    score * 100.
                ),
            )
        } else {
            (
                1,
                format!(
                    "{} partidas disponíveis. Até três resultados, a base é Casual.",
                    rows.len()
                ),
            )
        };
        group = (group + i64::from(speed == "above") - i64::from(speed == "below")).clamp(0, 6);
        let bots = list(&catalog()["bots"])
            .iter()
            .filter(|b| integer(b, "group", 0) == group)
            .collect::<Vec<_>>();
        let b = bots[random(bots.len())];
        Ok((
            integer(b, "id", 0) as usize,
            format!(
                "{note} Faixa escolhida antes de jogar: {}.",
                string(b, "level")
            ),
        ))
    }
    pub fn dashboard(&mut self) -> Result<Value> {
        let current = self.state(None)?;
        let today = date();
        let daily = self.day_id(&today)?;
        let attempt = self.tactic_state()?;
        let count = |sql: &str| {
            self.db
                .query_row(sql, [], |r| r.get::<_, i64>(0))
                .unwrap_or(0)
        };
        let due5: i64 = self
            .db
            .query_row(
                "SELECT count(*) FROM study_review WHERE due<=? AND state='active'",
                [stamp()],
                |r| r.get(0),
            )
            .map_err(error)?;
        let due: i64 = self
            .db
            .query_row(
                "SELECT count(*) FROM repetition WHERE due<=?",
                [stamp()],
                |r| r.get(0),
            )
            .map_err(error)?;
        let weekly = self
            .db
            .query_row(
                "SELECT count(*),sum(result='solved') FROM attempts WHERE stamp>=?",
                [stamp() - 604800.],
                |r| Ok(json!([r.get::<_, i64>(0)?, r.get::<_, Option<i64>>(1)?])),
            )
            .map_err(error)?;
        let mut stmt = self
            .db
            .prepare("SELECT topic FROM lessons")
            .map_err(error)?;
        let lessons = stmt
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(error)?
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(error)?;
        let history = self.history(&json!({}))?;
        Ok(
            json!({"profile":self.prefs()?,"due5":due5,"rival5":self.suggested()?,"cup5":count("SELECT count(*) FROM cups WHERE instr(body,'\"result\":null')>0"),"stats":self.stats()?,"today":today,"day_id":daily,"attempt":attempt,"bots":catalog()["bots"],"endings":catalog()["endings"],"themes":catalog()["themes"],"backups":self.backups()?,"bank":count("SELECT count(*) FROM bank.puzzles"),"active":current,"recent":list(&history["games"]).iter().take(4).collect::<Vec<_>>(),"due":due,"drills":count("SELECT count(*) FROM drills"),"lessons":lessons,"weekly":weekly}),
        )
    }
}
