// RoForge desktop shell (Tauri v2).
//
// The desktop app is the same Next.js/TypeScript application served from a
// local Node process, wrapped in a native window. On launch it:
//   1. resolves (or creates) the local RoForge data directory,
//   2. starts the bundled Next.js server on 127.0.0.1 with ROFORGE_DB_PATH
//      pointing inside that data directory,
//   3. optionally starts the Roblox Studio bridge,
//   4. loads http://127.0.0.1:3000.
//
// Because the interface, database and project format are identical to the
// hosted site, projects move between desktop and web by exporting a project
// ZIP (or a full workspace ZIP) and importing it on the other side.

use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::Manager;

struct LocalState {
    server: Mutex<Option<Child>>,
    bridge: Mutex<Option<Child>>,
}

#[derive(Serialize)]
struct BridgeStatus {
    running: bool,
    url: String,
}

fn app_root(app: &tauri::AppHandle) -> PathBuf {
    if let Ok(dir) = std::env::var("ROFORGE_APP_DIR") {
        return PathBuf::from(dir);
    }
    app.path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn data_dir(app: &tauri::AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("roforge");
    let _ = fs::create_dir_all(&dir);
    dir
}

#[tauri::command]
fn start_local_server(app: tauri::AppHandle, state: tauri::State<LocalState>, port: u16) -> Result<String, String> {
    let mut guard = state.server.lock().map_err(|_| "state poisoned".to_string())?;
    if guard.is_some() {
        return Ok(format!("http://127.0.0.1:{port}"));
    }
    let root = app_root(&app);
    let data = data_dir(&app);
    let child = Command::new("node")
        .arg("server.js")
        .current_dir(&root)
        .env("PORT", port.to_string())
        .env("HOSTNAME", "127.0.0.1")
        .env("ROFORGE_DB_PATH", data.join("roforge.db").to_string_lossy().to_string())
        .env("ROFORGE_DATA_DIR", data.to_string_lossy().to_string())
        .env("NODE_ENV", "production")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("could not start the local RoForge server: {error}"))?;
    *guard = Some(child);
    Ok(format!("http://127.0.0.1:{port}"))
}

#[tauri::command]
fn stop_local_server(state: tauri::State<LocalState>) -> Result<(), String> {
    let mut guard = state.server.lock().map_err(|_| "state poisoned".to_string())?;
    if let Some(mut child) = guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
    Ok(())
}

#[tauri::command]
fn start_bridge(app: tauri::AppHandle, state: tauri::State<LocalState>) -> Result<BridgeStatus, String> {
    let mut guard = state.bridge.lock().map_err(|_| "state poisoned".to_string())?;
    let url = std::env::var("ROFORGE_BRIDGE_URL").unwrap_or_else(|_| "http://127.0.0.1:4477".to_string());
    if guard.is_some() {
        return Ok(BridgeStatus { running: true, url });
    }
    let root = app_root(&app);
    let child = Command::new("node")
        .arg("bridge/index.mjs")
        .current_dir(&root)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("could not start the Roblox Studio bridge: {error}"))?;
    *guard = Some(child);
    Ok(BridgeStatus { running: true, url })
}

#[tauri::command]
fn stop_bridge(state: tauri::State<LocalState>) -> Result<(), String> {
    let mut guard = state.bridge.lock().map_err(|_| "state poisoned".to_string())?;
    if let Some(mut child) = guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
    Ok(())
}

#[tauri::command]
fn project_directory(app: tauri::AppHandle) -> String {
    data_dir(&app).join("projects").to_string_lossy().to_string()
}

pub fn run() {
    tauri::Builder::default()
        .manage(LocalState {
            server: Mutex::new(None),
            bridge: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            start_local_server,
            stop_local_server,
            start_bridge,
            stop_bridge,
            project_directory
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let state = app.state::<LocalState>();
            let _ = start_local_server(handle.clone(), state, 3000);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running RoForge desktop");
}
