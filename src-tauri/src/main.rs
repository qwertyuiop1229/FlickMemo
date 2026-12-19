#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(test)]
mod audit_tests;
mod auth;
mod clipboard;
mod color_picker;
mod history_store;
mod history_sync;
mod privacy;
mod receive_files;
mod retry;
mod startup;
mod updates;
mod virtual_display_setup;
mod zeypier;

use history_store::{Entry, Stats, Store};
use serde::Serialize;
use std::sync::{
    atomic::{AtomicBool, AtomicUsize, Ordering},
    Arc, Condvar, Mutex,
};
use tauri::{Emitter, Manager, State, WebviewWindow};

pub struct Inner {
    store: Store,
    owner: String,
    generation: u64,
    recording: bool,
    locked: bool,
    sync_enabled: bool,
    session: Option<history_sync::Session>,
    session_verified: bool,
    last_error: Option<String>,
    sync_error: Option<String>,
    excluded: Vec<String>,
    listener_ready: bool,
}
pub struct Shared {
    inner: Mutex<Inner>,
    wake: Condvar,
    app: tauri::AppHandle,
    device: String,
    auth_busy: AtomicBool,
    auth_cancel: AtomicBool,
    import_busy: AtomicBool,
    quitting: AtomicBool,
    saved_hidden: AtomicBool,
    diagnostic_directory: Option<std::path::PathBuf>,
    ready_count: AtomicUsize,
}
impl Inner {
    pub fn sync_result(&mut self, owner: &str, generation: u64, error: Option<String>) -> bool {
        if self.owner != owner || self.generation != generation {
            return false;
        }
        self.sync_error = error;
        true
    }
}
impl Shared {
    pub fn changed(&self) {
        if let Ok(inner) = self.inner.try_lock() {
            if let Some(tray) = self.app.tray_by_id("flickmemo") {
                let _ = tray.set_tooltip(Some(if inner.recording && !inner.locked {
                    "FlickMemo — クリップボード記録中"
                } else {
                    "FlickMemo — クリップボード記録停止中"
                }));
            }
        }
        if self
            .app
            .get_webview_window("main")
            .is_some_and(|w| w.is_visible().unwrap_or(false))
        {
            let _ = self.app.emit_to("main", "desktop-history-changed", ());
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    version: &'static str,
    recording: bool,
    sync_enabled: bool,
    owner: String,
    locked: bool,
    listener_ready: bool,
    last_error: Option<String>,
    stats: Stats,
    excluded: Vec<String>,
}
fn check_owner(state: &Inner, expected: &str) -> Result<(), String> {
    if state.owner != expected {
        return Err("アカウントが変わったため操作を中止しました。履歴を開き直してください".into());
    }
    Ok(())
}

#[tauri::command]
async fn desktop_open_download(section: Option<String>) -> Result<(), String> {
    let url = match section.as_deref() {
        Some("extensions") => "https://flickmemo-qwe.web.app/download#browser-extensions",
        None | Some("windows") => "https://flickmemo-qwe.web.app/download#http-windows",
        _ => return Err("ダウンロード先が不正です".into()),
    };
    open::that(url).map_err(|_| "標準ブラウザでダウンロードページを開けません".into())
}

#[tauri::command]
async fn desktop_status(
    state: State<'_, Arc<Shared>>,
    expected_owner: String,
) -> Result<Status, String> {
    let mut s = state.inner.lock().map_err(|_| "履歴を開けません")?;
    check_owner(&s, &expected_owner)?;
    let owner = s.owner.clone();
    s.store.prune(&owner)?;
    Ok(Status {
        version: env!("CARGO_PKG_VERSION"),
        recording: s.recording,
        sync_enabled: s.sync_enabled,
        owner: s.owner.clone(),
        locked: s.locked,
        listener_ready: s.listener_ready,
        last_error: s.last_error.clone().or_else(|| s.sync_error.clone()),
        stats: s.store.stats(&s.owner)?,
        excluded: s.excluded.clone(),
    })
}
#[tauri::command]
async fn desktop_settings(
    state: State<'_, Arc<Shared>>,
    recording: bool,
    sync_enabled: bool,
    excluded: Vec<String>,
    expected_owner: String,
) -> Result<(), String> {
    if recording && state.diagnostic_directory.is_some() {
        return Err("診断中は実際のクリップボードを記録しません".into());
    }
    if excluded.len() > 50
        || excluded.iter().any(|p| {
            p.is_empty()
                || p.len() > 100
                || !p.ends_with(".exe")
                || p.contains(['/', '\\', ':', '\n'])
        })
    {
        return Err("除外には実行ファイル名を50件まで指定してください（例: example.exe）".into());
    }
    let mut s = state.inner.lock().map_err(|_| "設定を開けません")?;
    check_owner(&s, &expected_owner)?;
    if recording && !s.listener_ready {
        return Err("Windowsの変更通知を利用できません".into());
    }
    if sync_enabled && (s.owner == "guest" || !s.session_verified) {
        return Err("同期にはGoogleログインが必要です".into());
    }
    let owner = s.owner.clone();
    s.store.save_preferences(&owner, sync_enabled, &excluded)?;
    s.recording = recording;
    s.sync_enabled = sync_enabled;
    s.excluded = excluded.into_iter().map(|p| p.to_lowercase()).collect();
    s.last_error = None;
    s.sync_error = None;
    drop(s);
    state.wake.notify_one();
    state.changed();
    Ok(())
}
#[tauri::command]
async fn desktop_session(
    state: State<'_, Arc<Shared>>,
    session: Option<history_sync::Session>,
) -> Result<(), String> {
    if session.is_some() && state.diagnostic_directory.is_some() {
        return Err("診断中は実アカウントを使用しません".into());
    }
    if session.as_ref().is_some_and(|s| {
        s.uid.is_empty()
            || s.uid.len() > 128
            || !s
                .uid
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
            || s.refresh_token.len() > 16384
            || s.refresh_token.is_empty()
    }) {
        return Err("アカウント情報が不正です".into());
    }
    let mut s = state
        .inner
        .lock()
        .map_err(|_| "アカウントを変更できません")?;
    let owner = session
        .as_ref()
        .map(|s| s.uid.clone())
        .unwrap_or("guest".into());
    if s.owner != owner {
        s.recording = false;
        s.generation += 1;
        s.sync_error = None;
    }
    s.owner = owner;
    // Fail closed before disk IO. A failed preference/token write must not leave
    // a previous account capturing or sending while the UI shows a new one.
    s.session_verified = false;
    s.sync_enabled = false;
    s.session = None;
    let enabled = s
        .store
        .secret(&format!("sync:{}", s.owner))?
        .is_some_and(|v| v == b"true");
    s.store.set_secret(
        "session",
        &serde_json::to_vec(&session).map_err(|_| "認証情報を保存できません")?,
    )?;
    s.session = session;
    s.session_verified = true;
    s.sync_enabled = enabled && s.session.is_some();
    drop(s);
    state.wake.notify_one();
    state.changed();
    Ok(())
}
#[tauri::command]
async fn desktop_history(
    state: State<'_, Arc<Shared>>,
    offset: u32,
    search: String,
    expected_owner: String,
) -> Result<Vec<Entry>, String> {
    let s = state.inner.lock().map_err(|_| "履歴を開けません")?;
    check_owner(&s, &expected_owner)?;
    s.store.page(&s.owner, offset, &search, false)
}
#[tauri::command]
async fn desktop_mutate(
    state: State<'_, Arc<Shared>>,
    id: String,
    action: String,
    expected_owner: String,
) -> Result<(), String> {
    let mut s = state.inner.lock().map_err(|_| "履歴を更新できません")?;
    check_owner(&s, &expected_owner)?;
    let owner = s.owner.clone();
    s.store.mutate(&owner, &id, &action)?;
    drop(s);
    state.wake.notify_one();
    state.changed();
    Ok(())
}
#[tauri::command]
async fn desktop_copy(
    window: WebviewWindow,
    state: State<'_, Arc<Shared>>,
    text: String,
) -> Result<(), String> {
    if state.diagnostic_directory.is_some() {
        return Err("診断中はOSのクリップボードを書き換えません".into());
    }
    let hwnd = window.hwnd().map_err(|_| "ウィンドウを確認できません")?;
    clipboard::copy_text(&text, hwnd.0)
}
#[tauri::command]
async fn desktop_import(
    state: State<'_, Arc<Shared>>,
    expected_owner: String,
) -> Result<usize, String> {
    if state.diagnostic_directory.is_some() {
        return Err("診断中はOSの履歴を読みません".into());
    }
    let shared = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        clipboard::import_windows(&shared, &expected_owner)
    })
    .await
    .map_err(|_| "取込み処理が終了しました")?
}
#[tauri::command]
async fn desktop_login(state: State<'_, Arc<Shared>>) -> Result<auth::Credential, String> {
    if state.diagnostic_directory.is_some() {
        return Err("診断中はログインを行いません".into());
    }
    let shared = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || auth::login(shared))
        .await
        .map_err(|_| "ログイン処理が終了しました")?
}
#[tauri::command]
async fn desktop_close(window: WebviewWindow, state: State<'_, Arc<Shared>>) -> Result<(), String> {
    if state
        .app
        .state::<Arc<updates::Updates>>()
        .mode
        .load(Ordering::SeqCst)
        >= 2
    {
        return Err("更新処理中です。完了後に閉じてください".into());
    }
    state.auth_cancel.store(true, Ordering::SeqCst);
    state.app.state::<Arc<updates::Updates>>().discard();
    if state.quitting.load(Ordering::SeqCst) {
        quit_after_save(window.app_handle())
    } else {
        window
            .hide()
            .map_err(|_| "画面を閉じられません".to_string())?;
        state.saved_hidden.store(true, Ordering::SeqCst);
        set_webview_sleep(&window, true);
        zeypier::close_idle_display(window.app_handle());
        Ok(())
    }
}
#[tauri::command]
async fn desktop_cancel_close(state: State<'_, Arc<Shared>>) -> Result<(), String> {
    state.quitting.store(false, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
async fn desktop_ready(state: State<'_, Arc<Shared>>, verified: bool) -> Result<bool, String> {
    if state.diagnostic_directory.is_some() {
        if verified {
            state.ready_count.fetch_add(1, Ordering::SeqCst);
        }
        return Ok(true);
    }
    Ok(false)
}
#[tauri::command]
async fn desktop_smoke_failed(state: State<'_, Arc<Shared>>, error: String) -> Result<(), String> {
    if let Some(root) = state.diagnostic_directory.as_ref() {
        let report = serde_json::json!({"stage":"failed","error":error.chars().take(256).collect::<String>()});
        let _ = std::fs::write(root.join("result.json"), report.to_string());
        state.app.exit(1);
    }
    Ok(())
}

// Keep the DOM, editing state and navigation; ask WebView2 to release idle resources.
fn set_webview_sleep(window: &WebviewWindow, sleeping: bool) {
    let _ = window.with_webview(move |webview| unsafe {
        use webview2_com::{
            Microsoft::Web::WebView2::Win32::{
                ICoreWebView2_19, ICoreWebView2_3, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
            },
            TrySuspendCompletedHandler,
        };
        use windows_core::Interface;
        let controller = webview.controller();
        if let Ok(core) = controller
            .CoreWebView2()
            .and_then(|view| view.cast::<ICoreWebView2_3>())
        {
            if let Ok(memory) = core.cast::<ICoreWebView2_19>() {
                let _ = memory.SetMemoryUsageTargetLevel(if sleeping {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                });
            }
            if sleeping {
                let _ = controller.SetIsVisible(false);
                let _ =
                    core.TrySuspend(&TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(()))));
            } else {
                let _ = core.Resume();
                let _ = controller.SetIsVisible(true);
            }
        }
    });
}
fn quit_after_save(app: &tauri::AppHandle) -> Result<(), String> {
    zeypier::shutdown_host(app);
    let state = app.state::<Arc<Shared>>();
    if let Some(root) = state.diagnostic_directory.as_ref() {
        let data = serde_json::json!({"pid":std::process::id(),"cycle":20,"stage":"passed","error":null,"readyCount":state.ready_count.load(Ordering::SeqCst),"retainedWebView":true,"quitFromSuspended":true});
        std::fs::write(root.join("result.json"), data.to_string())
            .map_err(|_| "診断結果を保存できません")?;
    }
    app.exit(0);
    Ok(())
}
fn request_quit(app: &tauri::AppHandle) {
    let state = app.state::<Arc<Shared>>();
    if let Some(window) = app.get_webview_window("main") {
        // Hiding was allowed only after the UI committed all edits. No user can
        // edit a hidden window, so quit without depending on a sleeping renderer.
        if state.saved_hidden.load(Ordering::SeqCst) && !window.is_visible().unwrap_or(true) {
            if quit_after_save(app).is_err() {
                app.exit(1);
            }
            return;
        }
        state.quitting.store(true, Ordering::SeqCst);
        // A hidden, suspended renderer cannot service the save/close handshake.
        set_webview_sleep(&window, false);
        let _ = window.emit("desktop-close-requested", ());
    } else {
        zeypier::shutdown_host(app);
        app.exit(0);
    }
}
fn show(app: &tauri::AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        app.state::<Arc<Shared>>()
            .saved_hidden
            .store(false, Ordering::SeqCst);
        set_webview_sleep(&window, false);
        window.show()?;
        window.unminimize()?;
        window.set_focus()?;
        let _ = window.emit("desktop-window-opened", ());
        let _ = window.emit("desktop-history-changed", ());
        return Ok(());
    }
    let mut builder =
        tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::App("index.html".into()));
    if let Some(root) = app.state::<Arc<Shared>>().diagnostic_directory.as_ref() {
        builder = builder.data_directory(root.join("webview")).visible(false);
    }
    builder
        .title("FlickMemo")
        .inner_size(1100., 760.)
        .min_inner_size(500., 480.)
        .on_navigation(|url| {
            (url.scheme() == "http" && url.host_str() == Some("tauri.localhost"))
                || (url.scheme() == "tauri" && url.host_str() == Some("localhost"))
                || (cfg!(debug_assertions)
                    && url.scheme() == "http"
                    && url.host_str() == Some("127.0.0.1")
                    && url.port() == Some(5175))
        })
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
        .build()?;
    Ok(())
}
fn diagnostic_smoke(shared: Arc<Shared>) {
    std::thread::spawn(move || {
        let root = shared.diagnostic_directory.as_ref().unwrap();
        let report = |cycle: usize, stage: &str, error: Option<&str>| {
            let data = serde_json::json!({"pid":std::process::id(),"cycle":cycle,"stage":stage,"error":error,"readyCount":shared.ready_count.load(Ordering::SeqCst)});
            let _ = std::fs::write(root.join("result.json"), serde_json::to_vec(&data).unwrap());
        };
        let wait = |predicate: &dyn Fn() -> bool| {
            let until = std::time::Instant::now() + std::time::Duration::from_secs(25);
            while std::time::Instant::now() < until {
                if predicate() {
                    return true;
                }
                std::thread::sleep(std::time::Duration::from_millis(25));
            }
            false
        };
        report(0, "starting", None);
        if std::env::var("GITHUB_ACTIONS").as_deref() == Ok("true") {
            let result = shared
                .app
                .get_webview_window("main")
                .ok_or("Diagnostic window missing".to_string())
                .and_then(|window| {
                    window
                        .hwnd()
                        .map_err(|_| "Diagnostic HWND missing".to_string())
                })
                .and_then(|hwnd| clipboard::diagnostic_capture(&shared, hwnd.0));
            let _ = std::fs::write(
                root.join("clipboard.json"),
                serde_json::json!({"passed":result.is_ok(),"error":result.as_ref().err()})
                    .to_string(),
            );
            if let Err(error) = result {
                report(0, "failed", Some(&error));
                shared.app.exit(1);
                return;
            }
        }
        for cycle in 1..=20 {
            if cycle > 1 {
                let app = shared.app.clone();
                let handle = app.clone();
                let _ = app.run_on_main_thread(move || {
                    let _ = show(&handle);
                });
            }
            if !wait(&|| shared.ready_count.load(Ordering::SeqCst) >= cycle) {
                report(cycle, "failed", Some("WebView/IPC startup timed out"));
                shared.app.exit(1);
                return;
            }
            if cycle == 1 {
                let checked = std::fs::read_dir(root.join("receive-test"))
                    .ok()
                    .and_then(|mut entries| entries.next())
                    .and_then(Result::ok)
                    .and_then(|entry| std::fs::read(entry.path()).ok())
                    .is_some_and(|bytes| {
                        bytes.len() == 32771
                            && bytes[..32768]
                                .iter()
                                .enumerate()
                                .all(|(i, byte)| *byte == (i % 251) as u8)
                            && bytes[32768..] == [4, 5, 6]
                    });
                let _ = std::fs::write(
                    root.join("native-receive.json"),
                    serde_json::json!({"passed":checked,"rawIpc":true,"bytes":32771}).to_string(),
                );
                if !checked {
                    report(
                        cycle,
                        "failed",
                        Some("Raw binary receive IPC or disk commit failed"),
                    );
                    shared.app.exit(1);
                    return;
                }
            }
            report(cycle, "open", None);
            std::thread::sleep(std::time::Duration::from_millis(
                if cycle == 1 || cycle == 20 { 2000 } else { 100 },
            ));
            let _ = shared.app.emit_to("main", "desktop-close-requested", ());
            if !wait(&|| {
                shared
                    .app
                    .get_webview_window("main")
                    .is_some_and(|w| !w.is_visible().unwrap_or(true))
            }) {
                report(cycle, "failed", Some("WebView hide timed out"));
                shared.app.exit(1);
                return;
            }
            report(cycle, "closed", None);
            std::thread::sleep(std::time::Duration::from_millis(
                if cycle == 1 || cycle == 20 { 5000 } else { 100 },
            ));
        }
        let app = shared.app.clone();
        let handle = app.clone();
        let _ = app.run_on_main_thread(move || request_quit(&handle));
    });
}
fn main() {
    #[cfg(target_os = "windows")]
    match std::env::args_os()
        .nth(1)
        .as_deref()
        .and_then(std::ffi::OsStr::to_str)
    {
        Some("--setup-virtual-display") => {
            std::process::exit(virtual_display_setup::launch_setup(false))
        }
        Some("--update-virtual-display") => {
            std::process::exit(virtual_display_setup::launch_setup(true))
        }
        _ => {}
    }
    let diagnostic = std::env::args().any(|a| a == "--diagnostic-smoke");
    let mut builder = tauri::Builder::default();
    if !diagnostic {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = show(app);
        }));
    }
    let built = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            desktop_status,
            receive_files::desktop_receive_directory,
            receive_files::desktop_receive_begin,
            receive_files::desktop_receive_write,
            receive_files::desktop_receive_finish,
            receive_files::desktop_receive_zip,
            receive_files::desktop_receive_abort,
            startup::desktop_startup_status,
            startup::desktop_startup_set,
            desktop_open_download,
            desktop_settings,
            desktop_session,
            desktop_history,
            desktop_mutate,
            desktop_copy,
            desktop_import,
            desktop_login,
            desktop_close,
            desktop_cancel_close,
            desktop_ready,
            desktop_smoke_failed,
            updates::desktop_update_check,
            updates::desktop_update_download,
            updates::desktop_update_install,
            color_picker::desktop_color_status,
            color_picker::desktop_color_settings,
            color_picker::desktop_color_pick,
            color_picker::desktop_color_clear,
            zeypier::zeypier_host_status,
            zeypier::zeypier_pairing_status,
            zeypier::zeypier_pair_browser,
            zeypier::zeypier_forget_browser,
            zeypier::zeypier_host_start,
            zeypier::zeypier_host_stop,
            zeypier::zeypier_open_display_package,
            zeypier::zeypier_display_modes,
            zeypier::zeypier_set_resolution,
            zeypier::zeypier_set_display_mode
        ])
        .setup(move |app| {
            let directory = if diagnostic {
                std::env::temp_dir().join(format!(
                    "FlickMemo-diagnostic-{}-{}",
                    std::process::id(),
                    uuid::Uuid::new_v4().simple()
                ))
            } else {
                app.path().app_local_data_dir()?
            };
            std::fs::create_dir_all(&directory)?;
            let store = Store::open(&directory.join("history.sqlite3"))?;
            let session: Option<history_sync::Session> = store
                .secret("session")?
                .map(|v| serde_json::from_slice::<Option<history_sync::Session>>(&v))
                .transpose()?
                .flatten();
            let owner = session
                .as_ref()
                .map(|s| s.uid.clone())
                .unwrap_or("guest".into());
            let sync_enabled = session.is_some()
                && store
                    .secret(&format!("sync:{owner}"))?
                    .is_some_and(|v| v == b"true");
            let excluded = store
                .secret("excluded")?
                .map(|v| serde_json::from_slice(&v))
                .transpose()?
                .unwrap_or_else(|| {
                    vec![
                        "1password.exe".into(),
                        "bitwarden.exe".into(),
                        "keepass.exe".into(),
                        "keepassxc.exe".into(),
                    ]
                });
            let shared = Arc::new(Shared {
                device: store.device.clone(),
                inner: Mutex::new(Inner {
                    store,
                    owner,
                    generation: 0,
                    recording: false,
                    locked: false,
                    sync_enabled,
                    session,
                    session_verified: false,
                    last_error: None,
                    sync_error: None,
                    excluded,
                    listener_ready: false,
                }),
                wake: Condvar::new(),
                app: app.handle().clone(),
                auth_busy: AtomicBool::new(false),
                auth_cancel: AtomicBool::new(false),
                import_busy: AtomicBool::new(false),
                quitting: AtomicBool::new(false),
                saved_hidden: AtomicBool::new(false),
                diagnostic_directory: if diagnostic {
                    Some(directory.clone())
                } else {
                    None
                },
                ready_count: AtomicUsize::new(0),
            });
            {
                match clipboard::start(shared.clone()) {
                    Ok(()) => shared.inner.lock().unwrap().listener_ready = true,
                    Err(error) => shared.inner.lock().unwrap().last_error = Some(error),
                }
            }
            app.manage(shared.clone());
            let receiver = if let Some(root) = shared.diagnostic_directory.as_ref() {
                let directory = root.join("receive-test"); std::fs::create_dir_all(&directory)?;
                receive_files::Receiver::diagnostic(directory)
            } else { receive_files::Receiver::default() };
            app.manage(Arc::new(Mutex::new(receiver)));
            app.manage(color_picker::start(shared.clone()));
            app.manage(Arc::new(updates::Updates::default()));
            app.manage(Arc::new(zeypier::ZeypierHostState::default()));
            if !diagnostic {
                zeypier::watch_display(app.handle().clone());
            }
            history_sync::start(shared.clone());
            use tauri::{
                menu::{Menu, MenuItem},
                tray::TrayIconBuilder,
            };
            let open = MenuItem::with_id(app, "open", "FlickMemoを開く", true, None::<&str>)?;
            let pause =
                MenuItem::with_id(app, "pause", "クリップボード記録を停止", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "終了", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &pause, &quit])?;
            let click_menu = menu.clone();
            TrayIconBuilder::with_id("flickmemo")
                .icon(
                    app.default_window_icon()
                        .ok_or("アイコンがありません")?
                        .clone(),
                )
                .tooltip("FlickMemo — 記録は初期OFF")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(move |tray, event| {
                    use tauri::tray::{TrayIconEvent, MouseButton, MouseButtonState};
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let front = window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false) && window.hwnd().ok().is_some_and(|h| unsafe { windows_sys::Win32::UI::WindowsAndMessaging::GetForegroundWindow() == h.0 });
                            if front { let _ = window.popup_menu(&click_menu); } else { let _ = show(app); }
                        } else { let _ = show(app); }
                    }
                })
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        let _ = show(app);
                    }
                    "pause" => {
                        let state = app.state::<Arc<Shared>>();
                        if let Ok(mut s) = state.inner.lock() {
                            s.recording = false;
                        }
                        state.changed();
                    }
                    "quit" => {
                        request_quit(app);
                    }
                    _ => {}
                })
                .build(app)?;
            show(app.handle())?;
            if diagnostic {
                diagnostic_smoke(shared);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.emit("desktop-close-requested", ());
            }
        })
        .build(tauri::generate_context!());
    let runtime = match built {
        Ok(app) => app,
        Err(error) => {
            if !diagnostic {
                let text=format!("FlickMemoを起動できませんでした。\n空き容量、WebView2、Windowsアカウントを確認してください。データを削除せずに再試行してください。\n\n{error}");
                let message: Vec<u16> = text.encode_utf16().chain(Some(0)).collect();
                let title: Vec<u16> = "FlickMemo — 起動エラー"
                    .encode_utf16()
                    .chain(Some(0))
                    .collect();
                unsafe {
                    windows_sys::Win32::UI::WindowsAndMessaging::MessageBoxW(
                        std::ptr::null_mut(),
                        message.as_ptr(),
                        title.as_ptr(),
                        windows_sys::Win32::UI::WindowsAndMessaging::MB_OK
                            | windows_sys::Win32::UI::WindowsAndMessaging::MB_ICONERROR,
                    );
                }
            }
            std::process::exit(1);
        }
    };
    runtime.run(|app_handle, event| match event {
        tauri::RunEvent::ExitRequested { api, code, .. } => {
            if code.is_none() {
                api.prevent_exit();
            }
        }
        tauri::RunEvent::Exit => {
            zeypier::shutdown_host(app_handle);
        }
        _ => {}
    });
}
