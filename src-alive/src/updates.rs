use ccl_alive::DesktopUpdates;
use serde_json::{json, Value};
use std::{path::PathBuf, sync::{Arc, Mutex}, time::{Duration, SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle,Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

const REPOSITORY: &str = "/SrCavaloOFC/ChessContextLab-ALIVE/releases/download/";
const FEEDS: &str = "https://raw.githubusercontent.com/SrCavaloOFC/ChessContextLab-ALIVE/update-feeds/channels/";

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Channel { Official, Testing }
impl Channel {
    pub fn from_identifier(id: &str) -> Result<Self, String> {
        match id { "lab.chesscontext.alive"=>Ok(Self::Official),"lab.chesscontext.alive.testing"=>Ok(Self::Testing),_=>Err("Identificação de canal inválida.".into()) }
    }
    pub fn name(self) -> &'static str { match self { Self::Official=>"official",Self::Testing=>"testing" } }
    pub fn label(self) -> &'static str { match self { Self::Official=>"Oficial",Self::Testing=>"Testes" } }
    pub fn identifier(self) -> &'static str { match self { Self::Official=>"lab.chesscontext.alive",Self::Testing=>"lab.chesscontext.alive.testing" } }
    fn endpoint(self) -> String { format!("{FEEDS}{}.json",self.name()) }
    fn public_key(self) -> String { let keys:Value=serde_json::from_str(include_str!("../update-keys.json")).expect("public update keys");keys[self.name()].as_str().expect("channel key").into() }
}

fn validate_manifest(channel:Channel,raw:&Value,url:&url::Url) -> Result<(),String> {
    if raw["channel"]!=channel.name()||raw["app_id"]!=channel.identifier(){return Err("A atualização pertence a outro canal. A instalação permanece intacta.".into());}
    let commit=raw["source_commit"].as_str().unwrap_or("");
    if commit.len()!=40||!commit.bytes().all(|c|c.is_ascii_hexdigit()){return Err("A versão publicada não identifica o código homologado.".into());}
    if url.scheme()!="https"||url.host_str()!=Some("github.com")||!url.path().starts_with(REPOSITORY)||!url.path().ends_with(".exe")||url.query().is_some()||url.fragment().is_some(){return Err("Origem do pacote de atualização não autorizada.".into());}
    Ok(())
}

struct State { public:Value, update:Option<Update> }
#[derive(Clone)]
pub struct DesktopUpdater { app:AppHandle,channel:Channel,root:PathBuf,state:Arc<Mutex<State>>,test_mode:bool }
impl DesktopUpdater {
    pub fn new(app:AppHandle,root:PathBuf,test_mode:bool)->Result<Self,String>{
        let channel=Channel::from_identifier(&app.config().identifier)?;
        let previous=std::fs::read(root.join("updates/last-install.json")).ok().and_then(|b|serde_json::from_slice::<Value>(&b).ok());
        let installed=std::env::current_exe().ok().and_then(|p|p.parent().map(|p|p.join("uninstall.exe").is_file())).unwrap_or(false);
        let prior_error=previous.as_ref().and_then(|p|p["error"].as_str()).map(str::to_owned);
        let public=json!({"enabled":true,"canInstall":installed&&!test_mode,"channel":channel.name(),"channelLabel":channel.label(),"appId":channel.identifier(),"currentVersion":app.package_info().version.to_string(),"phase":"idle","availableVersion":null,"downloaded":0,"total":null,"lastChecked":null,"lastError":prior_error,"lastInstall":previous});
        Ok(Self{app,channel,root,state:Arc::new(Mutex::new(State{public,update:None})),test_mode})
    }
    pub fn startup(&self){
        if self.test_mode{return;}
        let this=self.clone();std::thread::spawn(move||{if this.restore_cached().is_ok_and(|ready|ready){return;}std::thread::sleep(Duration::from_secs(4));let _=this.action("check",None);});
    }
    fn builder(&self)->tauri_plugin_updater::UpdaterBuilder{
        let app=self.app.clone();
        self.app.updater_builder().pubkey(self.channel.public_key()).on_before_exit(move||{
            if let Some(server)=app.try_state::<ccl_alive::AliveServer>(){server.shutdown();}
            app.cleanup_before_exit();
        })
    }
    fn restore_cached(&self)->Result<bool,String>{
        let Ok(raw)=std::fs::read(self.root.join("updates/package.json"))else{return Ok(false)};
        let raw:Value=serde_json::from_slice(&raw).map_err(|_|"Pacote salvo inválido.")?;
        let updater=self.builder().build().map_err(|_|"Atualizador indisponível.")?;
        let Some(update)=updater.restore_update(raw).map_err(|_|"Pacote salvo inválido.")?else{return Ok(false)};
        validate_manifest(self.channel,&update.raw_json,&update.download_url)?;
        let bytes=std::fs::read(self.package()).map_err(|_|"Pacote salvo ausente.")?;
        update.verify(&bytes).map_err(|_|"Pacote salvo inválido.")?;
        let mut state=self.state.lock().map_err(|_|"Atualizador indisponível.")?;
        // A manual check may have started while the cached package was read.
        if state.public["phase"]!="idle"{return Ok(false);}
        state.public["availableVersion"]=json!(update.version);state.public["notes"]=json!(update.body);state.public["phase"]=json!("ready");state.update=Some(update);Ok(true)
    }
    fn package(&self)->PathBuf{self.root.join("updates/package.exe")}
    fn fail(&self,message:&str){if let Ok(mut state)=self.state.lock(){state.public["phase"]=json!("error");state.public["lastError"]=json!(message);}}
    async fn check(&self)->Result<(),String>{
        let updater=self.builder().endpoints(vec![self.channel.endpoint().parse().map_err(|_|"Endereço do canal inválido.")?]).map_err(|_|"Não foi possível configurar o canal.")?.timeout(Duration::from_secs(25)).build().map_err(|_|"Não foi possível iniciar a consulta de atualização.")?;
        let result=updater.check().await.map_err(|_|"Não foi possível consultar o GitHub. Verifique a conexão e tente novamente.")?;
        let mut ready=false;
        if let Some(ref update)=result {
            validate_manifest(self.channel,&update.raw_json,&update.download_url)?;
            if let Ok(bytes)=std::fs::read(self.package()) { ready=update.verify(&bytes).is_ok(); }
        }
        let mut state=self.state.lock().map_err(|_|"Atualizador indisponível.")?;
        state.public["lastChecked"]=json!(SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs());
        state.public["availableVersion"]=result.as_ref().map(|u|json!(u.version)).unwrap_or(Value::Null);
        state.public["notes"]=result.as_ref().and_then(|u|u.body.clone()).map(Value::String).unwrap_or(Value::Null);
        state.public["phase"]=json!(if ready{"ready"}else if result.is_some(){"available"}else{"latest"});
        state.public["lastError"]=Value::Null;state.update=result;Ok(())
    }
    async fn download(&self,mut update:Update)->Result<(),String>{
        validate_manifest(self.channel,&update.raw_json,&update.download_url)?;
        update.timeout=Some(Duration::from_secs(1800));
        let progress=self.state.clone();
        let bytes=update.download(move|chunk,total|{if let Ok(mut s)=progress.lock(){let current=s.public["downloaded"].as_u64().unwrap_or(0);s.public["downloaded"]=json!(current+chunk as u64);s.public["total"]=json!(total);}},||{}).await.map_err(|_|"O download não terminou ou a assinatura não confere. Nenhum arquivo do programa foi alterado. Tente novamente.")?;
        std::fs::create_dir_all(self.root.join("updates")).map_err(|_|"Não foi possível criar a pasta de atualização.")?;
        let pending=self.root.join("updates/package.partial");std::fs::write(&pending,&bytes).map_err(|_|"Não foi possível salvar o pacote. Confira o espaço livre.")?;
        std::fs::rename(pending,self.package()).map_err(|_|"Não foi possível concluir o armazenamento da atualização.")?;
        std::fs::write(self.root.join("updates/package.json"),serde_json::to_vec(&update.raw_json).map_err(|_|"Metadados da atualização inválidos.")?).map_err(|_|"Não foi possível salvar os dados do pacote verificado.")?;
        let mut state=self.state.lock().map_err(|_|"Atualizador indisponível.")?;state.public["phase"]=json!("ready");state.public["lastError"]=Value::Null;Ok(())
    }
    fn install(&self,update:Update,backup:String)->Result<(),String>{
        let bytes=std::fs::read(self.package()).map_err(|_|"O pacote não está disponível. Baixe novamente.")?;
        update.verify(&bytes).map_err(|_|"O pacote salvo não passou na verificação. Baixe novamente.")?;
        let mut audit=json!({"from":self.app.package_info().version.to_string(),"to":update.version,"channel":self.channel.name(),"backup":backup,"sourceCommit":update.raw_json["source_commit"]});
        std::fs::write(self.root.join("updates/last-install.json"),serde_json::to_vec(&audit).map_err(|_|"Registro inválido.")?).map_err(|_|"Não foi possível registrar o backup da atualização.")?;
        // Give the loopback response time to reach the UI before the standard
        // Tauri installer closes this process and restarts the same product.
        std::thread::sleep(Duration::from_millis(800));
        if update.install(bytes).is_err(){
            audit["error"]=json!("O Windows não conseguiu aplicar a atualização. A versão anterior foi reaberta e o backup está preservado.");
            let _=std::fs::write(self.root.join("updates/last-install.json"),serde_json::to_vec(&audit).unwrap_or_default());
            self.app.restart();
        }
        Ok(())
    }
}

/// Release tooling uses the same plugin verifier as installation, without
/// accessing a profile, making a network request, or installing the package.
pub fn verify_offline(app:&AppHandle,manifest:&std::path::Path,package:&std::path::Path)->Result<Value,String>{
    let channel=Channel::from_identifier(&app.config().identifier)?;
    let raw:Value=serde_json::from_slice(&std::fs::read(manifest).map_err(|_|"Manifesto ausente.")?).map_err(|_|"Manifesto inválido.")?;
    let updater=app.updater_builder().pubkey(channel.public_key()).version_comparator(|_,_|true).build().map_err(|_|"Verificador indisponível.")?;
    let update=updater.restore_update(raw).map_err(|_|"Manifesto de atualização inválido.")?.ok_or("Atualização ausente.")?;
    validate_manifest(channel,&update.raw_json,&update.download_url)?;
    let bytes=std::fs::read(package).map_err(|_|"Pacote ausente.")?;
    update.verify(&bytes).map_err(|_|"Assinatura ou versão do pacote inválida.")?;
    Ok(json!({"status":"passed","channel":channel.name(),"version":update.version,"sourceCommit":update.raw_json["source_commit"],"bytes":bytes.len()}))
}
impl DesktopUpdates for DesktopUpdater {
    fn status(&self)->Value{self.state.lock().map(|s|s.public.clone()).unwrap_or_else(|_|json!({"enabled":false,"phase":"error","lastError":"Atualizador indisponível."}))}
    fn action(&self,command:&str,backup:Option<String>)->Result<Value,String>{
        let mut state=self.state.lock().map_err(|_|"Atualizador indisponível.")?;
        let phase=state.public["phase"].as_str().unwrap_or("");
        if ["checking","downloading","installing"].contains(&phase){return Err("Uma atualização já está em andamento.".into());}
        let update=match command{
            "check"=>None,
            "download" if phase=="available"=>Some(state.update.clone().ok_or("Consulte o canal novamente.")?),
            "install" if phase=="ready"=>{
                if self.test_mode{return Err("Instalação desabilitada no modo de homologação da interface.".into());}
                if state.public["canInstall"]!=true{return Err("Use a edição instalada para aplicar a atualização automaticamente.".into());}
                if backup.is_none(){return Err("Crie um backup antes de atualizar.".into());}
                Some(state.update.clone().ok_or("Consulte o canal novamente.")?)
            },
            _=>return Err("Esta ação não está disponível no estado atual da atualização.".into())
        };
        state.public["phase"]=json!(match command{"check"=>"checking","download"=>"downloading",_=>"installing"});state.public["lastError"]=Value::Null;
        if command=="download"{state.public["downloaded"]=json!(0);state.public["total"]=Value::Null;}
        let response=state.public.clone();drop(state);
        let this=self.clone();let action=command.to_owned();
        tauri::async_runtime::spawn(async move{
            let result=match action.as_str(){"check"=>this.check().await,"download"=>this.download(update.expect("download update")).await,_=>this.install(update.expect("install update"),backup.expect("verified backup"))};
            if let Err(message)=result{this.fail(&message);}
        });
        Ok(response)
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    fn fixture(channel:Channel)->Value{json!({"channel":channel.name(),"app_id":channel.identifier(),"source_commit":"a".repeat(40)})}
    #[test]fn identifiers_are_disjoint(){assert_ne!(Channel::Official.identifier(),Channel::Testing.identifier());assert_ne!(Channel::Official.endpoint(),Channel::Testing.endpoint());assert_ne!(Channel::Official.public_key(),Channel::Testing.public_key());assert!(Channel::from_identifier("lab.chesscontext.other").is_err());}
    #[test]fn channels_and_sources_are_enforced(){let good:url::Url=format!("https://github.com{REPOSITORY}v6.1.0/official.exe").parse().unwrap();assert!(validate_manifest(Channel::Official,&fixture(Channel::Official),&good).is_ok());assert!(validate_manifest(Channel::Official,&fixture(Channel::Testing),&good).is_err());for bad in ["http://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases/download/v1/app.exe","https://example.com/app.exe","https://github.com/other/repo/releases/download/v1/app.exe","https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases/download/v1/app.exe?file=x"]{assert!(validate_manifest(Channel::Official,&fixture(Channel::Official),&bad.parse().unwrap()).is_err());}}
}
