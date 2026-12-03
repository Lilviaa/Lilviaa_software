use tauri::Emitter;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

struct SessionState(String);

fn generate_session_token() -> String {
    let mut buf = [0u8; 32];
    getrandom::fill(&mut buf).expect("failed to generate secure random session token");
    buf.iter().map(|b| format!("{:02x}", b)).collect()
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn get_session_token(state: tauri::State<'_, SessionState>) -> String {
    state.0.clone()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let session_token = generate_session_token();
    let sidecar_token = session_token.clone();

    let mut builder = tauri::Builder::default()
        .manage(SessionState(session_token))
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    }

    builder
        .setup(move |app| {
            println!("Starting Python backend sidecar...");
            match app.shell().sidecar("app-backend") {
                Ok(command) => match command.env("LILVIAA_SESSION_TOKEN", &sidecar_token).spawn() {
                    Ok((_rx, _child)) => {
                        println!("Successfully spawned backend sidecar");
                    }
                    Err(e) => println!("Failed to spawn backend sidecar: {}", e),
                },
                Err(e) => println!("Failed to create sidecar command: {}", e),
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let window_clone = window.clone();
                let token = window.state::<SessionState>().0.clone();
                tauri::async_runtime::spawn(async move {
                    println!("Triggering backup before shutdown...");
                    let _ = window_clone.emit("app-closing", ());

                    let _ = reqwest::Client::new()
                        .post("http://127.0.0.1:8001/backup/trigger")
                        .header("X-Session-Token", token)
                        .send()
                        .await;

                    println!("Backup completed. Shutting down.");
                    std::process::exit(0);
                });
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![greet, get_session_token])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

