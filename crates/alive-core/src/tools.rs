use super::*;
use rusqlite::OpenFlags;
use shakmaty::{Chess, Position};
use std::{io::Write, path::Path};

pub fn run_cli(args: &[String]) -> Result<()> {
    let command = args.get(1).map(String::as_str).unwrap_or("help");
    let arg = |name: &str| {
        args.iter()
            .position(|v| v == name)
            .and_then(|i| args.get(i + 1))
            .map(String::as_str)
    };
    match command {
        "migrate" => {
            let source = PathBuf::from(
                arg("--source").ok_or("Indique --source com a pasta da instalação fechada.")?,
            );
            let dest = arg("--data-dir")
                .map(PathBuf::from)
                .or_else(|| {
                    std::env::var_os("LOCALAPPDATA")
                        .map(|p| PathBuf::from(p).join("lab.chesscontext.alive"))
                })
                .ok_or("Indique --data-dir")?;
            let version = arg("--version")
                .unwrap_or("5")
                .parse::<i64>()
                .map_err(error)?;
            copy_profile(&source, &dest, version)?;
            println!("Perfil copiado. Abra Chess Context Lab ALIVE para atualizar os bancos.");
            Ok(())
        }
        "calibrate" => {
            let pairs = arg("--pairs")
                .unwrap_or("4")
                .parse::<usize>()
                .map_err(error)?;
            let ms = arg("--ms")
                .unwrap_or("1400")
                .parse::<u64>()
                .map_err(error)?;
            let plies = arg("--plies")
                .unwrap_or("300")
                .parse::<usize>()
                .map_err(error)?;
            let output = PathBuf::from(arg("--out").unwrap_or("calibracao.json"));
            let bots = arg("--bots")
                .map(str::to_owned)
                .unwrap_or_else(|| (0..31).map(|i| i.to_string()).collect::<Vec<_>>().join(","))
                .split(',')
                .map(|i| i.parse::<usize>().map_err(error))
                .collect::<Result<Vec<_>>>()?;
            let engine = arg("--engine")
                .map(PathBuf::from)
                .unwrap_or_else(default_engine);
            calibrate(&engine, &output, &bots, pairs, ms, plies)
        }
        _ => {
            println!("Chess Context Lab ALIVE — ferramentas\nmigrate --source PASTA --version 2|3|4|5 [--data-dir PASTA]\ncalibrate [--bots 0,1] [--pairs 4] [--ms 1400] [--plies 300] [--out calibracao.json] [--engine CAMINHO]");
            Ok(())
        }
    }
}
fn default_engine() -> PathBuf {
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    let parent = exe.parent().unwrap_or(Path::new("."));
    let relative = Path::new("engine/stockfish/stockfish-windows-x86-64.exe");
    let candidate = parent.join("resources").join(relative);
    if candidate.is_file() {
        candidate
    } else {
        parent.parent().unwrap_or(parent).join(relative)
    }
}
fn copy_profile(source: &Path, dest: &Path, version: i64) -> Result<()> {
    if !(2..=5).contains(&version) {
        return Err("Versão de origem inválida.".into());
    }
    let source = source.canonicalize().map_err(error)?;
    std::fs::create_dir_all(dest).map_err(error)?;
    let dest = dest.canonicalize().map_err(error)?;
    if source.starts_with(&dest) || dest.starts_with(&source) {
        return Err("Use pastas independentes para as versões antiga e nova.".into());
    }
    let lock = std::fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(dest.join("profile.lock"))
        .map_err(error)?;
    lock.try_lock()
        .map_err(|_| "Feche o aplicativo antes de migrar.")?;
    if dest.join("data").is_dir()
        && std::fs::read_dir(dest.join("data"))
            .map_err(error)?
            .next()
            .is_some()
    {
        return Err("Esta instalação já tem dados. Use um perfil novo para migrar.".into());
    }
    if dest.join("games/imported").is_dir()
        && std::fs::read_dir(dest.join("games/imported"))
            .map_err(error)?
            .next()
            .is_some()
    {
        return Err("Há partidas na pasta de destino. Use um perfil novo.").map_err(error);
    }
    if source.join("data/restaurar.json").exists() {
        return Err("Finalize a restauração na versão anterior antes de copiar.".into());
    }
    let work = dest.join(format!("migration-{}", id()));
    std::fs::create_dir_all(work.join("data")).map_err(error)?;
    std::fs::create_dir_all(work.join("imported")).map_err(error)?;
    for (key, table) in [
        ("training", "sessions"),
        ("library", "records"),
        ("tactics", "puzzles"),
    ] {
        let filename = format!("{key}.sqlite3");
        let old = source.join("data").join(&filename);
        if version == 2 && key != "training" && !old.exists() {
            continue;
        }
        if !old.is_file() || old.is_symlink() {
            return Err(format!("Banco ausente ou inválido: {filename}"));
        }
        let db =
            Connection::open_with_flags(&old, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(error)?;
        if key == "training" {
            let ver: i64 = db
                .query_row("PRAGMA user_version", [], |r| r.get(0))
                .map_err(error)?;
            if version == 2 && ver >= 3 || version > 2 && ver != version {
                return Err(format!("Este assistente recebe apenas a base {version}.0."));
            }
        }
        let copy = work.join("data").join(&filename);
        db.backup(rusqlite::MAIN_DB, &copy, None).map_err(error)?;
        let db = Connection::open(&copy).map_err(error)?;
        let ok: String = db
            .query_row("PRAGMA integrity_check", [], |r| r.get(0))
            .map_err(error)?;
        if ok != "ok" {
            return Err("Falha de integridade.".into());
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
            return Err("Objetos de banco incompatíveis.".into());
        }
        if key == "training" && version >= 3 {
            use rusqlite::OptionalExtension;
            let raw: Option<String> = db
                .query_row("SELECT payload FROM kv WHERE key='prefs'", [], |r| r.get(0))
                .optional()
                .map_err(error)?;
            if let Some(raw) = raw {
                let mut prefs = decode(&raw)?;
                if let Some(p) = prefs.as_object_mut() {
                    p.remove("engine_path");
                    p.remove("syzygy");
                }
                db.execute(
                    "UPDATE kv SET payload=? WHERE key='prefs'",
                    [prefs.to_string()],
                )
                .map_err(error)?;
            }
        }
    }
    if source.join("games").is_dir() {
        for file in db::pgns(&source.join("games"))? {
            let mut name = file
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .to_string();
            if file.parent() == Some(source.join("games").as_path()) {
                name = format!("v{version}-{name}");
            }
            while work.join("imported").join(&name).exists() {
                name = format!("copia-{name}");
            }
            std::fs::copy(file, work.join("imported").join(name)).map_err(error)?;
        }
    }
    std::fs::create_dir_all(dest.join("games")).map_err(error)?;
    if dest.join("data").exists() {
        std::fs::remove_dir(dest.join("data")).map_err(error)?;
    }
    if dest.join("games/imported").exists() {
        std::fs::remove_dir(dest.join("games/imported")).map_err(error)?;
    }
    std::fs::rename(work.join("data"), dest.join("data")).map_err(error)?;
    if let Err(e) = std::fs::rename(work.join("imported"), dest.join("games/imported")) {
        let _ = std::fs::rename(dest.join("data"), work.join("data"));
        return Err(error(e));
    }
    let _ = std::fs::remove_dir(work);
    Ok(())
}
const OPENINGS: [&str; 8] = [
    "e4 e5 Nf3 Nc6",
    "d4 d5 c4 e6",
    "e4 c5 Nf3 d6",
    "Nf3 d5 g3 Nf6",
    "c4 e5 Nc3 Nf6",
    "e4 c6 d4 d5",
    "d4 Nf6 c4 g6",
    "e4 e6 d4 d5",
];
fn calibrate(
    path: &Path,
    output: &Path,
    bots: &[usize],
    pairs: usize,
    ms: u64,
    plies: usize,
) -> Result<()> {
    if output.exists()
        || !(1..=1000).contains(&pairs)
        || !(80..=30000).contains(&ms)
        || !(1..=1000).contains(&plies)
        || bots.iter().any(|i| *i >= 32)
    {
        return Err("Escolha um arquivo novo, IDs e limites válidos.".into());
    }
    CALIBRATION_RANDOM.with(|s| s.set(Some(40)));
    let mut engine = Engine::spawn(path)?;
    let mut cfg = Alive::defaults();
    merge(&mut cfg, &json!({"threads":1,"hash":32,"search_ms":ms}));
    let mut reference = cfg.clone();
    reference["skill"] = json!(5);
    let mut data = json!({"engine":engine.name,"reference":"Skill Level 5","settings":cfg,"seed":40,"limit":plies,"bots":{}});
    for bot in bots {
        let mut games = vec![];
        for j in 0..pairs {
            let opening = OPENINGS[j % OPENINGS.len()];
            for white in [true, false] {
                let mut p = Chess::default();
                let mut history = vec![];
                for san in opening.split_whitespace() {
                    let u = chess::notation(&p, san)?;
                    p.play_unchecked(chess::mv(&p, &u)?);
                    history.push(u);
                }
                let start = chess::fen(&p);
                let mut report = json!({"source":{"initial":start},"history":[]});
                let mut moves = vec![];
                for _ in 0..plies {
                    if chess::outcome(&p, Some(&report)).is_some() {
                        break;
                    }
                    let u = if p.turn().is_white() == white {
                        chess::bot_reply(
                            &mut engine,
                            &cfg,
                            &json!({}),
                            &p,
                            Some(*bot),
                            &history,
                            chess::INITIAL,
                            None,
                        )?
                    } else {
                        chess::bot_reply(
                            &mut engine,
                            &reference,
                            &json!({}),
                            &p,
                            None,
                            &history,
                            chess::INITIAL,
                            None,
                        )?
                    };
                    p.play_unchecked(chess::mv(&p, &u)?);
                    history.push(u.clone());
                    moves.push(u);
                    report["history"]
                        .as_array_mut()
                        .unwrap()
                        .push(json!({"fen":chess::fen(&p)}));
                }
                let result = chess::outcome(&p, Some(&report))
                    .map(|v| v.0)
                    .unwrap_or("*");
                let score = match result {
                    "*" => None,
                    "1/2-1/2" => Some(0.5),
                    r => Some(if (r == "1-0") == white { 1. } else { 0. }),
                };
                games.push(json!({"white":white,"opening":opening,"moves":moves,"result":result,"points":score}));
            }
            let stats = calibration_summary(&games);
            let mut row = json!({"name":catalog()["bots"][*bot]["name"],"games":games});
            merge(&mut row, &stats);
            data["bots"][bot.to_string()] = row;
            let tmp = output.with_extension("json.tmp");
            {
                let mut f = std::fs::File::create(&tmp).map_err(error)?;
                f.write_all(data.to_string().as_bytes()).map_err(error)?;
            }
            if output.exists() {
                std::fs::remove_file(output).map_err(error)?;
            }
            std::fs::rename(tmp, output).map_err(error)?;
            println!("{} {} {}", catalog()["bots"][*bot]["name"], j + 1, stats);
        }
    }
    Ok(())
}
fn calibration_summary(games: &[Value]) -> Value {
    let pairs = games
        .chunks_exact(2)
        .filter_map(|a| Some((a[0]["points"].as_f64()? + a[1]["points"].as_f64()?) / 2.))
        .collect::<Vec<_>>();
    if pairs.is_empty() {
        return json!({"pairs":0});
    }
    let p = pairs.iter().sum::<f64>() / pairs.len() as f64;
    let radius = (40f64.ln() / (2. * pairs.len() as f64)).sqrt();
    json!({"pairs":pairs.len(),"fraction":p,"interval":[(p-radius).max(0.),(p+radius).min(1.)],"relative":if p>0.&&p<1.{Some((400.*(p/(1.-p)).log10()).round())}else{None}})
}
