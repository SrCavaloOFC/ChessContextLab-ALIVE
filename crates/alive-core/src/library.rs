use super::*;
use pgn_reader::{Outcome, RawTag, Reader, SanPlus, Visitor};
use rusqlite::{params, params_from_iter, types::Value as SqlValue};
use sha2::{Digest, Sha256};
use shakmaty::{uci::UciMove, Chess, Position};
use std::{
    io::{Read, Seek, SeekFrom},
    ops::ControlFlow,
    path::Path,
};
use unicode_normalization::UnicodeNormalization;

fn fold(value: &str) -> String {
    value
        .to_lowercase()
        .nfkd()
        .filter(|c| !unicode_normalization::char::is_combining_mark(*c))
        .collect()
}
fn python_string(s: &str) -> String {
    let raw = serde_json::to_string(s).unwrap_or_default();
    let mut out = String::new();
    for c in raw.chars() {
        if c.is_ascii() {
            out.push(c);
        } else {
            for unit in c.encode_utf16(&mut [0u16; 2]) {
                out.push_str(&format!("\\u{unit:04x}"));
            }
        }
    }
    out
}
fn stamp_file(path: &Path) -> Result<String> {
    let meta = std::fs::metadata(path).map_err(error)?;
    let modified = meta
        .modified()
        .map_err(error)?
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    Ok(format!("{}-{modified}", meta.len()))
}
fn pgn_reader(path: &Path) -> Result<impl Read> {
    let mut file = std::fs::File::open(path).map_err(error)?;
    let mut buffer = [0; 65536];
    let n = file.read(&mut buffer).map_err(error)?;
    let bom = buffer[..n].starts_with(&[0xff, 0xfe]) || buffer[..n].starts_with(&[0xfe, 0xff]);
    let mut valid = true;
    let mut tail = vec![];
    if !bom {
        let mut first = true;
        loop {
            let n = if first {
                first = false;
                n
            } else {
                file.read(&mut buffer).map_err(error)?
            };
            if n == 0 {
                if !tail.is_empty() {
                    valid = false;
                }
                break;
            }
            tail.extend_from_slice(&buffer[..n]);
            match std::str::from_utf8(&tail) {
                Ok(_) => tail.clear(),
                Err(e) if e.error_len().is_none() => {
                    let rest = tail[e.valid_up_to()..].to_vec();
                    tail = rest;
                }
                Err(_) => {
                    valid = false;
                    break;
                }
            }
        }
    }
    file.seek(SeekFrom::Start(0)).map_err(error)?;
    let mut builder = encoding_rs_io::DecodeReaderBytesBuilder::new();
    builder.strip_bom(true);
    if !bom && !valid {
        builder.encoding(Some(encoding_rs::WINDOWS_1252));
    }
    Ok(builder.build(file))
}
fn filters(d: &Value) -> Result<(String, Vec<SqlValue>)> {
    let mut where_ = vec![];
    let mut args = vec![];
    if flag(d, "real") {
        where_.push("json_extract(tags,'$.Site') LIKE 'https://lichess.org/%' AND json_extract(tags,'$.WhiteElo') IS NOT NULL AND json_extract(tags,'$.BlackElo') IS NOT NULL".to_owned());
    }
    if flag(d, "master") {
        where_.push("((json_extract(tags,'$.WhiteTitle')='GM' AND json_extract(tags,'$.BlackTitle')='GM') OR (json_extract(tags,'$.White')='Garry Kasparov' AND json_extract(tags,'$.Black')='Veselin Topalov' AND year=1999))".into());
    }
    if !d["level"].is_null() && string(d, "level") != "" || d["level"].is_number() {
        let n = integer(d, "level", 0);
        if !(100..=4000).contains(&n) {
            return Err("Informe uma força de 100 a 4000.".into());
        }
        where_.push(format!(
            "CAST(json_extract(tags,'$.{}Elo') AS INTEGER) BETWEEN ? AND ?",
            if flag(d, "white") { "White" } else { "Black" }
        ));
        args.extend([
            SqlValue::Integer((n - 150).max(1)),
            SqlValue::Integer(n + 150),
        ]);
    }
    for (key, tag) in [
        ("opening", "Opening"),
        ("event", "Event"),
        ("result", "Result"),
    ] {
        let v = limit_text(&d[key], 120);
        if !v.is_empty() {
            where_.push(format!(
                "instr(lower(json_extract(tags,'$.{tag}')),lower(?))>0"
            ));
            args.push(SqlValue::Text(v));
        }
    }
    let player = fold(string(d, "player").trim());
    if !player.is_empty() {
        where_.push("instr(players,?)>0".into());
        args.push(SqlValue::Text(player));
    }
    for (key, col) in [("year", "year="), ("min", "length>="), ("max", "length<=")] {
        if d[key].is_number() || !string(d, key).is_empty() {
            let n = integer(d, key, 0);
            if !(1..=9999).contains(&n) {
                return Err("Use apenas números de 1 a 9999 nos filtros.".into());
            }
            where_.push(format!("{col}?"));
            args.push(SqlValue::Integer(n));
        }
    }
    if integer(d, "min", 0) > integer(d, "max", 9999) {
        return Err("O mínimo de lances supera o máximo.".into());
    }
    Ok((
        if where_.is_empty() {
            String::new()
        } else {
            format!(" WHERE {}", where_.join(" AND "))
        },
        args,
    ))
}
fn row(r: &rusqlite::Row<'_>) -> rusqlite::Result<(i64, String, String)> {
    Ok((r.get(0)?, r.get(1)?, r.get(2)?))
}
fn source((i, t, m): (i64, String, String)) -> Result<Value> {
    Ok(json!({"id":i,"tags":decode(&t)?,"moves":m.split_whitespace().collect::<Vec<_>>() }))
}
impl Alive {
    pub fn library_search(&self, d: &Value) -> Result<Value> {
        let (clause, args) = filters(d)?;
        let page = integer(d, "page", 0).max(0);
        let total: i64 = self
            .library
            .query_row(
                &format!("SELECT count(*) FROM records{clause}"),
                params_from_iter(args.iter()),
                |r| r.get(0),
            )
            .map_err(error)?;
        let mut stmt = self
            .library
            .prepare(&format!(
                "SELECT id FROM records{clause} ORDER BY id LIMIT 12 OFFSET ?"
            ))
            .map_err(error)?;
        let ids = stmt
            .query_map(
                params_from_iter(args.into_iter().chain([SqlValue::Integer(page * 12)])),
                |r| r.get::<_, i64>(0),
            )
            .map_err(error)?
            .collect::<rusqlite::Result<Vec<_>>>()
            .map_err(error)?;
        Ok(json!({"total":total,"ids":ids,"page":page}))
    }
    pub fn choose(&self, key: &Value, d: &Value) -> Result<Value> {
        let query = "SELECT id,tags,moves FROM records";
        if key.is_null() || key == "random" {
            let (clause, args) = filters(d)?;
            let total: i64 = self
                .library
                .query_row(
                    &format!("SELECT count(*) FROM records{clause}"),
                    params_from_iter(args.iter()),
                    |r| r.get(0),
                )
                .map_err(error)?;
            if total == 0 {
                return Err("Nenhuma partida encontrada. Confira os filtros.".into());
            }
            return source(
                self.library
                    .query_row(
                        &format!("{query}{clause} LIMIT 1 OFFSET ?"),
                        params_from_iter(
                            args.into_iter()
                                .chain([SqlValue::Integer(random(total as usize) as i64)]),
                        ),
                        row,
                    )
                    .map_err(error)?,
            );
        }
        let i = key
            .as_i64()
            .or_else(|| key.as_str()?.parse().ok())
            .ok_or("Partida não encontrada.")?;
        source(
            self.library
                .query_row(&format!("{query} WHERE id=?"), [i], row)
                .map_err(|_| "Partida não encontrada.")?,
        )
    }
    pub fn classics(&self) -> Result<Vec<Value>> {
        let mut stmt=self.library.prepare("SELECT id,tags,moves FROM records WHERE year BETWEEN 1 AND 1999 ORDER BY year LIMIT 100").map_err(error)?;
        let rows = stmt.query_map([], row).map_err(error)?;
        rows.map(|r| source(r.map_err(error)?)).collect()
    }
    pub fn themed(&self, mode: &str, white: bool) -> Result<Value> {
        if mode == "mystery" { return self.mystery_source(white); }
        if mode == "context" {
            return self.choose(&json!("random"), &json!({}));
        }
        let samples: Value = serde_json::from_slice(
            &std::fs::read(self.resources.join("collections/temas.json")).map_err(error)?,
        )
        .map_err(error)?;
        let matches = list(&samples)
            .iter()
            .filter(|s| s["mode"] == mode && s["white"].as_bool() == Some(white))
            .collect::<Vec<_>>();
        let sample = matches
            .get(random(matches.len()))
            .ok_or("Coleção temática ausente.")?;
        let record = self
            .library
            .query_row(
                "SELECT id,tags,moves FROM records WHERE digest=?",
                [string(sample, "digest")],
                row,
            )
            .map_err(error)?;
        let mut record = source(record)?;
        record["sample"] = (*sample).clone();
        Ok(record)
    }
    fn mystery_source(&self, white: bool) -> Result<Value> {
        let catalogue: Value=serde_json::from_slice(&std::fs::read(self.resources.join("collections/mystery.json")).map_err(error)?).map_err(error)?;
        if catalogue["schema"]!=1 { return Err("Seleção Mistério incompatível.".into()); }
        let candidates=list(&catalogue["cases"]).iter().filter(|c|c["white"].as_bool()==Some(white)).collect::<Vec<_>>();
        let sample=candidates.get(random(candidates.len())).ok_or("Seleção Mistério ausente para esta cor.")?;
        let mut record=source(self.library.query_row("SELECT id,tags,moves FROM records WHERE digest=?",[string(sample,"digest")],row).map_err(error)?)?;
        let moves=texts(&record["moves"])?;let start=integer(sample,"start_ply",0);let target=integer(sample,"decision_ply",0);
        if start<1 || target<start || target as usize>moves.len() { return Err("Janela Mistério inválida.".into()); }
        let (initial,_)=chess::move_line(chess::INITIAL,&moves[..start as usize-1],false)?;
        let (decision,_)=chess::move_line(chess::INITIAL,&moves[..target as usize-1],false)?;
        // Digest + exact FEN + full legal continuation bind the curated reference.
        if chess::fen(&decision)!=string(sample,"fen") || initial.turn().is_white()!=white || decision.turn().is_white()!=white { return Err("Referência Mistério não corresponde à partida local.".into()); }
        chess::move_line(&chess::fen(&initial),&moves[start as usize-1..],false)?;
        record["initial"]=json!(chess::fen(&initial));record["moves"]=json!(moves[start as usize-1..]);
        let mut evidence=(**sample).clone();evidence["mode"]=json!("mystery");evidence["ply"]=json!(target-start+1);record["sample"]=evidence;
        Ok(record)
    }
    pub fn scan_library(&mut self, seeded: bool) -> Result<()> {
        let mut files = Vec::new();
        for path in db::pgns(&self.root.join("games"))? {
            let relative = path
                .strip_prefix(&self.root)
                .map_err(error)?
                .to_string_lossy()
                .replace('\\', "/");
            files.push((path, relative));
        }
        files.push((
            self.resources.join("collections/real.pgn"),
            "collections/real.pgn".to_owned(),
        ));
        for (path, relative) in files {
            let stamp = stamp_file(&path)?;
            let seen: i64 = self
                .library
                .query_row(
                    "SELECT count(*) FROM files WHERE path=? AND stamp=?",
                    params![relative, stamp],
                    |r| r.get(0),
                )
                .map_err(error)?;
            if seen > 0 {
                continue;
            }
            if !(seeded
                && (relative == "games/classicos.pgn" || relative == "collections/real.pgn"))
            {
                self.import_pgn(pgn_reader(&path)?, |_| {})?;
            }
            self.library
                .execute(
                    "INSERT OR REPLACE INTO files VALUES(?,?)",
                    params![relative, stamp],
                )
                .map_err(error)?;
        }
        Ok(())
    }
    pub fn upload_pgn(&mut self, mut reader: impl Read, notify: impl Fn(Value)) -> Result<Value> {
        let temp = self
            .root
            .join("games/imported")
            .join(format!("{}.part", id()));
        let result = (|| {
            use std::io::Write;
            let mut file = std::fs::File::create(&temp).map_err(error)?;
            let mut hash = Sha256::new();
            let mut buffer = [0; 65536];
            loop {
                let n = reader.read(&mut buffer).map_err(error)?;
                if n == 0 {
                    break;
                }
                hash.update(&buffer[..n]);
                file.write_all(&buffer[..n]).map_err(error)?;
            }
            drop(file);
            let name = format!("{:x}.pgn", hash.finalize());
            let destination = self.root.join("games/imported").join(&name);
            let result = self.import_pgn(pgn_reader(&temp)?, notify)?;
            if !destination.exists() {
                std::fs::rename(&temp, &destination).map_err(error)?;
            }
            let relative = format!("games/imported/{name}");
            self.library
                .execute(
                    "INSERT OR REPLACE INTO files VALUES(?,?)",
                    params![relative, stamp_file(&destination)?],
                )
                .map_err(error)?;
            Ok(result)
        })();
        if temp.exists() {
            let _ = std::fs::remove_file(&temp);
        }
        result
    }
    pub fn import_pgn(&mut self, reader: impl Read, notify: impl Fn(Value)) -> Result<Value> {
        let mut input = Reader::new(reader);
        let tx = self.library.transaction().map_err(error)?;
        let (mut added, mut duplicate, mut ignored) = (0, 0, 0);
        notify(json!({"added":0,"duplicate":0,"ignored":0}));
        while let Some(game) = input.read_game(&mut PgnVisitor).map_err(error)? {
            if (added + duplicate + ignored) % 100 == 0 {
                notify(json!({"added":added,"duplicate":duplicate,"ignored":ignored}));
            }
            if !game.valid || game.moves.is_empty() {
                ignored += 1;
                continue;
            }
            let tags = game.tags;
            let moves = game.moves.join(" ");
            let players = fold(&format!(
                "{}\n{}",
                tags["White"].as_str().unwrap_or("?"),
                tags["Black"].as_str().unwrap_or("?")
            ));
            let date = tags["Date"]
                .as_str()
                .or_else(|| tags["UTCDate"].as_str())
                .unwrap_or("?");
            let year = date.get(..4).and_then(|x| x.parse::<i64>().ok());
            let key = format!(
                "[{}, {}, {}, {}]",
                python_string(tags["White"].as_str().unwrap_or("?")),
                python_string(tags["Black"].as_str().unwrap_or("?")),
                python_string(date),
                python_string(&moves)
            );
            let digest = format!("{:x}", Sha256::digest(key.as_bytes()));
            let n=tx.execute("INSERT OR IGNORE INTO records(digest,players,year,length,tags,moves) VALUES(?,?,?,?,?,?)",params![digest,players,year,(game.moves.len() as i64+1)/2,tags.to_string(),moves]).map_err(error)?;
            if n == 1 {
                added += 1;
            } else {
                duplicate += 1;
            }
        }
        tx.commit().map_err(error)?;
        Ok(json!({"added":added,"duplicate":duplicate,"ignored":ignored}))
    }
}
struct Parsed {
    tags: Value,
    moves: Vec<String>,
    board: Chess,
    valid: bool,
}
struct PgnVisitor;
impl Visitor for PgnVisitor {
    type Tags = Value;
    type Movetext = Parsed;
    type Output = Parsed;
    fn begin_tags(&mut self) -> ControlFlow<Parsed, Value> {
        ControlFlow::Continue(json!({}))
    }
    fn tag(&mut self, t: &mut Value, n: &[u8], v: RawTag<'_>) -> ControlFlow<Parsed> {
        t[String::from_utf8_lossy(n).as_ref()] =
            json!(v.decode_utf8_lossy().chars().take(500).collect::<String>());
        ControlFlow::Continue(())
    }
    fn begin_movetext(&mut self, tags: Value) -> ControlFlow<Parsed, Parsed> {
        let valid = tags["Variant"].as_str().is_none_or(|s| {
            ["standard", "normal", "chess", "classical", "from position"]
                .contains(&s.to_lowercase().as_str())
        }) && tags["FEN"].as_str().is_none_or(|s| s == chess::INITIAL);
        ControlFlow::Continue(Parsed {
            tags,
            moves: vec![],
            board: Chess::default(),
            valid,
        })
    }
    fn san(&mut self, g: &mut Parsed, s: SanPlus) -> ControlFlow<Parsed> {
        if g.valid {
            match s.san.to_move(&g.board) {
                Ok(m) if !g.board.is_game_over() => {
                    g.moves
                        .push(UciMove::from_move(m, g.board.castles().mode()).to_string());
                    g.board.play_unchecked(m);
                }
                _ => g.valid = false,
            }
        }
        ControlFlow::Continue(())
    }
    fn outcome(&mut self, g: &mut Parsed, o: Outcome) -> ControlFlow<Parsed> {
        g.tags["Result"] = json!(o.to_string());
        ControlFlow::Continue(())
    }
    fn end_game(&mut self, g: Parsed) -> Parsed {
        g
    }
}
