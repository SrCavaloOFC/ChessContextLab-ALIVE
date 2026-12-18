use crate::{
    collections::Collections,
    game::{now, Game, Result},
    store::Store,
};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use shakmaty::{san::SanPlus, uci::UciMove, Position};

struct Puzzle {
    id: String,
    fen: String,
    line: Vec<String>,
    rating: i64,
    themes: String,
    url: String,
}

#[derive(Serialize, Deserialize)]
struct Attempt {
    id: String,
    puzzle: String,
    game: Game,
    errors: u32,
    hints: u32,
    revision: u64,
    status: String,
    started: u64,
}

fn get(collections: &Collections, id: &str) -> Result<Puzzle> {
    collections
        .puzzle_db()?
        .query_row(
            "SELECT id,fen,line,rating,themes,url FROM puzzles WHERE id=?",
            [id],
            |r| {
                let line: String = r.get(2)?;
                Ok(Puzzle {
                    id: r.get(0)?,
                    fen: r.get(1)?,
                    line: line.split_whitespace().map(str::to_owned).collect(),
                    rating: r.get(3)?,
                    themes: r.get(4)?,
                    url: r.get(5)?,
                })
            },
        )
        .map_err(|e| format!("Problema indisponível: {e}"))
}

impl Attempt {
    fn view(&self, puzzle: &Puzzle, feedback: &str, hint: Option<&str>) -> Result<Value> {
        let done = self.status != "active";
        let mut view = self.game.view()?;
        if done {
            view.legal.clear();
        }
        Ok(
            json!({"id":self.id,"puzzle":puzzle.id,"rating":puzzle.rating,
            "themes":puzzle.themes.split_whitespace().collect::<Vec<_>>(),"game":view,
            "errors":self.errors,"hints":self.hints,"revision":self.revision,
            "status":self.status,"feedback":feedback,"hint":hint,
            "source":if done { puzzle.url.as_str() } else { "" }}),
        )
    }

    fn save(&self, store: &Store) -> Result<()> {
        let body = serde_json::to_string(self).map_err(|e| e.to_string())?;
        store.db.execute("INSERT INTO puzzle_attempts(id,puzzle,status,body) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,body=excluded.body", params![self.id,self.puzzle,self.status,body]).map_err(|e| e.to_string())?;
        Ok(())
    }

    fn load(store: &Store, id: &str) -> Result<Self> {
        let body: String = store
            .db
            .query_row("SELECT body FROM puzzle_attempts WHERE id=?", [id], |r| {
                r.get(0)
            })
            .map_err(|_| "Tentativa não encontrada")?;
        serde_json::from_str(&body).map_err(|e| e.to_string())
    }
}

pub fn catalog(collections: &Collections, store: &Store) -> Result<Value> {
    let db = collections.puzzle_db()?;
    let total: i64 = db
        .query_row("SELECT count(*) FROM puzzles", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT DISTINCT theme FROM by_theme ORDER BY theme")
        .map_err(|e| e.to_string())?;
    let themes = stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(|e| e.to_string())?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| e.to_string())?;
    let (solved, abandoned): (i64, i64) = store.db.query_row("SELECT count(CASE WHEN status='solved' THEN 1 END),count(CASE WHEN status='abandoned' THEN 1 END) FROM puzzle_attempts", [], |r| Ok((r.get(0)?,r.get(1)?))).map_err(|e| e.to_string())?;
    let active: Option<String> = store
        .db
        .query_row(
            "SELECT id FROM puzzle_attempts WHERE status='active' ORDER BY rowid DESC LIMIT 1",
            [],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    Ok(json!({"total":total,"themes":themes,"solved":solved,"abandoned":abandoned,"active":active}))
}

pub fn start(collections: &Collections, store: &Store, options: &Value) -> Result<Value> {
    if let Some(id) = catalog(collections, store)?["active"].as_str() {
        return state(collections, store, id);
    }
    let db = collections.puzzle_db()?;
    let (lo, hi) = match options["band"].as_str().unwrap_or("any") {
        "easy" => (0, 1199),
        "medium" => (1200, 1799),
        "hard" => (1800, 5000),
        "any" => (0, 5000),
        _ => return Err("Dificuldade inválida".into()),
    };
    let theme = options["theme"].as_str().unwrap_or("");
    // Puzzles already contain the preparatory move in their initial FEN.
    let id: String = if theme.is_empty() {
        db.query_row("SELECT id FROM puzzles WHERE rating BETWEEN ?1 AND ?2 ORDER BY random() LIMIT 1",params![lo,hi],|r| r.get(0))
    } else {
        db.query_row("SELECT pid FROM by_theme WHERE theme=?1 AND rating BETWEEN ?2 AND ?3 ORDER BY random() LIMIT 1",params![theme,lo,hi],|r| r.get(0))
    }.map_err(|_| "Nenhum problema para os filtros escolhidos")?;
    let puzzle = get(collections, &id)?;
    if puzzle.line.is_empty() || puzzle.line.len() % 2 == 0 {
        return Err("Linha da coleção inválida".into());
    }
    let mut game = Game::new("local", "white", 20, Some(&puzzle.fen), false)?;
    game.side = game.view()?.turn;
    let mut validated = game.clone();
    for uci in &puzzle.line {
        validated.push(uci)?;
    }
    let attempt = Attempt {
        id: uuid::Uuid::new_v4().to_string(),
        puzzle: id,
        game,
        errors: 0,
        hints: 0,
        revision: 0,
        status: "active".into(),
        started: now(),
    };
    attempt.save(store)?;
    attempt.view(&puzzle, "Encontre o lance da sequência tática.", None)
}

pub fn state(collections: &Collections, store: &Store, id: &str) -> Result<Value> {
    let attempt = Attempt::load(store, id)?;
    let puzzle = get(collections, &attempt.puzzle)?;
    attempt.view(&puzzle, "", None)
}

pub fn action(
    collections: &Collections,
    store: &Store,
    command: &str,
    data: &Value,
) -> Result<Value> {
    let id = data["id"].as_str().ok_or("Tentativa ausente")?;
    let mut attempt = Attempt::load(store, id)?;
    if attempt.status != "active" {
        return Err("Tentativa encerrada".into());
    }
    if data["revision"].as_u64() != Some(attempt.revision) {
        return Err("Tentativa mudou. Retome o exercício.".into());
    }
    let puzzle = get(collections, &attempt.puzzle)?;
    let ply = attempt.game.moves.len();
    let expected = puzzle.line.get(ply).ok_or("Sequência completa")?;
    let (feedback, hint) = match command {
        "puzzle_hint" => {
            attempt.hints += 1;
            ("Observe a peça destacada.", Some(&expected[..2]))
        }
        "puzzle_abandon" => {
            attempt.status = "abandoned".into();
            ("Tentativa encerrada.", None)
        }
        "puzzle_move" => {
            let text = data["uci"].as_str().ok_or("Lance ausente")?;
            let position = attempt.game.position(ply)?;
            let played = if let Ok(uci) = text.parse::<UciMove>() {
                uci.to_move(&position).map_err(|e| e.to_string())?
            } else {
                text.parse::<SanPlus>()
                    .map_err(|e| e.to_string())?
                    .san
                    .to_move(&position)
                    .map_err(|e| e.to_string())?
            };
            let uci = UciMove::from_move(played, position.castles().mode()).to_string();
            let mut game = attempt.game.clone();
            game.push(&uci)?;
            let alternate_mate =
                game.position(ply + 1)?.is_checkmate() && ply + 1 == puzzle.line.len();
            if &uci != expected && !alternate_mate {
                attempt.errors += 1;
                (
                    "Esse lance não pertence à sequência da coleção. Tente outra opção.",
                    None,
                )
            } else {
                if let Some(reply) = puzzle.line.get(ply + 1) {
                    game.push(reply)?;
                }
                attempt.game = game;
                if attempt.game.moves.len() == puzzle.line.len() {
                    attempt.status = "solved".into();
                    ("Problema resolvido!", None)
                } else {
                    ("Correto. Encontre a próxima jogada.", None)
                }
            }
        }
        _ => return Err("Ação de problema inválida".into()),
    };
    attempt.revision += 1;
    attempt.save(store)?;
    attempt.view(&puzzle, feedback, hint)
}
