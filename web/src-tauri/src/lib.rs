use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{fs, io::Cursor, path::{Component, Path, PathBuf}, process::Command, sync::{atomic::{AtomicBool, Ordering}, Arc, Mutex, OnceLock, RwLock}, thread, time::{Instant, SystemTime}};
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

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WindowsNotificationInput {
    id: String,
    title: String,
    body: String,
    deliver_at: String,
    #[serde(default)]
    save_slot_id: String,
}

fn task_hash(value: &str) -> String {
    let mut hash = 2166136261u32;
    for byte in value.as_bytes() { hash ^= *byte as u32; hash = hash.wrapping_mul(16777619); }
    format!("{hash:08x}")
}

fn xml_escape(value: &str) -> String {
    value.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&apos;")
}

fn compare_versions(left: &str, right: &str) -> std::cmp::Ordering {
    let parse = |value: &str| value.split('.').map(|part| part.parse::<u64>().unwrap_or(0)).collect::<Vec<_>>();
    parse(left).cmp(&parse(right))
}

fn delete_scheduled_task(name: &str) {
    let _ = Command::new("schtasks.exe").args(["/Delete", "/TN", name, "/F"]).output();
}

#[tauri::command]
fn get_windows_app_stamp() -> serde_json::Value {
    serde_json::json!({
        "version": env!("CARGO_PKG_VERSION"),
        "buildNumber": env!("TC_BUILD_NUMBER"),
        "commit": env!("TC_COMMIT_SHA"),
        "builtAtEpoch": env!("TC_BUILD_EPOCH"),
        "product": "Techy Clicker Debug"
    })
}

#[tauri::command]
fn sync_windows_notifications(app: AppHandle, items: Vec<WindowsNotificationInput>, enabled: bool, suppress_while_active: bool) -> Result<serde_json::Value, String> {
    let root = app_data(&app)?.join("windows-notifications");
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    let registry_path = root.join("scheduled.json");
    let previous: Vec<String> = serde_json::from_slice(&fs::read(&registry_path).unwrap_or_default()).unwrap_or_default();
    let mut cancelled = 0u64;
    for task in &previous { delete_scheduled_task(task); cancelled += 1; }
    for entry in fs::read_dir(&root).map_err(|e| e.to_string())?.flatten() {
        let _ = fs::remove_file(entry.path());
    }
    let mut tasks: Vec<String> = Vec::new();
    if enabled {
        for item in items.into_iter().take(10) {
            if item.id.is_empty() || item.id.len() > 128 || item.title.trim().is_empty() { continue; }
            let deliver_at = chrono::DateTime::parse_from_rfc3339(&item.deliver_at)
                .map_err(|e| format!("Invalid scheduled notification time: {e}"))?;
            let now = chrono::Utc::now();
            if deliver_at <= now || deliver_at > now + chrono::Duration::days(31) { continue; }
            let identity = format!("{}::{}", item.save_slot_id, item.id);
            let task_name = format!("TechyClicker-{}", task_hash(&identity));
            let script_path = root.join(format!("{}.ps1", task_hash(&identity)));
            let xml_path = root.join(format!("{}.xml", task_hash(&identity)));
            let toast_xml = format!(
                "<toast><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual></toast>",
                xml_escape(&item.title.chars().take(100).collect::<String>()),
                xml_escape(&item.body.chars().take(300).collect::<String>())
            );
            let encoded = base64_encode(toast_xml.as_bytes());
            let suppress_ps = if suppress_while_active { "$true" } else { "$false" };
            let script = format!(r#"$ErrorActionPreference = 'Stop'
$suppress_while_active = {suppress_ps}
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
$raw = [Convert]::FromBase64String('{encoded}')
$toastXml = [Text.Encoding]::UTF8.GetString($raw)
$document = New-Object Windows.Data.Xml.Dom.XmlDocument
$document.LoadXml($toastXml)
$toast = [Windows.UI.Notifications.ToastNotification]::new($document)
if ($suppress_while_active) {{
  while (Get-Process -Name 'techy-clicker-debug' -ErrorAction SilentlyContinue) {{ Start-Sleep -Seconds 15 }}
}}
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('TechyClicker.Debug')
$notifier.Show($toast)
"#);
            fs::write(&script_path, script).map_err(|e| e.to_string())?;
            let script_arg = xml_escape(&script_path.to_string_lossy());
            let boundary = deliver_at.with_timezone(&chrono::Utc).format("%Y-%m-%dT%H:%M:%SZ").to_string();
            let task_xml = format!(r#"<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
<RegistrationInfo><Description>Techy Clicker scheduled local notification</Description></RegistrationInfo>
<Triggers><TimeTrigger><StartBoundary>{boundary}</StartBoundary><Enabled>true</Enabled></TimeTrigger></Triggers>
<Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><StartWhenAvailable>true</StartWhenAvailable><Enabled>true</Enabled><Hidden>true</Hidden><ExecutionTimeLimit>PT24H</ExecutionTimeLimit></Settings>
<Actions Context="Author"><Exec><Command>powershell.exe</Command><Arguments>-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File &quot;{script_arg}&quot;</Arguments></Exec></Actions>
</Task>"#);
            // Task Scheduler requires UTF-16 XML files.
            let mut utf16: Vec<u8> = vec![0xFF, 0xFE];
            for unit in task_xml.encode_utf16() { utf16.extend_from_slice(&unit.to_le_bytes()); }
            fs::write(&xml_path, utf16).map_err(|e| e.to_string())?;
            let xml_path_arg = xml_path.to_string_lossy().to_string();
            let output = Command::new("schtasks.exe").args(["/Create", "/TN", task_name.as_str(), "/XML", xml_path_arg.as_str(), "/F"]).output().map_err(|e| e.to_string())?;
            if !output.status.success() {
                let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
                for created in &tasks { delete_scheduled_task(created); }
                return Err(format!("Windows could not schedule a notification: {message}"));
            }
            tasks.push(task_name);
        }
    }
    fs::write(&registry_path, serde_json::to_vec(&tasks).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    Ok(serde_json::json!({"ok": true, "scheduled": tasks.len(), "cancelled": cancelled}))
}


fn validate_save_storage_key(key: &str) -> Result<(), String> {
    if key.is_empty() || key.len() > 80 || !key.chars().all(|ch| ch.is_ascii_alphanumeric() || "._-".contains(ch)) {
        return Err("Invalid save storage key.".into());
    }
    Ok(())
}

// All Windows save data lives under the Tauri bundle identifier:
// %LOCALAPPDATA%\\com.ne0gl1tch.techyclicker\\save-storage\\
fn windows_save_storage_file(app: &AppHandle, key: &str) -> Result<PathBuf, String> {
    validate_save_storage_key(key)?;
    let root = app.path().app_local_data_dir().map_err(|error| format!("Could not resolve the Techy Clicker app data directory: {error}"))?.join("save-storage");
    fs::create_dir_all(&root).map_err(|error| format!("Could not create Windows save storage: {error}"))?;
    Ok(root.join(format!("{key}.json")))
}

// Read-only legacy location used by earlier Windows builds. Keep it intact after migration.
fn legacy_windows_save_storage_file(key: &str) -> Result<PathBuf, String> {
    validate_save_storage_key(key)?;
    let local = std::env::var("LOCALAPPDATA").map_err(|_| "Windows LOCALAPPDATA is unavailable.".to_string())?;
    Ok(PathBuf::from(local).join("Techy Clicker").join("save-storage").join(format!("{key}.json")))
}

#[tauri::command]
fn read_save_storage(app: AppHandle, key: String) -> Result<serde_json::Value, String> {
    let path = windows_save_storage_file(&app, &key)?;
    if !path.is_file() {
        let legacy = legacy_windows_save_storage_file(&key)?;
        if !legacy.is_file() { return Ok(serde_json::json!({"found": false})); }
        let metadata = fs::metadata(&legacy).map_err(|error| error.to_string())?;
        if metadata.len() > 64 * 1024 * 1024 { return Err("Stored save data exceeds the 64 MB safety limit.".into()); }
        let legacy_value = fs::read_to_string(&legacy).map_err(|error| format!("Could not read legacy Windows save storage: {error}"))?;
        let parsed: serde_json::Value = serde_json::from_str(&legacy_value).map_err(|_| "Legacy save storage contains invalid JSON; the original file was preserved.".to_string())?;
        if !parsed.is_object() && !parsed.is_array() { return Err("Legacy save storage has an invalid data format; the original file was preserved.".into()); }
        let temporary = path.with_extension("json.migrate");
        fs::write(&temporary, legacy_value.as_bytes()).map_err(|error| format!("Could not stage legacy save migration: {error}"))?;
        fs::rename(&temporary, &path).map_err(|error| format!("Could not activate legacy save migration: {error}"))?;
    }
    let metadata = fs::metadata(&path).map_err(|error| error.to_string())?;
    if metadata.len() > 64 * 1024 * 1024 { return Err("Stored save data exceeds the 64 MB safety limit.".into()); }
    let value = fs::read_to_string(path).map_err(|error| format!("Could not read Windows save storage: {error}"))?;
    Ok(serde_json::json!({"found": true, "value": value}))
}

#[tauri::command]
fn write_save_storage(app: AppHandle, key: String, value: String) -> Result<serde_json::Value, String> {
    if value.len() > 64 * 1024 * 1024 { return Err("Save data exceeds the 64 MB safety limit.".into()); }
    let parsed: serde_json::Value = serde_json::from_str(&value).map_err(|_| "Save storage accepts valid JSON only.".to_string())?;
    if !parsed.is_object() && !parsed.is_array() { return Err("Save storage root must be a JSON object or array.".into()); }
    let path = windows_save_storage_file(&app, &key)?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, value.as_bytes()).map_err(|error| format!("Could not stage Windows save data: {error}"))?;
    fs::rename(&temporary, &path).map_err(|error| format!("Could not activate Windows save data: {error}"))?;
    Ok(serde_json::json!({"written": true, "bytes": value.len()}))
}

#[tauri::command]
fn remove_save_storage(app: AppHandle, key: String) -> Result<serde_json::Value, String> {
    let path = windows_save_storage_file(&app, &key)?;
    if path.exists() { fs::remove_file(path).map_err(|error| format!("Could not delete Windows save data: {error}"))?; }
    let legacy = legacy_windows_save_storage_file(&key)?;
    if legacy.exists() { fs::remove_file(legacy).map_err(|error| format!("Could not delete legacy Windows save data: {error}"))?; }
    Ok(serde_json::json!({"deleted": true}))
}

fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for chunk in bytes.chunks(3) {
        let a = chunk[0] as u32;
        let b = chunk.get(1).copied().unwrap_or(0) as u32;
        let c = chunk.get(2).copied().unwrap_or(0) as u32;
        let value = (a << 16) | (b << 8) | c;
        out.push(TABLE[((value >> 18) & 63) as usize] as char);
        out.push(TABLE[((value >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 { TABLE[((value >> 6) & 63) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { TABLE[(value & 63) as usize] as char } else { '=' });
    }
    out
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
// Keep one localhost server for the lifetime of the app. Resource updates only
// switch the directory it serves, so reloading the WebView never binds the port twice.
struct LocalGameHost {
    root: Arc<RwLock<PathBuf>>,
    running: Arc<AtomicBool>,
}
static LOCAL_GAME_HOST: OnceLock<Mutex<Option<LocalGameHost>>> = OnceLock::new();

fn start_local_game_server(root: PathBuf) -> Result<u16, String> {
    const PORT: u16 = 47831;
    let host_slot = LOCAL_GAME_HOST.get_or_init(|| Mutex::new(None));
    let mut host = host_slot.lock().map_err(|_| "The local game host state is unavailable.".to_string())?;

    if let Some(existing) = host.as_ref() {
        if existing.running.load(Ordering::Acquire) {
            *existing.root.write().map_err(|_| "The local game host directory lock is unavailable.".to_string())? = root;
            return Ok(PORT);
        }
    }

    let server = Server::http(format!("127.0.0.1:{PORT}"))
        .map_err(|e| format!("Could not start the persistent local game host on port {PORT}: {e}"))?;
    let active_root = Arc::new(RwLock::new(root));
    let running = Arc::new(AtomicBool::new(true));
    let request_root = Arc::clone(&active_root);
    let server_running = Arc::clone(&running);

    thread::spawn(move || {
        for request in server.incoming_requests() {
            let raw = request.url().split('?').next().unwrap_or("/");
            let relative = raw.trim_start_matches('/');
            let relative = if relative.is_empty() { "index.html" } else { relative };
            let requested = Path::new(relative);
            if requested.components().any(|c| !matches!(c, Component::Normal(_))) {
                let _ = request.respond(Response::empty(400));
                continue;
            }
            let root = match request_root.read() {
                Ok(path) => path.clone(),
                Err(_) => {
                    let _ = request.respond(Response::empty(500));
                    continue;
                }
            };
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
        server_running.store(false, Ordering::Release);
    });

    *host = Some(LocalGameHost { root: active_root, running });
    Ok(PORT)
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

fn navigate_to_installed_game(app: &AppHandle, window: &WebviewWindow) -> Result<bool, String> {
    let root = app_data(app)?;
    let pointer_path = root.join("resource-current.json");
    if !pointer_path.is_file() { return Ok(false); }
    let pointer: InstalledResources = serde_json::from_slice(&fs::read(pointer_path).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    if !valid_version(&pointer.version) { return Ok(false); }
    let game_root = root.join("resources").join(&pointer.version);
    if !game_root.join("index.html").is_file() { return Ok(false); }
    let port = start_local_game_server(game_root)?;
    let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}/index.html?tc-runtime=windows-debug&tc-resource-version={}", pointer.version)).map_err(|e| e.to_string())?;
    window.navigate(url).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn launch_game(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if navigate_to_installed_game(&app, &window)? { Ok(()) }
    else { Err("Game resources have not been installed. Open the bootstrap to install them.".into()) }
}

#[tauri::command]
async fn check_windows_app_update() -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder().user_agent("TechyClicker-Windows-Updater").build().map_err(|e| e.to_string())?;
    let response = client.get("https://api.github.com/repos/ne0gl1tch20/techy-clicker/releases/tags/debug-latest")
        .header("Accept", "application/vnd.github+json").send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() { return Err(format!("GitHub Releases returned HTTP {}", response.status())); }
    let release: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;
    let asset = release.get("assets").and_then(|v| v.as_array())
        .and_then(|items| items.iter().find(|item| {
            let name = item.get("name").and_then(|v| v.as_str()).unwrap_or("");
            name.starts_with("techy-clicker-windows-v") && name.ends_with(".exe") && name.contains("-build-")
        })).ok_or("The latest GitHub Release does not contain a stamped Windows installer.")?;
    let name = asset.get("name").and_then(|v| v.as_str()).ok_or("The Windows installer filename is missing.")?;
    let rest = name.strip_prefix("techy-clicker-windows-v").and_then(|s| s.strip_suffix(".exe")).ok_or("The Windows installer filename is invalid.")?;
    let (version, build_part) = rest.split_once("-build-").ok_or("The Windows installer build stamp is missing.")?;
    let (build_number, commit) = build_part.split_once('-').ok_or("The Windows installer commit stamp is missing.")?;
    if !valid_version(version) || build_number.parse::<u64>().is_err() || commit.len() < 7 || !commit.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("The latest Windows installer stamp failed validation.".into());
    }
    let url = asset.get("browser_download_url").and_then(|v| v.as_str()).ok_or("The Windows installer download URL is missing.")?;
    if !url.starts_with("https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/") || !url.ends_with(name) {
        return Err("The Windows installer URL failed security validation.".into());
    }
    let installed_build = env!("TC_BUILD_NUMBER").parse::<u64>().unwrap_or(0);
    let installed_version = env!("CARGO_PKG_VERSION");
    let version_order = compare_versions(version, installed_version);
    let latest_build = build_number.parse::<u64>().unwrap_or(0);
    let update_available = version_order.is_gt() || (version_order.is_eq() && latest_build > installed_build);
    Ok(serde_json::json!({
        "updateAvailable": update_available,
        "installedStamp": {"version": installed_version, "buildNumber": env!("TC_BUILD_NUMBER"), "commit": env!("TC_COMMIT_SHA")},
        "latestStamp": {"version": version, "buildNumber": build_number, "commit": commit},
        "installedVersion": installed_version, "version": version, "buildNumber": build_number,
        "installerName": name, "updatedAt": asset.get("updated_at").and_then(|v| v.as_str()).unwrap_or(""),
        "sizeBytes": asset.get("size").and_then(|v| v.as_u64()).unwrap_or(0), "url": url,
        "sha256": asset.get("digest").and_then(|v| v.as_str()).and_then(|v| v.strip_prefix("sha256:")).unwrap_or("")
    }))
}
#[cfg(windows)]
#[tauri::command]
async fn download_and_install_windows_app_update(app: AppHandle, url: String, sha256: String) -> Result<(), String> {
    if !url.starts_with("https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-windows-v")
        || !url.ends_with(".exe") || sha256.len() != 64 || !sha256.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("The Windows update package failed security validation.".into());
    }
    let name = url.rsplit('/').next().ok_or("The Windows update filename is missing.")?;
    if !name.chars().all(|c| c.is_ascii_alphanumeric() || ".-_".contains(c)) {
        return Err("The Windows update filename is invalid.".into());
    }
    let client = reqwest::Client::builder().user_agent("TechyClicker-Windows-Updater").build().map_err(|e| e.to_string())?;
    let response = client.get(&url).send().await.map_err(|e| format!("Could not download the Windows update: {e}"))?;
    if !response.status().is_success() { return Err(format!("Windows update download returned HTTP {}", response.status())); }
    if response.content_length().is_some_and(|size| size > 100 * 1024 * 1024) {
        return Err("The Windows update package exceeds the 100 MB safety limit.".into());
    }
    let bytes = response.bytes().await.map_err(|e| format!("Windows update download was interrupted: {e}"))?;
    if bytes.is_empty() || bytes.len() > 100 * 1024 * 1024 {
        return Err("The downloaded Windows update has an invalid size.".into());
    }
    let actual_hash = format!("{:x}", Sha256::digest(&bytes));
    if !actual_hash.eq_ignore_ascii_case(&sha256) {
        return Err("The Windows update failed SHA-256 verification. Nothing was installed.".into());
    }

    let temp_root = std::env::temp_dir().join("TechyClickerUpdater");
    fs::create_dir_all(&temp_root).map_err(|e| format!("Could not prepare temporary update storage: {e}"))?;
    let stamp = SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e| e.to_string())?.as_millis();
    let installer_path = temp_root.join(format!("{stamp}-{name}"));
    let script_path = temp_root.join(format!("{stamp}-install-update.ps1"));
    fs::write(&installer_path, &bytes).map_err(|e| format!("Could not stage the verified Windows update: {e}"))?;
    let app_path = std::env::current_exe().map_err(|e| format!("Could not locate the installed Techy Clicker executable: {e}"))?;
    let script = r#"param([int]$ParentPid, [string]$InstallerPath, [string]$AppPath)
$ErrorActionPreference = 'Stop'
try {
  while (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 400 }
  $installer = Start-Process -FilePath $InstallerPath -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-') -Verb RunAs -Wait -PassThru
  if ($installer.ExitCode -ne 0) { throw "The installer exited with code $($installer.ExitCode)." }
  Start-Process -FilePath $AppPath
} catch {
  try { Start-Process -FilePath $AppPath } catch {}
} finally {
  Start-Sleep -Seconds 2
  Remove-Item -LiteralPath $InstallerPath -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
}
"#;
    if let Err(error) = fs::write(&script_path, script) {
        let _ = fs::remove_file(&installer_path);
        return Err(format!("Could not prepare the Windows update installer: {error}"));
    }
    use std::os::windows::process::CommandExt;
    let helper = Command::new("powershell.exe")
        .creation_flags(0x08000000)
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File"])
        .arg(&script_path)
        .arg(std::process::id().to_string())
        .arg(&installer_path)
        .arg(&app_path)
        .spawn();
    if let Err(error) = helper {
        let _ = fs::remove_file(&installer_path);
        let _ = fs::remove_file(&script_path);
        return Err(format!("Could not start the Windows update helper: {error}"));
    }
    let _ = app.emit("windows-app-update-progress", serde_json::json!({"phase":"ready-to-install","verified":true}));
    app.exit(0);
    Ok(())
}
#[cfg(not(windows))]
#[tauri::command]
async fn download_and_install_windows_app_update(_app: AppHandle, _url: String, _sha256: String) -> Result<(), String> {
    Err("Automatic Windows app updates are available only in the Windows desktop app.".into())
}
#[tauri::command]
fn open_windows_release(url: String) -> Result<(), String> {
    if !url.starts_with("https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-windows-v") || !url.ends_with(".exe") {
        return Err("The Windows installer URL failed security validation.".into());
    }
    open::that(url).map_err(|e| e.to_string())
}


#[cfg(windows)]
const TECHY_BLE_SERVICE: &str = "8d7a0001-5c4b-4f2a-9e31-544543484359";
#[cfg(windows)]
const TECHY_BLE_CONTROL: &str = "8d7a0002-5c4b-4f2a-9e31-544543484359";
#[cfg(windows)]
const TECHY_BLE_DATA: &str = "8d7a0003-5c4b-4f2a-9e31-544543484359";

#[cfg(windows)]
async fn windows_ble_adapter() -> Result<btleplug::platform::Adapter, String> {
    use btleplug::api::Manager as _;
    let manager = btleplug::platform::Manager::new().await.map_err(|e| format!("Could not initialize Windows Bluetooth: {e}"))?;
    let adapters = manager.adapters().await.map_err(|e| format!("Could not enumerate Windows Bluetooth adapters: {e}"))?;
    adapters.into_iter().next().ok_or_else(|| "No Bluetooth LE adapter is available on this Windows device.".to_string())
}

#[cfg(windows)]
#[tauri::command]
async fn windows_ble_discover() -> Result<Vec<serde_json::Value>, String> {
    use btleplug::api::{Central, ScanFilter};
    use btleplug::api::Peripheral as _;
    use std::time::Duration;
    let adapter = windows_ble_adapter().await?;
    let service = uuid::Uuid::parse_str(TECHY_BLE_SERVICE).map_err(|e| e.to_string())?;
    adapter.start_scan(ScanFilter { services: vec![service], ..Default::default() }).await
        .map_err(|e| format!("Could not start Windows Bluetooth discovery: {e}"))?;
    tokio::time::sleep(Duration::from_secs(6)).await;
    let peripherals_result = adapter.peripherals().await;
    let _ = adapter.stop_scan().await;
    let peripherals = peripherals_result.map_err(|e| format!("Could not read nearby Bluetooth devices: {e}"))?;
    let mut devices = Vec::new();
    for peripheral in peripherals {
        let Ok(Some(properties)) = peripheral.properties().await else { continue; };
        if properties.services.iter().any(|item| *item == service) {
            devices.push(serde_json::json!({
                "id": peripheral.id().to_string(),
                "name": properties.local_name.unwrap_or_else(|| "Techy Clicker device".into()),
                "rssi": properties.rssi.unwrap_or(0),
                "transport": "bluetooth-le"
            }));
        }
    }
    Ok(devices)
}

#[cfg(not(windows))]
#[tauri::command]
async fn windows_ble_discover() -> Result<Vec<serde_json::Value>, String> {
    Err("Native Windows Bluetooth discovery is available only in the Windows app.".into())
}

#[cfg(windows)]
#[tauri::command]
async fn windows_ble_send(app: AppHandle, device_id: String, payload: String) -> Result<serde_json::Value, String> {
    use btleplug::api::{Central, Peripheral as _, ScanFilter, WriteType};
    use futures_util::StreamExt;
    use std::time::Duration;
    use uuid::Uuid;

    const MAX_BYTES: usize = 12 * 1024 * 1024;
    if payload.is_empty() || payload.len() > MAX_BYTES {
        return Err("Bluetooth save package exceeds the 12 MB transfer limit.".into());
    }
    let service_uuid = Uuid::parse_str(TECHY_BLE_SERVICE).map_err(|e| e.to_string())?;
    let control_uuid = Uuid::parse_str(TECHY_BLE_CONTROL).map_err(|e| e.to_string())?;
    let data_uuid = Uuid::parse_str(TECHY_BLE_DATA).map_err(|e| e.to_string())?;
    let adapter = windows_ble_adapter().await?;
    adapter.start_scan(ScanFilter { services: vec![service_uuid], ..Default::default() }).await
        .map_err(|e| format!("Could not scan for the receiving device: {e}"))?;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let peripherals_result = adapter.peripherals().await;
    let _ = adapter.stop_scan().await;
    let peripherals = peripherals_result.map_err(|e| format!("Could not inspect nearby Bluetooth devices: {e}"))?;
    let peripheral = peripherals.into_iter().find(|item| item.id().to_string() == device_id)
        .ok_or_else(|| "The selected Techy Clicker device is no longer nearby. Scan again.".to_string())?;

    peripheral.connect().await.map_err(|e| format!("Could not connect to the receiving device: {e}"))?;
    let result = async {
        peripheral.discover_services().await.map_err(|e| format!("Could not inspect the receiver's Bluetooth service: {e}"))?;
        let characteristics = peripheral.characteristics();
        let control = characteristics.iter().find(|item| item.uuid == control_uuid)
            .ok_or_else(|| "The receiver is missing its transfer control characteristic.".to_string())?.clone();
        let data = characteristics.iter().find(|item| item.uuid == data_uuid)
            .ok_or_else(|| "The receiver is missing its save-data characteristic.".to_string())?.clone();
        let mut notifications = peripheral.notifications().await.map_err(|e| format!("Could not listen for receiver approval: {e}"))?;
        peripheral.subscribe(&control).await.map_err(|e| format!("Could not subscribe to receiver responses: {e}"))?;

        let digest = Sha256::digest(payload.as_bytes());
        let hash = digest.iter().map(|byte| format!("{byte:02x}")).collect::<String>();
        let offer = serde_json::json!({"kind":"offer","size":payload.len(),"sha256":hash}).to_string();
        let offer_bytes = offer.as_bytes();
        if offer_bytes.len() > u16::MAX as usize { return Err("Bluetooth offer metadata is unexpectedly large.".into()); }
        let first_len = offer_bytes.len().min(17);
        let mut first_frame = vec![0x7e, (offer_bytes.len() >> 8) as u8, (offer_bytes.len() & 0xff) as u8];
        first_frame.extend_from_slice(&offer_bytes[..first_len]);
        peripheral.write(&control, &first_frame, WriteType::WithResponse).await
            .map_err(|e| format!("Could not send the transfer offer: {e}"))?;
        for part in offer_bytes[first_len..].chunks(19) {
            let mut frame = Vec::with_capacity(part.len() + 1);
            frame.push(0x7f);
            frame.extend_from_slice(part);
            peripheral.write(&control, &frame, WriteType::WithResponse).await
                .map_err(|e| format!("Could not send transfer offer metadata: {e}"))?;
        }

        let approval = tokio::time::timeout(Duration::from_secs(120), async {
            while let Some(notification) = notifications.next().await {
                if notification.uuid != control_uuid { continue; }
                if let Ok(packet) = serde_json::from_slice::<serde_json::Value>(&notification.value) {
                    match packet.get("kind").and_then(|value| value.as_str()).unwrap_or("") {
                        "accept" => return Ok(()),
                        "reject" => return Err("The receiving device declined or rejected the transfer.".to_string()),
                        _ => {}
                    }
                }
            }
            Err("The receiving device disconnected before approving the transfer.".to_string())
        }).await.map_err(|_| "The receiving device did not approve the transfer within two minutes.".to_string())??;
        let _ = approval;

        // Use the OS-negotiated ATT MTU. Windows exposes the negotiated value
        // through btleplug; cap characteristic writes at the 512-byte GATT limit.
        let chunk_size = peripheral.mtu().saturating_sub(3).clamp(20, 512) as usize;
        let total_bytes = payload.len();
        let mut sent_bytes = 0usize;
        for chunk in payload.as_bytes().chunks(chunk_size) {
            peripheral.write(&data, chunk, WriteType::WithResponse).await
                .map_err(|e| format!("Bluetooth transfer stalled while sending data: {e}"))?;
            sent_bytes += chunk.len();
            let _ = app.emit("transferProgress", serde_json::json!({"sent": sent_bytes, "total": total_bytes}));
        }
        peripheral.write(&control, br#"{"kind":"finish"}"#, WriteType::WithResponse).await
            .map_err(|e| format!("Could not finish the Bluetooth transfer: {e}"))?;

        tokio::time::timeout(Duration::from_secs(90), async {
            while let Some(notification) = notifications.next().await {
                if notification.uuid != control_uuid { continue; }
                if let Ok(packet) = serde_json::from_slice::<serde_json::Value>(&notification.value) {
                    match packet.get("kind").and_then(|value| value.as_str()).unwrap_or("") {
                        "complete" => return Ok(()),
                        "reject" => return Err("The receiver rejected the package after integrity verification.".to_string()),
                        _ => {}
                    }
                }
            }
            Err("The receiving device disconnected before confirming the transfer.".to_string())
        }).await.map_err(|_| "The receiver did not confirm the completed transfer.".to_string())??;
        Ok::<(), String>(())
    }.await;
    let _ = peripheral.disconnect().await;
    result?;
    Ok(serde_json::json!({"sent":true,"verified":true}))
}

#[cfg(not(windows))]
#[tauri::command]
async fn windows_ble_send(_device_id: String, _payload: String) -> Result<serde_json::Value, String> {
    Err("Native Windows Bluetooth transfer is available only in the Windows app.".into())
}



#[cfg(windows)]
const TECHY_BLE_MAX_BYTES: usize = 12 * 1024 * 1024;
#[cfg(windows)]
static WINDOWS_BLE_RECEIVER: OnceLock<Mutex<Option<WindowsBleReceiver>>> = OnceLock::new();

#[cfg(windows)]
struct WindowsBleTransferData {
    expected_bytes: usize,
    expected_hash: String,
    accepted: bool,
    incoming: Vec<u8>,
    control_expected: usize,
    control_assembly: Vec<u8>,
    offer_generation: u64,
    received_payload: Option<String>,
}

#[cfg(windows)]
struct WindowsBleReceiver {
    provider: windows::Devices::Bluetooth::GenericAttributeProfile::GattServiceProvider,
    control: windows::Devices::Bluetooth::GenericAttributeProfile::GattLocalCharacteristic,
    data: windows::Devices::Bluetooth::GenericAttributeProfile::GattLocalCharacteristic,
    transfer: Arc<Mutex<WindowsBleTransferData>>,
    control_token: i64,
    data_token: i64,
}

#[cfg(windows)]
struct WindowsComApartment {
    uninitialize_on_drop: bool,
}

#[cfg(windows)]
impl Drop for WindowsComApartment {
    fn drop(&mut self) {
        // CoUninitialize must only balance a successful CoInitializeEx call
        // made by this guard on the current thread.
        if self.uninitialize_on_drop {
            unsafe { windows::Win32::System::Com::CoUninitialize(); }
        }
    }
}

#[cfg(windows)]
fn windows_com_mta() -> Result<WindowsComApartment, String> {
    let result = unsafe {
        windows::Win32::System::Com::CoInitializeEx(
            None,
            windows::Win32::System::Com::COINIT_MULTITHREADED,
        )
    };
    if result.is_ok() {
        return Ok(WindowsComApartment { uninitialize_on_drop: true });
    }
    // Tauri/Windows may already have initialized this thread as STA.
    // RPC_E_CHANGED_MODE (0x80010106) means COM is already usable in that
    // apartment; do not fail the BLE receiver or uninitialize COM initialized by another component.
    if result.0 as u32 == 0x80010106 {
        return Ok(WindowsComApartment { uninitialize_on_drop: false });
    }
    Err(format!("Could not initialize the Windows COM runtime: {result:?}"))
}

#[cfg(windows)]
fn windows_ble_receiver_state() -> &'static Mutex<Option<WindowsBleReceiver>> {
    WINDOWS_BLE_RECEIVER.get_or_init(|| Mutex::new(None))
}

#[cfg(windows)]
fn windows_ble_notify_control(value: &str) -> Result<(), String> {
    let _com_apartment = windows_com_mta()?;
    use windows::Storage::Streams::DataWriter;
    let characteristic = {
        let guard = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?;
        guard.as_ref().map(|receiver| receiver.control.clone())
            .ok_or_else(|| "Windows Bluetooth receiver is not active.".to_string())?
    };
    let writer = DataWriter::new().map_err(|e| format!("Could not prepare Bluetooth response: {e}"))?;
    writer.WriteBytes(value.as_bytes()).map_err(|e| format!("Could not encode Bluetooth response: {e}"))?;
    let buffer = writer.DetachBuffer().map_err(|e| format!("Could not prepare Bluetooth response buffer: {e}"))?;
    characteristic.NotifyValueAsync(&buffer)
        .map_err(|e| format!("Could not notify the Bluetooth sender: {e}"))?
        .join()
        .map_err(|e| format!("Could not deliver the Bluetooth response: {e}"))?;
    Ok(())
}

#[cfg(windows)]
fn windows_ble_read_buffer(buffer: &windows::Storage::Streams::IBuffer) -> Result<Vec<u8>, windows::core::Error> {
    use windows::Storage::Streams::DataReader;
    let reader = DataReader::FromBuffer(buffer)?;
    let length = reader.UnconsumedBufferLength()? as usize;
    let mut bytes = vec![0; length];
    reader.ReadBytes(&mut bytes)?;
    Ok(bytes)
}

#[cfg(windows)]
fn windows_ble_process_control(app: &AppHandle, transfer: &Arc<Mutex<WindowsBleTransferData>>, mut bytes: Vec<u8>) {
    let assembled = {
        let mut state = match transfer.lock() { Ok(state) => state, Err(_) => return };
        if bytes.first() == Some(&0x7e) {
            if bytes.len() < 3 {
                state.control_expected = 0;
                state.control_assembly.clear();
                None
            } else {
                state.control_expected = ((bytes[1] as usize) << 8) | bytes[2] as usize;
                state.control_assembly.clear();
                state.control_assembly.extend_from_slice(&bytes[3..]);
                if state.control_expected == 0 || state.control_expected > 4096 {
                    state.control_expected = 0;
                    state.control_assembly.clear();
                    None
                } else if state.control_assembly.len() == state.control_expected {
                    let packet = std::mem::take(&mut state.control_assembly);
                    state.control_expected = 0;
                    Some(packet)
                } else { None }
            }
        } else if bytes.first() == Some(&0x7f) {
            if state.control_expected == 0 {
                None
            } else {
                state.control_assembly.extend_from_slice(&bytes[1..]);
                if state.control_assembly.len() > state.control_expected {
                    state.control_expected = 0;
                    state.control_assembly.clear();
                    None
                } else if state.control_assembly.len() == state.control_expected {
                    let packet = std::mem::take(&mut state.control_assembly);
                    state.control_expected = 0;
                    Some(packet)
                } else { None }
            }
        } else if state.control_expected > 0 {
            state.control_expected = 0;
            state.control_assembly.clear();
            None
        } else {
            Some(std::mem::take(&mut bytes))
        }
    };
    let Some(packet_bytes) = assembled else { return; };
    let packet: serde_json::Value = match serde_json::from_slice(&packet_bytes) {
        Ok(packet) => packet,
        Err(_) => {
            let _ = app.emit("transferError", serde_json::json!({"message":"The Bluetooth sender sent invalid control data."}));
            let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"invalid-control"}"#);
            return;
        }
    };
    match packet.get("kind").and_then(|value| value.as_str()).unwrap_or("") {
        "offer" => {
            let size = packet.get("size").and_then(|value| value.as_u64()).unwrap_or(0) as usize;
            let hash = packet.get("sha256").and_then(|value| value.as_str()).unwrap_or("").to_ascii_lowercase();
            if size == 0 || size > TECHY_BLE_MAX_BYTES || hash.len() != 64 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
                let _ = app.emit("transferError", serde_json::json!({"message":"Incoming Bluetooth package failed size or checksum validation."}));
                let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"invalid-package"}"#);
                return;
            }
            let mut state = match transfer.lock() { Ok(state) => state, Err(_) => return };
            if state.expected_bytes > 0 || state.received_payload.is_some() {
                drop(state);
                let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"busy"}"#);
                return;
            }
            state.expected_bytes = size;
            state.expected_hash = hash.clone();
            state.accepted = false;
            state.incoming.clear();
            state.received_payload = None;
            state.offer_generation = state.offer_generation.wrapping_add(1);
            let offer_generation = state.offer_generation;
            drop(state);
            let _ = app.emit("transferOffer", serde_json::json!({"size":size,"transport":"bluetooth-le"}));
            // Expire unanswered or abandoned offers so a disconnected sender
            // cannot leave the receiver permanently busy.
            let timeout_transfer = transfer.clone();
            let timeout_app = app.clone();
            let timeout_hash = hash.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(120));
                let expired = if let Ok(mut state) = timeout_transfer.lock() {
                    if state.offer_generation == offer_generation
                        && state.expected_bytes == size && state.expected_hash == timeout_hash
                        && state.received_payload.is_none() {
                        state.expected_bytes = 0;
                        state.expected_hash.clear();
                        state.accepted = false;
                        state.incoming.clear();
                        true
                    } else { false }
                } else { false };
                if expired {
                    let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"timeout"}"#);
                    let _ = timeout_app.emit("transferError", serde_json::json!({"message":"The Bluetooth sender did not finish the transfer within two minutes."}));
                }
            });
        }
        "finish" => {
            let outcome = {
                let mut state = match transfer.lock() { Ok(state) => state, Err(_) => return };
                if !state.accepted || state.expected_bytes == 0 || state.incoming.len() != state.expected_bytes {
                    Err("Bluetooth transfer failed its size check or was not approved.".to_string())
                } else {
                    let digest = Sha256::digest(&state.incoming);
                    let hash = digest.iter().map(|byte| format!("{byte:02x}")).collect::<String>();
                    if hash != state.expected_hash {
                        Err("Bluetooth transfer failed its SHA-256 integrity check.".to_string())
                    } else {
                        match String::from_utf8(state.incoming.clone()) {
                            Ok(payload) => { state.received_payload = Some(payload); Ok(state.incoming.len()) }
                            Err(_) => Err("Bluetooth save package is not valid UTF-8.".to_string())
                        }
                    }
                }
            };
            match outcome {
                Ok(bytes) => {
                    let _ = windows_ble_notify_control(r#"{"kind":"complete"}"#);
                    let _ = app.emit("transferComplete", serde_json::json!({"bytes":bytes}));
                }
                Err(message) => {
                    if let Ok(mut state) = transfer.lock() {
                        state.expected_bytes = 0;
                        state.expected_hash.clear();
                        state.accepted = false;
                        state.incoming.clear();
                    }
                    let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"integrity"}"#);
                    let _ = app.emit("transferError", serde_json::json!({"message":message}));
                }
            }
        }
        _ => {}
    }
}

#[cfg(windows)]
#[tauri::command]
fn windows_ble_start_receive(app: AppHandle) -> Result<serde_json::Value, String> {
    use windows::{
        core::GUID,
        Foundation::TypedEventHandler,
        Devices::Bluetooth::{
            BluetoothAdapter, BluetoothError,
            GenericAttributeProfile::{
                GattCharacteristicProperties, GattLocalCharacteristic, GattLocalCharacteristicParameters,
                GattProtectionLevel, GattServiceProvider, GattServiceProviderAdvertisingParameters,
                GattWriteRequestedEventArgs,
            },
        },
    };
    let _com_apartment = windows_com_mta()?;
    let adapter = BluetoothAdapter::GetDefaultAsync()
        .map_err(|e| format!("Could not access the Windows Bluetooth adapter: {e}"))?
        .join()
        .map_err(|e| format!("Could not initialize the Windows Bluetooth adapter: {e}"))?;
    if !adapter.IsLowEnergySupported().map_err(|e| e.to_string())? {
        return Err("This Windows Bluetooth adapter does not support Bluetooth LE.".into());
    }
    if !adapter.IsPeripheralRoleSupported().map_err(|e| e.to_string())? {
        return Err("This Windows Bluetooth adapter or driver does not support the BLE peripheral role required to receive saves.".into());
    }
    {
        let guard = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?;
        if guard.is_some() { return Ok(serde_json::json!({"listening":true,"alreadyActive":true})); }
    }

    let service_id = GUID::from_u128(0x8d7a0001_5c4b_4f2a_9e31_544543484359);
    let control_id = GUID::from_u128(0x8d7a0002_5c4b_4f2a_9e31_544543484359);
    let data_id = GUID::from_u128(0x8d7a0003_5c4b_4f2a_9e31_544543484359);
    let service_result = GattServiceProvider::CreateAsync(service_id)
        .map_err(|e| format!("Could not create the Windows Bluetooth GATT service: {e}"))?
        .join().map_err(|e| format!("Could not initialize the Windows Bluetooth GATT service: {e}"))?;
    if service_result.Error().map_err(|e| e.to_string())? != BluetoothError::Success {
        return Err("Windows could not reserve a Bluetooth LE GATT server for Techy Clicker.".into());
    }
    let provider = service_result.ServiceProvider().map_err(|e| e.to_string())?;
    let service = provider.Service().map_err(|e| e.to_string())?;

    let control_parameters = GattLocalCharacteristicParameters::new().map_err(|e| e.to_string())?;
    control_parameters.SetCharacteristicProperties(GattCharacteristicProperties::Write | GattCharacteristicProperties::Notify).map_err(|e| e.to_string())?;
    control_parameters.SetWriteProtectionLevel(GattProtectionLevel::Plain).map_err(|e| e.to_string())?;
    let control_result = service.CreateCharacteristicAsync(control_id, &control_parameters)
        .map_err(|e| e.to_string())?.join().map_err(|e| e.to_string())?;
    if control_result.Error().map_err(|e| e.to_string())? != BluetoothError::Success {
        return Err("Windows could not create the Bluetooth transfer control characteristic.".into());
    }
    let control = control_result.Characteristic().map_err(|e| e.to_string())?;

    let data_parameters = GattLocalCharacteristicParameters::new().map_err(|e| e.to_string())?;
    data_parameters.SetCharacteristicProperties(GattCharacteristicProperties::Write).map_err(|e| e.to_string())?;
    data_parameters.SetWriteProtectionLevel(GattProtectionLevel::Plain).map_err(|e| e.to_string())?;
    let data_result = service.CreateCharacteristicAsync(data_id, &data_parameters)
        .map_err(|e| e.to_string())?.join().map_err(|e| e.to_string())?;
    if data_result.Error().map_err(|e| e.to_string())? != BluetoothError::Success {
        return Err("Windows could not create the Bluetooth save-data characteristic.".into());
    }
    let data = data_result.Characteristic().map_err(|e| e.to_string())?;

    let transfer = Arc::new(Mutex::new(WindowsBleTransferData {
        expected_bytes: 0, expected_hash: String::new(), accepted: false,
        incoming: Vec::new(), control_expected: 0, control_assembly: Vec::new(), offer_generation: 0,
        received_payload: None,
    }));

    let control_transfer = transfer.clone();
    let control_app = app.clone();
    let control_handler = TypedEventHandler::<GattLocalCharacteristic, GattWriteRequestedEventArgs>::new(move |_sender, args| {
        let args = args.ok()?;
        let request = args.GetRequestAsync()?.join()?;
        let bytes = windows_ble_read_buffer(&request.Value()?)?;
        request.Respond()?;
        windows_ble_process_control(&control_app, &control_transfer, bytes);
        Ok(())
    });
    let control_token = control.WriteRequested(&control_handler).map_err(|e| format!("Could not listen for Windows Bluetooth control writes: {e}"))?;

    let data_transfer = transfer.clone();
    let data_app = app.clone();
    let data_handler = TypedEventHandler::<GattLocalCharacteristic, GattWriteRequestedEventArgs>::new(move |_sender, args| {
            let args = args.ok()?;
            let request = args.GetRequestAsync()?.join()?;
            let bytes = windows_ble_read_buffer(&request.Value()?)?;
            let (accepted, received, total, overflow) = {
                let Ok(mut state) = data_transfer.lock() else {
                    request.Respond()?;
                    return Ok(());
                };
                if !state.accepted || state.expected_bytes == 0 {
                    (false, state.incoming.len(), state.expected_bytes, false)
                } else if state.incoming.len().saturating_add(bytes.len()) > state.expected_bytes
                    || state.incoming.len().saturating_add(bytes.len()) > TECHY_BLE_MAX_BYTES {
                    state.accepted = false;
                    state.incoming.clear();
                    state.expected_bytes = 0;
                    state.expected_hash.clear();
                    (false, 0, 0, true)
                } else {
                    state.incoming.extend_from_slice(&bytes);
                    (true, state.incoming.len(), state.expected_bytes, false)
                }
            };
            request.Respond()?;
            if overflow {
                let _ = windows_ble_notify_control(r#"{"kind":"reject","reason":"too-large"}"#);
                let _ = data_app.emit("transferError", serde_json::json!({"message":"Incoming Bluetooth data exceeded its declared size."}));
            } else if accepted {
                let _ = data_app.emit("transferProgress", serde_json::json!({"received":received,"total":total}));
            }
        Ok(())
    });
    let data_token = data.WriteRequested(&data_handler).map_err(|e| format!("Could not listen for Windows Bluetooth save data: {e}"))?;

    let advertising = GattServiceProviderAdvertisingParameters::new().map_err(|e| e.to_string())?;
    advertising.SetIsDiscoverable(true).map_err(|e| e.to_string())?;
    advertising.SetIsConnectable(true).map_err(|e| e.to_string())?;

    // Install state before advertising so a sender cannot race the first write
    // against an uninitialized receiver.
    {
        let mut guard = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?;
        *guard = Some(WindowsBleReceiver { provider: provider.clone(), control: control.clone(), data: data.clone(), transfer, control_token, data_token });
    }
    if let Err(error) = provider.StartAdvertisingWithParameters(&advertising) {
        if let Ok(mut guard) = windows_ble_receiver_state().lock() { *guard = None; }
        return Err(format!("Windows could not advertise the Techy Clicker Bluetooth receiver: {error}"));
    }
    Ok(serde_json::json!({"listening":true,"transport":"bluetooth-le"}))
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_ble_start_receive() -> Result<serde_json::Value, String> {
    Err("Windows Bluetooth receiving is available only in the Windows app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_ble_respond(accepted: bool) -> Result<serde_json::Value, String> {
    {
        let guard = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?;
        let receiver = guard.as_ref().ok_or_else(|| "Windows Bluetooth receiver is not active.".to_string())?;
        let mut transfer = receiver.transfer.lock().map_err(|_| "Windows Bluetooth transfer state is unavailable.".to_string())?;
        if transfer.expected_bytes == 0 { return Err("There is no pending Bluetooth transfer.".into()); }
        transfer.accepted = accepted;
        if !accepted { transfer.incoming.clear(); transfer.expected_bytes = 0; transfer.expected_hash.clear(); }
    }
    windows_ble_notify_control(if accepted { r#"{"kind":"accept"}"# } else { r#"{"kind":"reject","reason":"declined"}"# })?;
    Ok(serde_json::json!({"accepted":accepted}))
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_ble_respond(_accepted: bool) -> Result<serde_json::Value, String> {
    Err("Windows Bluetooth receiving is available only in the Windows app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_ble_take_received_transfer() -> Result<serde_json::Value, String> {
    let guard = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?;
    let receiver = guard.as_ref().ok_or_else(|| "Windows Bluetooth receiver is not active.".to_string())?;
    let mut transfer = receiver.transfer.lock().map_err(|_| "Windows Bluetooth transfer state is unavailable.".to_string())?;
    let payload = transfer.received_payload.take().ok_or_else(|| "No verified Bluetooth package is ready.".to_string())?;
    transfer.expected_bytes = 0;
    transfer.expected_hash.clear();
    transfer.accepted = false;
    transfer.incoming.clear();
    Ok(serde_json::json!({"payload":payload}))
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_ble_take_received_transfer() -> Result<serde_json::Value, String> {
    Err("Windows Bluetooth receiving is available only in the Windows app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_ble_stop_receive() -> Result<serde_json::Value, String> {
    let _com_apartment = windows_com_mta()?;
    let receiver = windows_ble_receiver_state().lock().map_err(|_| "Windows Bluetooth receiver state is unavailable.".to_string())?.take();
    if let Some(receiver) = receiver {
        let _ = receiver.provider.StopAdvertising();
        let _ = receiver.control.RemoveWriteRequested(receiver.control_token);
        let _ = receiver.data.RemoveWriteRequested(receiver.data_token);
    }
    Ok(serde_json::json!({"stopped":true}))
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_ble_stop_receive() -> Result<serde_json::Value, String> {
    Err("Windows Bluetooth receiving is available only in the Windows app.".into())
}

#[cfg(windows)]
const TECHY_WIFI_SERVICE_TYPE: &str = "_techyclicker._tcp.local.";
#[cfg(windows)]
static WIFI_PRESENCE_STOP: OnceLock<Mutex<Option<Arc<AtomicBool>>>> = OnceLock::new();
#[cfg(windows)]
static WIFI_PENDING_SIGNALS: OnceLock<Mutex<std::collections::HashMap<String, std::net::TcpStream>>> = OnceLock::new();

#[cfg(windows)]
#[tauri::command]
async fn windows_wifi_discover() -> Result<Vec<serde_json::Value>, String> {
    use mdns_sd::{ServiceDaemon, ServiceEvent};
    use std::{collections::HashSet, time::Duration};
    let mdns = ServiceDaemon::new().map_err(|e| format!("Local network discovery could not start: {e}"))?;
    let receiver = mdns.browse(TECHY_WIFI_SERVICE_TYPE).map_err(|e| format!("Could not search for nearby Techy Clicker devices: {e}"))?;
    let deadline = Instant::now() + Duration::from_secs(5);
    let mut seen = HashSet::new();
    let mut devices = Vec::new();
    while Instant::now() < deadline {
        match receiver.recv_timeout(Duration::from_millis(250)) {
            Ok(ServiceEvent::ServiceResolved(info)) => {
                for address in info.get_addresses().iter().filter(|item| item.is_ipv4()) {
                    let host = address.to_string();
                    let port = info.get_port();
                    let id = format!("{host}:{port}");
                    if seen.insert(id.clone()) {
                        devices.push(serde_json::json!({
                            "id": id, "host": host, "port": port,
                            "name": info.get_fullname(), "transport": "wifi"
                        }));
                    }
                }
            }
            Ok(_) => {}
            Err(_) => {}
        }
    }
    let _ = mdns.stop_browse(TECHY_WIFI_SERVICE_TYPE);
    let _ = mdns.shutdown();
    Ok(devices)
}

#[cfg(not(windows))]
#[tauri::command]
async fn windows_wifi_discover() -> Result<Vec<serde_json::Value>, String> {
    Err("Native Wi-Fi discovery is available only in the Windows app or Android app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_wifi_start_presence(app: AppHandle) -> Result<serde_json::Value, String> {
    use mdns_sd::{ServiceDaemon, ServiceInfo};
    use std::{io::{BufRead, BufReader, Read}, net::TcpListener, time::Duration};
    let state = WIFI_PRESENCE_STOP.get_or_init(|| Mutex::new(None));
    let mut active = state.lock().map_err(|_| "Wi-Fi discovery state is unavailable.")?;
    if active.as_ref().is_some_and(|flag| !flag.load(Ordering::Relaxed)) {
        return Ok(serde_json::json!({"advertising":true}));
    }
    let listener = TcpListener::bind(("0.0.0.0", 0)).map_err(|e| format!("Could not open the local Wi-Fi transfer listener: {e}"))?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let mdns = ServiceDaemon::new().map_err(|e| format!("Local network discovery could not start: {e}"))?;
    let txt_properties = [("version", "1"), ("transport", "webrtc-signal")];
    let instance_suffix = uuid::Uuid::new_v4().simple().to_string();
    let instance_name = format!("TechyClicker-{}", &instance_suffix[..8]);
    let host_name = format!("techy-clicker-{}.local.", &instance_suffix[..8]);
    let info = ServiceInfo::new(
        TECHY_WIFI_SERVICE_TYPE, &instance_name, &host_name, "", port,
        &txt_properties[..]
    ).map_err(|e| format!("Could not advertise this device on the local network: {e}"))?.enable_addr_auto();
    let fullname = info.get_fullname().to_string();
    mdns.register(info).map_err(|e| format!("Could not make this device discoverable: {e}"))?;
    let stop = Arc::new(AtomicBool::new(false));
    *active = Some(stop.clone());
    drop(active);
    thread::spawn(move || {
        while !stop.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((mut stream, address)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(15)));
                    let cloned = match stream.try_clone() { Ok(value) => value, Err(_) => continue };
                    let mut line = String::new();
                    let mut reader = BufReader::new(cloned).take(220_001);
                    if reader.read_line(&mut line).is_err() || line.len() > 220_000 { continue; }
                    let packet: serde_json::Value = match serde_json::from_str(&line) { Ok(value) => value, Err(_) => continue };
                    let offer = match packet.get("offer").and_then(|value| value.as_str()) {
                        Some(value) if !value.is_empty() && value.len() <= 200_000 => value.to_string(),
                        _ => continue
                    };
                    let request_id = uuid::Uuid::new_v4().to_string();
                    let pending = WIFI_PENDING_SIGNALS.get_or_init(|| Mutex::new(std::collections::HashMap::new()));
                    if let Ok(mut entries) = pending.lock() {
                        if entries.len() >= 1 { let _ = stream.shutdown(std::net::Shutdown::Both); continue; }
                        entries.insert(request_id.clone(), stream);
                    }
                    let expiry_id = request_id.clone();
                    thread::spawn(move || {
                        thread::sleep(Duration::from_secs(35));
                        if let Some(pending) = WIFI_PENDING_SIGNALS.get() {
                            if let Ok(mut entries) = pending.lock() {
                                if let Some(expired) = entries.remove(&expiry_id) {
                                    let _ = expired.shutdown(std::net::Shutdown::Both);
                                }
                            }
                        }
                    });
                    let _ = app.emit("wifiSignalOffer", serde_json::json!({
                        "requestId": request_id, "offer": offer, "peerAddress": address.ip().to_string()
                    }));
                }
                Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => thread::sleep(Duration::from_millis(120)),
                Err(_) => thread::sleep(Duration::from_millis(250)),
            }
        }
        let _ = mdns.unregister(&fullname);
        let _ = mdns.shutdown();
    });
    Ok(serde_json::json!({"advertising":true,"port":port}))
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_wifi_start_presence(_app: AppHandle) -> Result<serde_json::Value, String> {
    Err("Native Wi-Fi discovery is available only in the Windows app or Android app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_wifi_respond(request_id: String, answer: String) -> Result<(), String> {
    use std::io::Write;
    if request_id.len() > 64 || answer.is_empty() || answer.len() > 200_000 {
        return Err("The Wi-Fi connection response is invalid or too large.".into());
    }
    let pending = WIFI_PENDING_SIGNALS.get_or_init(|| Mutex::new(std::collections::HashMap::new()));
    let mut stream = pending.lock().map_err(|_| "The pending Wi-Fi connection is unavailable.")?
        .remove(&request_id).ok_or_else(|| "The sending device is no longer waiting for a response.".to_string())?;
    serde_json::to_writer(&mut stream, &serde_json::json!({"answer":answer})).map_err(|e| e.to_string())?;
    stream.write_all(b"\n").map_err(|e| e.to_string())?;
    stream.flush().map_err(|e| e.to_string())
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_wifi_respond(_request_id: String, _answer: String) -> Result<(), String> {
    Err("Native Wi-Fi discovery is available only in the Windows app or Android app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_wifi_exchange(host: String, port: u16, offer: String) -> Result<String, String> {
    use std::{io::{BufRead, BufReader, Write}, net::{SocketAddr, TcpStream}, time::Duration};
    if offer.is_empty() || offer.len() > 200_000 { return Err("The Wi-Fi connection offer is invalid or too large.".into()); }
    let address: SocketAddr = format!("{host}:{port}").parse().map_err(|_| "The nearby device address is invalid.")?;
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_secs(10))
        .map_err(|e| format!("Could not connect to the nearby device over Wi-Fi: {e}"))?;
    stream.set_read_timeout(Some(Duration::from_secs(30))).map_err(|e| e.to_string())?;
    serde_json::to_writer(&mut stream, &serde_json::json!({"offer":offer})).map_err(|e| e.to_string())?;
    stream.write_all(b"\n").map_err(|e| e.to_string())?;
    stream.flush().map_err(|e| e.to_string())?;
    let mut response = String::new();
    BufReader::new(stream).read_line(&mut response).map_err(|e| format!("The receiving device did not return a connection response: {e}"))?;
    let packet: serde_json::Value = serde_json::from_str(&response).map_err(|_| "The receiving device returned an invalid connection response.")?;
    let answer = packet.get("answer").and_then(|value| value.as_str()).filter(|value| !value.is_empty() && value.len() <= 200_000)
        .ok_or_else(|| "The receiving device did not provide a valid connection answer.".to_string())?;
    Ok(answer.to_string())
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_wifi_exchange(_host: String, _port: u16, _offer: String) -> Result<String, String> {
    Err("Native Wi-Fi discovery is available only in the Windows app or Android app.".into())
}

#[cfg(windows)]
#[tauri::command]
fn windows_wifi_stop_presence() -> Result<(), String> {
    if let Some(state) = WIFI_PRESENCE_STOP.get() {
        if let Ok(mut active) = state.lock() {
            if let Some(flag) = active.take() { flag.store(true, Ordering::Relaxed); }
        }
    }
    if let Some(pending) = WIFI_PENDING_SIGNALS.get() {
        if let Ok(mut entries) = pending.lock() { entries.clear(); }
    }
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
fn windows_wifi_stop_presence() -> Result<(), String> { Ok(()) }

#[tauri::command]
fn exit_app(app: AppHandle) { app.exit(0); }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") { let _ = window.set_focus(); }
        }))
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                match navigate_to_installed_game(app.handle(), &window) {
                    Ok(true) => {},
                    Ok(false) => {},
                    Err(error) => eprintln!("Could not open cached game resources; showing bootstrap: {error}"),
                }
                let _ = window.show();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_resource_manifest, get_resource_status, get_resource_storage, delete_past_resources, clear_downloaded_resources, install_resource_bundle, launch_game, get_windows_app_stamp, check_windows_app_update, download_and_install_windows_app_update, open_windows_release, sync_windows_notifications, read_save_storage, write_save_storage, remove_save_storage, windows_ble_discover, windows_ble_send, windows_ble_start_receive, windows_ble_respond, windows_ble_take_received_transfer, windows_ble_stop_receive, windows_wifi_discover, windows_wifi_start_presence, windows_wifi_respond, windows_wifi_exchange, windows_wifi_stop_presence, exit_app])
        .run(tauri::generate_context!())
        .expect("error while running Techy Clicker Windows bootloader");
}
