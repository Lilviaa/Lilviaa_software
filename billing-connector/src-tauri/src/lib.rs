use tauri::Emitter;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            println!("Starting Python backend sidecar...");
            match app.shell().sidecar("app-backend") {
                Ok(command) => match command.spawn() {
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
                tauri::async_runtime::spawn(async move {
                    println!("Triggering backup before shutdown...");
                    let _ = window_clone.emit("app-closing", ());

                    let _ = reqwest::Client::new()
                        .post("http://localhost:8001/backup/trigger")
                        .send()
                        .await;

                    println!("Backup completed. Shutting down.");
                    std::process::exit(0);
                });
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

