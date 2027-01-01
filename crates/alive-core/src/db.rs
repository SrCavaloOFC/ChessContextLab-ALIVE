use super::*;
use rusqlite::{params, OpenFlags, OptionalExtension};
use std::path::Path;

impl Alive {
    fn seed(source: &Path, target: &Path) -> Result<()> {
        if !target.exists() {
            let tmp = target.with_extension("new");
            std::fs::copy(source, &tmp).map_err(error)?;
            std::fs::rename(tmp, target).map_err(error)?;
        }
        Ok(())
    }
    pub fn open(root: &Path, resources: &Path) -> Result<Self> {
        std::fs::create_dir_all(root.join("data")).map_err(error)?;
        std::fs::create_dir_all(root.join("backups")).map_err(error)?;
        std::fs::create_dir_all(root.join("games/imported")).map_err(error)?;
        let lock = std::fs::OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(root.join("profile.lock"))
            .map_err(error)?;
        lock.try_lock()
            .map_err(|_| "Já existe uma instância deste perfil. Use a janela aberta.")?;
        Self::restore_pending(root)?;
        Self::seed(
            &resources.join("games/classicos.pgn"),
            &root.join("games/classicos.pgn"),
        )?;
        let seeded_library = !root.join("data/library.sqlite3").exists();
        Self::seed(
            &resources.join("collections/library.sqlite3"),
            &root.join("data/library.sqlite3"),
        )?;
        Self::seed(
            &resources.join("collections/expanded.sqlite3"),
            &root.join("data/tactics.sqlite3"),
        )?;
        let db_path = root.join("data/training.sqlite3");
        let existed = db_path.exists();
        let db = Connection::open(&db_path).map_err(error)?;
        let version: i64 = db
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(error)?;
        if version > 5 {
            return Err("Dados de edição mais recente.".into());
        }
        if existed && version < 3 {
            let previous = root.join("backups/anterior.sqlite3");
            if !previous.exists() {
                db.backup(rusqlite::MAIN_DB, &previous, None)
                    .map_err(error)?;
            }
        }
        if existed && (version == 3 || version == 4) {
            Self::backup_root(root)?;
        }
        db.busy_timeout(std::time::Duration::from_secs(10))
            .map_err(error)?;
        db.execute_batch(include_str!("schema.sql"))
            .map_err(error)?;
        db.execute_batch("CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY,settings TEXT); CREATE INDEX IF NOT EXISTS session_status ON sessions(finished,stamp);").map_err(error)?;
        mind::initialize(&db, root)?;
        db.execute(
            "ATTACH DATABASE ? AS bank",
            [root.join("data/tactics.sqlite3").to_string_lossy().as_ref()],
        )
        .map_err(error)?;
        if existed && version < 4 {
            db.execute(
                "ATTACH DATABASE ? AS extra",
                [resources
                    .join("collections/expanded.sqlite3")
                    .to_string_lossy()
                    .as_ref()],
            )
            .map_err(error)?;
            db.execute_batch("BEGIN IMMEDIATE; INSERT OR IGNORE INTO bank.puzzles SELECT * FROM extra.puzzles; INSERT OR IGNORE INTO bank.by_theme SELECT t.* FROM extra.by_theme t JOIN extra.puzzles e ON e.id=t.pid JOIN bank.puzzles p ON p.id=t.pid AND p.line=e.line AND p.fen=e.fen AND p.rating=e.rating;COMMIT; DETACH DATABASE extra;").map_err(error)?;
        }
        let library = Connection::open(root.join("data/library.sqlite3")).map_err(error)?;
        library
            .busy_timeout(std::time::Duration::from_secs(10))
            .map_err(error)?;
        let raw: Option<String> = db
            .query_row("SELECT settings FROM config WHERE id=1", [], |r| r.get(0))
            .optional()
            .map_err(error)?;
        let settings = raw
            .and_then(|v| decode(&v).ok())
            .and_then(|v| Self::validate_settings(&v).ok())
            .unwrap_or_else(Self::defaults);
        let app = Self {
            db,
            library,
            root: root.into(),
            resources: resources.into(),
            settings,
            engine: None,
            review_engine: None,
            engine_name: None,
            engine_error: None,
            jobs: Default::default(),
            review_cancel: Default::default(),
            review_selections: Default::default(),
            bot_cancel: Default::default(),
            _lock: lock,
        };
        if existed && version == 5 && flag(&app.prefs()?, "autoBackup") {
            let prefix = format!("Lab-{}", date().replace('-', ""));
            if !app.backups()?.iter().any(|name| name.starts_with(&prefix)) {
                app.backup()?;
            }
        }
        if existed && version < 5 {
            let mut stmt=app.db.prepare("SELECT body FROM sessions WHERE finished=1 AND id NOT IN (SELECT id FROM performance)").map_err(error)?;
            let rows = stmt
                .query_map([], |r| r.get::<_, String>(0))
                .map_err(error)?
                .collect::<rusqlite::Result<Vec<_>>>()
                .map_err(error)?;
            for raw in rows {
                app.metrics(&decode(&raw)?)?;
            }
        }
        let mut app = app;
        app.scan_library(seeded_library)?;
        Ok(app)
    }
    pub fn kv(&self, key: &str) -> Result<Option<Value>> {
        let raw: Option<String> = self
            .db
            .query_row("SELECT payload FROM kv WHERE key=?", [key], |r| r.get(0))
            .optional()
            .map_err(error)?;
        raw.map(|s| decode(&s)).transpose()
    }
    pub fn put(&self, key: &str, value: &Value) -> Result<()> {
        self.db
            .execute(
                "REPLACE INTO kv VALUES(?,?)",
                params![key, value.to_string()],
            )
            .map_err(error)?;
        Ok(())
    }
    pub fn remove(&self, key: &str) -> Result<()> {
        self.db
            .execute("DELETE FROM kv WHERE key=?", [key])
            .map_err(error)?;
        Ok(())
    }
    pub fn prefs(&self) -> Result<Value> {
        let mut prefs=self.kv("prefs")?.unwrap_or_else(|| json!({}));
        crate::audio::normalize(&mut prefs);
        prefs["flow"]=crate::flow::preferences(&prefs["flow"]).unwrap_or_else(|_|json!({"rhythm":"natural","min_ms":1000,"max_ms":2000,"variation":0.5}));
        Ok(prefs)
    }
    pub fn save_prefs(&mut self, d: &Value) -> Result<Value> {
        if !d.is_object() || d.to_string().len() > 20000 {
            return Err("Dados de perfil inválidos.".into());
        }
        crate::aurea::validate_preferences(d)?;
        crate::tables::validate_preferences(d)?;
        let mut prefs = self.prefs()?;
        let mut update = d.clone();
        if !d["flow"].is_null() { update["flow"] = crate::flow::preferences(&d["flow"])?; }
        if d["flowMemoryReset"]==true {update["flowMemorySince"]=json!(iso_stamp());}
        update.as_object_mut().unwrap().remove("flowMemoryReset");
        if !d["name"].is_null() {
            let name = limit_text(&d["name"], 32);
            update["name"] = json!(if name.trim().is_empty() {
                "Jogador"
            } else {
                name.trim()
            });
        }
        if !d["avatar"].is_null() {
            update["avatar"] = json!(integer(d, "avatar", 0).clamp(0, 31));
        }
        if !d["rival5"].is_null() && !(-1..32).contains(&integer(d, "rival5", -2)) {
            return Err("Rival inválido.".into());
        }
        crate::tables::validate_selection(&prefs, &update)?;
        if let Some(path) = d["engine_path"].as_str() {
            if !path.trim().is_empty() {
                let p = Path::new(path);
                if !p.is_absolute()
                    || !p.is_file()
                    || !p.file_name().is_some_and(|n| {
                        n.to_string_lossy().to_lowercase().starts_with("stockfish")
                    })
                    || p.extension().and_then(|s| s.to_str()) != Some("exe")
                {
                    return Err("Indique um caminho local completo para stockfish*.exe.".into());
                }
                let e = Engine::spawn(p)?;
                self.engine_name = Some(e.name.clone());
                self.engine = Some(e);
                self.review_engine = None;
            } else {
                self.engine = None;
                self.engine_name = None;
                self.review_engine = None;
            }
        }
        if let Some(path) = d["syzygy"].as_str() {
            let (path, _) = endtables::locate(path)?;
            update["syzygy"] = json!(path);
        }
        merge(&mut prefs, &update);
        crate::audio::normalize(&mut prefs);
        self.put("prefs", &prefs)?;
        Ok(prefs)
    }
    pub fn configure(&mut self, d: &Value) -> Result<Value> {
        let settings = Self::validate_settings(d)?;
        self.db
            .execute("REPLACE INTO config VALUES(1,?)", [settings.to_string()])
            .map_err(error)?;
        self.settings = settings.clone();
        self.engine = None;
        self.review_engine = None;
        Ok(settings)
    }
    pub fn active_game(&self) -> Result<Option<Value>> {
        let raw: Option<String> = self
            .db
            .query_row(
                "SELECT body FROM sessions WHERE finished=0 ORDER BY rowid DESC LIMIT 1",
                [],
                |r| r.get(0),
            )
            .optional()
            .map_err(error)?;
        raw.map(|s| decode(&s)).transpose()
    }
    pub fn get_game(&self, key: &str) -> Result<Value> {
        let raw: String = self
            .db
            .query_row("SELECT body FROM sessions WHERE id=?", [key], |r| r.get(0))
            .map_err(|_| "Partida não encontrada.")?;
        decode(&raw)
    }
    pub fn history(&self, d: &Value) -> Result<Value> {
        let q = limit_text(&d["q"], 100);
        let mode = string(d, "mode");
        let result = string(d, "result");
        let star = integer(d, "star", 0) == 1;
        let offset = integer(d, "page", 0).max(0) * 20;
        let mut stmt=self.db.prepare("SELECT summary,coalesce(a.star,0) FROM sessions s LEFT JOIN annotations a ON a.game=s.id WHERE s.finished=1 AND (?1='' OR instr(lower(s.summary),lower(?1))>0 OR instr(lower(coalesce(a.note,'')),lower(?1))>0) AND (?2='' OR json_extract(s.summary,'$.mode')=?2) AND (?3='' OR json_extract(s.summary,'$.result')=?3) AND (?4=0 OR a.star=1) ORDER BY s.stamp DESC,s.rowid DESC LIMIT 21 OFFSET ?5").map_err(error)?;
        let rows = stmt
            .query_map(params![q, mode, result, star, offset], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
            })
            .map_err(error)?;
        let mut games = vec![];
        for r in rows {
            let (raw, star) = r.map_err(error)?;
            let mut item = decode(&raw)?;
            item["star"] = json!(star != 0);
            games.push(item);
        }
        let more = games.len() > 20;
        games.truncate(20);
        Ok(json!({"games":games,"more":more}))
    }
    pub fn backups(&self) -> Result<Vec<String>> {
        let mut items = std::fs::read_dir(self.root.join("backups"))
            .map_err(error)?
            .filter_map(|e| e.ok())
            .filter_map(|e| {
                let n = e.file_name().to_string_lossy().into_owned();
                (valid_backup_name(&n)
                    && e.file_type().is_ok_and(|t| t.is_file() && !t.is_symlink()))
                .then_some(n)
            })
            .collect::<Vec<_>>();
        items.sort_by(|a, b| b.cmp(a));
        Ok(items)
    }
    pub fn backup(&self) -> Result<String> {
        Self::backup_root(&self.root)
    }
    fn backup_root(root: &Path) -> Result<String> {
        let now =
            time::OffsetDateTime::now_local().unwrap_or_else(|_| time::OffsetDateTime::now_utc());
        let format = time::macros::format_description!(
            "[year][month][day]-[hour][minute][second]-[subsecond digits:6]"
        );
        let name = format!("Lab-{}.zip", now.format(format).map_err(error)?);
        let dest = root.join("backups").join(&name);
        let temp = root.join("backups").join(format!(".{}", id()));
        std::fs::create_dir_all(&temp).map_err(error)?;
        let result = (|| {
            let file = std::fs::File::create(temp.join(&name)).map_err(error)?;
            let mut z = zip::ZipWriter::new(file);
            for key in ["training", "library", "tactics"] {
                let source = root.join(format!("data/{key}.sqlite3"));
                let copy = temp.join(format!("{key}.sqlite3"));
                let db = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY)
                    .map_err(error)?;
                db.backup(rusqlite::MAIN_DB, &copy, None).map_err(error)?;
                z.start_file(
                    format!("data/{key}.sqlite3"),
                    zip::write::SimpleFileOptions::default()
                        .compression_method(zip::CompressionMethod::Deflated),
                )
                .map_err(error)?;
                std::io::copy(&mut std::fs::File::open(copy).map_err(error)?, &mut z)
                    .map_err(error)?;
            }
            for path in pgns(&root.join("games"))? {
                let rel = path
                    .strip_prefix(root)
                    .map_err(error)?
                    .to_string_lossy()
                    .replace('\\', "/");
                z.start_file(
                    rel,
                    zip::write::SimpleFileOptions::default()
                        .compression_method(zip::CompressionMethod::Deflated),
                )
                .map_err(error)?;
                std::io::copy(&mut std::fs::File::open(path).map_err(error)?, &mut z)
                    .map_err(error)?;
            }
            z.finish().map_err(error)?;
            std::fs::rename(temp.join(&name), &dest).map_err(error)?;
            Ok(name.clone())
        })();
        let _ = std::fs::remove_dir_all(&temp);
        result
    }
    pub fn stage_restore(&self, name: &str) -> Result<()> {
        if !self.backups()?.iter().any(|n| n == name) {
            return Err("Cópia ausente.".into());
        }
        self.no_game()?;
        if self.pending_jobs() > 0
            || mind_local_ai::busy()
            || self
                .db
                .query_row(
                    "SELECT count(*) FROM cups WHERE json_extract(body,'$.running')=1",
                    [],
                    |r| r.get::<_, i64>(0),
                )
                .map_err(error)?
                > 0
        {
            return Err("Encerre a partida e a análise antes de restaurar.".into());
        }
        let mut archive = zip::ZipArchive::new(
            std::fs::File::open(self.root.join("backups").join(name)).map_err(error)?,
        )
        .map_err(error)?;
        validate_archive(&mut archive, true)?;
        let marker = self.root.join("data/restaurar.json");
        let tmp = marker.with_extension("new");
        std::fs::write(&tmp, json!(name).to_string()).map_err(error)?;
        std::fs::rename(tmp, marker).map_err(error)?;
        Ok(())
    }
    fn restore_pending(root: &Path) -> Result<()> {
        let marker = root.join("data/restaurar.json");
        if !marker.exists() {
            return Ok(());
        }
        let name = decode(&std::fs::read_to_string(&marker).map_err(error)?)?
            .as_str()
            .ok_or("Cópia inválida.")?
            .to_owned();
        if !valid_backup_name(&name) {
            return Err("Cópia inválida.".into());
        }
        let mut archive = zip::ZipArchive::new(
            std::fs::File::open(root.join("backups").join(name)).map_err(error)?,
        )
        .map_err(error)?;
        validate_archive(&mut archive, false)?;
        let work = root.join(format!("restore-{}", id()));
        std::fs::create_dir_all(work.join("data")).map_err(error)?;
        for i in 0..archive.len() {
            let mut item = archive.by_index(i).map_err(error)?;
            let target = work.join(item.name());
            std::fs::create_dir_all(target.parent().ok_or("Arquivo inválido")?).map_err(error)?;
            std::io::copy(
                &mut item,
                &mut std::fs::File::create(&target).map_err(error)?,
            )
            .map_err(error)?;
        }
        for (key, table) in [
            ("training", "sessions"),
            ("library", "records"),
            ("tactics", "puzzles"),
        ] {
            let target = work.join(format!("data/{key}.sqlite3"));
            let db = Connection::open_with_flags(&target, OpenFlags::SQLITE_OPEN_READ_ONLY)
                .map_err(error)?;
            let ok: String = db
                .query_row("PRAGMA integrity_check", [], |r| r.get(0))
                .map_err(error)?;
            if ok != "ok" {
                return Err("Banco corrompido na cópia.".into());
            }
            db.prepare(&format!("SELECT 1 FROM {table} LIMIT 1"))
                .map_err(error)?;
            let unsafe_objects: i64 = db
                .query_row(
                    "SELECT count(*) FROM sqlite_schema WHERE type IN ('trigger','view')",
                    [],
                    |r| r.get(0),
                )
                .map_err(error)?;
            if unsafe_objects > 0 {
                return Err("Objetos de banco incompatíveis com esta versão.".into());
            }
            if key == "training" {
                let ver: i64 = db
                    .query_row("PRAGMA user_version", [], |r| r.get(0))
                    .map_err(error)?;
                if !(3..=5).contains(&ver) {
                    return Err("Use uma cópia compatível da versão 3, 4 ou 5.".into());
                }
            }
        }
        if !work.join("games").is_dir() {
            return Err("Biblioteca não encontrada na cópia.".into());
        }
        {
            let db = Connection::open(work.join("data/training.sqlite3")).map_err(error)?;
            let prefs: Option<String> = db
                .query_row("SELECT payload FROM kv WHERE key='prefs'", [], |r| r.get(0))
                .optional()
                .map_err(error)?;
            if let Some(raw) = prefs {
                let mut p = decode(&raw)?;
                if let Some(obj) = p.as_object_mut() {
                    obj.remove("engine_path");
                    obj.remove("syzygy");
                }
                db.execute("UPDATE kv SET payload=? WHERE key='prefs'", [p.to_string()])
                    .map_err(error)?;
            }
        }
        let previous = Self::backup_root(root)?;
        let keep = root
            .join("backups")
            .join(format!("anterior-{}", previous.trim_end_matches(".zip")));
        std::fs::create_dir_all(&keep).map_err(error)?;
        let moved: Result<()> = (|| {
            for key in ["data", "games"] {
                std::fs::rename(root.join(key), keep.join(key)).map_err(error)?;
                std::fs::rename(work.join(key), root.join(key)).map_err(error)?;
            }
            Ok(())
        })();
        if let Err(e) = moved {
            for key in ["data", "games"] {
                if keep.join(key).exists() {
                    if root.join(key).exists() {
                        let _ = std::fs::rename(root.join(key), work.join(key));
                    }
                    let _ = std::fs::rename(keep.join(key), root.join(key));
                }
            }
            return Err(e);
        }
        std::fs::create_dir_all(root.join("games/imported")).map_err(error)?;
        Ok(())
    }
}

fn valid_backup_name(name: &str) -> bool {
    name.strip_prefix("Lab-")
        .and_then(|s| s.strip_suffix(".zip"))
        .is_some_and(|s| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit() || c == b'-'))
}
pub(crate) fn pgns(folder: &Path) -> Result<Vec<PathBuf>> {
    let mut out = vec![];
    for entry in std::fs::read_dir(folder).map_err(error)? {
        let entry = entry.map_err(error)?;
        let typ = entry.file_type().map_err(error)?;
        if typ.is_dir() && !typ.is_symlink() {
            out.extend(pgns(&entry.path())?);
        } else if typ.is_file()
            && entry
                .path()
                .extension()
                .is_some_and(|e| e.to_string_lossy().eq_ignore_ascii_case("pgn"))
        {
            out.push(entry.path());
        }
    }
    Ok(out)
}
fn validate_archive(archive: &mut zip::ZipArchive<std::fs::File>, check_crc: bool) -> Result<()> {
    let required = [
        "data/training.sqlite3",
        "data/library.sqlite3",
        "data/tactics.sqlite3",
    ];
    let mut names = std::collections::HashSet::new();
    let mut size = 0u64;
    if archive.len() > 50000 {
        return Err("Backup maior que o limite de 50 mil arquivos.".into());
    }
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(error)?;
        size = size.saturating_add(entry.size());
        let name = entry.name().to_owned();
        if size > 4 * 1024 * 1024 * 1024
            || entry.encrypted()
            || !entry.is_file()
            || entry.enclosed_name().is_none()
            || !names.insert(name.to_lowercase())
            || name.contains(['\\', ':'])
            || name
                .split('/')
                .any(|s| s.is_empty() || s == "." || s == ".." || s.ends_with([' ', '.']))
            || !(required.contains(&name.as_str())
                || name.starts_with("games/") && name.to_lowercase().ends_with(".pgn"))
        {
            return Err("Arquivo inválido na cópia de segurança.".into());
        }
        if check_crc {
            std::io::copy(&mut entry, &mut std::io::sink()).map_err(error)?;
        }
    }
    if !required.iter().all(|s| names.contains(*s)) {
        return Err("Cópia de segurança incompleta.".into());
    }
    Ok(())
}
