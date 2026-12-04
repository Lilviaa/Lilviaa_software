use serde::Serialize;
use std::sync::Mutex;
use tauri::Emitter;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

const KEYRING_SERVICE: &str = "Lilviaa Billing";

struct SessionState(String);
struct SidecarPid(Mutex<Option<u32>>);

fn kill_sidecar_tree(pid: u32) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = std::process::Command::new("taskkill")
            .args(["/F", "/T", "/PID", &pid.to_string()])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
    }
    #[cfg(not(windows))]
    {
        let _ = std::process::Command::new("kill")
            .args(["-TERM", &pid.to_string()])
            .output();
    }
}

#[derive(Serialize)]
struct ConnectionCredentialsStatus {
    proxy_url: String,
    has_proxy_token: bool,
    supabase_url: String,
    has_supabase_anon_key: bool,
}

fn read_secret(key: &str) -> Option<String> {
    keyring::Entry::new(KEYRING_SERVICE, key)
        .ok()
        .and_then(|e| e.get_password().ok())
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

fn write_secret(key: &str, value: &str) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, key).map_err(|e| e.to_string())?;
    let trimmed = value.trim();
    if trimmed.is_empty() {
        let _ = entry.delete_credential();
    } else {
        entry.set_password(trimmed).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn delete_secret(key: &str) {
    if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, key) {
        let _ = entry.delete_credential();
    }
}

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

#[tauri::command]
fn get_connection_credentials_status() -> ConnectionCredentialsStatus {
    ConnectionCredentialsStatus {
        proxy_url: read_secret("proxy_url").unwrap_or_default(),
        has_proxy_token: read_secret("proxy_token").is_some(),
        supabase_url: read_secret("supabase_url").unwrap_or_default(),
        has_supabase_anon_key: read_secret("supabase_anon_key").is_some(),
    }
}

#[tauri::command]
async fn save_connection_credentials(
    state: tauri::State<'_, SessionState>,
    proxy_url: String,
    proxy_token: Option<String>,
    supabase_url: Option<String>,
    supabase_anon_key: Option<String>,
) -> Result<String, String> {
    write_secret("proxy_url", &proxy_url)?;
    if let Some(ref tok) = proxy_token {
        if !tok.trim().is_empty() {
            write_secret("proxy_token", tok)?;
        }
    }
    if let Some(ref s_url) = supabase_url {
        write_secret("supabase_url", s_url)?;
    }
    if let Some(ref s_anon) = supabase_anon_key {
        if !s_anon.trim().is_empty() {
            write_secret("supabase_anon_key", s_anon)?;
        }
    }

    let effective_token = read_secret("proxy_token").unwrap_or_default();
    let effective_s_url = read_secret("supabase_url").unwrap_or_default();
    let effective_s_anon = read_secret("supabase_anon_key").unwrap_or_default();

    let payload = serde_json::json!({
        "proxy_url": proxy_url.trim(),
        "proxy_token": effective_token,
        "supabase_url": effective_s_url,
        "supabase_anon_key": effective_s_anon,
    });

    let res = reqwest::Client::new()
        .post("http://127.0.0.1:8001/api/company-settings/reload-connection")
        .header("X-Session-Token", state.0.clone())
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Saved to Windows Credential Manager, but failed to reload sidecar: {}", e))?;

    let body: serde_json::Value = res.json().await.unwrap_or_default();
    Ok(body.get("mode").and_then(|m| m.as_str()).unwrap_or("saved").to_string())
}

#[tauri::command]
async fn clear_connection_credentials(state: tauri::State<'_, SessionState>) -> Result<(), String> {
    delete_secret("proxy_url");
    delete_secret("proxy_token");
    delete_secret("supabase_url");
    delete_secret("supabase_anon_key");

    let _ = reqwest::Client::new()
        .post("http://127.0.0.1:8001/api/company-settings/reload-connection")
        .header("X-Session-Token", state.0.clone())
        .json(&serde_json::json!({
            "proxy_url": "",
            "proxy_token": "",
            "supabase_url": "",
            "supabase_anon_key": ""
        }))
        .send()
        .await;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let session_token = generate_session_token();
    let sidecar_token = session_token.clone();

    let mut builder = tauri::Builder::default()
        .manage(SessionState(session_token))
        .manage(SidecarPid(Mutex::new(None)))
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
                Ok(mut command) => {
                    command = command.env("LILVIAA_SESSION_TOKEN", &sidecar_token);
                    if let Some(v) = read_secret("proxy_url") {
                        command = command.env("LILVIAA_PROXY_URL", v);
                    }
                    if let Some(v) = read_secret("proxy_token") {
                        command = command.env("LILVIAA_PROXY_TOKEN", v);
                    }
                    if let Some(v) = read_secret("supabase_url") {
                        command = command.env("SUPABASE_URL", v);
                    }
                    if let Some(v) = read_secret("supabase_anon_key") {
                        command = command.env("SUPABASE_ANON_KEY", v);
                    }
                    match command.spawn() {
                        Ok((_rx, child)) => {
                            let pid = child.pid();
                            if let Ok(mut guard) = app.state::<SidecarPid>().0.lock() {
                                *guard = Some(pid);
                            }
                            println!("Successfully spawned backend sidecar (pid={})", pid);
                        }
                        Err(e) => println!("Failed to spawn backend sidecar: {}", e),
                    }
                }
                Err(e) => println!("Failed to create sidecar command: {}", e),
            }
            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                let window_clone = window.clone();
                let token = window.state::<SessionState>().0.clone();
                let sidecar_pid = window
                    .state::<SidecarPid>()
                    .0
                    .lock()
                    .ok()
                    .and_then(|g| *g);
                tauri::async_runtime::spawn(async move {
                    println!("Triggering backup before shutdown...");
                    let _ = window_clone.emit("app-closing", ());

                    let _ = reqwest::Client::new()
                        .post("http://127.0.0.1:8001/backup/trigger")
                        .header("X-Session-Token", token)
                        .send()
                        .await;

                    if let Some(pid) = sidecar_pid {
                        kill_sidecar_tree(pid);
                    }

                    println!("Backup completed. Shutting down.");
                    std::process::exit(0);
                });
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            get_session_token,
            get_connection_credentials_status,
            save_connection_credentials,
            clear_connection_credentials
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

