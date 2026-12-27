//! Read-only presentation facts. No synthetic history, attempts or progression.
use super::*;
use rusqlite::params;
use std::collections::BTreeMap;

impl Alive {
    pub fn aurea_dashboard(&self) -> Result<Value> {
        let now = stamp();
        let today = date();
        let fmt = time::macros::format_description!("[year]-[month]-[day]");
        let date_value = time::Date::parse(&today, fmt).map_err(error)?;
        let calendar_start = (date_value - time::Duration::days(83)).to_string();
        let week_start = (date_value - time::Duration::days(6)).to_string();
        let (valid, correct, assisted): (i64, i64, i64) = self.db.query_row(
            "SELECT coalesce(sum(result!='assisted' AND coalesce(hints,0)=0),0), coalesce(sum(result='solved' AND coalesce(hints,0)=0),0), coalesce(sum(result='assisted' OR coalesce(hints,0)>0),0) FROM attempts",
            [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        ).map_err(error)?;
        let unique: i64 = self.db.query_row(
            "SELECT count(DISTINCT a.pid) FROM attempts a JOIN bank.puzzles p ON p.id=a.pid WHERE a.result='solved' AND coalesce(a.hints,0)=0", [], |r|r.get(0),
        ).map_err(error)?;
        let bank: i64 = self.db.query_row("SELECT count(*) FROM bank.puzzles", [], |r|r.get(0)).map_err(error)?;
        let mut rating_rows = self.db.prepare("SELECT stamp,rating,delta FROM attempts WHERE competitive!=0 ORDER BY id").map_err(error)?;
        let ratings = rating_rows.query_map([], |r|Ok((r.get::<_,f64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?)))
            .map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        let mut periods = serde_json::Map::new();
        for (key, days) in [("7",7.),("30",30.),("90",90.),("all",0.)] {
            let rows = ratings.iter().filter(|r|days==0. || r.0>=now-days*86400.).collect::<Vec<_>>();
            let count=rows.len();
            // Downsampling retains actual observed values and both endpoints.
            let points = if count<=240 { rows.iter().map(|r|json!({"stamp":r.0,"rating":r.1})).collect::<Vec<_>>() }
                else { (0..240).map(|i|{let r=rows[i*(count-1)/239];json!({"stamp":r.0,"rating":r.1})}).collect() };
            periods.insert(key.into(),json!({"count":count,"change":rows.iter().map(|r|r.2).sum::<i64>(),"points":points,"sampled":count>240}));
        }
        let mut calendar = BTreeMap::new();
        for n in 0..84 { let day=(date_value-time::Duration::days(n)).to_string();calendar.insert(day.clone(),json!({"day":day,"attempts":0,"solved":0,"games":0,"lessons":0,"reviews":0,"total":0})); }
        let mut attempts = self.db.prepare("SELECT date(stamp,'unixepoch','localtime'),count(*),count(DISTINCT CASE WHEN result='solved' AND coalesce(hints,0)=0 THEN pid END) FROM attempts WHERE date(stamp,'unixepoch','localtime')>=? GROUP BY 1").map_err(error)?;
        for row in attempts.query_map([&calendar_start],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?))).map_err(error)? {
            let(day,attempts,solved)=row.map_err(error)?;if let Some(d)=calendar.get_mut(&day){d["attempts"]=json!(attempts);d["solved"]=json!(solved);}
        }
        // Imported PGN is an analysis source, not a game played by this profile.
        let game_sql="SELECT date(stamp,'localtime'),count(*) FROM sessions WHERE finished=1 AND json_array_length(json_extract(body,'$.history'))>0 AND coalesce(json_extract(body,'$.source.id'),'')!='mind-import' AND date(stamp,'localtime')>=? GROUP BY 1";
        let lesson_sql="SELECT date(stamp,'unixepoch','localtime'),count(*) FROM lessons WHERE date(stamp,'unixepoch','localtime')>=? GROUP BY 1";
        let review_sql="SELECT day,count(*) FROM (SELECT date(stamp,'unixepoch','localtime') day,game FROM mind_reviews WHERE json_extract(body,'$.complete')=1 AND date(stamp,'unixepoch','localtime')>=? GROUP BY day,game) GROUP BY day";
        for (key,sql) in [("games",game_sql),("lessons",lesson_sql),("reviews",review_sql)] {
            let mut stmt=self.db.prepare(sql).map_err(error)?;
            for row in stmt.query_map([&calendar_start],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?))).map_err(error)? {
                let(day,n)=row.map_err(error)?;if let Some(d)=calendar.get_mut(&day){d[key]=json!(n);}
            }
        }
        let mut week=json!({"solved":0,"games":0,"lessons":0,"reviews":0});
        for (day,row) in &mut calendar {
            row["total"]=json!(["attempts","games","lessons","reviews"].iter().map(|k|integer(row,k,0)).sum::<i64>());
            if day>=&week_start { for key in ["games","lessons","reviews"] {week[key]=json!(integer(&week,key,0)+integer(row,key,0));} }
        }
        // A repeated puzzle counts once per goal period, independently of attempts.
        week["solved"]=json!(self.db.query_row("SELECT count(DISTINCT pid) FROM attempts WHERE result='solved' AND coalesce(hints,0)=0 AND date(stamp,'unixepoch','localtime') BETWEEN ? AND ?",params![week_start,today],|r|r.get::<_,i64>(0)).map_err(error)?);
        let today_counts=calendar.get(&today).cloned().unwrap_or(Value::Null);
        let active_days=calendar.values().filter(|v|integer(v,"total",0)>0).count();
        let mut activity_rows=self.db.prepare("SELECT stamp,date(stamp,'unixepoch','localtime'), 'puzzle',pid,result FROM attempts WHERE date(stamp,'unixepoch','localtime')>=?1 UNION ALL SELECT unixepoch(stamp),date(stamp,'localtime'),'game',id,coalesce(json_extract(summary,'$.white'),'Brancas')||' × '||coalesce(json_extract(summary,'$.black'),'Negras') FROM sessions WHERE finished=1 AND date(stamp,'localtime')>=?1 UNION ALL SELECT stamp,date(stamp,'unixepoch','localtime'),'lesson',topic,topic FROM lessons WHERE date(stamp,'unixepoch','localtime')>=?1 UNION ALL SELECT max(stamp),date(stamp,'unixepoch','localtime'),'review',game,'Revisão MIND' FROM mind_reviews WHERE json_extract(body,'$.complete')=1 AND date(stamp,'unixepoch','localtime')>=?1 GROUP BY game,date(stamp,'unixepoch','localtime') ORDER BY 1 DESC LIMIT 400").map_err(error)?;
        let activities=activity_rows.query_map([&calendar_start],|r|Ok(json!({"stamp":r.get::<_,f64>(0)?,"day":r.get::<_,String>(1)?,"kind":r.get::<_,String>(2)?,"item":r.get::<_,String>(3)?,"label":r.get::<_,String>(4)?}))).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        let pid=self.day_preview_id(&today)?;
        // Never expose solution/theme or start an attempt while showing a thumbnail.
        let daily=self.db.query_row("SELECT id,fen,rating FROM bank.puzzles WHERE id=?",[&pid],|r|Ok(json!({"id":r.get::<_,String>(0)?,"fen":r.get::<_,String>(1)?,"rating":r.get::<_,i64>(2)?}))).map_err(error)?;
        Ok(json!({"todayDate":today,"now":now,"validAttempts":valid,"correctAttempts":correct,"assistedAttempts":assisted,"uniqueSolved":unique,"libraryTotal":bank,"ratingPeriods":periods,"calendar":calendar.into_values().collect::<Vec<_>>(),"activeDays":active_days,"today":today_counts,"week":week,"daily":daily,"activities":activities,"activitiesLimit":400,"definitions":{"success":"Completed attempts without hints or assistance; repetitions count as attempts.","coverage":"Distinct solved puzzle IDs without hints, joined to the current library.","goal":"Distinct unassisted puzzle IDs per local calendar day or seven-day goal period.","calendar":"Recorded attempts, completed played games, lesson completions and completed MIND reviews. Imported PGN is excluded from played games."}}))
    }
}

pub fn validate_preferences(d: &Value) -> Result<()> {
    for (key,values) in [
        ("aureaTheme",&["aurea","classic","pure","contrast"][..]),
        ("aureaDensity",&["comfortable","compact"][..]),
        ("aureaPeriod",&["7","30","90","all"][..]),
        ("aureaRing",&["success","coverage","goal"][..]),
        ("aureaReviewLevel",&["quick","guided","advanced"][..]),
        ("aureaBotView",&["compact","detailed"][..]),
    ] { if let Some(value)=d.get(key) {if !value.as_str().is_some_and(|v|values.contains(&v)){return Err(format!("Preferência AUREA inválida: {key}"));}} }
    for key in ["aureaGoalPuzzles","aureaGoalGames","aureaGoalLessons"] {if let Some(value)=d.get(key){if !value.as_i64().is_some_and(|v|(0..=1000).contains(&v)){return Err("Escolha metas inteiras de 0 a 1000.".into());}}}
    if let Some(value)=d.get("aureaFavoriteBots") {if !value.as_array().is_some_and(|v|v.len()<=32&&v.iter().all(|n|n.as_i64().is_some_and(|id|(0..32).contains(&id)))){return Err("Lista de favoritos inválida.".into());}}
    if let Some(value)=d.get("aureaAvatar") {
        let src=value.as_str().ok_or("Avatar inválido.")?;
        if !src.is_empty() {
            let payload=["data:image/png;base64,","data:image/jpeg;base64,","data:image/webp;base64,"].iter().find_map(|prefix|src.strip_prefix(prefix));
            if src.len()>14000 || !payload.is_some_and(|p|!p.is_empty()&&p.bytes().all(|c|c.is_ascii_alphanumeric()||b"+/=".contains(&c))) {return Err("Avatar local inválido ou muito grande.".into());}
        }
    }
    Ok(())
}
