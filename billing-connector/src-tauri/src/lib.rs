use serde::Serialize;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Emitter;
use tauri::Manager;
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

const KEYRING_SERVICE: &str = "Lilviaa Billing";

struct SessionState(String);
struct SidecarPid(Mutex<Option<u32>>);

#[derive(Clone, Serialize, Default)]
struct SidecarStatus {
    spawned: bool,
    exit_code: Option<i32>,
    last_error: Option<String>,
    log_path: String,
}

struct SidecarStatusState(Mutex<SidecarStatus>);

fn sidecar_log_path() -> PathBuf {
    #[cfg(windows)]
    let base = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    #[cfg(not(windows))]
    let base = std::env::var_os("HOME")
        .map(|h| PathBuf::from(h).join(".local").join("share"))
        .unwrap_or_else(|| PathBuf::from("."));

    let logs_dir = base.join("Lilviaa Billing").join("logs");
    let _ = std::fs::create_dir_all(&logs_dir);
    logs_dir.join("sidecar.log")
}

fn append_sidecar_log(path: &PathBuf, line: &str) {
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(f, "{}", line);
    }
}

fn kill_stale_sidecars() {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = std::process::Command::new("taskkill")
            .args(["/F", "/IM", "app-backend.exe"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
    }
}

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
fn get_sidecar_status(state: tauri::State<'_, SidecarStatusState>) -> SidecarStatus {
    state
        .0
        .lock()
        .map(|s| s.clone())
        .unwrap_or_default()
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

    let log_path = sidecar_log_path();
    let initial_status = SidecarStatus {
        spawned: false,
        exit_code: None,
        last_error: None,
        log_path: log_path.to_string_lossy().to_string(),
    };

    let mut builder = tauri::Builder::default()
        .manage(SessionState(session_token))
        .manage(SidecarPid(Mutex::new(None)))
        .manage(SidecarStatusState(Mutex::new(initial_status)))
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
            let log_file = sidecar_log_path();
            append_sidecar_log(&log_file, "=== Launching app-backend sidecar ===");
            // Ensure no orphaned sidecar from a previous run holds port 8001
            kill_stale_sidecars();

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
                        Ok((mut rx, child)) => {
                            let pid = child.pid();
                            if let Ok(mut guard) = app.state::<SidecarPid>().0.lock() {
                                *guard = Some(pid);
                            }
                            if let Ok(mut st) = app.state::<SidecarStatusState>().0.lock() {
                                st.spawned = true;
                                st.exit_code = None;
                                st.last_error = None;
                            }
                            append_sidecar_log(&log_file, &format!("Spawned sidecar pid={}", pid));
                            let app_handle = app.handle().clone();
                            tauri::async_runtime::spawn(async move {
                                while let Some(event) = rx.recv().await {
                                    match event {
                                        CommandEvent::Stdout(bytes) => {
                                            let msg = String::from_utf8_lossy(&bytes);
                                            append_sidecar_log(&log_file, msg.trim_end());
                                        }
                                        CommandEvent::Stderr(bytes) => {
                                            let msg = String::from_utf8_lossy(&bytes);
                                            append_sidecar_log(&log_file, msg.trim_end());
                                        }
                                        CommandEvent::Error(err) => {
                                            append_sidecar_log(&log_file, &format!("[error] {}", err));
                                            if let Ok(mut st) = app_handle.state::<SidecarStatusState>().0.lock() {
                                                st.last_error = Some(err);
                                            }
                                        }
                                        CommandEvent::Terminated(payload) => {
                                            append_sidecar_log(&log_file, &format!("[terminated] code={:?} signal={:?}", payload.code, payload.signal));
                                            if let Ok(mut st) = app_handle.state::<SidecarStatusState>().0.lock() {
                                                st.exit_code = payload.code;
                                            }
                                            break;
                                        }
                                        _ => {}
                                    }
                                }
                            });
                            println!("Successfully spawned backend sidecar (pid={})", pid);
                        }
                        Err(e) => {
                            let msg = format!("Failed to spawn backend sidecar: {}", e);
                            append_sidecar_log(&log_file, &msg);
                            if let Ok(mut st) = app.state::<SidecarStatusState>().0.lock() {
                                st.last_error = Some(msg.clone());
                            }
                            println!("{}", msg);
                        }
                    }
                }
                Err(e) => {
                    let msg = format!("Failed to create sidecar command: {}", e);
                    append_sidecar_log(&log_file, &msg);
                    if let Ok(mut st) = app.state::<SidecarStatusState>().0.lock() {
                        st.last_error = Some(msg.clone());
                    }
                    println!("{}", msg);
                }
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
                        .timeout(std::time::Duration::from_secs(6))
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
            get_sidecar_status,
            get_connection_credentials_status,
            save_connection_credentials,
            clear_connection_credentials
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

