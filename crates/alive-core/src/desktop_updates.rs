use super::*;

/// Native updater boundary. The HTTP-only test server cannot install software.
pub trait DesktopUpdates: Send + Sync {
    fn status(&self) -> Value;
    fn action(&self, command: &str, backup: Option<String>) -> Result<Value>;
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::{Read,Write},net::TcpStream,path::Path,time::Duration};
    struct Fake { state:Mutex<Value>,calls:Mutex<Vec<String>> }
    impl DesktopUpdates for Fake {
        fn status(&self)->Value{self.state.lock().unwrap().clone()}
        fn action(&self,command:&str,backup:Option<String>)->Result<Value>{
            self.calls.lock().unwrap().push(command.into());
            if command=="install"{assert!(backup.is_some());self.state.lock().unwrap()["phase"]=json!("installing");}
            Ok(self.status())
        }
    }
    fn request(port:u16,route:&str,data:Option<Value>,header:bool)->(u16,Value){
        let mut socket=TcpStream::connect(("127.0.0.1",port)).unwrap();socket.set_read_timeout(Some(Duration::from_secs(30))).unwrap();
        let body=data.as_ref().map(Value::to_string).unwrap_or_default();let method=if data.is_some(){"POST"}else{"GET"};
        write!(socket,"{method} /api/{route} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\nContent-Type: application/json\r\nContent-Length: {}\r\n{}\r\n{body}",body.len(),if header{"X-Chess-Lab: 1\r\n"}else{""}).unwrap();
        let mut raw=String::new();socket.read_to_string(&mut raw).unwrap();let (headers,body)=raw.split_once("\r\n\r\n").unwrap();let status=headers.split_whitespace().nth(1).unwrap().parse().unwrap();(status,serde_json::from_str(body).unwrap())
    }
    fn fixture()->(server::AliveServer,PathBuf){
        let base=std::env::var_os("CCL_TEST_PROFILE_ROOT").map(PathBuf::from).unwrap_or_else(||Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target/update-tests"));
        let root=base.join(format!("update-bridge-{}",id()));let resources=Path::new(env!("CARGO_MANIFEST_DIR")).join("../../src-alive/resources");
        let server=serve(&root,&resources).unwrap();(server,root)
    }
    #[test]
    fn native_update_boundary_backs_up_and_blocks_new_writes(){
        let (server,root)=fixture();let port=server.port();
        let fake=Arc::new(Fake{state:Mutex::new(json!({"enabled":true,"canInstall":true,"phase":"ready","channel":"testing"})),calls:Mutex::new(vec![])});server.set_desktop_updates(fake.clone()).unwrap();
        assert_eq!(request(port,"updates",None,true).1["channel"],"testing");
        assert_eq!(request(port,"updates",Some(json!({"cmd":"install"})),false).0,403);
        request(port,"prefs",Some(json!({"autoReview":false})),true);
        let (code,g)=request(port,"start",Some(json!({"mode":"local","side":"white"})),true);assert_eq!(code,200);
        let blocked=request(port,"updates",Some(json!({"cmd":"install"})),true);assert_eq!(blocked.0,400);assert!(blocked.1["error"].as_str().unwrap().contains("partida"));assert!(fake.calls.lock().unwrap().is_empty());
        assert_eq!(request(port,"finish",Some(json!({"id":g["id"],"revision":g["revision"]})),true).0,200);
        let (code,puzzle)=request(port,"tactic/start",Some(json!({"mode":"race","limit":600})),true);assert_eq!(code,200);
        let blocked=request(port,"updates",Some(json!({"cmd":"install"})),true);assert_eq!(blocked.0,400);assert!(blocked.1["error"].as_str().unwrap().contains("cronometrado"));
        assert_eq!(request(port,"tactic/abandon",Some(json!({"token":puzzle["token"]})),true).0,200);
        assert_eq!(request(port,"updates",Some(json!({"cmd":"install"})),true).0,200);
        let backups=std::fs::read_dir(root.join("backups")).unwrap().filter_map(|e|e.ok()).filter(|e|e.path().extension().is_some_and(|x|x=="zip")).collect::<Vec<_>>();assert_eq!(backups.len(),1);
        let mut zip=zip::ZipArchive::new(std::fs::File::open(backups[0].path()).unwrap()).unwrap();for name in ["training","library","tactics"]{assert!(zip.by_name(&format!("data/{name}.sqlite3")).is_ok());}
        assert_eq!(request(port,"prefs",Some(json!({"volume":1})),true).0,409);assert_eq!(*fake.calls.lock().unwrap(),vec!["install"]);
    }
    #[test]
    fn server_only_mode_cannot_install_updates(){let(server,_)=fixture();assert_eq!(request(server.port(),"updates",None,true).1["enabled"],false);assert_eq!(request(server.port(),"updates",Some(json!({"cmd":"install"})),true).0,400);}
}
#[derive(Default)]
pub(crate) struct UpdateProvider {
    pub service:Mutex<Option<Arc<dyn DesktopUpdates>>>,
    pub mutations:std::sync::RwLock<()>,
}

pub(crate) fn unavailable() -> Value {
    json!({"enabled":false,"channel":"development","phase":"unavailable","currentVersion":env!("CARGO_PKG_VERSION")})
}

impl Alive {
    pub(crate) fn prepare_update(&self) -> Result<String> {
        if self.active_game()?.is_some() {
            return Err("Conclua ou encerre a partida antes de reiniciar para atualizar. O download pode ser feito enquanto você joga.".into());
        }
        if self.kv("attempt")?.is_some_and(|a|a["deadline"].as_f64().is_some_and(|deadline|deadline>stamp())&&(a["result"].is_null()||a["series"].is_object()&&!flag(&a["series"],"ended"))) {
            return Err("Conclua ou encerre o treino cronometrado antes de atualizar.".into());
        }
        if self.pending_jobs()>0 {
            return Err("Aguarde a análise em andamento antes de atualizar.".into());
        }
        let arena: i64 = self.db.query_row("SELECT count(*) FROM cups WHERE json_extract(body,'$.running')=1", [], |r| r.get(0)).map_err(error)?;
        if arena > 0 { return Err("Pause a Arena antes de atualizar.".into()); }
        self.backup()
    }
}
