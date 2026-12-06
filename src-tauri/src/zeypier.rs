use crate::Shared;
use serde::Serialize;
use std::{
    fs,
    path::PathBuf,
    process::{Child, Command},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tauri::{Manager, State};

const FLICKMEMO_API_KEY: &str = "AIzaSyB1Yt1bCaMmOe84_737RSMcd2NlMkPZLaE";
const FLICKMEMO_AUTH_DOMAIN: &str = "flickmemo-qwe.web.app";
const FLICKMEMO_DB_URL: &str =
    "https://flickmemo-qwe-default-rtdb.asia-southeast1.firebasedatabase.app";
const FLICKMEMO_PROJECT_ID: &str = "flickmemo-qwe";
const FLICKMEMO_APP_ID: &str = "1:998795111125:web:8e40535e8f2623283a105c";

struct HostProcess {
    child: Child,
    stop_file: PathBuf,
}

#[derive(Default)]
pub struct ZeypierHostState {
    proc_info: Mutex<Option<HostProcess>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZeypierHostStatus {
    pub running: bool,
    pub host_available: bool,
    pub ffmpeg_available: bool,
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

fn is_child_running(state: &ZeypierHostState) -> bool {
    let Ok(mut guard) = state.proc_info.lock() else {
        return false;
    };
    if let Some(proc_info) = guard.as_mut() {
        match proc_info.child.try_wait() {
            Ok(Some(_)) | Err(_) => {
                *guard = None;
                false
            }
            Ok(None) => true,
        }
    } else {
        false
    }
}

/// Signals `zeypier-host.exe` to exit gracefully so it sets RTDB `online: false`
/// and drops active WebRTC sessions before terminating.
pub fn stop_host_sync(state: &ZeypierHostState) {
    let taken = state
        .proc_info
        .lock()
        .ok()
        .and_then(|mut guard| guard.take());
    let Some(mut proc_info) = taken else {
        return;
    };

    if matches!(proc_info.child.try_wait(), Ok(None)) {
        let _ = fs::write(&proc_info.stop_file, b"stop");
        let deadline = Instant::now() + Duration::from_millis(2500);
        loop {
            match proc_info.child.try_wait() {
                Ok(Some(_)) | Err(_) => break,
                Ok(None) if Instant::now() >= deadline => {
                    let _ = proc_info.child.kill();
                    let _ = proc_info.child.wait();
                    break;
                }
                Ok(None) => std::thread::sleep(Duration::from_millis(50)),
            }
        }
    }
    let _ = fs::remove_file(&proc_info.stop_file);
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
        running: is_child_running(state.inner()),
        host_available: host_exe.is_some(),
        ffmpeg_available: check_ffmpeg_available(host_exe.as_ref()),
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
) -> Result<(), String> {
    let trimmed_pin = pin.trim().to_string();
    if !trimmed_pin.is_empty() && trimmed_pin.len() < 4 {
        return Err("PINコードは4文字以上で指定してください".into());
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
    let bridge_path = bridge_dir.join("flickmemo-bridge.json");
    let stop_file = bridge_dir.join("stop.signal");

    let host_state = state.inner().clone();
    let _ = tauri::async_runtime::spawn_blocking(move || {
        stop_host_sync(&host_state);
    })
    .await;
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
    fs::write(
        &bridge_path,
        serde_json::to_vec_pretty(&bridge_payload)
            .map_err(|_| "ブリッジ設定の生成に失敗しました")?,
    )
    .map_err(|e| format!("ブリッジ設定の保存に失敗しました: {e}"))?;

    let mut cmd = Command::new(&host_exe);
    cmd.arg("--flickmemo");
    cmd.arg("--bridge").arg(&bridge_path);
    cmd.arg("--stop-file").arg(&stop_file);
    if tray_only {
        cmd.arg("--tray-only");
    }
    if let Some(ff_dir) = ffmpeg_dir_candidate() {
        let cur_path = std::env::var_os("PATH").unwrap_or_default();
        let mut paths = vec![ff_dir];
        paths.extend(std::env::split_paths(&cur_path));
        if let Ok(joined) = std::env::join_paths(paths) {
            cmd.env("PATH", joined);
        }
    }

    let child = cmd
        .spawn()
        .map_err(|e| format!("zeypier-host.exe の起動に失敗しました: {e}"))?;

    if let Ok(mut guard) = state.proc_info.lock() {
        *guard = Some(HostProcess { child, stop_file });
    }
    Ok(())
}

#[tauri::command]
pub async fn zeypier_host_stop(state: State<'_, Arc<ZeypierHostState>>) -> Result<(), String> {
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
}
