use super::*;
use std::{
    io::{BufRead, Read, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::Duration,
};
use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

pub struct AliveServer {
    port: u16,
    stop: Arc<AtomicBool>,
    state: State,
    updates: Arc<desktop_updates::UpdateProvider>,
}
struct UploadProgress {
    library: Mutex<Value>,
    csv: Mutex<Value>,
    busy: AtomicBool,
    study: Mutex<Option<Arc<AtomicBool>>>,
}
impl AliveServer {
    pub fn port(&self) -> u16 {
        self.port
    }
    pub fn set_desktop_updates(&self, service: Arc<dyn DesktopUpdates>) -> Result<()> {
        *self.updates.service.lock().map_err(error)? = Some(service);
        Ok(())
    }
    pub fn shutdown(&self) {
        self.stop.store(true, Ordering::Relaxed);
        if let Ok(mut a)=self.state.lock() {
            for job in a.jobs.values_mut(){job["cancel"]=json!(true);}
            for signal in a.review_cancel.values().chain(a.bot_cancel.values()){signal.store(true,Ordering::Relaxed);}
            // Release executable handles and external-table aliases before an
            // updater replaces files. process::exit does not run Rust Drop.
            a.engine=None;a.review_engine=None;
        }
    }
}
impl Drop for AliveServer {
    fn drop(&mut self) {
        self.shutdown();
    }
}

pub fn serve(root: &Path, resources: &Path) -> Result<AliveServer> {
    let mut app = Alive::open(root, resources)?;
    let _ = app.probe();
    if let Some(mut g) = app.active_game()? {
        if flag(&g, "pending") {
            g["pending"] = json!(false);
            g["error"] = json!("Turno interrompido. Retome a partida.");
            app.save_game(&mut g)?;
        }
    }
    let _=app.db.execute("UPDATE cups SET body=json_set(body,'$.running',json('false')) WHERE json_extract(body,'$.running')=1",[]);
    let state = Arc::new(Mutex::new(app));
    let requested = std::env::var("CHESS_CONTEXT_PORT").ok();
    let port = requested
        .as_deref()
        .unwrap_or("8765")
        .parse::<u16>()
        .map_err(|_| "Porta fora do intervalo.")?;
    let server = match Server::http(("127.0.0.1", port)) {
        Ok(server) => server,
        Err(e) if requested.is_some() => return Err(error(e)),
        Err(_) => Server::http("127.0.0.1:0").map_err(error)?,
    };
    let port = server
        .server_addr()
        .to_ip()
        .ok_or("Endereço indisponível")?
        .port();
    let stop = Arc::new(AtomicBool::new(false));
    let stop_worker = stop.clone();
    let state_worker = state.clone();
    let upload = Arc::new(UploadProgress {
        library: Mutex::new(json!({})),
        csv: Mutex::new(json!({})),
        busy: AtomicBool::new(false),
        study: Mutex::new(None),
    });
    let resources = resources.to_owned();
    let updates = Arc::new(desktop_updates::UpdateProvider::default());
    let updates_worker = updates.clone();
    thread::spawn(move || {
        while !stop_worker.load(Ordering::Relaxed) {
            match server.recv_timeout(Duration::from_millis(200)) {
                Ok(Some(request)) => {
                    let state = state_worker.clone();
                    let resources = resources.clone();
                    let stop = stop_worker.clone();
                    let upload = upload.clone();
                    let updates = updates_worker.clone();
                    thread::spawn(move || {
                        handle(request, &state, &resources, port, &stop, &upload, &updates)
                    });
                }
                Ok(None) => {}
                Err(_) => break,
            }
        }
    });
    Ok(AliveServer { port, stop, state, updates })
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name, value).expect("header")
}
fn response(body: Vec<u8>, status: u16, mime: &str) -> Response<std::io::Cursor<Vec<u8>>> {
    Response::from_data(body).with_status_code(StatusCode(status)).with_header(header("Content-Type",mime)).with_header(header("Cache-Control","no-store")).with_header(header("X-Content-Type-Options","nosniff")).with_header(header("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"))
}
fn json_response(v: &Value, status: u16) -> Response<std::io::Cursor<Vec<u8>>> {
    response(
        serde_json::to_vec(v).unwrap_or_else(|_| b"null".to_vec()),
        status,
        "application/json; charset=utf-8",
    )
}
fn allowed(request: &Request, port: u16) -> bool {
    let host = request
        .headers()
        .iter()
        .find(|h| h.field.equiv("Host"))
        .map(|h| h.value.as_str())
        .unwrap_or("");
    let valid = host == format!("127.0.0.1:{port}") || host == format!("localhost:{port}");
    let origin = request
        .headers()
        .iter()
        .find(|h| h.field.equiv("Origin"))
        .map(|h| h.value.as_str());
    valid && origin.is_none_or(|v| v == format!("http://{host}"))
}
// Opt-in diagnostics contain only the route, timing, and response outcome.
// Neither query strings, posted data, nor authorization headers are logged.
struct HttpTrace { id: u64, at: std::time::Instant }
impl HttpTrace {
    fn start(request: &Request) -> Option<Self> {
        if std::env::var_os("CCL_HTTP_TRACE").is_none() { return None; }
        static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
        let id = NEXT.fetch_add(1,Ordering::Relaxed);
        eprintln!("HTTP {id} begin {} {}",request.method(),request.url().split('?').next().unwrap_or(""));
        Some(Self { id, at:std::time::Instant::now() })
    }
}
impl Drop for HttpTrace {
    fn drop(&mut self) { eprintln!("HTTP {} end {}us",self.id,self.at.elapsed().as_micros()); }
}
fn handle(
    mut request: Request,
    state: &State,
    resources: &Path,
    port: u16,
    stop: &Arc<AtomicBool>,
    upload: &UploadProgress,
    updates: &desktop_updates::UpdateProvider,
) {
    let trace = HttpTrace::start(&request);
    if !allowed(&request, port) {
        let _ = request.respond(json_response(
            &json!({"error":"Origem não permitida."}),
            403,
        ));
        return;
    }
    let parsed = match url::Url::parse(&format!("http://127.0.0.1:{port}{}", request.url())) {
        Ok(p) => p,
        Err(_) => {
            let _ = request.respond(json_response(&json!({"error":"URL inválida."}), 400));
            return;
        }
    };
    let path = parsed.path().to_owned();
    let mut query = json!({});
    for (k, v) in parsed.query_pairs() {
        query[k.as_ref()] = json!(v.as_ref());
    }
    let get = request.method() == &Method::Get;
    if get && path=="/api/speech" {
        let clip=(||{let a=state.lock().map_err(error)?;let file=super::mind_voice::file(&a,string(&query,"clip"))?;std::fs::read(file).map_err(error)})();
        match clip {Ok(bytes)=>{let _=request.respond(response(bytes,200,"audio/wav"));},Err(error)=>{let _=request.respond(json_response(&json!({"error":error}),400));}}
        return;
    }
    if get && path=="/api/resources" {
        let _=request.respond(json_response(&ccl_core::budget::snapshot(),200));
        return;
    }
    if get && matches!(path.as_str(), "/api/import" | "/api/csv") {
        let progress = if path == "/api/import" {
            &upload.library
        } else {
            &upload.csv
        };
        let value = progress
            .lock()
            .map(|v| v.clone())
            .unwrap_or_else(|_| json!({}));
        let _ = request.respond(json_response(&value, 200));
        return;
    }
    if get && (path == "/" || path == "/index.html" || path.starts_with("/static/")) {
        let name = if path == "/" || path == "/index.html" {
            "index.html"
        } else {
            &path[8..]
        };
        if name.contains(['/', '\\', '%']) || name.starts_with('.') {
            let _ = request.respond(json_response(
                &json!({"error":"Recurso não encontrado."}),
                404,
            ));
            return;
        }
        let file = resources.join("static").join(name);
        match std::fs::read(&file) {
            Ok(body) => {
                let mime = match file.extension().and_then(|s| s.to_str()) {
                    Some("js") => "text/javascript; charset=utf-8",
                    Some("css") => "text/css; charset=utf-8",
                    Some("svg") => "image/svg+xml",
                    Some("png") => "image/png",
                    Some("jpg" | "jpeg") => "image/jpeg",
                    Some("webp") => "image/webp",
                    Some("html") => "text/html; charset=utf-8",
                    Some("woff2") => "font/woff2",
                    Some("ttf") => "font/ttf",
                    Some("mp3") => "audio/mpeg",
                    Some("wav") => "audio/wav",
                    Some("json") => "application/json; charset=utf-8",
                    _ => "application/octet-stream",
                };
                let sent = request.respond(response(body, 200, mime));
                if let Some(ref trace) = trace { eprintln!("HTTP {} static_response {:?}",trace.id,sent); }
            }
            Err(_) => {
                let _ = request.respond(json_response(
                    &json!({"error":"Recurso não encontrado."}),
                    404,
                ));
            }
        }
        return;
    }
    if get && path == "/api/backup" {
        let name = string(&query, "file");
        let file = (|| {
            let a = state.lock().map_err(error)?;
            if !a.backups()?.iter().any(|n| n == name) {
                return Err("Cópia ausente.".into());
            }
            std::fs::File::open(a.root.join("backups").join(name)).map_err(error)
        })();
        match file {
            Ok(file) => {
                let length = file.metadata().ok().map(|m| m.len() as usize);
                let data = Response::new(
                    StatusCode(200),
                    vec![
                        header("Content-Type", "application/zip"),
                        header(
                            "Content-Disposition",
                            &format!("attachment; filename=\"{name}\""),
                        ),
                    ],
                    file,
                    length,
                    None,
                );
                let _ = request.respond(data);
            }
            Err(e) => {
                let _ = request.respond(json_response(&json!({"error":e}), 404));
            }
        }
        return;
    }
    if !get && request.method() != &Method::Post {
        let _ = request.respond(json_response(&json!({"error":"Método indisponível."}), 405));
        return;
    }
    if !get
        && !request
            .headers()
            .iter()
            .any(|h| h.field.equiv("X-Chess-Lab") && h.value.as_str() == "1")
    {
        let _ = request.respond(json_response(
            &json!({"error":"Requisição externa bloqueada."}),
            403,
        ));
        return;
    }
    let update_service = updates.service.lock().ok().and_then(|v| v.clone());
    if path == "/api/updates" {
        let result = (|| -> Result<Value> {
            let Some(service) = &update_service else { return if get { Ok(desktop_updates::unavailable()) } else { Err("Atualizações estão disponíveis no aplicativo Windows.".into()) }; };
            if get { return Ok(service.status()); }
            let mut bytes=Vec::new();request.as_reader().take(4097).read_to_end(&mut bytes).map_err(error)?;
            if bytes.len()>4096 { return Err("Pedido de atualização muito grande.".into()); }
            let data:Value=serde_json::from_slice(&bytes).map_err(error)?;
            let command=string(&data,"cmd");
            if !["check","download","install"].contains(&command) { return Err("Ação de atualização inválida.".into()); }
            if command=="install" {
                let _exclusive=updates.mutations.try_write().map_err(|_|"Aguarde a operação em andamento antes de atualizar.".to_owned())?;
                if service.status()["phase"]!="ready" { return Err("Baixe e verifique a atualização antes de instalar.".into()); }
                if service.status()["canInstall"]!=true { return Err("Esta execução não permite aplicar atualizações. Use a edição instalada do Windows.".into()); }
                if upload.busy.load(Ordering::SeqCst) { return Err("Aguarde a importação terminar antes de atualizar.".into()); }
                cancel_study(upload);
                let backup=state.lock().map_err(error)?.prepare_update()?;
                return service.action(command,Some(backup));
            }
            service.action(command,None)
        })();
        let (body,status)=match result { Ok(v)=>(v,200),Err(e)=>(json!({"error":e}),400) };
        let _=request.respond(json_response(&body,status));return;
    }
    let _mutation_guard=if !get { match updates.mutations.read() { Ok(guard)=>Some(guard),Err(_)=>{let _=request.respond(json_response(&json!({"error":"Servidor indisponível."}),503));return;} } } else { None };
    if !get && update_service.as_ref().is_some_and(|s| s.status()["phase"]=="installing") {
        let _=request.respond(json_response(&json!({"error":"A atualização está sendo aplicada. Aguarde o programa reabrir."}),409));return;
    }
    let mut launch_arena = false;
    let result = (|| {
        if get {
            let mut a = state.lock().map_err(error)?;
            return match path.as_str() {
                "/api/dashboard" => a.dashboard(),
                "/api/aurea" => a.aurea_dashboard(),
                "/api/state" => a.state(query["id"].as_str()),
                "/api/health" => Ok(
                    json!({"resource_budget":ccl_core::budget::snapshot(),"engine":a.engine_name,"queue":a.pending_jobs(),"table_count":table_count(&a.prefs()?),"error":a.engine_error,"settings":a.settings,"limits":Alive::limits(),"total":a.library_search(&json!({}))?["total"]}),
                ),
                "/api/games" => a.library_search(&query),
                "/api/attempts" => a.attempts(integer(&query, "page", 0)),
                "/api/history" => a.history(&query),
                _ => Err("Recurso não encontrado.".into()),
            };
        }
        if path == "/api/import" || path == "/api/csv" {
            let length = request
                .body_length()
                .ok_or("Tamanho do arquivo desconhecido.")?;
            if length == 0 || length > 2 * 1024 * 1024 * 1024 {
                return Err("Selecione um arquivo não vazio de até 2 GiB.".into());
            }
            if upload.busy.swap(true, Ordering::SeqCst) {
                return Err("Já há uma importação em andamento.".into());
            }
            let progress = if path == "/api/import" {
                &upload.library
            } else {
                &upload.csv
            };
            let notify = |value| {
                if let Ok(mut p) = progress.lock() {
                    *p = value;
                }
            };
            let result = (|| {
                let mut a = state.lock().map_err(error)?;
                if path == "/api/import" {
                    a.upload_pgn(request.as_reader(), notify)
                } else {
                    a.import_csv(request.as_reader(), notify)
                }
            })();
            notify(json!({}));
            upload.busy.store(false, Ordering::SeqCst);
            return result;
        }
        let length = request.body_length().ok_or("Tamanho do pedido inválido.")?;
        if length == 0 || length > 2 * 1024 * 1024 {
            return Err("Tamanho do pedido inválido.".into());
        }
        let mut bytes = Vec::with_capacity(length);
        request
            .as_reader()
            .take((length + 1) as u64)
            .read_to_end(&mut bytes)
            .map_err(error)?;
        let data: Value = serde_json::from_slice(&bytes).map_err(error)?;
        if !data.is_object() {
            return Err("Pedido inválido.".into());
        }
        if path == "/api/stop" && data["id"].is_null() {
            cancel_study(upload);
            return Ok(json!({"ok":true}));
        }
        if path == "/api/study" && flag(&data, "search") {
            return study_search(state, &data, upload);
        }
        if matches!(path.as_str(), "/api/start" | "/api/settings") {
            cancel_study(upload);
        }
        if path=="/api/mind" && matches!(data["cmd"].as_str(),Some("speech"|"speechPreview"|"speechVoices")) { return super::mind_voice::request(state,&data); }
        if path == "/api/mind" && data["cmd"] == "chat" {
            return mind_local_ai::respond(state, &data);
        }
        launch_arena = path == "/api/experience" && data["cmd"] == "arena" && data["op"] == "run";
        let mut a = state.lock().map_err(error)?;
        match path.as_str() {
            "/api/start" => a.start(&data),
            "/api/move" | "/api/resign" | "/api/peek" | "/api/undo" | "/api/restart"
            | "/api/finish" | "/api/continue" | "/api/reanalyse" => a.action(&path[5..], &data),
            "/api/experience" => a.experience(&data),
            "/api/mind" => mind::request(&mut a, &data),
            "/api/study" => a.inspect(&data),
            "/api/stop" => {
                let id = string(&data, "id");
                if let Some(job) = a.jobs.get_mut(id) {
                    if data["ticket"].is_null() || job["token"] == data["ticket"] {
                        job["cancel"] = json!(true);
                        if let Some(signal) = a.review_cancel.get(id) {
                            signal.store(true, Ordering::Relaxed);
                        }
                    }
                }
                Ok(json!({"ok":true}))
            }
            "/api/pgn" => a.game_pgn(string(&data, "id")),
            "/api/prefs" => a.save_prefs(&data),
            "/api/backup" => Ok(json!({"file":a.backup()?})),
            "/api/restore" => {
                a.stage_restore(string(&data, "file"))?;
                Ok(json!({"ok":true}))
            }
            "/api/settings" => a.configure(&data),
            "/api/probe" => {
                let _ = a.probe();
                Ok(
                    json!({"resource_budget":ccl_core::budget::snapshot(),"engine":a.engine_name,"queue":a.pending_jobs(),"table_count":table_count(&a.prefs()?),"error":a.engine_error,"settings":a.settings,"limits":Alive::limits(),"total":a.library_search(&json!({}))?["total"]}),
                )
            }
            _ if path.starts_with("/api/tactic/") => a.tactic(&path[12..], &data),
            _ => Err("Recurso não encontrado.".into()),
        }
    })();
    match result {
        Ok(v) => {
            let pending = flag(&v, "pending");
            let key = string(&v, "id").to_owned();
            let revision = integer(&v, "revision", -1);
            let run_arena = launch_arena && flag(&v, "running");
            let _ = request.respond(json_response(&v, 200));
            if pending && !get && !key.is_empty() {
                let state = state.clone();
                let stop = stop.clone();
                let id = key.clone();
                thread::spawn(move || {
                    if stop.load(Ordering::Relaxed) {
                        return;
                    }
                    let _ = game::complete_opponent(&state, &id, revision);
                    schedule_reviews(&state);
                });
            }
            if run_arena && !get {
                let state = state.clone();
                let stop = stop.clone();
                thread::spawn(move || {
                    while !stop.load(Ordering::Relaxed) {
                        let progress = state
                            .lock()
                            .ok()
                            .and_then(|mut a| a.arena_step(&key).ok())
                            .unwrap_or(false);
                        if !progress {
                            break;
                        }
                        thread::yield_now();
                    }
                });
            }
            schedule_reviews(state);
        }
        Err(e) => {
            let status = if e == "Recurso não encontrado." {
                404
            } else {
                400
            };
            let _ = request.respond(json_response(&json!({"error":e}), status));
        }
    }
}
fn table_count(prefs: &Value) -> usize {
    endtables::locate(string(prefs, "syzygy"))
        .map(|(_, count)| count)
        .unwrap_or_default()
}
fn cancel_study(tasks: &UploadProgress) {
    if let Ok(lock) = tasks.study.lock() {
        if let Some(signal) = lock.as_ref() {
            signal.store(true, Ordering::Relaxed);
        }
    }
}
fn study_search(state: &State, d: &Value, tasks: &UploadProgress) -> Result<Value> {
    let signal = Arc::new(AtomicBool::new(false));
    {
        let mut active = tasks.study.lock().map_err(error)?;
        if let Some(old) = active.replace(signal.clone()) {
            old.store(true, Ordering::Relaxed);
        }
    }
    let result = (|| {
        let (mut result, settings, prefs, path) = {
            let mut a = state.lock().map_err(error)?;
            let mut request = d.clone();
            request["search"] = json!(false);
            let reply = a.inspect(&request)?;
            let prefs = a.prefs()?;
            let path = if string(&prefs, "engine_path").is_empty() {
                a.resources
                    .join("engine/stockfish/stockfish-windows-x86-64.exe")
            } else {
                PathBuf::from(string(&prefs, "engine_path"))
            };
            (reply, a.settings.clone(), prefs, path)
        };
        if result["result"] != "*" {
            return Ok(result);
        }
        let p = chess::board(string(&result, "fen"), flag(&result,"chess960"))?;
        let history = list(&result["history"])
            .iter()
            .map(|m| string(m, "uci").to_owned())
            .collect::<Vec<_>>();
        let mut engine = Engine::spawn(&path)?;
        engine.configure(
            integer(&settings, "threads", 2) as u32,
            integer(&settings, "hash", 128) as u32,
            &endtables::engine_path(string(&prefs, "syzygy")),
        )?;
        let lines = engine.analyse_lines(
            &p,
            string(&result, "initial"),
            &history,
            integer(&settings, "search_ms", 1200) as u64,
            integer(&settings, "depth", 14) as u32,
            20,
            integer(&settings, "multipv", 2) as usize,
            &signal,
        )?;
        result["lines"] = json!(lines
            .iter()
            .map(|e| chess::variation(&p, e, shakmaty::Color::White))
            .collect::<Vec<_>>());
        result["table"] = json!(endtables::probe(&p, string(&prefs, "syzygy")));
        if signal.load(Ordering::Relaxed) {
            return Err("Análise cancelada.".into());
        }
        Ok(result)
    })();
    if let Ok(mut active) = tasks.study.lock() {
        if active.as_ref().is_some_and(|s| Arc::ptr_eq(s, &signal)) {
            *active = None;
        }
    }
    result
}
fn schedule_reviews(state: &State) {
    if mind_local_ai::busy() {
        return;
    }
    let key = state.lock().ok().and_then(|mut a| {
        if a.jobs
            .values()
            .any(|j| j["status"] == "running" || j["status"] == "scheduled")
        {
            return None;
        }
        let key = a
            .jobs
            .iter()
            .filter(|(_, j)| j["status"] == "queued")
            .min_by(|(_, a), (_, b)| {
                integer(a, "priority", 1)
                    .cmp(&integer(b, "priority", 1))
                    .then(
                        a["submitted"]
                            .as_f64()
                            .unwrap_or(0.)
                            .total_cmp(&b["submitted"].as_f64().unwrap_or(0.)),
                    )
            })
            .map(|(key, _)| key.clone())?;
        a.jobs.get_mut(&key).unwrap()["status"] = json!("scheduled");
        Some(key)
    });
    if let Some(key) = key {
        let state = state.clone();
        thread::spawn(move || {
            if key.starts_with("mind:") {
                mind::work(state.clone(), key);
            } else {
                review::work(state.clone(), key);
            }
            schedule_reviews(&state);
        });
    }
}

pub fn server_test() -> Result<()> {
    let args = std::env::args().collect::<Vec<_>>();
    let arg = |name: &str| {
        args.iter()
            .position(|v| v == name)
            .and_then(|i| args.get(i + 1))
            .map(PathBuf::from)
            .ok_or_else(|| format!("{name} obrigatório"))
    };
    let root = arg("--data-dir")?;
    let resources = arg("--resources")?;
    let server = serve(&root, &resources)?;
    println!("{}", server.port());
    std::io::stdout().flush().map_err(error)?;
    for line in std::io::stdin().lock().lines() {
        if line.map_err(error)? == "quit" {
            break;
        }
    }
    drop(server);
    Ok(())
}
