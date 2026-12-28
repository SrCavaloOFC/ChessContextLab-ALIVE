#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::path::PathBuf;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
mod updates;

fn main() {
    if std::env::args().any(|arg| arg == "--server-test") {
        if let Err(error) = ccl_alive::server_test() {
            eprintln!("{error}");
            std::process::exit(1);
        }
        return;
    }
    let args = std::env::args().collect::<Vec<_>>();
    let desktop_test = args.iter().any(|a| a == "--desktop-test");
    let arg = |name: &str| {
        args.iter()
            .position(|a| a == name)
            .and_then(|i| args.get(i + 1))
            .map(PathBuf::from)
    };
    let desktop_ui_test = args.iter().any(|a| a == "--desktop-ui-test");
    let updates_test = args.iter().any(|a| a == "--desktop-updates-test");
    let test_mode = desktop_test || desktop_ui_test || updates_test;
    let test_path = |name: &str| {
        let path = arg(name).filter(|p| p.is_absolute()).unwrap_or_else(|| {
            eprintln!("Modo de homologação exige {name} com caminho absoluto");
            std::process::exit(2);
        });
        path
    };
    let test_data = test_mode.then(|| test_path("--data-dir"));
    let test_resources = test_mode.then(|| test_path("--resources"));
    let verification=arg("--verify-update").map(|manifest|(manifest,test_path("--update-package"),test_path("--verification-report")));
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(move |app| {
            if let Some((manifest,package,report))=&verification {
                let result=updates::verify_offline(app.handle(),manifest,package);
                let ok=result.is_ok();let body=result.unwrap_or_else(|message|serde_json::json!({"status":"failed","error":message}));
                std::fs::write(report,serde_json::to_vec(&body)?)?;
                app.handle().exit(if ok{0}else{1});return Ok(());
            }
            let data = test_data
                .clone()
                .unwrap_or(app.path().app_local_data_dir()?);
            let resources = test_resources
                .clone()
                .unwrap_or(app.path().resource_dir()?.join("resources"));
            let server = ccl_alive::serve(&data, &resources).map_err(std::io::Error::other)?;
            let updater=updates::DesktopUpdater::new(app.handle().clone(),data.clone(),test_mode).map_err(std::io::Error::other)?;
            let channel=updates::Channel::from_identifier(&app.config().identifier).map_err(std::io::Error::other)?;
            server.set_desktop_updates(std::sync::Arc::new(updater.clone())).map_err(std::io::Error::other)?;
            let port = server.port();
            if test_mode {
                std::fs::write(data.join("desktop-test-port"), port.to_string())?;
            }
            let url = format!("http://127.0.0.1:{port}").parse()?;
            app.manage(server);
            updater.startup();
            let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title(if desktop_ui_test { "Chess Context Lab — AUREA · Homologação".into() } else {format!("Chess Context Lab — {} AUREA · {}",app.package_info().version,channel.label())})
                .theme(Some(tauri::Theme::Dark))
                .inner_size(1400.0, 920.0)
                .min_inner_size(800.0, 600.0)
                .on_navigation(move |url| {
                    url.scheme() == "http"
                        && url.host_str() == Some("127.0.0.1")
                        && url.port() == Some(port)
                })
                .on_new_window(|url, _| {
                    if url.scheme() == "https" {
                        #[cfg(target_os = "windows")]
                        {
                            use std::os::windows::process::CommandExt;
                            let _ = std::process::Command::new("explorer.exe")
                                .arg(url.as_str())
                                .creation_flags(0x08000000)
                                .spawn();
                        }
                    }
                    tauri::webview::NewWindowResponse::Deny
                });
            if test_mode {
                window = window.data_directory(data.join("webview-test"));
            }
            if desktop_test {
                window = window
                    .visible(false)
                    .initialization_script(include_str!("desktop-test.js").replace("__CCL_APP_VERSION__", &app.package_info().version.to_string()));
            }
            if updates_test {
                window=window.visible(false).initialization_script(include_str!("updates-test.js").replace("__CCL_APP_VERSION__",&app.package_info().version.to_string()));
            }
            window.build()?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Falha ao iniciar Chess Context Lab")
        .run(|app,event|{
            if matches!(event,tauri::RunEvent::ExitRequested{..}|tauri::RunEvent::Exit){
                if let Some(server)=app.try_state::<ccl_alive::AliveServer>(){server.shutdown();}
            }
        });
}
