use crate::collections::Record;
use crate::game::{now, Game, Result};
use rusqlite::{params, Connection, OpenFlags, OptionalExtension, MAIN_DB};
use serde_json::Value;
use std::path::{Path, PathBuf};
pub struct Store {
    pub db: Connection,
    pub root: PathBuf,
}
impl Store {
    pub fn open(root: &Path) -> Result<Self> {
        std::fs::create_dir_all(root).map_err(|e| e.to_string())?;
        let db = Connection::open(root.join("chess-rust.sqlite3")).map_err(|e| e.to_string())?;
        let version: i64 = db
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if version > 2 {
            return Err("Banco Rust de versão mais recente; atualização recusada".into());
        }
        db.busy_timeout(std::time::Duration::from_secs(5))
            .map_err(|e| e.to_string())?;
        db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS reviews(game TEXT, ply INTEGER, body TEXT NOT NULL,PRIMARY KEY(game,ply));CREATE TABLE IF NOT EXISTS notes(game TEXT,ply INTEGER,body TEXT NOT NULL,PRIMARY KEY(game,ply));CREATE TABLE IF NOT EXISTS legacy_imports(id TEXT PRIMARY KEY,body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS context_sources(game TEXT PRIMARY KEY REFERENCES games(id), body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS puzzle_attempts(id TEXT PRIMARY KEY,puzzle TEXT NOT NULL,status TEXT NOT NULL,body TEXT NOT NULL);
            CREATE UNIQUE INDEX IF NOT EXISTS active_puzzle ON puzzle_attempts(status) WHERE status='active';
            PRAGMA user_version=2;COMMIT;").map_err(|e|e.to_string())?;
        Ok(Self {
            db,
            root: root.into(),
        })
    }
    pub fn save(&self, g: &Game) -> Result<()> {
        self.db.execute("INSERT INTO games VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,body=excluded.body WHERE excluded.revision>games.revision",params![g.id,g.revision as i64,serde_json::to_string(g).map_err(|e|e.to_string())?]).map_err(|e|e.to_string())?;
        Ok(())
    }
    pub fn get(&self, id: &str) -> Result<Game> {
        let raw: String = self
            .db
            .query_row("SELECT body FROM games WHERE id=?", [id], |r| r.get(0))
            .map_err(|_| "Partida não encontrada")?;
        serde_json::from_str(&raw).map_err(|e| e.to_string())
    }
    pub fn history(&self) -> Result<Vec<Game>> {
        let mut stmt = self
            .db
            .prepare("SELECT body FROM games ORDER BY rowid DESC LIMIT 500")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        let mut out = vec![];
        for r in rows {
            out.push(
                serde_json::from_str(&r.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?,
            )
        }
        Ok(out)
    }
    pub fn active(&self) -> Result<Option<Game>> {
        let raw: Option<String> = self.db.query_row("SELECT body FROM games WHERE json_extract(body,'$.finished')=0 ORDER BY rowid DESC LIMIT 1",[],|r|r.get(0)).optional().map_err(|e| e.to_string())?;
        raw.map(|s| serde_json::from_str(&s).map_err(|e| e.to_string()))
            .transpose()
    }
    pub fn save_context(&self, game: &Game, source: &Record) -> Result<()> {
        let tx = self.db.unchecked_transaction().map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO games VALUES(?,?,?)",
            params![
                game.id,
                game.revision as i64,
                serde_json::to_string(game).map_err(|e| e.to_string())?
            ],
        )
        .map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO context_sources VALUES(?,?)",
            params![
                game.id,
                serde_json::to_string(source).map_err(|e| e.to_string())?
            ],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())
    }
    pub fn context_source(&self, id: &str) -> Result<Option<Record>> {
        let raw: Option<String> = self
            .db
            .query_row("SELECT body FROM context_sources WHERE game=?", [id], |r| {
                r.get(0)
            })
            .optional()
            .map_err(|e| e.to_string())?;
        raw.map(|s| serde_json::from_str(&s).map_err(|e| e.to_string()))
            .transpose()
    }
    pub fn rewind(&self, game: &Game) -> Result<()> {
        let tx = self.db.unchecked_transaction().map_err(|e| e.to_string())?;
        let updated = tx
            .execute(
                "UPDATE games SET revision=?,body=? WHERE id=? AND revision<?",
                params![
                    game.revision as i64,
                    serde_json::to_string(game).map_err(|e| e.to_string())?,
                    game.id,
                    game.revision as i64
                ],
            )
            .map_err(|e| e.to_string())?;
        if updated != 1 {
            return Err("A partida mudou".into());
        }
        tx.execute(
            "DELETE FROM notes WHERE game=? AND ply>?",
            params![game.id, game.moves.len() as i64],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())
    }
    pub fn review_save(&self, id: &str, ply: usize, e: &Value) -> Result<()> {
        self.db
            .execute(
                "INSERT OR REPLACE INTO reviews VALUES(?,?,?)",
                params![
                    id,
                    ply as i64,
                    serde_json::to_string(e).map_err(|e| e.to_string())?
                ],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    pub fn reviews(&self, id: &str) -> Result<Vec<Value>> {
        let mut stmt = self
            .db
            .prepare("SELECT body FROM reviews WHERE game=? ORDER BY ply")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([id], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        let mut out = vec![];
        for r in rows {
            out.push(
                serde_json::from_str(&r.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?,
            )
        }
        Ok(out)
    }
    pub fn note(&self, id: &str, ply: usize, text: &str) -> Result<()> {
        let g = self.get(id)?;
        if ply > g.moves.len() || text.len() > 4000 {
            return Err("Anotação inválida".into());
        }
        self.db
            .execute(
                "INSERT OR REPLACE INTO notes VALUES(?,?,?)",
                params![id, ply as i64, text],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    pub fn notes(&self, id: &str) -> Result<Vec<Value>> {
        let mut stmt = self
            .db
            .prepare("SELECT ply,body FROM notes WHERE game=?")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([id], |r| {
                Ok(serde_json::json!({"ply":r.get::<_,i64>(0)?,"text":r.get::<_,String>(1)?}))
            })
            .map_err(|e| e.to_string())?;
        rows.map(|r| r.map_err(|e| e.to_string())).collect()
    }
    pub fn backup(&self) -> Result<PathBuf> {
        let dir = self.root.join("backups");
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let p = dir.join(format!("Rust-{}-{}.sqlite3", now(), uuid::Uuid::new_v4()));
        self.db
            .backup(MAIN_DB, &p, None)
            .map_err(|e| e.to_string())?;
        Ok(p)
    }
    pub fn import_legacy(&mut self, source: &Path) -> Result<usize> {
        if self.active()?.is_some() {
            return Err("Encerre a partida antes de importar".into());
        }
        self.backup()?;
        let old = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| format!("Feche a edição antiga e tente novamente: {e}"))?;
        let integrity: String = old
            .query_row("PRAGMA quick_check", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if integrity != "ok" {
            return Err("Banco de origem não passou na integridade".into());
        }
        let ver: u32 = old
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if ver != 5 {
            return Err("Importação disponível para o esquema legado 5".into());
        }
        let copy = self
            .root
            .join(format!("legacy-original-{}.sqlite3", uuid::Uuid::new_v4()));
        old.backup(MAIN_DB, &copy, None)
            .map_err(|e| e.to_string())?;
        let mut stmt = old
            .prepare("SELECT id,body FROM sessions WHERE finished=1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        let mut converted = vec![];
        for row in rows {
            let (id, raw) = row.map_err(|e| e.to_string())?;
            let v: Value = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
            let mut g = Game::new(
                "local",
                "white",
                0,
                v["source"]["initial"].as_str(),
                v["chess960"].as_bool().unwrap_or(false),
            )?;
            if id.len() > 100
                || !id
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
            {
                return Err("Identificador legado inválido".into());
            }
            g.id = format!("legacy-{id}");
            for record in v["history"].as_array().ok_or("Histórico legado inválido")? {
                g.push(record["uci"].as_str().ok_or("Lance legado sem UCI")?)?
            }
            g.mode = v["mode"].as_str().unwrap_or("legacy").into();
            g.white = v["source"]["tags"]["White"]
                .as_str()
                .unwrap_or("Brancas")
                .into();
            g.black = v["source"]["tags"]["Black"]
                .as_str()
                .unwrap_or("Negras")
                .into();
            g.side = if v["side"].as_bool().unwrap_or(true) {
                "white"
            } else {
                "black"
            }
            .into();
            g.result = v["result"].as_str().unwrap_or("*").into();
            g.finished = true;
            converted.push((g, raw))
        }
        let tx = self.db.transaction().map_err(|e| e.to_string())?;
        let mut count = 0;
        for (g, raw) in converted {
            count += tx
                .execute(
                    "INSERT OR IGNORE INTO games VALUES(?,?,?)",
                    params![
                        g.id,
                        g.revision as i64,
                        serde_json::to_string(&g).map_err(|e| e.to_string())?
                    ],
                )
                .map_err(|e| e.to_string())?;
            tx.execute(
                "INSERT OR IGNORE INTO legacy_imports VALUES(?,?)",
                params![g.id, raw],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(count)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn persistence_and_backup() {
        let temp = tempfile::tempdir().unwrap();
        let mut g = Game::new("local", "white", 0, None, false).unwrap();
        g.push("e4").unwrap();
        {
            let s = Store::open(temp.path()).unwrap();
            s.save(&g).unwrap();
            s.note(&g.id, 1, "Nota real").unwrap();
            assert!(s.backup().unwrap().is_file())
        }
        let s = Store::open(temp.path()).unwrap();
        assert_eq!(s.get(&g.id).unwrap().moves, g.moves);
        assert_eq!(s.notes(&g.id).unwrap()[0]["text"], "Nota real")
    }
    #[test]
    fn invalid_db_does_not_get_replaced() {
        let t = tempfile::tempdir().unwrap();
        std::fs::write(t.path().join("chess-rust.sqlite3"), b"not sqlite").unwrap();
        assert!(Store::open(t.path()).is_err());
        assert_eq!(
            std::fs::read(t.path().join("chess-rust.sqlite3")).unwrap(),
            b"not sqlite"
        )
    }
}
