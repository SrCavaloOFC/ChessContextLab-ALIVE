use super::*;
use crate::chess::{self, INITIAL};
use rusqlite::{params, OptionalExtension};
use shakmaty::{
    fen::Fen, san::SanPlus, CastlingMode, Chess, Color, EnPassantMode, Position, Square,
};

fn moves(g: &Value) -> Vec<String> {
    list(&g["history"])
        .iter()
        .map(|m| string(m, "uci").to_owned())
        .collect()
}
fn side(g: &Value) -> Color {
    if flag(g, "side") {
        Color::White
    } else {
        Color::Black
    }
}
fn following(g: &Value) -> Result<Option<String>> {
    let source = texts(&g["source"]["moves"])?;
    let actual = moves(g);
    if source.starts_with(&actual)
        && actual.len() < source.len()
        && !(g["mode"] == "reaction" && actual.len() >= integer(g, "break_at", 1) as usize)
    {
        Ok(Some(source[actual.len()].clone()))
    } else {
        Ok(None)
    }
}
fn opponent_bot(g: &Value) -> Option<usize> {
    if g["mode"] == "ending" {
        Some(31)
    } else if g["mode"] == "reaction" {
        Some(11 + random(9))
    } else {
        g["bot"].as_u64().map(|i| i as usize)
    }
}
fn clock(g: &Value, p: &Chess) -> Value {
    if !g["clock"].is_object() {
        return Value::Null;
    }
    let mut c = g["clock"].clone();
    let turn = if flag(g, "finished") || !string(g, "error").is_empty() {
        None
    } else {
        Some(chess::color(p.turn()))
    };
    if let Some(key) = turn {
        c[key] = json!((c[key].as_f64().unwrap_or(0.)
            - (stamp() - g["since"].as_f64().unwrap_or(stamp())).max(0.))
        .max(0.));
    }
    c["turn"] = json!(turn);
    c["now"] = json!(stamp());
    c
}
fn new_clock(base: i64, inc: i64) -> Result<Value> {
    if !(0..=10800).contains(&base) || !(0..=180).contains(&inc) {
        return Err("Tempo fora dos limites.".into());
    }
    Ok(if base > 0 {
        json!({"base":base,"inc":inc,"white":base,"black":base})
    } else {
        Value::Null
    })
}
fn record(g: &mut Value, p: &mut Chess, uci: &str, origin: &str) -> Result<()> {
    let m = chess::mv(p, uci)?;
    let san = SanPlus::from_move(p.clone(), m).to_string();
    let before = g["clock"].clone();
    let elapsed = (stamp() - g["since"].as_f64().unwrap_or(stamp())).max(0.);
    if before.is_object() {
        let key = chess::color(p.turn());
        g["clock"][key] = json!(
            (before[key].as_f64().unwrap_or(0.) - elapsed).max(0.)
                + before["inc"].as_f64().unwrap_or(0.)
        );
    }
    g["since"] = json!(stamp());
    let captured = if m.is_en_passant() {
        Some(if p.turn().is_white() { 'p' } else { 'P' })
    } else if m.is_capture() {
        p.board().piece_at(m.to()).map(|p| p.char())
    } else {
        None
    };
    p.play_unchecked(m);
    g["history"].as_array_mut().ok_or("Histórico inválido")?.push(json!({"san":san,"passant":m.is_en_passant(),"uci":uci,"origin":origin,"seconds":(elapsed*1000.).round()/1000.,"before":before,"taken":captured.map(|c|c.to_string()).unwrap_or_default(),"fen":chess::fen(p),"check":chess::check(p)}));
    Ok(())
}
fn evidence(g: &Value) -> Value {
    let sample = &g["source"]["sample"];
    if sample.is_null() {
        return Value::Null;
    }
    let ply = integer(sample, "ply", 0) as usize;
    let actual = moves(g);
    let original = texts(&g["source"]["moves"]).unwrap_or_default();
    if sample["mode"]=="mystery" {
        let before=ply.saturating_sub(1);
        let reached=actual.len()>=before&&original.len()>=before&&actual[..before]==original[..before];
        let title=match string(sample,"category") {"tactics"=>"Oportunidade tática","development"=>"Desenvolvimento","defense"=>"Defesa","coordination"=>"Coordenação","advantage"=>"Manutenção de vantagem","patience"=>"Paciência",_=>"Posição sem combinação imediata"};
        return json!({"mode":"mystery","ply":ply,"reached":reached,"played":actual.len()>=ply,"title":title,"why":format!("{} A linha histórica não é um gabarito único. Compare a sua decisão na revisão MIND; sem análise suficiente, o resultado permanece inconclusivo.",string(sample,"why")),"lines":"Referência contextual, sem aprovação automática por coincidência de lances ou tolerância fixa de centipeões.","depth":sample["validation"]["lines"][0]["depth"]});
    }
    let reached = actual.len() >= ply && original.len() >= ply && actual[..ply] == original[..ply];
    let (title,why)=match string(sample,"mode"){ "defense"=>("Defesa","O rei estava em xeque. A segunda opção da busca deixava desvantagem.".into()),"turnaround"=>("Reviravolta",format!("Antes da resposta adversária, a avaliação era de {} cp. A partida abriu uma chance de recuperação.",sample["previous"][0][1].as_i64().unwrap_or(0))),_=>("Caos",format!("Nos dez meios-lances anteriores ocorreram {} capturas e {} xeques. Saldo material de {:+}.",sample["takes"],sample["checks"],integer(sample,"material",0)))};
    let lines = list(&sample["top"])
        .iter()
        .map(|x| {
            format!(
                "{} ({:+} cp)",
                x[0].as_str().unwrap_or(""),
                x[1].as_i64().unwrap_or(0)
            )
        })
        .collect::<Vec<_>>()
        .join(" · ");
    json!({"ply":ply,"reached":reached,"title":format!("{title} · {}{}",ply/2+1,if ply%2==1{"…"}else{"."}),"why":why,"lines":lines,"depth":sample["depth"]})
}

impl Alive {
    pub fn save_game(&mut self, g: &mut Value) -> Result<()> {
        g["revision"] = json!(integer(g, "revision", 0) + 1);
        if g["stamp"].is_null() {
            g["stamp"] = json!(iso_stamp());
        }
        let brief = json!({"id":g["id"],"date":g["stamp"],"side":chess::color(side(g)),"white":g["source"]["tags"]["White"],"black":g["source"]["tags"]["Black"],"result":g["result"],"message":g["message"],"plies":list(&g["history"]).len(),"mode":g["mode"],"assisted":flag(g,"assisted")||integer(g,"aids",0)>0});
        self.db
            .execute(
                "INSERT OR REPLACE INTO sessions VALUES(?,?,?,?,?)",
                params![
                    string(g, "id"),
                    flag(g, "finished"),
                    string(g, "stamp"),
                    brief.to_string(),
                    g.to_string()
                ],
            )
            .map_err(error)?;
        if g["mode"] == "branch" {
            self.db
                .execute(
                    "INSERT OR IGNORE INTO branches(game,parent,ply) VALUES(?,?,?)",
                    params![
                        string(g, "id"),
                        string(&g["source"], "id"),
                        integer(&g["setup"], "fork", 0)
                    ],
                )
                .map_err(error)?;
        }
        self.metrics(g)?;
        self.arena_commit(g)?;
        Ok(())
    }
    pub fn source_before(&self, key: &str, ply: usize) -> Result<(Value, String)> {
        let g = self.get_game(key)?;
        if !flag(&g, "finished")
            || flag(&g, "chess960")
            || ply < 1
            || ply > list(&g["history"]).len()
        {
            return Err("Escolha um lance de uma partida padrão já encerrada.".into());
        }
        let f = if ply > 1 {
            string(&g["history"][ply - 2], "fen")
        } else {
            g["source"]["initial"].as_str().unwrap_or(INITIAL)
        }
        .to_owned();
        Ok((g, f))
    }
    fn make_source(&self, d: &mut Value, user: &mut bool) -> Result<Value> {
        let mode = string(d, "mode").to_owned();
        let name = self.prefs()?["name"].as_str().unwrap_or("Você").to_owned();
        let color = if *user { Color::White } else { Color::Black };
        let mut initial = INITIAL.to_owned();
        let mut label = "Chess Context Lab".to_owned();
        let mut source_id = Value::Null;
        let mut index = Value::Null;
        match mode.as_str() {
            "context" | "reaction" => return self.choose(&d["game_id"], &d["filters"]),
            "tactical" => {
                let i = if *user { [1, 2, 4][random(3)] } else { 3 };
                return self.choose(&json!(i), &json!({}));
            }
            "defense" | "turnaround" | "chaos" | "mystery" => return self.themed(&mode, *user),
            "real" => {
                return self.choose(
                    &json!("random"),
                    &json!({"real":true,"white":*user,"level":d["level"]}),
                )
            }
            "masters" => return self.choose(&json!("random"), &json!({"master":true})),
            "mirror" => {
                if !d["imported"].is_null() {
                    return self.choose(&d["imported"], &json!({}));
                }
                let old = self.get_game(string(d, "mirror"))?;
                if !flag(&old, "finished")
                    || list(&old["history"]).is_empty()
                    || flag(&old, "chess960")
                    || old["mode"] == "ending"
                {
                    return Err("Escolha uma partida padrão concluída com lances.".into());
                }
                *user = flag(&old, "side");
                let mut tags = old["source"]["tags"].clone();
                merge(
                    &mut tags,
                    &json!({"White":if *user{"Você"}else{"Adversário"},"Black":if *user{"Adversário"}else{"Você"},"Result":old["result"],"Event":"Context Espelho"}),
                );
                return Ok(
                    json!({"id":old["id"],"tags":tags,"moves":moves(&old),"initial":old["source"]["initial"].as_str().unwrap_or(INITIAL)}),
                );
            }
            "branch" => {
                let ply = integer(d, "fork", 0) as usize;
                let (parent, f) = self.source_before(string(d, "parent"), ply)?;
                let p = chess::board(&f, false)?;
                if p.legal_moves().len() < 2 {
                    return Err("Lance único. Escolha outra posição.".into());
                }
                *user = p.turn().is_white();
                source_id = parent["id"].clone();
                initial = f;
                label = "Context Multiverse".into();
            }
            "custom" | "blindgame" | "education" => {
                if mode == "blindgame"
                    && !matches!(
                        d["mask"].as_str().unwrap_or("all"),
                        "all" | "white" | "black"
                    )
                {
                    return Err("Escolha quais peças ocultar.".into());
                }
                let text = d["fen"]
                    .as_str()
                    .filter(|s| !s.is_empty())
                    .unwrap_or(INITIAL);
                let p = chess::board(text, false)?;
                if chess::outcome(&p, None).is_some() {
                    return Err("Use uma posição legal ainda em jogo.".into());
                }
                initial = chess::fen(&p);
                if mode == "education" { label = "Treino com coach · assistido".into(); }
                if mode == "custom" {
                    label = "Posição personalizada".into();
                }
            }
            "odds" => {
                let sq = string(d, "omit");
                if !["a2", "b1", "c1", "a1", "d1", "a7", "b8", "c8", "a8", "d8"].contains(&sq) {
                    return Err("Desvantagem inválida.".into());
                }
                let sq = sq.parse::<Square>().map_err(error)?;
                let mut setup = Chess::default().to_setup(EnPassantMode::Legal);
                setup.board.discard_piece_at(sq);
                setup.castling_rights.discard(sq);
                let p: Chess = Fen::try_from_setup(setup)
                    .map_err(|_| "Posição incompatível.")?
                    .into_position(CastlingMode::Standard)
                    .map_err(error)?;
                initial = chess::fen(&p);
                label = format!("Odds · sem a peça de {sq}");
            }
            "ending" => {
                let n = integer(d, "ending", 0) as usize;
                initial = catalog()["endings"][n][2]
                    .as_str()
                    .ok_or("Final inválido.")?
                    .into();
                *user = true;
            }
            "chess960" => {
                let n = if d["index960"].is_null() || d["index960"] == "" {
                    random(960) as i64
                } else {
                    integer(d, "index960", -1)
                };
                if !(0..960).contains(&n) {
                    return Err("Posição Chess960 fora de 0 a 959.".into());
                }
                initial = chess::shredder_fen(&ccl_core::game::chess960(n as u16)?);
                index = json!(n);
                label = "Chess960".into();
            }
            "local" => label = "Partida local".into(),
            "bot" | "engine" => {}
            _ => return Err("Modo inválido.".into()),
        }
        let local = mode == "local" || mode == "chess960" && flag(d, "local");
        let bot = integer(d, "bot", 0);
        let adversary = if matches!(mode.as_str(), "bot" | "blindgame" | "chess960" | "education") && !local {
            catalog()["bots"][bot as usize]["name"]
                .as_str()
                .ok_or("Bot inválido.")?
        } else {
            "Stockfish"
        };
        let names = if local {
            [
                d["white"]
                    .as_str()
                    .filter(|s| !s.is_empty())
                    .unwrap_or("Brancas")
                    .to_owned(),
                d["black"]
                    .as_str()
                    .filter(|s| !s.is_empty())
                    .unwrap_or("Negras")
                    .to_owned(),
            ]
        } else if *user {
            [name, adversary.into()]
        } else {
            [adversary.into(), name]
        };
        let _ = color;
        Ok(
            json!({"id":source_id,"moves":[],"tags":{"White":names[0],"Black":names[1],"Event":label,"Date":date().replace('-',".")},"initial":initial,"index960":index}),
        )
    }
    pub fn start(&mut self, d: &Value) -> Result<Value> {
        self.no_game()?;
        if d["contextExercise"].is_object() {
            if d["mode"]!="branch" {return Err("Contexto pessoal exige uma ramificação de revisão.".into());}
            let original=self.get_game(string(&d["contextExercise"],"origin_game"))?;
            return super::mind_context::start(self,&original,&json!({"ply":d["contextExercise"]["target_ply"],"lookback":d["contextExercise"]["lookback"]}));
        }
        let mut d = d.clone();
        let mode = d["mode"].as_str().unwrap_or("context").to_owned();
        d["mode"] = json!(mode);
        if mode == "education" {
            if flag(&d,"local") || !d["cup"].is_null() { return Err("Treino com coach é individual e não participa de competições.".into()); }
            d["base"]=json!(0);d["inc"]=json!(0);d["assisted"]=json!(true);
        }
        let mut user = match d["side"].as_str().unwrap_or("random") {
            "white" => true,
            "black" => false,
            "random" => random(2) == 0,
            _ => return Err("Escolha uma cor válida.".into()),
        };
        let local = mode == "local" || mode == "chess960" && flag(&d, "local");
        if local || mode == "ending" {
            user = true;
        }
        if !d["cup"].is_null() {
            user = self.arena_setup(&mut d)?;
        }
        let mut adaptation = Value::Null;
        if mode == "bot" && !d["adaptive"].is_null() {
            let (bot, note) = self.adapt(string(&d, "adaptive"))?;
            d["bot"] = json!(bot);
            adaptation = json!(note);
        }
        let source = self.make_source(&mut d, &mut user)?;
        let bot = if matches!(mode.as_str(), "bot" | "chess960" | "blindgame" | "education") && !local {
            let i = integer(&d, "bot", 0);
            if !(0..32).contains(&i) {
                return Err("Bot inválido.".into());
            }
            json!(i)
        } else {
            Value::Null
        };
        let mut setup = json!({"mode":mode,"side":if user{"white"}else{"black"},"game_id":if source["id"].is_null(){json!("random")}else{source["id"].clone()},"index960":source["index960"]});
        for key in [
            "bot", "ending", "base", "inc", "white", "black", "mirror", "local", "imported",
            "level", "omit", "fen", "parent", "fork", "mask", "assisted",
        ] {
            if !d[key].is_null() {
                setup[key] = d[key].clone();
            }
        }
        let mut game = json!({"id":id(),"revision":0,"source":source,"side":user,"history":[],"finished":false,"message":"","result":"*","error":"","analysis_error":"","review":null,"mode":mode,"bot":bot,"local":local,"chess960":mode=="chess960","index960":source["index960"],"mask":if mode=="blindgame"{d["mask"].as_str().unwrap_or("all")}else{""},"aids":0,"assisted":mode=="education","education":if mode=="education"{json!({"hints":0,"questions":0,"checklists":0,"answers":0,"undo":0,"restart":0,"hint_level":0})}else{Value::Null},"adaptation":adaptation,"cup":d["cup"],"roundID":d["roundID"],"memory5":if mode=="bot"{self.duel_memory(bot.as_i64().unwrap_or(0) as usize)?}else{Value::Null},"setup":setup,"break_at":1+random(5),"clock":new_clock(integer(&d,"base",0),integer(&d,"inc",0))?,"since":stamp()});
        let p = chess::replay(&game)?;
        self.respond(&mut game, p, flag(&d, "defer"))
    }
    fn flag_clock(&mut self, g: &mut Value, p: &Chess) -> Result<bool> {
        if flag(g, "finished") {
            return Ok(false);
        }
        let c = clock(g, p);
        let turn = chess::color(p.turn());
        if c["turn"].as_str() != Some(turn) || c[turn].as_f64().unwrap_or(1.) > 0. {
            return Ok(false);
        }
        g["clock"][turn] = json!(0);
        let draw = p.has_insufficient_material(!p.turn());
        g["result"] = json!(if draw {
            "1/2-1/2"
        } else if p.turn().is_white() {
            "0-1"
        } else {
            "1-0"
        });
        g["message"] = json!(if draw {
            "Empate · tempo e material insuficiente".to_owned()
        } else {
            format!(
                "Tempo esgotado · {} venceram",
                if p.turn().is_white() {
                    "Negras"
                } else {
                    "Brancas"
                }
            )
        });
        self.finish_game(g, None, true)?;
        Ok(true)
    }
    fn respond(&mut self, g: &mut Value, mut p: Chess, defer: bool) -> Result<Value> {
        if let Some(end) = chess::outcome(&p, Some(g)) {
            return self.finish_game(g, Some(end), false);
        }
        if self.flag_clock(g, &p)? {
            return self.public_game(g);
        }
        if !flag(g, "local") && p.turn() != side(g) {
            if defer {
                g["pending"] = json!(true);
                g["flow_phase"] = json!("computing");
                self.save_game(g)?;
                return self.public_game(g);
            }
            let original = texts(&g["source"]["moves"])?;
            let actual = moves(g);
            let follow = original.starts_with(&actual)
                && actual.len() < original.len()
                && !(g["mode"] == "reaction" && actual.len() >= integer(g, "break_at", 1) as usize);
            let next = if follow {
                Ok(original[actual.len()].clone())
            } else {
                let bot = if g["mode"] == "ending" {
                    Some(31)
                } else if g["mode"] == "reaction" {
                    Some(11 + random(9))
                } else {
                    g["bot"].as_u64().map(|i| i as usize)
                };
                let c = clock(g, &p);
                self.bot_move(
                    &p,
                    bot,
                    &actual,
                    g["source"]["initial"].as_str().unwrap_or(INITIAL),
                    c[chess::color(p.turn())].as_f64(),
                )
            };
            match next {
                Ok(uci) => {
                    if self.flag_clock(g, &p)? {
                        return self.public_game(g);
                    }
                    record(
                        g,
                        &mut p,
                        &uci,
                        if follow { "original" } else { "stockfish" },
                    )?;
                }
                Err(e) => g["error"] = json!(e),
            };
        }
        g["pending"] = json!(false);
        if let Some(end) = chess::outcome(&p, Some(g)) {
            return self.finish_game(g, Some(end), false);
        }
        self.save_game(g)?;
        self.public_game(g)
    }
    pub fn state(&mut self, key: Option<&str>) -> Result<Value> {
        let g = if let Some(key) = key {
            Some(self.get_game(key)?)
        } else {
            self.active_game()?
        };
        let Some(mut g) = g else {
            return Ok(Value::Null);
        };
        if !flag(&g, "finished") {
            let p = chess::replay(&g)?;
            self.flag_clock(&mut g, &p)?;
        }
        self.public_game(&g)
    }
    pub fn action(&mut self, command: &str, d: &Value) -> Result<Value> {
        let mut g = self.get_game(string(d, "id"))?;
        if integer(&g, "revision", -1) != integer(d, "revision", -2) {
            return Err("A partida mudou. Atualize a página.".into());
        }
        if command == "reanalyse" {
            self.no_game()?;
            if !flag(&g, "finished") {
                return Err("A análise só fica disponível após o encerramento.".into());
            }
            if !self.enqueue(&g, 0) {
                g["analysis_error"] = json!("Fila ocupada. Você pode reanalisar pelo histórico.");
                self.save_game(&mut g)?;
            }
            return self.public_game(&g);
        }
        if flag(&g, "finished") {
            return Err("A partida já terminou.".into());
        }
        if flag(&g, "pending") {
            if !matches!(command,"finish"|"resign"|"restart") { return Err("Aguarde a resposta do adversário.".into()); }
            if let Some(signal)=self.bot_cancel.remove(string(&g,"id")){signal.store(true,std::sync::atomic::Ordering::Relaxed);}
            g["pending"]=json!(false);g["flow_phase"]=json!("idle");
        }
        let mut p = chess::replay(&g)?;
        if self.flag_clock(&mut g, &p)? {
            return self.public_game(&g);
        }
        if g["mode"] == "blindgame" && matches!(command, "peek" | "undo" | "restart") {
            g["aids"] = json!(integer(&g, "aids", 0) + 1);
            if command == "peek" {
                self.save_game(&mut g)?;
                return self.public_game(&g);
            }
        }
        if command == "finish" {
            return self.finish_game(&mut g, None, false);
        }
        if command == "resign" {
            let loser = if flag(&g, "local") {
                p.turn()
            } else {
                side(&g)
            };
            g["result"] = json!(if loser.is_white() { "0-1" } else { "1-0" });
            g["message"] = json!(if flag(&g, "local") {
                if loser.is_white() {
                    "Brancas abandonaram"
                } else {
                    "Negras abandonaram"
                }
            } else {
                "Derrota por abandono"
            });
            return self.finish_game(&mut g, None, true);
        }
        if !g["cup"].is_null() && matches!(command, "restart" | "undo") {
            return Err("Partidas de competição não permitem reiniciar ou desfazer.".into());
        }
        if g["mode"]=="education" && matches!(command,"undo"|"restart") {
            g["aids"]=json!(integer(&g,"aids",0)+1);
            g["education"][command]=json!(integer(&g["education"],command,0)+1);
        }
        g["error"] = json!("");
        if command == "restart" {
            g["history"] = json!([]);
            g["clock"] = new_clock(
                integer(&g["clock"], "base", 0),
                integer(&g["clock"], "inc", 0),
            )?;
            g["since"] = json!(stamp());
            p = chess::replay(&g)?;
            return self.respond(&mut g, p, flag(d, "defer"));
        }
        if command == "undo" {
            let last = list(&g["history"])
                .iter()
                .rposition(|m| m["origin"] == "user")
                .ok_or("Você ainda não fez um lance.")?;
            g["clock"] = g["history"][last]["before"].clone();
            g["since"] = json!(stamp());
            g["history"].as_array_mut().unwrap().truncate(last);
            self.save_game(&mut g)?;
            return self.public_game(&g);
        }
        if command == "move" {
            if !flag(&g, "local") && p.turn() != side(&g) {
                return Err("É a vez do adversário.".into());
            }
            let u = if let Some(n) = d["notation"].as_str() {
                chess::notation(&p, n.trim())?
            } else {
                string(d, "uci").to_owned()
            };
            if g["mode"] == "branch" && g["setup"]["contextExercise"].is_null() && list(&g["history"]).is_empty() {
                let parent = self.get_game(string(&g["source"], "id"))?;
                if parent["history"][(integer(&g["setup"], "fork", 1) - 1) as usize]["uci"] == u {
                    return Err("É o lance original. Experimente outra continuação.".into());
                }
            }
            record(&mut g, &mut p, &u, "user")?;
        } else if command == "continue" && p.turn() != side(&g) {
            g["since"] = json!(stamp());
        } else {
            return Err("Ação indisponível.".into());
        }
        self.respond(&mut g, p, flag(d, "defer"))
    }
    fn finish_game(
        &mut self,
        g: &mut Value,
        end: Option<(&str, &str)>,
        manual: bool,
    ) -> Result<Value> {
        g["finished"] = json!(true);
        g["pending"] = json!(false);
        g["error"] = json!("");
        g["stamp"] = Value::Null;
        if !manual {
            let (result, message) = end.unwrap_or(("*", "Encerrada manualmente"));
            g["result"] = json!(result);
            g["message"] = json!(message);
        }
        if end.is_none() {
            g["last_seconds"] = json!((stamp() - g["since"].as_f64().unwrap_or(stamp())).max(0.));
        }
        self.save_game(g)?;
        if self.prefs()?["autoReview"].as_bool().unwrap_or(true) {
            if !self.enqueue(g, 1) {
                g["analysis_error"] = json!("Fila ocupada. Você pode reanalisar pelo histórico.");
                self.save_game(g)?;
            }
        }
        self.public_game(g)
    }
    pub fn public_game(&self, g: &Value) -> Result<Value> {
        let p = chess::replay(g)?;
        let finished = flag(g, "finished");
        let history = list(&g["history"])
            .iter()
            .map(|m| {
                let mut item = json!({});
                for key in ["san", "uci", "fen", "check", "taken", "seconds", "passant"] {
                    item[key] = m[key].clone();
                }
                item
            })
            .collect::<Vec<_>>();
        let mut state = json!({"id":g["id"],"revision":g["revision"],"history":history,"side":chess::color(if flag(g,"local")&&!finished{p.turn()}else{side(g)}),"local":g["local"],"names":if flag(g,"local"){g["source"]["tags"].clone()}else{Value::Null},"chess960":g["chess960"],"index960":g["index960"],"adaptation":g["adaptation"],"memory5":g["memory5"],"cup":g["cup"],"mask":g["mask"],"aids":g["aids"],"assisted":flag(g,"assisted")||integer(g,"aids",0)>0,"education":g["education"],"fork":g["setup"]["fork"],"finished":finished,"error":g["error"],"legal":[],"initial":g["source"]["initial"].as_str().unwrap_or(INITIAL),"mode":g["mode"],"bot":g["bot"],"clock":clock(g,&p),"pending":flag(g,"pending")&&!finished});
        if finished {state["source_annotations"]=g["source_annotations"].clone();}
        state["flow_phase"]=if flag(g,"pending"){json!(g["flow_phase"].as_str().unwrap_or("computing"))}else{json!("idle")};
        if g["setup"]["contextExercise"].is_object() {state["contextExercise"]=super::mind_context::view(g);}
        state["flow_timing"]=json!({"compute_ms":g["flow_compute_ms"],"wait_ms":g["flow_wait_ms"]});
        state["flow_clock_policy"]=json!(if g["clock"].is_object(){"continuous-instant-presentation"}else{"untimed-configurable-presentation"});
        if !finished {
            if flag(g, "local") || p.turn() == side(g) {
                state["legal"] = json!(chess::legal(&p));
            }
            return Ok(state);
        }
        let key = string(g, "id");
        let annotation = self
            .db
            .query_row(
                "SELECT star,note FROM annotations WHERE game=?",
                [key],
                |r| Ok(json!([r.get::<_, i64>(0)?, r.get::<_, String>(1)?])),
            )
            .optional()
            .map_err(error)?
            .unwrap_or_else(|| json!([0, ""]));
        let split = list(&g["history"])
            .iter()
            .position(|m| m["origin"] == "stockfish")
            .map(|i| i + 1);
        let job = self.jobs.get(key);
        let original = &g["source"];
        let duration = list(&g["history"])
            .iter()
            .map(|m| m["seconds"].as_f64().unwrap_or(0.))
            .sum::<f64>()
            + g["last_seconds"].as_f64().unwrap_or(0.);
        let archived: i64 = self
            .db
            .query_row("SELECT count(*) FROM reviews WHERE game=?", [key], |r| {
                r.get(0)
            })
            .map_err(error)?;
        let branches: i64 = self
            .db
            .query_row("SELECT count(*) FROM branches WHERE parent=?", [key], |r| {
                r.get(0)
            })
            .map_err(error)?;
        let reveal = if matches!(
            string(g, "mode"),
            "context"
                | "real"
                | "mystery"
                | "defense"
                | "turnaround"
                | "chaos"
                | "masters"
                | "tactical"
                | "reaction"
                | "mirror"
        ) {
            original["moves"].clone()
        } else {
            json!([])
        };
        merge(
            &mut state,
            &json!({"source":original["tags"],"duration":duration,"rematch":g["setup"],"annotation":annotation,"comparison":self.mirror_summary(g)?,"evidence":evidence(g),"source_length":list(&original["moves"]).len(),"comparison5":self.branch_summary(g)?,"branchCount":branches,"duel5":if g["mode"]=="bot"{self.duel_info(integer(g,"bot",0) as usize)?}else{Value::Null},"reveal5":reveal,"archived":archived,"number":original["id"],"engine_from":split,"message":g["message"],"result":g["result"],"review":g["review"],"analysis_error":g["analysis_error"],"progress":job.map(|j|j["done"].clone()),"ticket":job.map(|j|j["token"].clone()),"queued_review":job.is_some_and(|j|j["status"]=="queued")}),
        );
        Ok(state)
    }
    pub fn game_pgn(&self, key: &str) -> Result<Value> {
        let g = self.get_game(key)?;
        if !flag(&g, "finished") {
            return Err("A partida ainda está em curso.".into());
        }
        let tags = if matches!(
            string(&g, "mode"),
            "bot"
                | "ending"
                | "engine"
                | "local"
                | "chess960"
                | "custom"
                | "branch"
                | "odds"
                | "blindgame"
        ) {
            g["source"]["tags"].clone()
        } else {
            json!({"White":if flag(&g,"side"){"Você"}else{"Adversário"},"Black":if flag(&g,"side"){"Adversário"}else{"Você"},"Event":"Chess Context Lab","Date":string(&g,"stamp").get(..10).unwrap_or("").replace('-',".")})
        };
        Ok(
            json!({"pgn":chess::export_pgn(g["source"]["initial"].as_str().unwrap_or(INITIAL),&moves(&g),&tags,string(&g,"result"),flag(&g,"chess960"))?}),
        )
    }
    pub fn mirror_summary(&self, g: &Value) -> Result<Value> {
        if g["mode"] != "mirror" {
            return Ok(Value::Null);
        }
        let line = texts(&g["source"]["moves"])?;
        let current = moves(g);
        let common = line
            .iter()
            .zip(&current)
            .take_while(|(a, b)| a == b)
            .count();
        let (mut old, mut new) = (Value::Null, Value::Null);
        if common < line.len().min(current.len()) {
            let p = chess::move_line(
                g["source"]["initial"].as_str().unwrap_or(INITIAL),
                &current[..common],
                false,
            )?
            .0;
            old = json!(SanPlus::from_move(p.clone(), chess::mv(&p, &line[common])?).to_string());
            new = g["history"][common]["san"].clone();
        }
        Ok(json!({"common":common,"old":old,"new":new,"result":g["source"]["tags"]["Result"]}))
    }
    pub fn enqueue(&mut self, g: &Value, priority: i64) -> bool {
        if !list(&g["history"]).iter().any(|m| m["origin"] == "user") {
            return true;
        }
        let key = string(g, "id");
        if self.jobs.contains_key(key) {
            return true;
        }
        if self.pending_jobs() < 24 {
            self.jobs.insert(
                key.to_owned(),
                json!({"done":0,"token":id(),"status":"queued","rev":g["revision"],"cancel":false,"priority":priority,"submitted":stamp(),"settings":self.settings}),
            );
            self.review_cancel.insert(
                key.to_owned(),
                Arc::new(std::sync::atomic::AtomicBool::new(false)),
            );
            return true;
        }
        false
    }
}

struct OpponentJob {
    state: State,
    key: String,
    signal: Arc<std::sync::atomic::AtomicBool>,
}
impl Drop for OpponentJob {
    fn drop(&mut self) {
        if let Ok(mut app)=self.state.lock() {
            if app.bot_cancel.get(&self.key).is_some_and(|v|Arc::ptr_eq(v,&self.signal)) {app.bot_cancel.remove(&self.key);}
        }
    }
}
pub fn complete_opponent(state: &State, key: &str, revision: i64) -> Result<()> {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::time::{Duration, Instant};
    let started=Instant::now();
    let (mut g,mut p,settings,prefs,mut engine,follow,signal)={
        let mut app=state.lock().map_err(error)?;
        let mut g=app.get_game(key)?;
        if flag(&g,"finished")||integer(&g,"revision",-1)!=revision||!flag(&g,"pending") { return Ok(()); }
        let p=chess::replay(&g)?;
        if app.flag_clock(&mut g,&p)? {return Ok(());}
        let follow=following(&g)?;
        if follow.is_none(){if let Err(e)=app.engine(false){g["error"]=json!(e);g["pending"]=json!(false);g["flow_phase"]=json!("idle");app.save_game(&mut g)?;return Ok(());}}
        let engine=if follow.is_none(){app.engine.take()}else{None};
        let signal=Arc::new(AtomicBool::new(false));app.bot_cancel.insert(key.to_owned(),signal.clone());
        (g,p,app.settings.clone(),app.prefs()?,engine,follow,signal)
    };
    let _job=OpponentJob{state:state.clone(),key:key.to_owned(),signal:signal.clone()};
    let origin=if follow.is_some(){"original"}else{"stockfish"};
    let c=clock(&g,&p);let actual=moves(&g);
    let result=if let Some(uci)=follow {Ok(uci)}else{chess::bot_reply_cancellable(engine.as_mut().ok_or("Motor indisponível")?,&settings,&prefs,&p,opponent_bot(&g),&actual,g["source"]["initial"].as_str().unwrap_or(INITIAL),c[chess::color(p.turn())].as_f64(),&signal)};
    let compute_ms=started.elapsed().as_millis() as u64;
    let wait=if result.is_ok(){crate::flow::wait_ms(&prefs,&g,&p)}else{0};
    {
        let mut app=state.lock().map_err(error)?;
        if app.engine.is_none()&&app.prefs()?["engine_path"]==prefs["engine_path"] {app.engine=engine.take();}
        let saved=app.get_game(key)?;
        if signal.load(Ordering::Relaxed)||flag(&saved,"finished")||integer(&saved,"revision",-1)!=integer(&g,"revision",-2){return Ok(());}
        if wait>0 {g["flow_phase"]=json!("waiting");g["flow_compute_ms"]=json!(compute_ms);g["flow_wait_ms"]=json!(wait);app.save_game(&mut g)?;}
    }
    let waiting=Instant::now();
    while waiting.elapsed()<Duration::from_millis(wait){
        if signal.load(Ordering::Relaxed){return Ok(());}
        std::thread::sleep(Duration::from_millis(20).min(Duration::from_millis(wait).saturating_sub(waiting.elapsed())));
        let app=state.lock().map_err(error)?;let saved=app.get_game(key)?;
        if flag(&saved,"finished")||integer(&saved,"revision",-1)!=integer(&g,"revision",-2){return Ok(());}
    }
    let mut app=state.lock().map_err(error)?;let saved=app.get_game(key)?;
    if app.bot_cancel.get(key).is_some_and(|v|Arc::ptr_eq(v,&signal)){app.bot_cancel.remove(key);}
    if signal.load(Ordering::Relaxed)||flag(&saved,"finished")||integer(&saved,"revision",-1)!=integer(&g,"revision",-2){return Ok(());}
    if app.flag_clock(&mut g,&p)? {return Ok(());}
    g["pending"]=json!(false);g["flow_phase"]=json!("idle");g["flow_compute_ms"]=json!(compute_ms);g["flow_wait_ms"]=json!(wait);
    match result {Ok(uci)=>record(&mut g,&mut p,&uci,origin)?,Err(e)=>g["error"]=json!(e)};
    if let Some(end)=chess::outcome(&p,Some(&g)){app.finish_game(&mut g,Some(end),false)?;}else{app.save_game(&mut g)?;}
    Ok(())
}
