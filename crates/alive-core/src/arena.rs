use super::*;
use rusqlite::params;
use shakmaty::Position;

impl Alive {
    fn cup(&self, key: &str) -> Result<Value> {
        let raw: String = self
            .db
            .query_row("SELECT body FROM cups WHERE id=?", [key], |r| r.get(0))
            .map_err(|_| "Competição não encontrada.")?;
        decode(&raw)
    }
    fn save_cup(&self, c: &Value) -> Result<()> {
        self.db
            .execute(
                "REPLACE INTO cups VALUES(?,?,?)",
                params![
                    string(c, "id"),
                    c["stamp"].as_f64().unwrap_or(stamp()),
                    c.to_string()
                ],
            )
            .map_err(error)?;
        Ok(())
    }
    fn cup_name(c: &Value, n: i64) -> Value {
        if n == -1 {
            c["player"].clone()
        } else {
            catalog()["bots"][n as usize]["name"].clone()
        }
    }
    fn cup_view(&self, c: &Value) -> Value {
        let ids = std::iter::once(-1)
            .chain(list(&c["bots"]).iter().filter_map(Value::as_i64))
            .collect::<Vec<_>>();
        let mut table=ids.iter().map(|n|json!({"id":n,"label":Self::cup_name(c,*n),"points":0.,"played":0,"wins":0,"draws":0})).collect::<Vec<_>>();
        let mut games = vec![];
        for m in list(&c["matches"]) {
            let w = integer(m, "w", -1);
            let b = integer(m, "b", -1);
            let result = string(m, "result");
            if !result.is_empty() {
                for (id, win) in [(w, "1-0"), (b, "0-1")] {
                    if let Some(row) = table.iter_mut().find(|r| r["id"] == id) {
                        row["played"] = json!(integer(row, "played", 0) + 1);
                        row["points"] = json!(
                            row["points"].as_f64().unwrap_or(0.)
                                + if result == win {
                                    1.
                                } else if result == "1/2-1/2" {
                                    0.5
                                } else {
                                    0.
                                }
                        );
                        row["wins"] = json!(integer(row, "wins", 0) + i64::from(win == result));
                        row["draws"] =
                            json!(integer(row, "draws", 0) + i64::from(result == "1/2-1/2"));
                    }
                }
            }
            games.push(json!({"round":m["round"],"white":Self::cup_name(c,w),"black":Self::cup_name(c,b),"player":w==-1||b==-1,"n":list(&m["moves"]).len(),"result":m["result"],"game":m["game"]}));
        }
        table.sort_by(|a, b| {
            b["points"]
                .as_f64()
                .unwrap_or(0.)
                .total_cmp(&a["points"].as_f64().unwrap_or(0.))
        });
        let champions = if list(&c["matches"]).iter().all(|m| !m["result"].is_null()) {
            table
                .iter()
                .filter(|r| r["points"] == table[0]["points"])
                .map(|r| r["label"].clone())
                .collect::<Vec<_>>()
        } else {
            vec![]
        };
        json!({"id":c["id"],"season":c["season"],"name":c["name"],"table":table,"champions":champions,"stamp":c["stamp"],"clock":c["clock"],"running":flag(c,"running"),"error":c["error"],"games":games})
    }
    fn next_match(c: &Value) -> Result<usize> {
        list(&c["matches"])
            .iter()
            .position(|m| m["result"].is_null())
            .ok_or("Competição encerrada.".into())
    }
    pub fn arena(&mut self, d: &Value) -> Result<Value> {
        let op = d["op"].as_str().unwrap_or("list");
        if op == "list" {
            let mut stmt = self
                .db
                .prepare("SELECT body FROM cups ORDER BY stamp DESC LIMIT 100")
                .map_err(error)?;
            let cups = stmt
                .query_map([], |r| r.get::<_, String>(0))
                .map_err(error)?
                .map(|r| decode(&r.map_err(error)?))
                .collect::<Result<Vec<_>>>()?;
            return Ok(json!(cups
                .iter()
                .map(|c| self.cup_view(c))
                .collect::<Vec<_>>()));
        }
        if op == "create" {
            let bots = list(&d["bots"])
                .iter()
                .map(|v| {
                    v.as_i64()
                        .filter(|n| (0..32).contains(n))
                        .ok_or("Bot inválido".to_owned())
                })
                .collect::<Result<Vec<_>>>()?;
            if ![1, 3].contains(&bots.len())
                || bots.iter().collect::<std::collections::HashSet<_>>().len() != bots.len()
            {
                return Err("Escolha um rival ou três adversários diferentes.".into());
            }
            let clock = d["clock"].as_str().unwrap_or("0+0");
            if !["0+0", "3+2", "10+0", "30+0", "60+30"].contains(&clock) {
                return Err("Controle de tempo indisponível.".into());
            }
            let order = std::iter::once(-1)
                .chain(bots.iter().copied())
                .collect::<Vec<_>>();
            let pairs = if bots.len() == 3 {
                vec![
                    vec![(0, 3), (1, 2)],
                    vec![(3, 2), (0, 1)],
                    vec![(1, 3), (2, 0)],
                ]
            } else {
                vec![vec![(0, 1)], vec![(1, 0)], vec![(0, 1)], vec![(1, 0)]]
            };
            let mut matches = vec![];
            for (i, row) in pairs.iter().enumerate() {
                for (a, b) in row {
                    matches.push(json!({"round":i+1,"w":order[*a],"b":order[*b],"moves":[],"result":null,"game":null}));
                }
            }
            let day = time::OffsetDateTime::now_utc().date();
            let season = match d["season"].as_str().unwrap_or("none") {
                "none" => String::new(),
                "week" => format!("Semana {:02} de {}", day.iso_week(), day.year()),
                "month" => format!("Mês {:02}/{}", day.month() as u8, day.year()),
                "custom" => {
                    let name = limit_text(&d["seasonName"], 48);
                    if name.trim().is_empty() {
                        return Err("Nome de temporada inválido.".into());
                    }
                    name
                }
                _ => return Err("Escolha uma temporada válida.".into()),
            };
            let name = limit_text(&d["name"], 60);
            let c = json!({"id":id(),"stamp":stamp(),"season":season,"name":if name.trim().is_empty(){"Copa Context"}else{name.trim()},"clock":clock,"player":self.prefs()?["name"].as_str().unwrap_or("Você"),"matches":matches,"bots":bots});
            self.save_cup(&c)?;
            return Ok(self.cup_view(&c));
        }
        let mut c = self.cup(string(d, "id"))?;
        match op {
            "run" => {
                let n = Self::next_match(&c)?;
                if c["matches"][n]["w"] == -1 || c["matches"][n]["b"] == -1 {
                    return Err("É a sua vez na competição.".into());
                }
                if flag(&c, "running") {
                    return Err("Um confronto já está em curso.".into());
                }
                c["running"] = json!(true);
                c["error"] = Value::Null;
                self.save_cup(&c)?;
            }
            "pause" => {
                c["running"] = json!(false);
                self.save_cup(&c)?;
            }
            "pgn" => {
                let n = integer(d, "index", -1) as usize;
                let m = list(&c["matches"]).get(n).ok_or("Rodada inválida.")?;
                let tags = json!({"Event":c["name"],"White":Self::cup_name(&c,integer(m,"w",-1)),"Black":Self::cup_name(&c,integer(m,"b",-1)),"Round":m["round"].to_string()});
                return Ok(
                    json!({"pgn":chess::export_pgn(chess::INITIAL,&texts(&m["moves"])?,&tags,m["result"].as_str().unwrap_or("*"),false)?,"moves":m["moves"]}),
                );
            }
            _ => {}
        }
        Ok(self.cup_view(&c))
    }
    pub fn arena_setup(&self, d: &mut Value) -> Result<bool> {
        let c = self.cup(string(d, "cup"))?;
        let n = Self::next_match(&c)?;
        let m = &c["matches"][n];
        let (w, b) = (integer(m, "w", -2), integer(m, "b", -2));
        if !(w == -1 || b == -1) || integer(d, "roundID", -1) != n as i64 {
            return Err("Confira a próxima partida na Arena.".into());
        }
        let (base, inc) = string(&c, "clock")
            .split_once('+')
            .ok_or("Relógio inválido")?;
        d["bot"] = json!(w.max(b));
        d["base"] = json!(base.parse::<i64>().map_err(error)? * 60);
        d["inc"] = json!(inc.parse::<i64>().map_err(error)?);
        d.as_object_mut().unwrap().remove("adaptive");
        Ok(w == -1)
    }
    pub fn arena_commit(&self, g: &Value) -> Result<()> {
        if g["cup"].is_null() || !flag(g, "finished") || g["result"] == "*" {
            return Ok(());
        }
        let mut c = self.cup(string(g, "cup"))?;
        let n = integer(g, "roundID", -1) as usize;
        let m = c["matches"]
            .as_array_mut()
            .and_then(|a| a.get_mut(n))
            .ok_or("Rodada inválida")?;
        if m["game"] == g["id"] {
            return Ok(());
        }
        if !m["result"].is_null() {
            return Err("Esta rodada já foi registrada.".into());
        }
        m["game"] = g["id"].clone();
        m["result"] = g["result"].clone();
        m["moves"] = json!(list(&g["history"])
            .iter()
            .map(|m| &m["uci"])
            .collect::<Vec<_>>());
        self.save_cup(&c)
    }
    pub fn arena_step(&mut self, key: &str) -> Result<bool> {
        let mut c = self.cup(key)?;
        if !flag(&c, "running") || self.active_game()?.is_some() {
            c["running"] = json!(false);
            self.save_cup(&c)?;
            return Ok(false);
        }
        let n = Self::next_match(&c)?;
        let m = &c["matches"][n];
        let moves = texts(&m["moves"])?;
        let (mut p, mut history) = chess::move_line(chess::INITIAL, &moves, false)?;
        let bot = integer(m, if p.turn().is_white() { "w" } else { "b" }, -1);
        if bot < 0 {
            return Err("É a sua vez na competição.".into());
        }
        let before = self.settings.clone();
        self.settings["search_ms"] = json!(80);
        self.settings["threads"] = json!(1);
        self.settings["hash"] = json!(32);
        let result = self.bot_move(&p, Some(bot as usize), &moves, chess::INITIAL, None);
        self.settings = before;
        match result {
            Ok(uci) => {
                let m = chess::mv(&p, &uci)?;
                p.play_unchecked(m);
                c["matches"][n]["moves"]
                    .as_array_mut()
                    .unwrap()
                    .push(json!(uci));
                history.push(json!({"fen":chess::fen(&p)}));
                if let Some((outcome, _)) = chess::outcome(
                    &p,
                    Some(&json!({"source":{"initial":chess::INITIAL},"history":history})),
                ) {
                    c["matches"][n]["result"] = json!(outcome);
                    c["running"] = json!(false);
                }
            }
            Err(e) => {
                c["running"] = json!(false);
                c["error"] = json!(e);
            }
        }
        self.save_cup(&c)?;
        Ok(flag(&c, "running"))
    }
}
