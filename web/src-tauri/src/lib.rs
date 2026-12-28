use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{fs, io::Cursor, path::{Component, Path, PathBuf}, thread, time::{Instant, SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tiny_http::{Header, Response, Server};
use zip::ZipArchive;

const RELEASE_MANIFEST: &str = "https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json";
const PAGES_MANIFEST: &str = "https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json";
const MAX_ARCHIVE_BYTES: usize = 1024 * 1024 * 1024;
const MAX_FILES: usize = 50000;
const MAX_UNPACKED_BYTES: u64 = 2 * 1024 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ResourceManifest { enabled: bool, version: String, url: String, sha256: String, #[serde(default)] size_bytes: u64 }
#[derive(Debug, Serialize, Deserialize)]
struct InstalledResources { version: String }

fn app_data(app: &AppHandle) -> Result<PathBuf, String> {
    let path = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}
fn valid_archive_url(value: &str) -> bool {
    value == "https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-resources.zip"
        || value == "https://ne0gl1tch20.github.io/techy-clicker/updates/techy-clicker-resources.zip"
}
fn valid_version(value: &str) -> bool {
    let parts: Vec<&str> = value.split('.').collect();
    parts.len() == 3 && parts.iter().all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))
}
#[tauri::command]
async fn get_resource_manifest() -> Result<ResourceManifest, String> {
    let client = reqwest::Client::builder().user_agent("TechyClicker-Windows-Bootloader").build().map_err(|e| e.to_string())?;
    let mut errors = Vec::new();
    for endpoint in [RELEASE_MANIFEST, PAGES_MANIFEST] {
        match client.get(endpoint).send().await {
            Ok(response) if response.status().is_success() => match response.json::<ResourceManifest>().await {
                Ok(manifest) if manifest.enabled && valid_version(&manifest.version) && valid_archive_url(&manifest.url)
                    && manifest.sha256.len() == 64 && manifest.sha256.chars().all(|c| c.is_ascii_hexdigit()) => return Ok(manifest),
                Ok(_) => errors.push(format!("{endpoint}: manifest failed validation")),
                Err(e) => errors.push(format!("{endpoint}: {e}")),
            },
            Ok(response) => errors.push(format!("{endpoint}: HTTP {}", response.status())),
            Err(e) => errors.push(format!("{endpoint}: {e}")),
        }
    }
    Err(format!("Could not retrieve a trusted resource manifest. {}", errors.join(" | ")))
}
#[tauri::command]
fn get_resource_status(app: AppHandle) -> Result<serde_json::Value, String> {
    let root = app_data(&app)?;
    let pointer = root.join("resource-current.json");
    if !pointer.exists() { return Ok(serde_json::json!({"version": null, "installed": false})); }
    let data: InstalledResources = serde_json::from_slice(&fs::read(pointer).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let folder = root.join("resources").join(&data.version);
    if !folder.join("index.html").is_file() { return Ok(serde_json::json!({"version": null, "installed": false})); }
    Ok(serde_json::json!({"version": data.version, "installed": true}))
}
fn emit_progress(window: &WebviewWindow, phase: &str, percent: f64, downloaded: u64, total: u64, speed: f64) {
    let _ = window.emit("resource-progress", serde_json::json!({"phase": phase, "percent": percent, "downloadedBytes": downloaded, "totalBytes": total, "bytesPerSecond": speed}));
}
#[tauri::command]
async fn install_resource_bundle(app: AppHandle, window: WebviewWindow, version: String, url: String, sha256: String) -> Result<(), String> {
    if !valid_version(&version) || !valid_archive_url(&url) || sha256.len() != 64 || !sha256.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("The requested resource package failed security validation.".into());
    }
    let client = reqwest::Client::builder().user_agent("TechyClicker-Windows-Bootloader").build().map_err(|e| e.to_string())?;
    emit_progress(&window, "connecting", -1.0, 0, 0, 0.0);
    let mut response = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() { return Err(format!("Resource download returned HTTP {}", response.status())); }
    let total = response.content_length().unwrap_or(0);
    if total > MAX_ARCHIVE_BYTES as u64 { return Err("The resource archive exceeds the 1 GB safety limit.".into()); }
    emit_progress(&window, "downloading", -1.0, 0, total, 0.0);
    let capacity = if total > 0 { total.min(32 * 1024 * 1024) as usize } else { 0 };
    let mut bytes = Vec::with_capacity(capacity);
    let mut downloaded = 0u64;
    let mut last_reported = 0u64;
    let mut last_report_at = Instant::now();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        downloaded = downloaded.saturating_add(chunk.len() as u64);
        if downloaded > MAX_ARCHIVE_BYTES as u64 || (total > 0 && downloaded > total) {
            return Err("The downloaded resource archive exceeded its declared size.".into());
        }
        bytes.extend_from_slice(&chunk);
        let elapsed = last_report_at.elapsed();
        if elapsed.as_millis() >= 120 || (total > 0 && downloaded == total) {
            let speed = (downloaded.saturating_sub(last_reported) as f64) / elapsed.as_secs_f64().max(0.001);
            let percent = if total > 0 { downloaded as f64 * 100.0 / total as f64 } else { -1.0 };
            emit_progress(&window, "downloading", percent, downloaded, total, speed);
            last_reported = downloaded;
            last_report_at = Instant::now();
        }
    }
    if bytes.is_empty() || bytes.len() > MAX_ARCHIVE_BYTES { return Err("The downloaded resource archive is empty or too large.".into()); }
    if total > 0 && downloaded != total { return Err("The resource download ended before all declared bytes arrived.".into()); }
    emit_progress(&window, "verifying", 85.0, downloaded, total.max(downloaded), 0.0);
    let actual = format!("{:x}", Sha256::digest(&bytes));
    if !actual.eq_ignore_ascii_case(&sha256) { return Err("Resource archive SHA-256 verification failed. The current game was not changed.".into()); }
    emit_progress(&window, "preparing", -1.0, downloaded, total.max(downloaded), 0.0);

    let root = app_data(&app)?;
    let resources = root.join("resources");
    fs::create_dir_all(&resources).map_err(|e| e.to_string())?;
    let staging = resources.join(format!(".staging-{version}-{}", std::process::id()));
    if staging.exists() { fs::remove_dir_all(&staging).map_err(|e| e.to_string())?; }
    fs::create_dir_all(&staging).map_err(|e| e.to_string())?;
    let archive_size = bytes.len() as u64;
    let result = (|| -> Result<(), String> {
        let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|e| format!("Invalid resource ZIP: {e}"))?;
        if archive.len() == 0 || archive.len() > MAX_FILES { return Err("Resource archive contains an invalid number of files.".into()); }
        let mut unpacked = 0u64;
        for index in 0..archive.len() {
            let mut entry = archive.by_index(index).map_err(|e| e.to_string())?;
            let enclosed = entry.enclosed_name().ok_or("Resource archive contains an unsafe file path.")?.to_path_buf();
            if enclosed.components().any(|c| !matches!(c, Component::Normal(_))) { return Err("Resource archive contains an unsafe file path.".into()); }
            unpacked = unpacked.saturating_add(entry.size());
            if unpacked > MAX_UNPACKED_BYTES { return Err("Expanded resources exceed the 2 GB safety limit.".into()); }
            let target = staging.join(enclosed);
            if entry.is_dir() { fs::create_dir_all(&target).map_err(|e| e.to_string())?; continue; }
            if let Some(parent) = target.parent() { fs::create_dir_all(parent).map_err(|e| e.to_string())?; }
            let mut output = fs::File::create(&target).map_err(|e| e.to_string())?;
            std::io::copy(&mut entry, &mut output).map_err(|e| e.to_string())?;
        }
        if !staging.join("index.html").is_file() { return Err("The resource archive does not contain the game entry point.".into()); }
        emit_progress(&window, "activating", 98.0, unpacked, unpacked, 0.0);
        let destination = resources.join(&version);
        if destination.exists() { fs::remove_dir_all(&destination).map_err(|e| e.to_string())?; }
        fs::rename(&staging, &destination).map_err(|e| e.to_string())?;
        let pointer = root.join("resource-current.json");
        let temp_pointer = root.join("resource-current.json.tmp");
        fs::write(&temp_pointer, serde_json::to_vec(&InstalledResources { version: version.clone() }).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
        fs::rename(&temp_pointer, &pointer).map_err(|e| e.to_string())?;
        Ok(())
    })();
    if result.is_err() { let _ = fs::remove_dir_all(&staging); }
    result?;
    emit_progress(&window, "complete", 100.0, archive_size, archive_size, 0.0);
    Ok(())
}
fn mime_type(path: &Path) -> &'static str {
    match path.extension().and_then(|x| x.to_str()).unwrap_or("").to_ascii_lowercase().as_str() {
        "html" => "text/html; charset=utf-8", "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8", "json" => "application/json", "svg" => "image/svg+xml",
        "png" => "image/png", "jpg" | "jpeg" => "image/jpeg", "webp" => "image/webp",
        "woff" | "woff2" => "font/woff2", "mp3" => "audio/mpeg", "ogg" => "audio/ogg",
        "mp4" => "video/mp4", "wasm" => "application/wasm", _ => "application/octet-stream"
    }
}
fn start_local_game_server(root: PathBuf) -> Result<u16, String> {
    let port: u16 = 47831;
    let server = Server::http(format!("127.0.0.1:{port}")).map_err(|e| format!("Could not start the persistent local game host on port {port}: {e}"))?;
    thread::spawn(move || {
        for request in server.incoming_requests() {
            let raw = request.url().split('?').next().unwrap_or("/");
            let relative = raw.trim_start_matches('/');
            let relative = if relative.is_empty() { "index.html" } else { relative };
            let requested = Path::new(relative);
            if requested.components().any(|c| !matches!(c, Component::Normal(_))) { let _ = request.respond(Response::empty(400)); continue; }
            let path = root.join(requested);
            let path = if path.is_dir() { path.join("index.html") } else { path };
            match fs::read(&path) {
                Ok(data) => {
                    let header = Header::from_bytes("Content-Type", mime_type(&path)).unwrap();
                    let _ = request.respond(Response::from_data(data).with_header(header));
                }
                Err(_) => { let _ = request.respond(Response::empty(404)); }
            }
        }
    });
    Ok(port)
}

fn directory_size(path: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(path) else { return 0; };
    entries.flatten().fold(0u64, |total, entry| {
        let Ok(metadata) = fs::symlink_metadata(entry.path()) else { return total; };
        if metadata.file_type().is_symlink() { return total; }
        if metadata.is_dir() { total.saturating_add(directory_size(&entry.path())) }
        else { total.saturating_add(metadata.len()) }
    })
}

fn resource_versions(root: &Path) -> Result<Vec<(String, PathBuf, u64, SystemTime)>, String> {
    let resources = root.join("resources");
    if !resources.exists() { return Ok(Vec::new()); }
    let mut versions = Vec::new();
    for entry in fs::read_dir(&resources).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let metadata = fs::symlink_metadata(&path).map_err(|e| e.to_string())?;
        if metadata.file_type().is_symlink() || !metadata.is_dir() { continue; }
        let Some(version) = entry.file_name().to_str().map(str::to_owned) else { continue; };
        if !valid_version(&version) || !path.join("index.html").is_file() { continue; }
        versions.push((version, path.clone(), directory_size(&path), metadata.modified().unwrap_or(SystemTime::UNIX_EPOCH)));
    }
    versions.sort_by(|a, b| b.3.cmp(&a.3).then_with(|| b.0.cmp(&a.0)));
    Ok(versions)
}

fn active_resource_version(root: &Path) -> Option<String> {
    let pointer = root.join("resource-current.json");
    let data: InstalledResources = serde_json::from_slice(&fs::read(pointer).ok()?).ok()?;
    if valid_version(&data.version) && root.join("resources").join(&data.version).join("index.html").is_file() {
        Some(data.version)
    } else { None }
}

#[tauri::command]
fn get_resource_storage(app: AppHandle) -> Result<serde_json::Value, String> {
    let root = app_data(&app)?;
    let versions = resource_versions(&root)?;
    let active = active_resource_version(&root);
    let rollback = versions.iter().find(|item| Some(item.0.as_str()) != active.as_deref()).map(|item| item.0.clone());
    let mut total_bytes = 0u64;
    let mut removable_bytes = 0u64;
    let items: Vec<serde_json::Value> = versions.iter().map(|(version, _, bytes, _)| {
        total_bytes = total_bytes.saturating_add(*bytes);
        let protected = Some(version.as_str()) == active.as_deref() || Some(version) == rollback.as_ref();
        if !protected { removable_bytes = removable_bytes.saturating_add(*bytes); }
        let reason = if Some(version.as_str()) == active.as_deref() { "Active game version" }
            else if Some(version) == rollback.as_ref() { "Rollback safety copy" }
            else { "Old version · removable" };
        serde_json::json!({"version": version, "bytes": bytes, "protected": protected, "reason": reason})
    }).collect();
    Ok(serde_json::json!({"items": items, "totalBytes": total_bytes, "removableBytes": removable_bytes, "cleanupBusy": false}))
}

#[tauri::command]
fn delete_past_resources(app: AppHandle) -> Result<serde_json::Value, String> {
    let root = app_data(&app)?;
    let versions = resource_versions(&root)?;
    let active = active_resource_version(&root);
    let rollback = versions.iter().find(|item| Some(item.0.as_str()) != active.as_deref()).map(|item| item.0.clone());
    let mut deleted_bundles = 0u64;
    let mut deleted_bytes = 0u64;
    for (version, path, bytes, _) in versions {
        if Some(version.as_str()) == active.as_deref() || Some(&version) == rollback.as_ref() { continue; }
        fs::remove_dir_all(path).map_err(|e| format!("Could not remove old resource version {version}: {e}"))?;
        deleted_bundles += 1;
        deleted_bytes = deleted_bytes.saturating_add(bytes);
    }
    Ok(serde_json::json!({"deletedBundles": deleted_bundles, "deletedBytes": deleted_bytes}))
}

#[tauri::command]
fn clear_downloaded_resources(app: AppHandle) -> Result<(), String> {
    let root = app_data(&app)?;
    let resources = root.join("resources");
    if resources.exists() { fs::remove_dir_all(resources).map_err(|e| e.to_string())?; }
    for name in ["resource-current.json", "resource-current.json.tmp"] {
        let path = root.join(name);
        if path.exists() { fs::remove_file(path).map_err(|e| e.to_string())?; }
    }
    app.exit(0);
    Ok(())
}

#[tauri::command]
async fn launch_game(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let root = app_data(&app)?;
    let pointer: InstalledResources = serde_json::from_slice(&fs::read(root.join("resource-current.json")).map_err(|_| "Game resources have not been installed yet.")?).map_err(|e| e.to_string())?;
    let game_root = root.join("resources").join(pointer.version);
    if !game_root.join("index.html").is_file() { return Err("The installed game entry point is missing.".into()); }
    let port = start_local_game_server(game_root)?;
    let channel = "windows-debug";
    let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}/index.html?tc-runtime={channel}")).map_err(|e| e.to_string())?;
    window.navigate(url).map_err(|e| e.to_string())
}

#[tauri::command]
async fn check_windows_app_update() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder().user_agent("TechyClicker-Windows-Updater").build().map_err(|e| e.to_string())?;
    let response = client.get("https://api.github.com/repos/ne0gl1tch20/techy-clicker/releases/tags/debug-latest")
        .header("Accept", "application/vnd.github+json").send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() { return Err(format!("GitHub Releases returned HTTP {}", response.status())); }
    let release: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;
    let asset = release.get("assets").and_then(|v| v.as_array())
        .and_then(|items| items.iter().find(|item| item.get("name").and_then(|v| v.as_str()) == Some("Techy.Clicker.Debug.Setup.exe")))
        .ok_or("The latest GitHub Release does not contain the Windows Debug installer.")?;
    let url = asset.get("browser_download_url").and_then(|v| v.as_str()).ok_or("The Windows installer download URL is missing.")?;
    if !url.starts_with("https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/") ||
       !url.ends_with("Techy.Clicker.Debug.Setup.exe") {
        return Err("The Windows installer URL failed security validation.".into());
    }
    let updated_at = asset.get("updated_at").and_then(|v| v.as_str()).unwrap_or("");
    let release_time = chrono::DateTime::parse_from_rfc3339(updated_at).map_err(|e| format!("Invalid Windows installer release timestamp: {e}"))?.timestamp() as u64;
    let executable = std::env::current_exe().map_err(|e| e.to_string())?;
    let installed_time = fs::metadata(executable).and_then(|m| m.modified()).unwrap_or(SystemTime::UNIX_EPOCH)
        .duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    // GitHub timestamps the asset just after the installer is built. Ignore that
    // small publication delay so a freshly installed copy is not flagged again.
    let update_available = release_time > installed_time.saturating_add(300);
    Ok(serde_json::json!({
        "updateAvailable": update_available,
        "installedVersion": env!("CARGO_PKG_VERSION"),
        "version": release.get("name").and_then(|v| v.as_str()).unwrap_or("Latest Debug installer"),
        "updatedAt": updated_at,
        "sizeBytes": asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0),
        "url": url
    }))
}
#[tauri::command]
fn open_windows_release() -> Result<(), String> {
    open::that("https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/Techy.Clicker.Debug.Setup.exe").map_err(|e| e.to_string())
}

#[tauri::command]
fn exit_app(app: AppHandle) { app.exit(0); }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![get_resource_manifest, get_resource_status, get_resource_storage, delete_past_resources, clear_downloaded_resources, install_resource_bundle, launch_game, check_windows_app_update, open_windows_release, exit_app])
        .run(tauri::generate_context!())
        .expect("error while running Techy Clicker Windows bootloader");
}
