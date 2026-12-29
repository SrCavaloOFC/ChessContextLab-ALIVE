use super::*;
use rusqlite::{params, OptionalExtension};
use shakmaty::{san::SanPlus, Chess, Color, Position, Role, Square};
use std::{
    collections::{BTreeMap, HashSet, VecDeque},
    sync::atomic::AtomicBool,
};

impl Alive {
    pub(super) fn question(
        &self,
        kind: &str,
        data: Value,
        answer: Value,
        why: String,
    ) -> Result<Value> {
        let token = id();
        self.put(
            "question5",
            &json!({"data":data,"answer":answer,"kind":kind,"why":why,"token":token}),
        )?;
        let mut data = data;
        merge(&mut data, &json!({"token":token,"kind":kind}));
        Ok(data)
    }
    pub(super) fn answer(&self, d: &Value) -> Result<Value> {
        let mut q = self
            .kv("question5")?
            .ok_or("A pergunta mudou. Abra uma nova tentativa.")?;
        if q["token"] != d["token"] {
            return Err("A pergunta mudou. Abra uma nova tentativa.".into());
        }
        let kind = string(&q, "kind").to_owned();
        let mut value = d["value"].clone();
        if kind == "investigate" || matches!(kind.as_str(), "mind_coach" | "education") && q["data"]["answer_kind"] == "squares" {
            let mut squares = texts(&value)?;
            if squares.iter().any(|s| s.parse::<Square>().is_err()) {
                return Err("Escolha casas válidas.".into());
            }
            squares.sort();
            squares.dedup();
            value = json!(squares);
        }
        if kind == "memory" {
            let map = value.as_object().ok_or("Reconstrução inválida.")?;
            if map.iter().any(|(s, v)| {
                s.parse::<Square>().is_err()
                    || !v
                        .as_str()
                        .is_some_and(|v| v.len() == 1 && "prnbqkPRNBQK".contains(v))
            }) {
                return Err("Reconstrução inválida.".into());
            }
            let expected = q["answer"].as_object().ok_or("Resposta inválida")?;
            let exact = expected
                .iter()
                .filter(|(k, v)| map.get(*k) == Some(*v))
                .count();
            let placed = expected.keys().filter(|k| map.contains_key(*k)).count();
            q["why"]=json!(format!("{exact} de {} peças certas em tipo, cor e casa. {placed} casas de origem ocupadas. {} casas extras.",expected.len(),map.len().saturating_sub(placed)));
        }
        let ok = value == q["answer"];
        let item = q["data"]["game"]
            .as_str()
            .or_else(|| q["data"]["number"].as_str())
            .map(str::to_owned)
            .unwrap_or_else(|| q["data"]["number"].to_string());
        self.db
            .execute(
                "INSERT INTO events5(stamp,kind,item,ok,detail) VALUES(?,?,?,?,?)",
                params![
                    stamp(),
                    kind,
                    item,
                    ok,
                    json!({"answer":value,"goal":q["answer"],"fen":q["data"]["fen"],"origin":q["data"]["origin"],"game":q["data"]["game"],"ply":q["data"]["ply"],"plan":q["data"]["plan"],"step":q["data"]["step"],"review_context":q["data"]["review_context"],"assisted":q["data"]["assisted"],"revision":q["data"]["revision"]}).to_string()
                ],
            )
            .map_err(error)?;
        if flag(&q["data"],"daily") {
            if let Some(mut daily)=self.kv("mind_daily")? {
                if daily["date"]==date() && daily["token"]==q["token"] {
                    daily["attempts"]=json!(integer(&daily,"attempts",0)+1);
                    daily["correct"]=json!(flag(&daily,"correct")||ok);
                    daily["last_answer"]=json!(stamp());self.put("mind_daily",&daily)?;
                }
            }
        }
        self.remove("question5")?;
        Ok(json!({"ok":ok,"answer":q["answer"],"why":q["why"],"fen":q["data"]["fen"]}))
    }
    fn investigate(&self, d: &Value) -> Result<Value> {
        let ply = integer(d, "ply", 0) as usize;
        let (game, fen) = self.source_before(string(d, "id"), ply)?;
        if !list(&game["review"]["entries"])
            .iter()
            .any(|e| integer(e, "ply", 0) == ply as i64)
        {
            return Err("Aguarde a revisão deste lance.".into());
        }
        let p = chess::board(&fen, false)?;
        let b = p.board();
        let mut targets = vec![];
        let mut details = vec![];
        for sq in b.by_color(p.turn()) {
            if b.role_at(sq) != Some(Role::King)
                && b.attacks_to(sq, !p.turn(), b.occupied()).any()
                && b.attacks_to(sq, p.turn(), b.occupied()).is_empty()
            {
                targets.push(sq.to_string());
                details.push(format!(
                    "{sq} sob ataque de {}",
                    b.attacks_to(sq, !p.turn(), b.occupied())
                        .into_iter()
                        .map(|s| s.to_string())
                        .collect::<Vec<_>>()
                        .join(", ")
                ));
            }
        }
        targets.sort();
        let why=format!("{} O critério é geométrico. Peças cravadas ainda controlam casas. Uma captura pode ser desfavorável.",if details.is_empty(){"Nenhuma peça cumpre as duas condições.".into()}else{details.join(" · ")});
        self.question(
            "investigate",
            json!({"fen":fen,"game":game["id"],"ply":ply}),
            json!(targets),
            why,
        )
    }
    fn blind(&self, d: &Value) -> Result<Value> {
        let kind = string(d, "kind");
        if !["flash", "memory", "reconstruct"].contains(&kind) {
            return Err("Treino de percepção desconhecido.".into());
        }
        if kind == "memory" {
            let mut stmt = self
                .library
                .prepare("SELECT id,moves FROM records WHERE length>24 LIMIT 200")
                .map_err(error)?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))
                .map_err(error)?
                .collect::<rusqlite::Result<Vec<_>>>()
                .map_err(error)?;
            let mut candidates = vec![];
            for offset in 0..rows.len().min(40) {
                let (n, line) = &rows[(random(rows.len()) + offset) % rows.len()];
                let mut p = Chess::default();
                for u in line.split_whitespace().take(350) {
                    p.play_unchecked(chess::mv(&p, u)?);
                    if (3..=10).contains(&p.board().occupied().count()) && !p.is_game_over() {
                        candidates.push((json!(n), p));
                        break;
                    }
                }
            }
            let (n, p) = if candidates.is_empty() {
                (
                    json!("Finais"),
                    chess::board(catalog()["endings"][random(16)][2].as_str().unwrap(), false)?,
                )
            } else {
                candidates.swap_remove(random(candidates.len()))
            };
            let expected = p
                .board()
                .occupied()
                .into_iter()
                .filter_map(|sq| {
                    p.board()
                        .piece_at(sq)
                        .map(|piece| (sq.to_string(), piece.char().to_string()))
                })
                .collect::<BTreeMap<_, _>>();
            return self.question(
                kind,
                json!({"fen":chess::fen(&p),"number":n}),
                json!(expected),
                String::new(),
            );
        }
        let row = self.choose(&json!("random"), &json!({"min":8}))?;
        let line = texts(&row["moves"])?;
        let max = (line.len() - 1).min(if kind == "reconstruct" { 12 } else { 55 });
        let n = 5 + random(max.saturating_sub(5) + 1);
        let (p, h) = chess::move_line(chess::INITIAL, &line[..n], false)?;
        let mut data = json!({"fen":chess::fen(&p),"number":row["id"]});
        if kind == "reconstruct" {
            let prev = chess::move_line(chess::INITIAL, &line[..n - 1], false)?.0;
            let sans = h
                .iter()
                .map(|m| string(m, "san").to_owned())
                .collect::<Vec<_>>();
            let answer = sans.last().cloned().unwrap_or_default();
            let mut choices = prev
                .legal_moves()
                .into_iter()
                .map(|m| SanPlus::from_move(prev.clone(), m).to_string())
                .filter(|s| s != &answer)
                .collect::<Vec<_>>();
            let mut options = vec![answer.clone()];
            for _ in 0..choices.len().min(3) {
                let i = random(choices.len());
                options.push(choices.swap_remove(i));
            }
            for i in 0..options.len() {
                let j = random(options.len());
                options.swap(i, j);
            }
            merge(
                &mut data,
                &json!({"line":sans,"choices":options,"ask":"Qual foi o último lance?"}),
            );
            return self.question(
                kind,
                data,
                json!(answer),
                format!("Sequência jogada · {}", sans.join(" ")),
            );
        }
        if random(2) == 0 {
            let score = chess::material(&p, Color::White);
            merge(
                &mut data,
                &json!({"ask":"Quem tinha mais material?","choices":["Brancas","Igual","Negras"]}),
            );
            return self.question(kind,data,json!(if score>0{"Brancas"}else if score<0{"Negras"}else{"Igual"}),format!("Saldo das brancas de {score:+}. Peão vale 1, cavalo e bispo 3, torre 5 e dama 9."));
        }
        let checks = p
            .legal_moves()
            .into_iter()
            .filter_map(|m| {
                let mut q = p.clone();
                q.play_unchecked(m);
                q.is_check()
                    .then(|| SanPlus::from_move(p.clone(), m).to_string())
            })
            .collect::<Vec<_>>();
        merge(
            &mut data,
            &json!({"ask":format!("Havia um xeque legal para as {}?",if p.turn().is_white(){"brancas"}else{"negras"}),"choices":["Sim","Não"]}),
        );
        self.question(
            kind,
            data,
            json!(if checks.is_empty() { "Não" } else { "Sim" }),
            format!(
                "Xeques legais · {}",
                if checks.is_empty() {
                    "nenhum".into()
                } else {
                    checks.join(", ")
                }
            ),
        )
    }
    fn spotlight(&self) -> Result<Value> {
        let rows = self.classics()?;
        if rows.is_empty() {
            return Ok(Value::Null);
        }
        let row = &rows[(stamp() as usize / 86400) % rows.len().min(32)];
        let moves = texts(&row["moves"])?;
        let (_, h) = chess::move_line(chess::INITIAL, &moves[..moves.len().min(16)], false)?;
        let frames = std::iter::once(chess::INITIAL.split_whitespace().next().unwrap().to_owned())
            .chain(h.iter().map(|m| {
                string(m, "fen")
                    .split_whitespace()
                    .next()
                    .unwrap_or("")
                    .to_owned()
            }))
            .collect::<Vec<_>>();
        Ok(json!({"id":row["id"],"tags":row["tags"],"frames":frames}))
    }
    fn academy_daily(&self,index:usize,ok:bool) -> Result<()> {
        if let Some(mut daily)=self.kv("mind_daily")? {
            if daily["date"]==date() && daily["source"]["kind"]=="academy" && daily["source"]["lesson"].as_u64()==Some(index as u64) {
                daily["attempts"]=json!(integer(&daily,"attempts",0)+1);daily["correct"]=json!(flag(&daily,"correct")||ok);daily["last_answer"]=json!(stamp());self.put("mind_daily",&daily)?;
            }
        }
        Ok(())
    }
    fn academy(&self, d: &Value) -> Result<Value> {
        let lessons = list(&catalog()["lessons"]);
        if d["cmd"] == "academy" {
            return Ok(json!(lessons
                .iter()
                .enumerate()
                .map(|(i, x)| json!({"id":i,"topic":x[0],"title":x[1]}))
                .collect::<Vec<_>>()));
        }
        let i = integer(d, "id", -1) as usize;
        let row = lessons.get(i).ok_or("Aula ausente.")?;
        let fen = row[4].as_str().unwrap_or("");
        let mut p = chess::board(fen, false)?;
        if let Some(uci) = d["uci"].as_str() {
            let m = chess::mv(&p, uci)?;
            if !row[5]
                .as_str()
                .unwrap_or("")
                .split_whitespace()
                .any(|u| u == uci)
            {
                self.academy_daily(i,false)?;
                return Ok(
                    json!({"ok":false,"why":format!("O lance é legal, mas não cumpre o objetivo da aula. {}",row[3].as_str().unwrap_or(""))}),
                );
            }
            p.play_unchecked(m);
            self.db
                .execute(
                    "INSERT OR IGNORE INTO lessons VALUES(?,?)",
                    params![row[0].as_str(), stamp()],
                )
                .map_err(error)?;
            self.db
                .execute(
                    "INSERT INTO events5(stamp,kind,item,ok,detail) VALUES(?,?,?,?,?)",
                    params![
                        stamp(),
                        "academy_answer",
                        row[0].as_str(),
                        true,
                        json!({"lesson":i,"fen":chess::fen(&p),"uci":uci}).to_string()
                    ],
                )
                .map_err(error)?;
            self.academy_daily(i,true)?;
            return Ok(json!({"ok":true,"why":row[6],"fen":chess::fen(&p)}));
        }
        Ok(
            json!({"id":i,"topic":row[0],"title":row[1],"text":row[2],"goal":row[3],"fen":fen,"legal":chess::legal(&p)}),
        )
    }
    pub fn branch_summary(&self, g: &Value) -> Result<Value> {
        if g["mode"] != "branch" {
            return Ok(Value::Null);
        }
        let i = integer(&g["setup"], "fork", 1) as usize;
        let parent = self.get_game(string(&g["source"], "id"))?;
        let describe = |g: &Value, i: usize| {
            let e = list(&g["review"]["entries"])
                .iter()
                .find(|e| integer(e, "ply", 0) == i as i64)
                .cloned()
                .unwrap_or(Value::Null);
            json!({"san":list(&g["history"]).get(i.saturating_sub(1)).map(|m|&m["san"]),"before":e["before"],"after":e["after"],"label":e["label"],"loss":e["loss"],"depth":e["depth"],"result":g["result"]})
        };
        Ok(json!({"parent":parent["id"],"ply":i,"old":describe(&parent,i),"new":describe(g,1)}))
    }
    fn tree(&self, key: &str) -> Result<Vec<Value>> {
        let g = self.get_game(key)?;
        if !flag(&g, "finished") || flag(&g, "chess960") {
            return Err("Selecione uma partida padrão finalizada.".into());
        }
        let mut root = key.to_owned();
        let mut seen = HashSet::new();
        while let Some(parent) = self
            .db
            .query_row("SELECT parent FROM branches WHERE game=?", [&root], |r| {
                r.get::<_, String>(0)
            })
            .optional()
            .map_err(error)?
        {
            if !seen.insert(root) || seen.len() > 99 {
                return Err("Árvore incompatível.".into());
            }
            root = parent;
        }
        let mut queue = VecDeque::from([(
            root,
            None,
            0i64,
            "Partida de origem".into(),
            String::new(),
            false,
        )]);
        let mut result = vec![];
        while let Some((id, parent, ply, name, note, star)) = queue.pop_front() {
            if result.len() >= 500 {
                return Err("Esta árvore supera o limite de visualização de 500 linhas.".into());
            }
            let g = self.get_game(&id)?;
            if !flag(&g, "finished") {
                continue;
            }
            result.push(json!({"id":id,"parent":parent,"ply":ply,"name":name,"note":note,"star":star,"stamp":g["stamp"],"result":g["result"],"initial":g["source"]["initial"].as_str().unwrap_or(chess::INITIAL),"moves":list(&g["history"]).iter().map(|m|&m["uci"]).collect::<Vec<_>>(),"first":g["history"][0]["san"]}));
            let mut stmt=self.db.prepare("SELECT game,parent,ply,name,note,star FROM branches WHERE parent=? ORDER BY rowid").map_err(error)?;
            for row in stmt
                .query_map([id], |r| {
                    Ok((
                        r.get::<_, String>(0)?,
                        Some(r.get::<_, String>(1)?),
                        r.get::<_, i64>(2)?,
                        r.get::<_, String>(3)?,
                        r.get::<_, String>(4)?,
                        r.get::<_, bool>(5)?,
                    ))
                })
                .map_err(error)?
            {
                queue.push_back(row.map_err(error)?);
            }
        }
        Ok(result)
    }
    fn export_tree(&self, lines: &[Value]) -> Result<String> {
        let root = lines.first().ok_or("Árvore vazia")?;
        let base = string(root, "initial");
        let mut pgn = chess::export_pgn(
            base,
            &[],
            &json!({"Event":"Context Multiverse"}),
            string(root, "result"),
            false,
        )?;
        pgn.truncate(pgn.rfind("\n\n").unwrap_or(pgn.len()) + 2);
        fn line(
            item: &Value,
            all: &[Value],
            start: &Chess,
            seen: &mut HashSet<String>,
        ) -> Result<String> {
            let key = string(item, "id").to_owned();
            if !seen.insert(key.clone()) {
                return Err("Árvore incompatível.".into());
            }
            let mut p = start.clone();
            let moves = texts(&item["moves"])?;
            let mut result = vec![];
            for (i, u) in moves.iter().enumerate() {
                let m = chess::mv(&p, u)?;
                let san = SanPlus::from_move(p.clone(), m).to_string();
                let prefix = if p.turn().is_white() {
                    format!("{}. ", p.fullmoves())
                } else {
                    format!("{}... ", p.fullmoves())
                };
                result.push(format!("{prefix}{san}"));
                for branch in all
                    .iter()
                    .filter(|b| b["parent"] == key && integer(b, "ply", 0) == i as i64 + 1)
                {
                    let comment = format!(
                        "{} {} · {}",
                        string(branch, "name"),
                        string(branch, "result"),
                        string(branch, "note")
                    )
                    .replace(['{', '}', '\r', '\n'], " ");
                    let child = line(branch, all, &p, seen)?;
                    result.push(format!("({{{comment}}} {child})"));
                }
                p.play_unchecked(m);
            }
            seen.remove(&key);
            Ok(result.join(" "))
        }
        pgn.push_str(&line(
            root,
            lines,
            &chess::board(base, false)?,
            &mut HashSet::new(),
        )?);
        pgn.push_str(&format!(" {}", string(root, "result")));
        Ok(pgn)
    }
    fn notebooks(&self, d: &Value) -> Result<Value> {
        if d["cmd"] == "newNote" {
            let line = texts(&d["line"])?;
            if line.len() > 600 {
                return Err("Linha muito extensa.".into());
            }
            let fen = string(d, "fen");
            chess::move_line(fen, &line, false)?;
            let marks = if d["marks"].is_null() {
                json!([])
            } else {
                d["marks"].clone()
            };
            if list(&marks).len() > 64
                || list(&marks).iter().any(|x| {
                    let key = x[0].as_str().unwrap_or("");
                    let color = x[1].as_str().unwrap_or("");
                    !(key.len() == 2 || key.len() == 4)
                        || key.as_bytes().chunks(2).any(|s| {
                            std::str::from_utf8(s)
                                .ok()
                                .and_then(|s| s.parse::<Square>().ok())
                                .is_none()
                        })
                        || color.len() != 7
                        || !color.starts_with('#')
                        || !color[1..].bytes().all(|c| c.is_ascii_hexdigit())
                })
            {
                return Err("Marcação inválida.".into());
            }
            let name = limit_text(&d["name"], 64);
            self.db
                .execute(
                    "INSERT INTO notebooks(stamp,name,fen,line,note,marks) VALUES(?,?,?,?,?,?)",
                    params![
                        stamp(),
                        if name.trim().is_empty() {
                            "Meu estudo"
                        } else {
                            name.trim()
                        },
                        fen,
                        json!(line).to_string(),
                        limit_text(&d["note"], 1500),
                        marks.to_string()
                    ],
                )
                .map_err(error)?;
        }
        let mut stmt=self.db.prepare("SELECT id,stamp,name,fen,line,note,marks FROM notebooks ORDER BY id DESC LIMIT 100").map_err(error)?;
        let rows = stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, f64>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, String>(5)?,
                    r.get::<_, String>(6)?,
                ))
            })
            .map_err(error)?;
        let mut out = vec![];
        for r in rows {
            let (i, t, n, f, l, note, m) = r.map_err(error)?;
            out.push(json!({"id":i,"stamp":t,"name":n,"fen":f,"line":decode(&l)?,"note":note,"marks":decode(&m)?}));
        }
        Ok(json!(out))
    }
    fn explore(&self, d: &Value) -> Result<Value> {
        let moves = if d["moves"].is_null() {
            vec![]
        } else {
            texts(&d["moves"])?
        };
        if moves.len() > 80 {
            return Err("Explore até 80 meios-lances por vez.".into());
        }
        let (p, _) = chess::move_line(chess::INITIAL, &moves, false)?;
        let prefix = if moves.is_empty() {
            String::new()
        } else {
            moves.join(" ") + " "
        };
        let mut stmt=self.library.prepare("SELECT substr(moves,?1,instr(substr(moves || ' ',?1),' ')-1),count(*),sum(json_extract(tags,'$.Result')='1-0'),sum(json_extract(tags,'$.Result')='1/2-1/2'),sum(json_extract(tags,'$.Result')='0-1'),min(id) FROM records WHERE moves>=?2 AND moves<?3 AND length(moves)>?4 GROUP BY 1 ORDER BY 2 DESC").map_err(error)?;
        let mut options = vec![];
        for row in stmt
            .query_map(
                params![
                    1 + prefix.len() as i64,
                    prefix,
                    format!("{prefix}~"),
                    prefix.len() as i64
                ],
                |r| {
                    Ok((
                        r.get::<_, String>(0)?,
                        r.get::<_, i64>(1)?,
                        r.get::<_, Option<i64>>(2)?.unwrap_or(0),
                        r.get::<_, Option<i64>>(3)?.unwrap_or(0),
                        r.get::<_, Option<i64>>(4)?.unwrap_or(0),
                        r.get::<_, i64>(5)?,
                    ))
                },
            )
            .map_err(error)?
        {
            let (u, n, w, t, l, example) = row.map_err(error)?;
            if let Ok(m) = chess::mv(&p, &u) {
                options.push(json!({"uci":u,"san":SanPlus::from_move(p.clone(),m).to_string(),"n":n,"w":w,"t":t,"l":l,"example":example}));
            }
        }
        let mut stmt = self
            .db
            .prepare("SELECT line,side,note FROM repertoire ORDER BY id DESC LIMIT 100")
            .map_err(error)?;
        let saved=stmt.query_map([],|r|Ok(json!({"line":r.get::<_,String>(0)?,"side":r.get::<_,String>(1)?,"note":r.get::<_,String>(2)?}))).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        Ok(
            json!({"fen":chess::fen(&p),"san":chess::variation_san(&Chess::default(),&moves)?,"options":options,"total":options.iter().map(|x|integer(x,"n",0)).sum::<i64>(),"saved":saved}),
        )
    }
    fn exercise(&mut self, d: &Value) -> Result<Value> {
        let ply = integer(d, "ply", 0) as usize;
        let (g, fen) = self.source_before(string(d, "id"), ply)?;
        if !list(&g["review"]["entries"])
            .iter()
            .any(|e| integer(e, "ply", 0) == ply as i64)
        {
            return Err("Escolha um lance analisado de uma partida padrão.".into());
        }
        let p = chess::board(&fen, false)?;
        if p.legal_moves().len() < 2 {
            return Err("O lance era forçado. Escolha outra posição.".into());
        }
        let depth = integer(&self.settings, "depth", 14).max(14) as u32;
        let lines = self.lines(&p, &[], &fen, 2, Some(2000), Some(depth), 20, false)?;
        if lines.len() < 2 || lines.iter().any(|e| e.depth < 10) {
            return Err("Busca insuficiente para salvar este exercício.".into());
        }
        self.db
            .execute(
                "INSERT OR IGNORE INTO drills(game,ply,fen,best,depth,engine) VALUES(?,?,?,?,?,?)",
                params![
                    string(&g, "id"),
                    ply as i64,
                    fen,
                    lines[0].pv.first(),
                    lines[0].depth as i64,
                    self.engine_name.as_deref()
                ],
            )
            .map_err(error)?;
        let i: i64 = self
            .db
            .query_row(
                "SELECT id FROM drills WHERE game=? AND ply=?",
                params![string(&g, "id"), ply as i64],
                |r| r.get(0),
            )
            .map_err(error)?;
        self.db
            .execute(
                "INSERT OR IGNORE INTO study_review VALUES(?,0,-1,'active',0)",
                [i],
            )
            .map_err(error)?;
        Ok(json!({"id":i}))
    }
    fn decide(&self, d: &Value) -> Result<Value> {
        let (fen, kind) = if !d["id"].is_null() {
            let i = integer(d, "id", 0);
            (
                self.db
                    .query_row("SELECT fen FROM drills WHERE id=?", [i], |r| {
                        r.get::<_, String>(0)
                    })
                    .map_err(|_| "Exercício não encontrado.")?,
                format!("drill-{i}"),
            )
        } else {
            let src = self.choose(&json!("random"), &json!({"min":8}))?;
            let line = texts(&src["moves"])?;
            let n = 4 + random((line.len() - 2).min(44).saturating_sub(4) + 1);
            (
                chess::fen(&chess::move_line(chess::INITIAL, &line[..n], false)?.0),
                "decision".into(),
            )
        };
        let p = chess::board(&fen, false)?;
        let mut item = json!({"token":id(),"revision":0,"fen":fen,"kind":kind});
        self.put("decision", &item)?;
        item["legal"] = json!(chess::legal(&p));
        Ok(item)
    }
    fn judge(&mut self, d: &Value) -> Result<Value> {
        let mut item = self
            .kv("decision")?
            .ok_or("Decisão já registrada ou posição alterada.")?;
        if item["token"] != d["token"] {
            return Err("Decisão já registrada ou posição alterada.".into());
        }
        let p = chess::board(string(&item, "fen"), false)?;
        let u = string(d, "uci");
        let m = chess::mv(&p, u)?;
        if d["revision"].is_number()&&integer(d,"revision",0)!=integer(&item,"revision",0){return Err("A posição mudou. Reabra a decisão atual.".into());}
        let prefs=self.prefs()?;let feedback_key=format!("{u}:{}:{}:{}:{}",self.settings,prefs["engine_path"],prefs["syzygy"],flag(d,"deeper"));
        if !flag(d,"deeper")&&item["feedbackKey"]==feedback_key&&item["lastFeedback"].is_object(){
            let mut cached=item["lastFeedback"].clone();
            if !cached["feedback"]["steps"].is_array(){let f=super::training_feedback::explain(&p,u,string(&cached,"verdict"),cached["actual"].is_object().then_some(&cached["actual"]),cached["ref"].is_object().then_some(&cached["ref"]),0)?;if cached["feedback"].is_object(){for field in ["plainWhy","steps","mateLimit"]{cached["feedback"][field]=f[field].clone();}}else{cached["feedback"]=f;}}
            item["revision"]=json!(integer(&item,"revision",0)+1);cached["revision"]=item["revision"].clone();cached["assisted"]=json!(true);cached["independent"]=json!(false);cached["cached"]=json!(true);item["lastFeedback"]=cached.clone();self.put("decision",&item)?;return Ok(cached);
        }
        let depth=integer(&self.settings,"depth",14).max(16) as u32;
        let ms=if flag(d,"deeper"){1800}else{400};
        let lines=self.lines(&p,&[],string(&item,"fen"),2,Some(ms),Some(depth),20,false)?;
        let best=lines.first().and_then(|e|e.pv.first()).ok_or("Busca incompleta")?.clone();
        let roots=if best==u{vec![best.clone()]}else{vec![best.clone(),u.to_owned()]};
        let lines=if lines.iter().any(|e|e.pv.first().is_some_and(|v|v==u)){lines}else{self.engine(false)?.analyse_roots(&p,string(&item,"fen"),&[],ms,depth,20,roots.len(),&roots,&AtomicBool::new(false))?};
        let actual=lines.iter().find(|e|e.pv.first().is_some_and(|v|v==u));let reference=lines.iter().find(|e|e.pv.first()==Some(&best));
        let (Some(a),Some(b))=(actual,reference)else{return Ok(json!({"verdict":"uncertain","why":"Busca incompleta. Tente novamente desta posição ou peça mais análise.","revision":item["revision"]}));};
        if a.depth.min(b.depth)<10{return Ok(json!({"verdict":"uncertain","why":"Profundidade insuficiente. Nenhum resultado registrado; tente novamente desta posição.","revision":item["revision"]}));}
        let actual = chess::variation(&p, a, p.turn());
        let reference = chess::variation(&p, b, p.turn());
        let ma = integer(&actual, "mate", 0);
        let mr = integer(&reference, "mate", 0);
        let ok = if mr > 0 {
            ma > 0 && ma <= mr
        } else if let (Some(a), Some(b)) = (actual["cp"].as_i64(), reference["cp"].as_i64()) {
            if (36..=74).contains(&(b - a)) {
                let feedback=super::training_feedback::explain(&p,u,"uncertain",Some(&actual),Some(&reference),0)?;
                item["revision"]=json!(integer(&item,"revision",0)+1);item["feedbackShown"]=json!(true);
                let result=json!({"verdict":"uncertain","why":feedback["why"],"ref":feedback["reference"],"actual":actual,"feedback":feedback,"revision":item["revision"],"assisted":true,"independent":false});item["feedbackKey"]=json!(feedback_key);item["lastFeedback"]=result.clone();self.put("decision",&item)?;return Ok(result);
            }
            a >= b - 35
        } else {
            best == u || ma > 0 || mr < 0 && ma == 0
        };
        let verdict = if ok { "accepted" } else { "inferior" };
        let why = if best == u {
            "Primeira opção da busca."
        } else if ok {
            "Alternativa aceita nesta profundidade."
        } else {
            "A busca encontrou uma resposta mais forte à sua escolha. Compare as variantes."
        };
        let feedback=super::training_feedback::explain(&p,u,verdict,Some(&actual),Some(&reference),0)?;
        let mut after=p.clone();after.play_unchecked(m);
        let assisted=integer(&item,"attempts",0)>0||flag(&item,"feedbackShown");
        item["attempts"]=json!(integer(&item,"attempts",0)+1);item["revision"]=json!(integer(&item,"revision",0)+1);
        let result=json!({"verdict":verdict,"why":if ok{why.to_owned()}else{string(&feedback,"why").to_owned()},"ref":if ok{reference}else{feedback["reference"].clone()},"actual":actual,"played":SanPlus::from_move(p,m).to_string(),"fen":chess::fen(&after),"revision":item["revision"],"feedback":feedback,"assisted":assisted,"independent":!assisted});
        self.db
            .execute(
                "INSERT INTO decisions(item,stamp,uci,verdict,evidence) VALUES(?,?,?,?,?)",
                params![
                    string(&item, "kind"),
                    stamp(),
                    u,
                    verdict,
                    result.to_string()
                ],
            )
            .map_err(error)?;
        if let Some(i) = string(&item, "kind")
            .strip_prefix("drill-")
            .and_then(|s| s.parse::<i64>().ok())
        {
            let prev: i64 = self
                .db
                .query_row("SELECT step FROM study_review WHERE drill=?", [i], |r| {
                    r.get(0)
                })
                .optional()
                .map_err(error)?
                .unwrap_or(-1);
            let step = if ok&&!assisted { (prev + 1).min(4) } else { 0 };
            self.db
                .execute(
                    "REPLACE INTO study_review VALUES(?,?,?,?,?)",
                    params![
                        i,
                        stamp() + 86400. * [1, 3, 7, 14, 30][step as usize] as f64,
                        step,
                        "active",
                        stamp()
                    ],
                )
                .map_err(error)?;
        }
        if ok{self.remove("decision")?;}else{item["feedbackKey"]=json!(feedback_key);item["lastFeedback"]=result.clone();item["feedbackShown"]=json!(true);self.put("decision",&item)?;}
        Ok(result)
    }
    fn coach(&self) -> Result<Value> {
        let mut examples = vec![];
        let mut counts = BTreeMap::<String, i64>::new();
        let (mut total, mut games, mut mistakes) = (0, 0, 0);
        let mut stmt=self.db.prepare("SELECT id,stamp,body FROM sessions WHERE finished=1 AND json_type(body,'$.review')='object' ORDER BY stamp DESC,rowid DESC LIMIT 100").map_err(error)?;
        for r in stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                ))
            })
            .map_err(error)?
        {
            let (id, t, raw) = r.map_err(error)?;
            let g = decode(&raw)?;
            if flag(&g, "local")
                || flag(&g, "chess960")
                || matches!(
                    string(&g, "mode"),
                    "branch" | "odds" | "custom" | "blindgame"
                )
            {
                continue;
            }
            let entries = list(&g["review"]["entries"]);
            if entries.is_empty() {
                continue;
            }
            games += 1;
            total += entries.len();
            for e in entries {
                if !matches!(string(e, "level"), "mistake" | "blunder") && e["missed"].is_null() {
                    continue;
                }
                let key = e["category"]
                    .as_str()
                    .or(e["missed"].as_str())
                    .unwrap_or(string(e, "label"));
                *counts.entry(key.into()).or_default() += 1;
                mistakes += 1;
                if examples.len() < 15 {
                    examples.push(json!({"id":id,"date":t.get(..10).unwrap_or(&t),"category":key,"ply":e["ply"],"played":e["played"],"best":e["best"],"why":e["why"]}));
                }
            }
        }
        let mut counts = counts.into_iter().collect::<Vec<_>>();
        counts.sort_by_key(|(_, n)| -*n);
        let theme = counts.first().and_then(|(key, _)| match key.as_str() {
            "Peça sem defesa" => Some("hangingPiece"),
            "Resposta com xeque" | "Captura na resposta" => Some("defensiveMove"),
            "Final" => Some("endgame"),
            "Mate perdido" => Some("mateIn2"),
            _ => None,
        });
        let mut stmt=self.db.prepare("SELECT d.id,s.stamp,count(a.id),coalesce(sum(a.verdict='accepted'),0),coalesce(r.due,0),coalesce(r.state,'active') FROM drills d JOIN sessions s ON s.id=d.game LEFT JOIN decisions a ON a.item='drill-'||d.id LEFT JOIN study_review r ON r.drill=d.id GROUP BY d.id ORDER BY r.state='done',r.due,d.id DESC LIMIT 100").map_err(error)?;
        let drills=stmt.query_map([],|r|{let t:String=r.get(1)?;Ok(json!({"id":r.get::<_,i64>(0)?,"date":t.get(..10).unwrap_or(&t),"attempts":r.get::<_,i64>(2)?,"correct":r.get::<_,i64>(3)?,"due":r.get::<_,f64>(4)?,"state":r.get::<_,String>(5)?}))}).map_err(error)?.collect::<rusqlite::Result<Vec<_>>>().map_err(error)?;
        let due = self
            .db
            .query_row(
                "SELECT count(*),min(due),sum(due<=?) FROM repetition",
                [stamp()],
                |r| {
                    Ok(json!([
                        r.get::<_, i64>(0)?,
                        r.get::<_, Option<f64>>(1)?,
                        r.get::<_, Option<i64>>(2)?
                    ]))
                },
            )
            .map_err(error)?;
        Ok(
            json!({"games":games,"moves":total,"mistakes":mistakes,"counts":counts,"examples":examples,"drills":drills,"due":due,"theme":theme}),
        )
    }
    fn journey(&self) -> Result<Value> {
        let rows = [
            ("Fundamentos", "Aulas diferentes concluídas", "academy", ""),
            (
                "Percepção",
                "Perguntas de visão e memória no Blind",
                "blind",
                "",
            ),
            (
                "Tática",
                "Primeira tentativa por problema, sem auxílio",
                "puzzles",
                "",
            ),
            (
                "Defesa",
                "Problemas de defesa na primeira tentativa",
                "puzzles",
                "defensiveMove",
            ),
            (
                "Cálculo",
                "Primeira tentativa em mates de 2 ou mais",
                "puzzles",
                "mateIn2",
            ),
            (
                "Finais",
                "Problemas de finais na primeira tentativa",
                "puzzles",
                "endgame",
            ),
            (
                "Decisão",
                "Escolhas aceitas em posições de Decision",
                "decision",
                "",
            ),
            (
                "Investigação",
                "Peças atacadas e sem cobertura identificadas",
                "coach",
                "",
            ),
            (
                "Revisão",
                "Novas escolhas em exercícios pessoais",
                "coach",
                "",
            ),
            (
                "Adaptação",
                "Vitórias em Reação e Chess960 individuais",
                "reaction",
                "",
            ),
        ];
        let mut nodes=rows.iter().map(|(name,why,target,theme)|json!({"name":name,"why":why,"target":target,"theme":theme,"yes":0,"n":0,"periods":[[0,0],[0,0]],"examples":[]})).collect::<Vec<_>>();
        let mut add = |i: usize, t: f64, ok: bool, label: String, game: Value| {
            let x = &mut nodes[i];
            x["n"] = json!(integer(x, "n", 0) + 1);
            x["yes"] = json!(integer(x, "yes", 0) + i64::from(ok));
            let window = ((stamp() - t) / (30. * 86400.)).floor() as i64;
            if (0..=1).contains(&window) {
                let a = &mut x["periods"][window as usize];
                a[0] = json!(a[0].as_i64().unwrap_or(0) + i64::from(ok));
                a[1] = json!(a[1].as_i64().unwrap_or(0) + 1);
            }
            if list(&x["examples"]).len() < 4 {
                x["examples"]
                    .as_array_mut()
                    .unwrap()
                    .push(json!({"label":label,"ok":ok,"stamp":t,"game":game}));
            }
        };
        let mut stmt = self
            .db
            .prepare("SELECT topic,stamp FROM lessons ORDER BY stamp DESC")
            .map_err(error)?;
        for r in stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, f64>(1)?)))
            .map_err(error)?
        {
            let (topic, t) = r.map_err(error)?;
            add(0, t, true, topic, Value::Null);
        }
        let mut stmt = self
            .db
            .prepare("SELECT item,stamp,verdict,evidence FROM decisions ORDER BY id DESC")
            .map_err(error)?;
        for r in stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, f64>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                ))
            })
            .map_err(error)?
        {
            let (item, t, v, e) = r.map_err(error)?;
            add(
                if item.starts_with("drill-") { 8 } else { 6 },
                t,
                v == "accepted",
                decode(&e)?["played"].as_str().unwrap_or("Decisão").into(),
                Value::Null,
            );
        }
        let mut stmt = self
            .db
            .prepare("SELECT kind,item,ok,stamp FROM events5 ORDER BY id DESC")
            .map_err(error)?;
        for r in stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, bool>(2)?,
                    r.get::<_, f64>(3)?,
                ))
            })
            .map_err(error)?
        {
            let (kind, item, ok, t) = r.map_err(error)?;
            let (i, label) = match kind.as_str() {
                "investigate" => (7, "Reconhecer alvos"),
                "flash" => (1, "Visão relâmpago"),
                "memory" => (1, "Reconstrução"),
                "reconstruct" => (1, "Sequência"),
                _ => continue,
            };
            add(
                i,
                t,
                ok,
                label.into(),
                if i == 7 { json!(item) } else { Value::Null },
            );
        }
        let mut stmt=self.db.prepare("SELECT pid,stamp,result,themes,hints FROM attempts WHERE id IN(SELECT min(id) FROM attempts GROUP BY pid) AND result!='assisted' ORDER BY id DESC").map_err(error)?;
        for r in stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, f64>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, i64>(4)?,
                ))
            })
            .map_err(error)?
        {
            let (pid, t, res, tags, hints) = r.map_err(error)?;
            let good = res == "solved" && hints == 0;
            let label = format!("#{pid}");
            add(2, t, good, label.clone(), Value::Null);
            for (i, group) in [
                (3, &["defensiveMove"][..]),
                (4, &["mateIn2", "mateIn3", "mate4"][..]),
                (
                    5,
                    &["endgame", "rookEndgame", "pawnEndgame", "queenEndgame"][..],
                ),
            ] {
                if tags.split_whitespace().any(|tag| group.contains(&tag)) {
                    add(i, t, good, label.clone(), Value::Null);
                }
            }
        }
        let mut stmt=self.db.prepare("SELECT id,stamp,metrics FROM performance JOIN sessions USING(id) ORDER BY stamp DESC").map_err(error)?;
        for r in stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                ))
            })
            .map_err(error)?
        {
            let (id, t, raw) = r.map_err(error)?;
            let m = decode(&raw)?;
            if matches!(string(&m, "mode"), "reaction" | "chess960") && m["result"] != "open" {
                let t =
                    time::OffsetDateTime::parse(&t, &time::format_description::well_known::Rfc3339)
                        .map(|x| x.unix_timestamp() as f64)
                        .unwrap_or(stamp());
                add(
                    9,
                    t,
                    m["result"] == "win",
                    if m["mode"] == "reaction" {
                        "Reação".into()
                    } else {
                        "Chess960".into()
                    },
                    json!(id),
                );
            }
        }
        drop(add);
        for (i, row) in nodes.iter_mut().enumerate() {
            let n = integer(row, "n", 0);
            let yes = integer(row, "yes", 0);
            let a = &row["periods"][0];
            row["status"] = json!(if n == 0 {
                "Sem evidência"
            } else if i == 0 {
                "Aulas praticadas"
            } else if a[1].as_i64().unwrap_or(0) >= 5
                && a[0].as_i64().unwrap_or(0) * 2 < a[1].as_i64().unwrap_or(0)
            {
                "Revisão sugerida"
            } else if n >= 10 && yes * 4 >= n * 3 {
                "Em consolidação"
            } else {
                "Em desenvolvimento"
            });
            row["sample"] = json!(if n < 5 {
                "Poucos dados"
            } else if n < 20 {
                "Amostra inicial"
            } else {
                "Amostra maior"
            });
        }
        let mut order = (1..nodes.len()).collect::<Vec<_>>();
        order.sort_by(|a, b| {
            let rank = |i: usize| {
                let x = &nodes[i];
                (
                    x["status"] != "Revisão sugerida",
                    integer(x, "n", 0) == 0,
                    (integer(x, "yes", 0) + 1) as f64 / (integer(x, "n", 0) + 2) as f64,
                )
            };
            let (a1, a2, a3) = rank(*a);
            let (b1, b2, b3) = rank(*b);
            (a1, a2).cmp(&(b1, b2)).then(a3.total_cmp(&b3))
        });
        let focus = if nodes[1..].iter().any(|x| integer(x, "n", 0) > 0) {
            order[0]
        } else {
            0
        };
        let due: i64 = self
            .db
            .query_row(
                "SELECT count(*) FROM study_review WHERE due<=? AND state='active'",
                [stamp()],
                |r| r.get(0),
            )
            .map_err(error)?;
        Ok(json!({"nodes":nodes,"focus":focus,"due":due,"mind":super::mind_curriculum::journey(self)?}))
    }
    pub fn experience(&mut self, d: &Value) -> Result<Value> {
        self.no_game()?;
        match string(d, "cmd") {
            "arena" => self.arena(d),
            "journey" => self.journey(),
            "rival" => self.duel_info(integer(d, "bot", 0) as usize),
            "postpone" => {
                let op = string(d, "op");
                let days = match op {
                    "later" => 1,
                    "week" => 7,
                    "done" | "now" => 0,
                    _ => return Err("Ajuste indisponível.".into()),
                };
                let n = self
                    .db
                    .execute(
                        "UPDATE study_review SET due=?,state=?,changed=? WHERE drill=?",
                        params![
                            stamp() + days as f64 * 86400.,
                            if op == "done" { "done" } else { "active" },
                            stamp(),
                            integer(d, "id", 0)
                        ],
                    )
                    .map_err(error)?;
                if n == 0 {
                    return Err("Exercício não encontrado.".into());
                }
                Ok(json!({"ok":true}))
            }
            "blind" => self.blind(d),
            "answer" => self.answer(d),
            "investigate" => self.investigate(d),
            "universe" => Ok(json!(self.classics()?)),
            "spot" => self.spotlight(),
            "academy" | "lesson" => self.academy(d),
            "notes" | "newNote" => self.notebooks(d),
            "tree" | "exportTree" | "editBranch" => {
                if d["cmd"] == "editBranch" {
                    let n = self
                        .db
                        .execute(
                            "UPDATE branches SET name=?,note=?,star=? WHERE game=?",
                            params![
                                limit_text(&d["name"], 55),
                                limit_text(&d["note"], 1000),
                                flag(d, "star"),
                                string(d, "id")
                            ],
                        )
                        .map_err(error)?;
                    if n == 0 {
                        return Err("Este item não é uma ramificação.".into());
                    }
                }
                let tree = self.tree(string(d, "id"))?;
                if d["cmd"] == "exportTree" {
                    Ok(json!({"pgn":self.export_tree(&tree)?}))
                } else {
                    Ok(json!(tree))
                }
            }
            "fiches" => {
                let ids = list(&d["ids"]);
                if ids.len() > 12 {
                    return Err("Selecione uma página da biblioteca.".into());
                }
                Ok(json!(ids
                    .iter()
                    .map(|i| self.choose(i, &json!({})))
                    .collect::<Result<Vec<_>>>()?))
            }
            "exportGame" => {
                let row = self.choose(&d["id"], &json!({}))?;
                Ok(
                    json!({"pgn":chess::export_pgn(chess::INITIAL,&texts(&row["moves"])?,&row["tags"],row["tags"]["Result"].as_str().unwrap_or("*"),false)?}),
                )
            }
            "coach" => self.coach(),
            "exercise" => self.exercise(d),
            "decide" => self.decide(d),
            "judge" => self.judge(d),
            "explore" | "saveLine" => {
                let _ = self.explore(d)?;
                if d["cmd"] == "saveLine" {
                    let moves = texts(&d["moves"])?;
                    if moves.is_empty() || !["white", "black"].contains(&string(d, "side")) {
                        return Err("Escolha uma linha para guardar.".into());
                    }
                    self.db
                        .execute(
                            "REPLACE INTO repertoire(line,side,note) VALUES(?,?,?)",
                            params![
                                moves.join(" "),
                                string(d, "side"),
                                limit_text(&d["note"], 500)
                            ],
                        )
                        .map_err(error)?;
                }
                self.explore(d)
            }
            "annotate" => {
                let g = self.get_game(string(d, "id"))?;
                if !flag(&g, "finished") {
                    return Err("Partida não concluída.".into());
                }
                let note = limit_text(&d["note"], 2000);
                let star = i64::from(flag(d, "star"));
                self.db
                    .execute(
                        "REPLACE INTO annotations VALUES(?,?,?)",
                        params![string(d, "id"), star, note],
                    )
                    .map_err(error)?;
                Ok(json!([star, note]))
            }
            "batch" => {
                let ids = texts(&d["ids"])?;
                if ids.is_empty() || ids.len() > 20 {
                    return Err("Escolha até 20 partidas.".into());
                }
                let mut pgns = vec![];
                for id in ids {
                    pgns.push(string(&self.game_pgn(&id)?, "pgn").to_owned());
                }
                Ok(json!({"pgn":pgns.join("\n\n")}))
            }
            "archives" => {
                let mut stmt = self
                    .db
                    .prepare(
                        "SELECT stamp,body FROM reviews WHERE game=? ORDER BY stamp DESC LIMIT 20",
                    )
                    .map_err(error)?;
                let rows = stmt
                    .query_map([string(d, "id")], |r| {
                        Ok((r.get::<_, f64>(0)?, r.get::<_, String>(1)?))
                    })
                    .map_err(error)?;
                Ok(json!(rows
                    .map(|r| {
                        let (t, s) = r.map_err(error)?;
                        Ok(json!({"stamp":t,"review":decode(&s)?}))
                    })
                    .collect::<Result<Vec<_>>>()?))
            }
            "matchups" => {
                let mut stmt=self.db.prepare("SELECT summary,metrics FROM sessions JOIN performance USING(id) WHERE json_extract(metrics,'$.bot')=? ORDER BY stamp DESC LIMIT 100").map_err(error)?;
                let rows = stmt
                    .query_map([integer(d, "bot", 0)], |r| {
                        Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
                    })
                    .map_err(error)?;
                Ok(json!(rows
                    .map(|r| {
                        let (s, m) = r.map_err(error)?;
                        let mut v = decode(&s)?;
                        v["accuracy"] = decode(&m)?["accuracy"].clone();
                        Ok(v)
                    })
                    .collect::<Result<Vec<_>>>()?))
            }
            "blindStats" => {
                let mut v = json!([{"win":0,"loss":0,"draw":0,"open":0},{"win":0,"loss":0,"draw":0,"open":0}]);
                let mut stmt=self.db.prepare("SELECT summary FROM sessions WHERE finished=1 AND json_extract(summary,'$.mode')='blindgame'").map_err(error)?;
                for r in stmt
                    .query_map([], |r| r.get::<_, String>(0))
                    .map_err(error)?
                {
                    let g = decode(&r.map_err(error)?)?;
                    let i = usize::from(flag(&g, "assisted"));
                    let key = match string(&g, "result") {
                        "*" => "open",
                        "1/2-1/2" => "draw",
                        s if (s == "1-0") == (g["side"] == "white") => "win",
                        _ => "loss",
                    };
                    v[i][key] = json!(integer(&v[i], key, 0) + 1);
                }
                Ok(v)
            }
            _ => Err("Atividade desconhecida.".into()),
        }
    }
}
