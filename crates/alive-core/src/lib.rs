mod arena;
mod audio;
mod aurea;
mod chess;
mod db;
mod desktop_updates;
mod endtables;
mod experience;
mod game;
mod library;
mod mind;
mod mind_context;
mod mind_classification;
mod mind_coaches;
mod mind_local_ai;
mod mind_semantic;
mod mind_patterns;
mod mind_strategy;
mod mind_pedagogy;
mod mind_learning;
mod mind_endgames;
mod mind_curriculum;
mod mind_openings;
mod mind_special;
mod mind_super;
mod mind_visual;
mod mind_focus;
mod mind_education;
mod native_speech;
mod mind_voice;
mod mind_report;
mod mind_hints;
mod flow;
mod tables;
#[cfg(test)]
mod mind_tests;
mod review;
mod server;
mod stats;
mod tactics;
mod training_feedback;
mod tools;

use ccl_core::engine::Engine;
use rusqlite::Connection;
use serde_json::{json, Value};
pub use server::{serve, server_test, AliveServer};
pub use desktop_updates::DesktopUpdates;
use std::time::{SystemTime, UNIX_EPOCH};
use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
};
pub use tools::run_cli;

type Result<T> = std::result::Result<T, String>;
fn error(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn stamp() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs_f64()
}
fn date() -> String {
    time::OffsetDateTime::now_local()
        .unwrap_or_else(|_| time::OffsetDateTime::now_utc())
        .date()
        .to_string()
}
fn iso_stamp() -> String {
    time::OffsetDateTime::now_local()
        .unwrap_or_else(|_| time::OffsetDateTime::now_utc())
        .format(&time::format_description::well_known::Rfc3339)
        .unwrap_or_default()
}
fn id() -> String {
    uuid::Uuid::new_v4().simple().to_string()
}
fn random(n: usize) -> usize {
    if let Some(value) = CALIBRATION_RANDOM.with(|state| {
        let mut x = state.get()?;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        state.set(Some(x));
        Some(x)
    }) {
        return value as usize % n.max(1);
    }
    let bytes = uuid::Uuid::new_v4().into_bytes();
    (u64::from_le_bytes(bytes[..8].try_into().unwrap()) as usize) % n.max(1)
}
thread_local! {static CALIBRATION_RANDOM:std::cell::Cell<Option<u64>>=const{std::cell::Cell::new(None)};}
fn string<'a>(v: &'a Value, key: &str) -> &'a str {
    v[key].as_str().unwrap_or("")
}
fn integer(v: &Value, key: &str, default: i64) -> i64 {
    v[key]
        .as_i64()
        .or_else(|| v[key].as_str()?.parse().ok())
        .unwrap_or(default)
}
fn flag(v: &Value, key: &str) -> bool {
    v[key].as_bool().unwrap_or(false)
}
fn list(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}
fn texts(v: &Value) -> Result<Vec<String>> {
    v.as_array()
        .ok_or("Lista inválida")?
        .iter()
        .map(|v| {
            v.as_str()
                .map(str::to_owned)
                .ok_or_else(|| "Lance inválido".into())
        })
        .collect()
}
fn decode(raw: &str) -> Result<Value> {
    serde_json::from_str(raw).map_err(error)
}
fn catalog() -> &'static Value {
    static CATALOG: std::sync::OnceLock<Value> = std::sync::OnceLock::new();
    CATALOG.get_or_init(|| serde_json::from_str(include_str!("catalog.json")).unwrap())
}
fn merge(target: &mut Value, source: &Value) {
    if let (Some(t), Some(s)) = (target.as_object_mut(), source.as_object()) {
        t.extend(s.clone());
    }
}
fn limit_text(v: &Value, n: usize) -> String {
    v.as_str().unwrap_or("").chars().take(n).collect()
}

struct Alive {
    db: Connection,
    library: Connection,
    root: PathBuf,
    resources: PathBuf,
    settings: Value,
    engine: Option<Engine>,
    review_engine: Option<Engine>,
    engine_name: Option<String>,
    engine_error: Option<String>,
    jobs: std::collections::HashMap<String, Value>,
    review_cancel: std::collections::HashMap<String, Arc<std::sync::atomic::AtomicBool>>,
    review_selections: std::collections::HashMap<String, (i64, f64)>,
    bot_cancel: std::collections::HashMap<String, Arc<std::sync::atomic::AtomicBool>>,
    _lock: std::fs::File,
}
type State = Arc<Mutex<Alive>>;

impl Alive {
    fn pending_jobs(&self) -> usize {
        self.jobs.values().filter(|j| j["status"] != "done").count()
    }
    fn engine(&mut self, review: bool) -> Result<&mut Engine> {
        if self.engine_name.is_none() {
            self.probe()?;
        }
        let prefs = self.prefs()?;
        let path = if string(&prefs, "engine_path").is_empty() {
            self.resources
                .join("engine/stockfish/stockfish-windows-x86-64.exe")
        } else {
            PathBuf::from(string(&prefs, "engine_path"))
        };
        let slot = if review {
            &mut self.review_engine
        } else {
            &mut self.engine
        };
        if slot.as_mut().is_some_and(|e| !e.alive()) {
            *slot = None;
        }
        if slot.is_none() {
            *slot = Some(Engine::spawn(&path)?);
        }
        Ok(slot.as_mut().unwrap())
    }
    fn probe(&mut self) -> Result<()> {
        let prefs = self.prefs()?;
        let path = if string(&prefs, "engine_path").is_empty() {
            self.resources
                .join("engine/stockfish/stockfish-windows-x86-64.exe")
        } else {
            PathBuf::from(string(&prefs, "engine_path"))
        };
        match Engine::spawn(&path) {
            Ok(e) => {
                self.engine_name = Some(e.name.clone());
                self.engine_error = None;
                self.engine = Some(e);
                Ok(())
            }
            Err(e) => {
                self.engine_name = None;
                self.engine_error = Some(e.clone());
                Err(e)
            }
        }
    }
    fn no_game(&self) -> Result<()> {
        if self.active_game()?.is_some() {
            Err("Retome a partida. A assistência só é liberada após o encerramento.".into())
        } else {
            Ok(())
        }
    }
    fn limits() -> Value {
        json!({"threads":[1,std::thread::available_parallelism().map(|n|n.get()).unwrap_or(1).min(32)],"hash":[16,4096],"depth":[6,32],"skill":[0,20],"multipv":[1,5],"search_ms":[80,30000],"bot_offset":[-2,2]})
    }
    fn defaults() -> Value {
        json!({"threads":ccl_core::budget::limits().cpu_threads.min(2),"hash":ccl_core::budget::limits().hash_per_engine_mb.min(128),"depth":14,"skill":10,"multipv":2,"search_ms":1200,"bot_offset":0})
    }
    fn validate_settings(input: &Value) -> Result<Value> {
        let limits = Self::limits();
        let mut out = Self::defaults();
        let map = input.as_object().ok_or("Configuração incompleta.")?;
        if !["skill", "depth", "threads", "hash"]
            .iter()
            .all(|k| map.contains_key(*k))
        {
            return Err("Configuração incompleta.".into());
        }
        for (key, value) in map {
            let range = limits[key].as_array().ok_or("Configuração desconhecida.")?;
            let lo = range[0].as_i64().unwrap();
            let hi = range[1].as_i64().unwrap();
            let n = value
                .as_i64()
                .filter(|n| *n >= lo && *n <= hi)
                .ok_or_else(|| format!("{key} deve estar entre {lo} e {hi}."))?;
            out[key] = json!(n);
        }
        Ok(out)
    }
}
