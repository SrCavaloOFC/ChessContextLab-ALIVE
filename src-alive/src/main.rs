#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::path::PathBuf;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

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
    let test_data = desktop_test.then(|| arg("--data-dir")).flatten();
    let test_resources = desktop_test.then(|| arg("--resources")).flatten();
    tauri::Builder::default()
        .setup(move |app| {
            let data = test_data
                .clone()
                .unwrap_or(app.path().app_local_data_dir()?);
            let resources = test_resources
                .clone()
                .unwrap_or(app.path().resource_dir()?.join("resources"));
            let server = ccl_alive::serve(&data, &resources).map_err(std::io::Error::other)?;
            let port = server.port();
            let url = format!("http://127.0.0.1:{port}").parse()?;
            app.manage(server);
            let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("Chess Context Lab — MIND Desktop Edition")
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
            if desktop_test {
                window = window
                    .data_directory(data.join("webview-test"))
                    .visible(false)
                    .initialization_script(include_str!("desktop-test.js"));
            }
            window.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar Chess Context Lab");
}
