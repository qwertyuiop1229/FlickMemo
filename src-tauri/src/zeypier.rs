use crate::Shared;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Write,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::{Manager, State};

const FLICKMEMO_API_KEY: &str = "AIzaSyB1Yt1bCaMmOe84_737RSMcd2NlMkPZLaE";
const FLICKMEMO_AUTH_DOMAIN: &str = "flickmemo-qwe.web.app";
const FLICKMEMO_DB_URL: &str =
    "https://flickmemo-qwe-default-rtdb.asia-southeast1.firebasedatabase.app";
const FLICKMEMO_PROJECT_ID: &str = "flickmemo-qwe";
const FLICKMEMO_APP_ID: &str = "1:998795111125:web:8e40535e8f2623283a105c";
const HOST_MUTEX_NAME: &str = "Local\\ZeypierHostSingleInstance";

struct HostProcess {
    child: Child,
    stop_file: PathBuf,
}

#[derive(Default)]
pub struct ZeypierHostState {
    proc_info: Mutex<Option<HostProcess>>,
    op_busy: AtomicBool,
    stop_generation: AtomicU64,
    display_managed: AtomicBool,
}

struct OpGuard(Arc<ZeypierHostState>);

impl OpGuard {
    fn try_acquire(state: &Arc<ZeypierHostState>) -> Result<Self, String> {
        state
            .op_busy
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| {
                "待機ホストの起動・停止処理を実行中です。少しお待ちください".to_string()
            })?;
        Ok(Self(state.clone()))
    }
}

impl Drop for OpGuard {
    fn drop(&mut self) {
        self.0.op_busy.store(false, Ordering::SeqCst);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZeypierHostStatus {
    pub running: bool,
    pub host_available: bool,
    pub ffmpeg_available: bool,
    pub pin_configured: bool,
    pub virtual_display_active: Option<bool>,
    pub virtual_display_mode: String,
}

#[cfg(target_os = "windows")]
#[path = "zeypier_display.rs"]
mod display;

fn virtual_display_active() -> Option<bool> {
    #[cfg(target_os = "windows")]
    return display::active().ok().map(|source| source.is_some());
    #[cfg(not(target_os = "windows"))]
    None
}

#[tauri::command]
pub fn zeypier_display_modes() -> Result<serde_json::Value, String> {
    #[cfg(target_os = "windows")]
    return display::modes();
    #[cfg(not(target_os = "windows"))]
    Err("Windows 専用の設定です".into())
}

#[tauri::command]
pub fn zeypier_set_resolution(
    state: State<'_, Arc<ZeypierHostState>>,
    width: u32,
    height: u32,
    hz: u32,
) -> Result<(), String> {
    let _operation = OpGuard::try_acquire(state.inner())?;
    #[cfg(target_os = "windows")]
    {
        let mode = [width, height, hz];
        display::set_mode(mode)?;
        let path = zeypier_data_dir()?.join("display-resolution.json");
        let bytes = serde_json::to_vec(&mode).map_err(|err| err.to_string())?;
        let temp = path.with_extension("tmp");
        fs::write(&temp, bytes)
            .and_then(|()| fs::rename(&temp, path))
            .map_err(|err| format!("変更は適用されましたが保存できませんでした: {err}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    Err("Windows 専用の設定です".into())
}
fn resolve_host_exe(app: &tauri::AppHandle) -> Option<PathBuf> {
    let mut candidates = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join("zeypier-host.exe"));
        candidates.push(res_dir.join("zeypier-host.exe"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("resources").join("zeypier-host.exe"));
            candidates.push(dir.join("zeypier-host.exe"));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(
            cwd.join("src-tauri")
                .join("resources")
                .join("zeypier-host.exe"),
        );
        candidates.push(cwd.join("resources").join("zeypier-host.exe"));
    }
    candidates.into_iter().find(|p| p.is_file())
}

fn ffmpeg_dir_candidate() -> Option<PathBuf> {
    if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
        let p = PathBuf::from(local_app)
            .join("Programs")
            .join("FFmpeg")
            .join("bin");
        if p.join("ffmpeg.exe").is_file() {
            return Some(p);
        }
    }
    None
}

fn check_ffmpeg_available(host_exe: Option<&PathBuf>) -> bool {
    if ffmpeg_dir_candidate().is_some() {
        return true;
    }
    if let Some(exe) = host_exe {
        if let Some(dir) = exe.parent() {
            if dir.join("ffmpeg.exe").is_file() {
                return true;
            }
        }
    }
    if let Ok(path_var) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path_var) {
            if dir.join("ffmpeg.exe").is_file() {
                return true;
            }
        }
    }
    false
}

#[cfg(target_os = "windows")]
fn is_os_host_running() -> bool {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::OpenMutexW;

    const SYNCHRONIZE_RIGHT: u32 = 0x0010_0000;
    let wide: Vec<u16> = HOST_MUTEX_NAME.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let h = OpenMutexW(SYNCHRONIZE_RIGHT, 0, wide.as_ptr());
        if !h.is_null() {
            CloseHandle(h);
            return true;
        }
    }
    false
}

#[cfg(not(target_os = "windows"))]
fn is_os_host_running() -> bool {
    false
}

fn is_host_running(state: &ZeypierHostState) -> bool {
    if let Ok(mut guard) = state.proc_info.lock() {
        if let Some(proc_info) = guard.as_mut() {
            match proc_info.child.try_wait() {
                Ok(None) => return true,
                Ok(Some(_)) | Err(_) => {
                    *guard = None;
                }
            }
        }
    }
    is_os_host_running()
}

fn config_has_saved_pin(config_path: &PathBuf) -> bool {
    let Ok(raw) = fs::read_to_string(config_path) else {
        return false;
    };
    let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return false;
    };
    let salt_ok = val
        .get("pinSalt")
        .and_then(|v| v.as_str())
        .is_some_and(|s| !s.trim().is_empty());
    let hash_ok = val
        .get("pinHash")
        .and_then(|v| v.as_str())
        .is_some_and(|s| !s.trim().is_empty());
    salt_ok && hash_ok
}

fn has_saved_pin() -> bool {
    zeypier_data_dir()
        .map(|d| config_has_saved_pin(&d.join("config.json")))
        .unwrap_or(false)
}

/// Signals `zeypier-host.exe` (both tracked child and any detached single-instance host)
/// to exit gracefully so it sets RTDB `online: false` and closes WebRTC sessions cleanly.
pub fn stop_host_sync(state: &ZeypierHostState) {
    state.stop_generation.fetch_add(1, Ordering::SeqCst);
    let taken = state
        .proc_info
        .lock()
        .ok()
        .and_then(|mut guard| guard.take());

    let default_stop = zeypier_data_dir().ok().map(|d| d.join("stop.signal"));
    let stop_file = taken.as_ref().map(|p| p.stop_file.clone()).or(default_stop);

    let child_opt = taken.map(|p| p.child);
    let was_running = child_opt.is_some() || is_os_host_running();

    if was_running {
        if let Some(ref sf) = stop_file {
            let _ = fs::write(sf, b"stop");
        }
        let deadline = Instant::now() + Duration::from_millis(2500);
        if let Some(mut child) = child_opt {
            loop {
                match child.try_wait() {
                    Ok(Some(_)) | Err(_) => break,
                    Ok(None) if Instant::now() >= deadline => {
                        let _ = child.kill();
                        let _ = child.wait();
                        break;
                    }
                    Ok(None) => std::thread::sleep(Duration::from_millis(50)),
                }
            }
        } else {
            while is_os_host_running() && Instant::now() < deadline {
                std::thread::sleep(Duration::from_millis(50));
            }
        }
    }
    if let Some(ref sf) = stop_file {
        let _ = fs::remove_file(sf);
    }
}

pub fn shutdown_host(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<Arc<ZeypierHostState>>() {
        stop_host_sync(state.inner());
        detach_managed_display(app, state.inner());
    }
}

pub fn close_idle_display(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<Arc<ZeypierHostState>>() {
        if !is_host_running(state.inner()) {
            detach_managed_display(app, state.inner());
        }
    }
}

fn detach_managed_display(app: &tauri::AppHandle, state: &ZeypierHostState) {
    if state.display_managed.swap(false, Ordering::SeqCst) {
        let _ = apply_display_mode(app, "off");
    }
}

fn saved_display_mode() -> String {
    zeypier_data_dir()
        .ok()
        .and_then(|dir| fs::read_to_string(dir.join("display-mode")).ok())
        .filter(|mode| matches!(mode.as_str(), "on" | "off" | "auto"))
        .unwrap_or_else(|| "auto".into())
}

pub fn watch_display(app: tauri::AppHandle) {
    #[cfg(target_os = "windows")]
    std::thread::spawn(move || {
        let state = app.state::<Arc<ZeypierHostState>>();
        let mut previous_source = None;
        loop {
            if let Ok(_operation) = OpGuard::try_acquire(state.inner()) {
                if let Ok(active) = display::active() {
                    if active.is_some()
                        && !is_host_running(state.inner())
                        && saved_display_mode() != "on"
                    {
                        let _ = apply_display_mode(&app, "off");
                        previous_source = None;
                    } else {
                        if active.is_some() && active != previous_source {
                            restore_display_resolution();
                        }
                        previous_source = active;
                    }
                }
            }
            std::thread::sleep(Duration::from_secs(3));
        }
    });
}

#[cfg(target_os = "windows")]
fn restore_display_resolution() {
    let saved = zeypier_data_dir()
        .ok()
        .and_then(|dir| fs::read(dir.join("display-resolution.json")).ok())
        .and_then(|bytes| serde_json::from_slice::<[u32; 3]>(&bytes).ok());
    if let Some(mode) = saved.or_else(display::preferred_default) {
        let _ = display::set_mode(mode);
    }
}

fn apply_display_mode(app: &tauri::AppHandle, mode: &str) -> Result<(), String> {
    let exe = resolve_host_exe(app).ok_or("待機ホストが見つかりません")?;
    let result = Command::new(exe)
        .args(["--display-mode", mode])
        .output()
        .map_err(|err| format!("画面制御を起動できません: {err}"))?;
    if result.status.success() {
        Ok(())
    } else {
        let error = String::from_utf8_lossy(&result.stderr);
        Err(if error.trim().is_empty() {
            format!("画面を切り替えられませんでした ({})", result.status)
        } else {
            error.trim().to_string()
        })
    }
}

fn zeypier_data_dir() -> Result<PathBuf, String> {
    let base = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(|_| {
            std::env::var("USERPROFILE").map(|h| PathBuf::from(h).join("AppData").join("Local"))
        })
        .map_err(|_| "LOCALAPPDATA フォルダを取得できません".to_string())?;
    let dir = base.join("ZeypierHost");
    fs::create_dir_all(&dir).map_err(|e| format!("ZeypierHost フォルダを作成できません: {e}"))?;
    Ok(dir)
}

fn pairing_public_key(code: &str) -> Result<Vec<u8>, String> {
    let code = code.trim().strip_prefix("zp1-").unwrap_or("");
    if code.len() != 130 || !code.starts_with("04") || !code.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return Err("ペアリングコードの形式が正しくありません。".into());
    }
    (0..code.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&code[i..i + 2], 16).map_err(|e| e.to_string()))
        .collect()
}

fn pairing_fingerprint(key: &[u8]) -> String {
    format!("{:x}", Sha256::digest(key))
}

#[tauri::command]
pub fn zeypier_pairing_status() -> Result<Option<String>, String> {
    let path = zeypier_data_dir()?.join("paired-browser.key");
    match fs::read(path) {
        Ok(key) if key.len() == 65 && key[0] == 4 => Ok(Some(pairing_fingerprint(&key))),
        Ok(_) => Err("登録内容を読めません。登録を解除してください。".into()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn zeypier_pair_browser(
    state: State<'_, Arc<ZeypierHostState>>,
    code: String,
    comparison: String,
) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
    if is_host_running(state.inner()) {
        return Err("PC側で接続待機を停止してから登録してください。".into());
    }
    let key = pairing_public_key(&code)?;
    if !pairing_fingerprint(&key)[..16].eq_ignore_ascii_case(comparison.trim()) {
        return Err("スマホの照合コードと一致しません。".into());
    }
    let path = zeypier_data_dir()?.join("paired-browser.key");
    let temp = path.with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
    let result = fs::write(&temp, key).and_then(|()| fs::rename(&temp, path));
    if let Err(err) = result {
        let _ = fs::remove_file(temp);
        return Err(format!("端末を登録できませんでした: {err}"));
    }
    Ok(())
}

#[tauri::command]
pub fn zeypier_forget_browser(state: State<'_, Arc<ZeypierHostState>>) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
    match fs::remove_file(zeypier_data_dir()?.join("paired-browser.key")) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub async fn zeypier_host_status(
    app: tauri::AppHandle,
    state: State<'_, Arc<ZeypierHostState>>,
) -> Result<ZeypierHostStatus, String> {
    let host_exe = resolve_host_exe(&app);
    Ok(ZeypierHostStatus {
        running: is_host_running(state.inner()),
        host_available: host_exe.is_some(),
        ffmpeg_available: check_ffmpeg_available(host_exe.as_ref()),
        pin_configured: has_saved_pin(),
        virtual_display_active: virtual_display_active(),
        virtual_display_mode: saved_display_mode(),
    })
}

#[tauri::command]
pub async fn zeypier_set_display_mode(
    app: tauri::AppHandle,
    state: State<'_, Arc<ZeypierHostState>>,
    mode: String,
) -> Result<(), String> {
    if !matches!(mode.as_str(), "on" | "off" | "auto") {
        return Err("画面モードが無効です".into());
    }
    let _op = OpGuard::try_acquire(state.inner())?;
    let running = is_host_running(state.inner());
    let path = zeypier_data_dir()?.join("display-mode");
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, &mode).map_err(|err| format!("画面モードを保存できません: {err}"))?;
    if !running {
        // Auto only attaches a monitor during standby. At rest it acts as Off.
        if let Err(err) = apply_display_mode(&app, if mode == "on" { "on" } else { "off" }) {
            let _ = fs::remove_file(&tmp);
            return Err(err);
        }
        state.display_managed.store(mode == "on", Ordering::SeqCst);
        #[cfg(target_os = "windows")]
        if mode == "on" {
            restore_display_resolution();
        }
    }
    fs::rename(&tmp, path).map_err(|err| format!("画面モードを保存できません: {err}"))?;
    Ok(())
}

#[tauri::command]
pub async fn zeypier_open_display_package(
    app: tauri::AppHandle,
    state: State<'_, Arc<ZeypierHostState>>,
) -> Result<String, String> {
    if !cfg!(all(target_os = "windows", target_arch = "x86_64")) {
        return Err("同梱ドライバは Windows x64 専用です".into());
    }
    let _op = OpGuard::try_acquire(state.inner())?;
    if is_host_running(state.inner()) {
        return Err("PC待機を停止してから仮想ディスプレイを設定してください".into());
    }
    let dir = app
        .path()
        .resource_dir()
        .map_err(|err| format!("インストール先を取得できません: {err}"))?
        .join("resources")
        .join("virtual-display");
    crate::virtual_display_setup::verify_package(&dir)?;
    open::that(&dir).map_err(|err| format!("ドライバフォルダーを開けません: {err}"))?;
    Ok(dir.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn zeypier_host_start(
    app: tauri::AppHandle,
    shared: State<'_, Arc<Shared>>,
    state: State<'_, Arc<ZeypierHostState>>,
    pin: String,
    turn_json: String,
    tray_only: bool,
    forward_ports: Option<bool>,
    virtual_display_only: Option<bool>,
    allowed_games: Option<Vec<String>>,
) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
    let allowed_games = allowed_games.unwrap_or_default();
    if allowed_games.len() > 3
        || allowed_games
            .iter()
            .any(|game| !matches!(game.as_str(), "genshin" | "wuthering" | "minecraft"))
    {
        return Err("ゲーム起動の許可設定が正しくありません。".into());
    }
    if !allowed_games.is_empty() && zeypier_pairing_status()?.is_none() {
        return Err("ゲーム起動を許可する前にスマホを登録してください。".into());
    }
    let generation = state.stop_generation.load(Ordering::SeqCst);

    if is_host_running(state.inner()) {
        return Err("待機ホストは既に起動しています（重複起動は防止されています）".into());
    }

    let trimmed_pin = pin.trim().to_string();
    if trimmed_pin.is_empty() && !has_saved_pin() {
        return Err("接続用の8文字以上のパスワードを入力してください".into());
    }
    if !trimmed_pin.is_empty() && (trimmed_pin.chars().count() < 8 || trimmed_pin.len() > 256) {
        return Err("パスワードは8文字以上、UTF-8で256バイト以内にしてください".into());
    }

    let session = {
        let inner = shared
            .inner
            .lock()
            .map_err(|_| "セッション状態を取得できません")?;
        if inner.owner == "guest" || !inner.session_verified {
            return Err("Zeypier ホストを起動するには Google ログインが必要です".into());
        }
        inner
            .session
            .clone()
            .ok_or_else(|| "Google セッションが見つかりません".to_string())?
    };

    let host_exe =
        resolve_host_exe(&app).ok_or_else(|| "zeypier-host.exe が見つかりません".to_string())?;

    let turn_value: serde_json::Value = if turn_json.trim().is_empty() {
        serde_json::json!([])
    } else {
        serde_json::from_str(&turn_json).map_err(|_| "TURN 設定の形式が不正です".to_string())?
    };

    let bridge_dir = zeypier_data_dir()?;
    match fs::remove_file(bridge_dir.join("flickmemo-bridge.json")) {
        Ok(()) => {}
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {}
        Err(err) => return Err(format!("旧形式の認証ファイルを削除できません: {err}")),
    }
    let stop_file = bridge_dir.join("stop.signal");
    let _ = fs::remove_file(&stop_file);

    let bridge_payload = serde_json::json!({
        "apiKey": FLICKMEMO_API_KEY,
        "authDomain": FLICKMEMO_AUTH_DOMAIN,
        "databaseURL": FLICKMEMO_DB_URL,
        "projectId": FLICKMEMO_PROJECT_ID,
        "appId": FLICKMEMO_APP_ID,
        "uid": session.uid,
        "refreshToken": session.refresh_token,
        "email": "",
        "rtdbPrefix": "zeypierRooms",
        "pin": trimmed_pin,
        "turnServers": turn_value
    });
    let mut payload =
        serde_json::to_vec(&bridge_payload).map_err(|_| "接続設定の生成に失敗しました")?;
    if payload.len() > 64 * 1024 {
        return Err("接続設定が大きすぎます".into());
    }

    let mut cmd = Command::new(&host_exe);
    cmd.arg("--flickmemo");
    cmd.arg("--bridge-stdin").stdin(Stdio::piped());
    cmd.arg("--stop-file").arg(&stop_file);
    cmd.arg("--display-mode-file")
        .arg(bridge_dir.join("display-mode"));
    if tray_only {
        cmd.arg("--tray-only");
    }
    if forward_ports == Some(true) {
        cmd.arg("--forward-ports");
    }
    if !allowed_games.is_empty() {
        cmd.arg("--allow-games").arg(allowed_games.join(","));
    }
    // An older host must fail on the unknown flag instead of silently
    // opening a physical screen after ignoring an additive JSON field.
    if virtual_display_only == Some(true) {
        cmd.arg("--virtual-display-only");
    }
    if let Some(ff_dir) = ffmpeg_dir_candidate() {
        let cur_path = std::env::var_os("PATH").unwrap_or_default();
        let mut paths = vec![ff_dir];
        paths.extend(std::env::split_paths(&cur_path));
        if let Ok(joined) = std::env::join_paths(paths) {
            cmd.env("PATH", joined);
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("zeypier-host.exe の起動に失敗しました: {e}"))?;
    let write_result = child
        .stdin
        .take()
        .ok_or_else(|| std::io::Error::other("stdin unavailable"))
        .and_then(|mut pipe| pipe.write_all(&payload));
    payload.fill(0);
    if let Err(err) = write_result {
        let _ = child.kill();
        let _ = child.wait();
        return Err(format!("待機ホストへ設定を転送できません: {err}"));
    }

    // Brief check so immediate startup exit is surfaced cleanly to UI.
    std::thread::sleep(Duration::from_millis(120));
    if let Ok(Some(status)) = child.try_wait() {
        if is_os_host_running() {
            return Err("既に別の待機ホストが起動しています".into());
        }
        return Err(format!(
            "待機ホストがすぐ終了しました (終了コード: {status})"
        ));
    }

    let mut guard = state
        .proc_info
        .lock()
        .unwrap_or_else(|err| err.into_inner());
    if state.stop_generation.load(Ordering::SeqCst) != generation {
        let _ = child.kill();
        let _ = child.wait();
        return Err("待機の開始中に停止が要求されました".into());
    }
    *guard = Some(HostProcess { child, stop_file });
    state.display_managed.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub async fn zeypier_host_stop(
    app: tauri::AppHandle,
    state: State<'_, Arc<ZeypierHostState>>,
) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
    let host_state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        stop_host_sync(&host_state);
        detach_managed_display(&app, &host_state);
    })
    .await
    .map_err(|_| "ホスト停止処理に失敗しました".to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zeypier_data_dir_targets_local_app_data() {
        let dir = zeypier_data_dir().expect("zeypier_data_dir should succeed");
        assert!(dir.ends_with("ZeypierHost"));
    }

    #[test]
    fn config_has_saved_pin_checks_salt_and_hash() {
        let dir = std::env::temp_dir().join(format!("zeypier_pin_test_{}", std::process::id()));
        let _ = fs::create_dir_all(&dir);
        let path = dir.join("config.json");
        assert!(!config_has_saved_pin(&path));
        fs::write(&path, r#"{"pinSalt":"abc","pinHash":""}"#).unwrap();
        assert!(!config_has_saved_pin(&path));
        fs::write(&path, r#"{"pinSalt":"abc","pinHash":"def"}"#).unwrap();
        assert!(config_has_saved_pin(&path));
        let _ = fs::remove_dir_all(&dir);
    }
}
