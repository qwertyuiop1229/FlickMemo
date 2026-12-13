use crate::Shared;
use serde::Serialize;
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
}

#[cfg(target_os = "windows")]
fn virtual_display_active() -> Option<bool> {
    use windows_sys::Win32::{
        Devices::Display::{
            GetDisplayConfigBufferSizes, QueryDisplayConfig, DISPLAYCONFIG_MODE_INFO,
            DISPLAYCONFIG_OUTPUT_TECHNOLOGY_INDIRECT_VIRTUAL, DISPLAYCONFIG_PATH_INFO,
            QDC_ONLY_ACTIVE_PATHS,
        },
        Foundation::{ERROR_INSUFFICIENT_BUFFER, ERROR_SUCCESS},
        Graphics::Gdi::{EnumDisplayDevicesW, DISPLAY_DEVICEW, DISPLAY_DEVICE_ATTACHED_TO_DESKTOP},
    };

    // A hot-plug between the size query and the read can change the buffer sizes.
    for _ in 0..3 {
        let (mut path_count, mut mode_count) = (0, 0);
        if unsafe {
            GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, &mut path_count, &mut mode_count)
        } != ERROR_SUCCESS
        {
            return None;
        }
        if path_count == 0 {
            return Some(false);
        }
        let mut paths = vec![DISPLAYCONFIG_PATH_INFO::default(); path_count as usize];
        let mut modes = vec![DISPLAYCONFIG_MODE_INFO::default(); mode_count as usize];
        match unsafe {
            QueryDisplayConfig(
                QDC_ONLY_ACTIVE_PATHS,
                &mut path_count,
                paths.as_mut_ptr(),
                &mut mode_count,
                modes.as_mut_ptr(),
                std::ptr::null_mut(),
            )
        } {
            ERROR_SUCCESS => {
                paths.truncate(path_count as usize);
                if paths.iter().any(|path| {
                    path.targetInfo.targetAvailable != 0
                        && path.targetInfo.outputTechnology
                            == DISPLAYCONFIG_OUTPUT_TECHNOLOGY_INDIRECT_VIRTUAL
                }) {
                    return Some(true);
                }
                // VirtualDrivers registers an IDD adapter, but can report HDMI as its connector type.
                for index in 0.. {
                    let mut adapter = DISPLAY_DEVICEW {
                        cb: std::mem::size_of::<DISPLAY_DEVICEW>() as u32,
                        ..Default::default()
                    };
                    if unsafe { EnumDisplayDevicesW(std::ptr::null(), index, &mut adapter, 0) } == 0
                    {
                        break;
                    }
                    if adapter.StateFlags & DISPLAY_DEVICE_ATTACHED_TO_DESKTOP != 0 {
                        let name = adapter.DeviceString.split(|ch| *ch == 0).next()?;
                        if String::from_utf16_lossy(name)
                            .eq_ignore_ascii_case("Virtual Display Driver")
                        {
                            return Some(true);
                        }
                    }
                }
                return Some(false);
            }
            ERROR_INSUFFICIENT_BUFFER => continue,
            _ => return None,
        }
    }
    None
}

#[cfg(not(target_os = "windows"))]
fn virtual_display_active() -> Option<bool> {
    None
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
    })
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
) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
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
    if tray_only {
        cmd.arg("--tray-only");
    }
    if forward_ports == Some(true) {
        cmd.arg("--forward-ports");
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
    Ok(())
}

#[tauri::command]
pub async fn zeypier_host_stop(state: State<'_, Arc<ZeypierHostState>>) -> Result<(), String> {
    let _op = OpGuard::try_acquire(state.inner())?;
    let host_state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        stop_host_sync(&host_state);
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
