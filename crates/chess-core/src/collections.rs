use crate::game::{Game, Result};
use rusqlite::{params, Connection, OpenFlags, Row};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

#[derive(Clone, Serialize, Deserialize)]
pub struct Record {
    pub id: i64,
    pub year: Option<i64>,
    pub length: i64,
    pub tags: Value,
    pub moves: Vec<String>,
    #[serde(default)]
    pub cutoff: Option<usize>,
    #[serde(default)]
    pub sample: Option<Value>,
}

impl Record {
    pub fn summary(&self) -> Value {
        json!({"id": self.id, "year": self.year, "length": self.length, "tags": self.tags})
    }

    pub fn into_game(self) -> Result<Game> {
        let mut game = Game::new("local", "white", 20, None, false)?;
        game.mode = "library".into();
        game.white = self.tags["White"].as_str().unwrap_or("Brancas").into();
        game.black = self.tags["Black"].as_str().unwrap_or("Negras").into();
        for uci in self.moves {
            game.push(&uci)?;
        }
        if !game.finished {
            game.result = self.tags["Result"].as_str().unwrap_or("*").into();
        }
        game.finished = true;
        Ok(game)
    }
}

#[derive(Clone)]
pub struct Collections {
    pub root: PathBuf,
}

impl Collections {
    pub fn new(root: &Path) -> Self {
        Self { root: root.into() }
    }

    fn open(&self, name: &str) -> Result<Connection> {
        Connection::open_with_flags(self.root.join(name), OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|e| format!("Coleção local indisponível ({name}): {e}"))
    }

    fn record(row: &Row<'_>) -> rusqlite::Result<Record> {
        let tags: String = row.get(3)?;
        let moves: String = row.get(4)?;
        Ok(Record {
            id: row.get(0)?,
            year: row.get(1)?,
            length: row.get(2)?,
            tags: serde_json::from_str(&tags).map_err(|e| {
                rusqlite::Error::FromSqlConversionFailure(
                    3,
                    rusqlite::types::Type::Text,
                    Box::new(e),
                )
            })?,
            moves: moves.split_whitespace().map(str::to_owned).collect(),
            cutoff: None,
            sample: None,
        })
    }

    pub fn search(&self, filters: &Value) -> Result<Value> {
        let db = self.open("library.sqlite3")?;
        let text = |key: &str| {
            filters[key]
                .as_str()
                .unwrap_or("")
                .trim()
                .chars()
                .take(120)
                .collect::<String>()
        };
        let player = text("player");
        let opening = text("opening");
        let event = text("event");
        let result = text("result");
        let year = filters["year"].as_i64().unwrap_or(0);
        let classics = filters["classics"].as_bool().unwrap_or(false);
        let page = filters["page"].as_u64().unwrap_or(0).min(1000);
        let where_sql = "WHERE (?1='' OR instr(lower(players),lower(?1))>0)
            AND (?2='' OR instr(lower(coalesce(json_extract(tags,'$.Opening'),'')),lower(?2))>0)
            AND (?3='' OR instr(lower(coalesce(json_extract(tags,'$.Event'),'')),lower(?3))>0)
            AND (?4='' OR json_extract(tags,'$.Result')=?4)
            AND (?5=0 OR year=?5) AND (?6=0 OR year<2000)";
        let filters = params![player, opening, event, result, year, classics];
        let total: i64 = db
            .query_row(
                &format!("SELECT count(*) FROM records {where_sql}"),
                filters,
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        let mut stmt = db.prepare(&format!("SELECT id,year,length,tags,moves FROM records {where_sql} ORDER BY id LIMIT 20 OFFSET ?7")).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(
                params![
                    player,
                    opening,
                    event,
                    result,
                    year,
                    classics,
                    page as i64 * 20
                ],
                Self::record,
            )
            .map_err(|e| e.to_string())?;
        let items = rows
            .map(|r| r.map(|record| record.summary()).map_err(|e| e.to_string()))
            .collect::<Result<Vec<_>>>()?;
        Ok(json!({"items":items,"total":total,"page":page}))
    }

    pub fn get(&self, id: Option<i64>) -> Result<Record> {
        let db = self.open("library.sqlite3")?;
        let columns = "SELECT id,year,length,tags,moves FROM records";
        match id {
            Some(id) => db.query_row(&format!("{columns} WHERE id=?"), [id], Self::record),
            None => db.query_row(
                &format!("{columns} ORDER BY random() LIMIT 1"),
                [],
                Self::record,
            ),
        }
        .map_err(|e| format!("Partida da biblioteca indisponível: {e}"))
    }

    pub fn context(&self, mode: &str, side: &str, id: Option<i64>) -> Result<Record> {
        let db = self.open("library.sqlite3")?;
        let columns = "SELECT id,year,length,tags,moves FROM records";
        let random = uuid::Uuid::new_v4().into_bytes()[0] as usize;
        let mode = if mode == "mystery" {
            ["context", "defense", "turnaround", "chaos"][random % 4]
        } else {
            mode
        };
        match mode {
            "context" => self.get(id),
            "reaction" => {
                let mut record = self.get(id)?;
                record.cutoff = Some(1 + random % 5);
                Ok(record)
            }
            "tactical" => self.get(Some(if side == "white" {
                [1, 2, 4][random % 3]
            } else {
                3
            })),
            "defense" | "turnaround" | "chaos" => {
                let text = std::fs::read_to_string(self.root.join("temas.json"))
                    .map_err(|e| e.to_string())?;
                let samples: Vec<Value> = serde_json::from_str(&text).map_err(|e| e.to_string())?;
                let matches = samples
                    .into_iter()
                    .filter(|s| s["mode"] == mode && s["white"].as_bool() == Some(side == "white"))
                    .collect::<Vec<_>>();
                let sample = matches
                    .get(random % matches.len().max(1))
                    .ok_or("Coleção temática indisponível")?;
                let digest = sample["digest"].as_str().ok_or("Tema inválido")?;
                let mut game = db
                    .query_row(&format!("{columns} WHERE digest=?"), [digest], Self::record)
                    .map_err(|e| e.to_string())?;
                game.sample = Some(sample.clone());
                Ok(game)
            }
            _ => Err("Modo Context inválido".into()),
        }
    }

    pub(crate) fn puzzle_db(&self) -> Result<Connection> {
        self.open("expanded.sqlite3")
    }
}
