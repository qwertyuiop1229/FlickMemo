import { directorySink } from './streamingFiles.js';
import { createReceivedArchive, writeReceivedZip } from './platform/receivedArchive.js';
import { setupFolders } from './platform/folders.js';
import { reconcileNote, sameValue } from './noteSync.js';
import { setupShareQr } from './platform/shareQr.js';
import { configureDatabaseTransport } from './platform/databaseTransport.js';
import { createSyncRecovery } from './platform/syncRecovery.js';
import { setupNoteMenu } from './platform/noteMenu.js';
import { uniqueArchiveName } from './archiveNames.js';
import { copyClipboardFile } from './clipboardFiles.js';
import { validNote } from './noteData.js';
import { NoteStore } from './noteStore.js';
import { WriteBarrier } from './platform/writeBarrier.js';
import { createNavigation } from './platform/navigation.js';
import { setupColorPicker } from './platform/colorPicker.js';
import { initializeApp } from "firebase/app";
import { AUTH_ORIGIN, AUTH_TTL_MS, validAuthResponse } from './authProtocol.js';
import {
    getAuth,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    GoogleAuthProvider,
    signInWithCredential,
    signOut,
    onAuthStateChanged,
    setPersistence,
    browserLocalPersistence
} from "firebase/auth";
import {
    getDatabase,
    ref,
    set,
    remove,
    get,
    update,
    onValue,
    runTransaction,
    goOffline,
    goOnline,
    off
} from "firebase/database";

let Prism = null;
let prismLoading = null;
function loadPrism() {
    return prismLoading ||= import('./syntaxHighlight.js').then(module => (Prism = module.default));
}

import { FileTransferManager } from './fileTransfer.js';

// ★ アプリ内に直接埋め込まれたバージョン定数（bump.jsでデプロイ時に自動書き換え）
const APP_VERSION = "1.3.131";

// ⚠️ ご自身のキーを入れてください
const firebaseConfig = {
    apiKey: "AIzaSyB1Yt1bCaMmOe84_737RSMcd2NlMkPZLaE",
    authDomain: "flickmemo-qwe.web.app",
    databaseURL: "https://flickmemo-qwe-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "flickmemo-qwe",
    storageBucket: "flickmemo-qwe.firebasestorage.app",
    messagingSenderId: "998795111125",
    appId: "1:998795111125:web:8e40535e8f2623283a105c",
    measurementId: "G-ZDRMZ5VLY9"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const isDesktop = !!window.__TAURI_INTERNALS__;
configureDatabaseTransport(isDesktop || location.protocol === 'chrome-extension:');
const db = getDatabase(app);
let currentDbRef = null;
let stopSyncConnection = null, remoteConnected = false;
let resumeSyncTask = null, resumeSyncKey = '', lastResumeSync = -Infinity;
const localWrites = new WriteBarrier();
const desktopReady = isDesktop ? import('./platform/desktop.js') : Promise.resolve(null);
let historyPanel = null;
let historyLoading = null;
let historySelection = '';
let desktopSessionChain = Promise.resolve();
const historyDeviceId = crypto.randomUUID().replaceAll('-', '');
let clipboardAdapter = null;

async function getClipboardAdapter() {
    if (!clipboardAdapter) {
        const { historyAdapter } = await import('./history/firebaseAdapter.js');
        clipboardAdapter = historyAdapter(db, auth, historyDeviceId);
    }
    return clipboardAdapter;
}
async function openHistoryPanel() {
    const owner = auth.currentUser?.uid || 'guest';
    if (isDesktop) await desktopSessionChain;
    if (!historyPanel) {
        historyLoading ||= (async () => {
            const [{ createHistoryPanel }, native, adapter] = await Promise.all([
                import('./history/panel.js'), desktopReady, getClipboardAdapter()
            ]);
            return createHistoryPanel({ desktop: native?.desktop, adapter,
                selectedText: () => historySelection, notify: showToast,
                saveNote: saveHistoryNote
            });
        })().catch(error => { historyLoading = null; throw error; });
        historyPanel = await historyLoading;
    }
    if ((auth.currentUser?.uid || 'guest') === owner) await historyPanel.open();
}

async function saveHistoryNote(text) {
    const owner=cacheOwner(),generation=authGeneration;
    const id='note_'+crypto.randomUUID();
    const note={id,title:'',body:text,pinned:false,codeCollapsed:{},updatedAt:Date.now()};
    currentNotes[id]=note;
    await saveLocalNote(note);
    await localWrites.drain();
    if(owner!==cacheOwner() || generation!==authGeneration) return;
    renderList(searchInput.value);
    syncSaveNote(note);
}

// ★ 全デバイス対応 コンソールログ収集・保持（開発者タブ用）
const devLogs = [];
const MAX_DEV_LOGS = 100;
const MAX_LOG_CHARS = 2000;
let currentDevFilter = 'all';

function formatLogArg(arg) {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (typeof arg === 'object') {
        try {
            if (arg instanceof Error) {
                return `${arg.name}: ${arg.message}\n${arg.stack || ''}`;
            }
            return JSON.stringify(arg, null, 2);
        } catch (e) {
            return String(arg);
        }
    }
    return String(arg);
}

function captureLog(level, args) {
    const timeStr = new Date().toISOString().slice(11, 23);
    const message = Array.from(args).map(formatLogArg).join(' ').slice(0, MAX_LOG_CHARS);
    devLogs.push({ time: timeStr, level, message });
    if (devLogs.length > MAX_DEV_LOGS) {
        devLogs.shift();
    }
    updateDevConsoleUI();
}

const origLog = console.log;
const origWarn = console.warn;
const origError = console.error;
const origInfo = console.info;

console.log = function (...args) {
    origLog.apply(console, args);
    captureLog('log', args);
};

console.warn = function (...args) {
    origWarn.apply(console, args);
    captureLog('warn', args);
};

console.error = function (...args) {
    origError.apply(console, args);
    captureLog('error', args);
};

console.info = function (...args) {
    origInfo.apply(console, args);
    captureLog('info', args);
};

window.addEventListener('error', (event) => {
    captureLog('uncaught', [event.error || event.message]);
});

window.addEventListener('unhandledrejection', (event) => {
    captureLog('uncaught', ['Unhandled Rejection:', event.reason]);
});

function updateDevConsoleUI() {
    const viewer = document.getElementById('dev-console-viewer');
    const logCountElem = document.getElementById('dev-log-count');
    if (!viewer || viewer.closest('.hidden')) return;

    const filtered = devLogs.filter(item => {
        if (currentDevFilter === 'all') return true;
        if (currentDevFilter === 'error') return item.level === 'error' || item.level === 'uncaught';
        if (currentDevFilter === 'warn') return item.level === 'warn';
        if (currentDevFilter === 'info') return item.level === 'info' || item.level === 'log';
        return true;
    });

    if (logCountElem) logCountElem.textContent = devLogs.length;

    if (filtered.length === 0) {
        viewer.innerHTML = `<div class="dev-log-empty">該当するコンソールログはありません</div>`;
        return;
    }

    const html = filtered.map(item => `
        <div class="dev-log-entry ${item.level}">
            <div class="dev-log-header">
                <span class="dev-log-badge ${item.level}">${item.level.toUpperCase()}</span>
                <span class="dev-log-time">[${item.time}]</span>
            </div>
            <div class="dev-log-body">${escapeHTML(item.message)}</div>
        </div>
    `).join('');

    const isScrolledToBottom = viewer.scrollHeight - viewer.clientHeight <= viewer.scrollTop + 40;
    viewer.innerHTML = html;
    if (isScrolledToBottom) {
        viewer.scrollTop = viewer.scrollHeight;
    }
}

function handleSyncError(error) {
    setStatus('offline', 'クラウド保存に失敗しました（ローカル保存済み）');
    console.error('Cloud write failed:', error.code || error.message);
    return false;
}

function refreshCloudStatus() {
    const syncState = document.getElementById('sync-setting-state');
    if (syncState) {
        syncState.textContent = !currentUserId ? 'ログインが必要' : !remoteConnected ? '接続待ち' : pendingLocalIds.size || pendingDeleteIds.size ? '同期中' : '接続済み';
        syncState.classList.toggle('sync-state-muted', !currentUserId || !remoteConnected);
        document.getElementById('sync-setting-description').textContent = currentUserId ? 'このアカウントのメモを、ほかの端末と同期します。' : 'Googleアカウントでログインすると、端末間で同期できます。';
    }
    if (localRecoveryIds.has(activeNoteId)) setStatus('synced', '復旧メモ（この端末のみ）');
    else if (!currentUserId) setStatus('synced', 'ローカル保存済み');
    else if (!remoteConnected) setStatus('offline', '端末に保存済み・再接続待ち');
    else if (pendingLocalIds.size || pendingDeleteIds.size) setStatus('saving', '端末に保存済み・クラウド同期待ち');
    else setStatus('synced', 'クラウド同期完了');
}
function resumeCloudSync() {
    const owner = currentUserId, generation = authGeneration, key = `${generation}:${owner}`;
    if (!owner || !currentDbRef) return Promise.resolve(false);
    if (transferManager?.isSending || transferManager?.incomingFileInfo) return Promise.resolve(false);
    if (resumeSyncKey === key && resumeSyncTask) return resumeSyncTask;
    if (resumeSyncKey === key && Date.now() - lastResumeSync < 2000) return Promise.resolve(false);
    resumeSyncKey = key;
    const task = (async () => {
        handleNoteSave();
        await localWrites.drain();
        if (owner !== currentUserId || generation !== authGeneration) return false;
        // WebView2 suspension can leave a half-open socket and an old SDK cache.
        // get() returns the active listener's cache, so reconnect the transport
        // and let the existing three-way reconciliation process server updates.
        lastResumeSync = Date.now(); remoteConnected = false;
        setStatus('saving','クラウドに再接続しています…');
        goOffline(db); goOnline(db);
        return true;
    })().catch(error => { if(owner===currentUserId&&generation===authGeneration)handleSyncError(error); return false; });
    resumeSyncTask = task;
    task.finally(() => { if(resumeSyncTask===task)resumeSyncTask=null; });
    return task;
}
const localRecoveryIds = new Set(), recoveryNotices = new Set();
async function recoverDraft(note, owner = currentUserId, inPlace = false) {
    if (!owner || owner !== currentUserId || !note) return false;
    const generation = authGeneration;
    if (!note.body?.trim() && !note.title?.trim()) return true;
    const localOnly = inPlace || !!note.conflictOf || localRecoveryIds.has(note.id);
    const title = `${note.title || 'メモ'}（競合の控え）`;
    const existing = Object.values(currentNotes).find(value => localRecoveryIds.has(value.id) && value.conflictOf === note.id && value.body === note.body && value.title === title && sameValue(value.folderId,note.folderId) && sameValue(value.pinned,note.pinned) && sameValue(value.codeCollapsed,note.codeCollapsed));
    const recoveryBytes = Object.values(currentNotes).reduce((bytes,value)=>bytes+(localRecoveryIds.has(value.id)?((value.body?.length||0)+(value.title?.length||0))*2:0),0);
    if (!localOnly && !existing && (localRecoveryIds.size >= 100 || recoveryBytes + ((note.body?.length||0)+(note.title?.length||0))*2 > 16*1024*1024 || Object.values(currentNotes).filter(value => localRecoveryIds.has(value.id) && value.conflictOf === note.id).length >= 10)) {
        setStatus('offline','同期を保留しました（端末の内容を確認してください）');
        if (!recoveryNotices.has(note.id)) { recoveryNotices.add(note.id); showToast('復旧メモが多いため、このメモの自動同期を止めています。端末に残した内容を確認してください。',7000); }
        return false;
    }
    const backup = localOnly ? { ...(currentNotes[note.id] || note), conflictOf: note.conflictOf || note.id } : existing || { ...note, id: 'note_' + crypto.randomUUID(), title, conflictOf: note.id, updatedAt: Date.now() };
    delete backup.deletedAt;
    localRecoveryIds.add(backup.id); pendingLocalIds.delete(backup.id); currentNotes[backup.id] = backup;
    try { const stored=await localWrites.track(`${owner}:${backup.id}`, noteStore.putRecovery(owner, backup)); if(owner===currentUserId&&generation===authGeneration&&sameValue(currentNotes[backup.id],backup))currentNotes[backup.id]=stored; }
    catch(error) { localSaveError(error); return false; }
    if (owner !== currentUserId || generation !== authGeneration) return false;
    if (!recoveryNotices.has(note.id)) {
        recoveryNotices.add(note.id);
        showToast('変更内容をこの端末の復旧メモに保存しました。確認してから新しいメモとして同期できます。',7000,[{label:'控えを開く',onClick:()=>{if(owner===currentUserId&&generation===authGeneration&&currentNotes[backup.id])selectNote(backup.id);}}]);
    }
    renderList(searchInput.value);
    return !localOnly;
}
const cloudWrites = new Map();
function safeCloudWrite(id, fields = null) {
    const owner = currentUserId, generation = authGeneration;
    if (!owner || !currentNotes[id] || localRecoveryIds.has(id)) return Promise.resolve(false);
    if (!remoteConnected) { refreshCloudStatus(); return Promise.resolve(false); }
    const key = `${generation}:${owner}:${id}`;
    const fieldNames = fields ? Object.keys(fields) : null;
    // Serialize writes to the same memo; queued work captures the latest draft
    // only when it starts, rather than retaining another body-sized snapshot.
    const previous = cloudWrites.get(key)?.promise || Promise.resolve();
    const entry = { owner, generation, promise: null };
    entry.promise = previous.catch(() => {}).then(() => owner === currentUserId && generation === authGeneration
        ? writeNoteTransaction(id, fieldNames) : false).finally(() => { if (cloudWrites.get(key) === entry) cloudWrites.delete(key); });
    cloudWrites.set(key, entry);
    return entry.promise;
}
async function writeNoteTransaction(id, fieldNames = null) {
    const owner = currentUserId, generation = authGeneration;
    const note = currentNotes[id] ? structuredClone(currentNotes[id]) : null;
    if (!owner || !note || localRecoveryIds.has(id)) return false;
    if (!remoteConnected) { refreshCloudStatus(); return false; }
    const target = ref(db, `users/${owner}/notes/${id}`);
    let release = null, readTimer = null;
    try {
        const row = await noteStore.get(owner, id);
        if (row?.localRecovery) {
            if (owner === currentUserId && generation === authGeneration) {
                localRecoveryIds.add(id); pendingLocalIds.delete(id); currentNotes[id] = row.note;
                renderList(searchInput.value);
                if (activeNoteId === id) selectNote(id, false, true);
            }
            return false;
        }
        const writtenFields = fieldNames || (row?.pendingFields || Object.keys(note));
        // Keep this location subscribed: get() alone may prune the SDK cache
        // before runTransaction reads its initial value.
        await new Promise((resolve, reject) => {
            readTimer = setTimeout(() => reject(new Error('クラウドの確認がタイムアウトしました。端末の保存内容は保持しています')), 10000);
            release = onValue(target, () => resolve(), reject);
        });
        clearTimeout(readTimer);
        if (owner !== currentUserId || generation !== authGeneration || !currentNotes[id] || pendingDeleteIds.has(id) || localRecoveryIds.has(id)) return false;
        const result = await runTransaction(target, remote => {
            if (remote == null) return row?.base ? undefined : note;
            if (!validNote(remote, id)) return;
            const resolved = reconcileNote(note, remote, row?.base, writtenFields);
            if (resolved.conflict) return;
            return resolved.patch ? { ...resolved.note, updatedAt: note.updatedAt } : remote;
        }, { applyLocally: false });
        if (!result.committed) {
            if (owner === currentUserId && generation === authGeneration && currentNotes[id] && !pendingDeleteIds.has(id)) {
                const remote = result.snapshot.val();
                if (!await recoverDraft(note, owner, !validNote(remote,id))) return false;
                if (owner !== currentUserId || generation !== authGeneration) return false;
                if (sameValue(currentNotes[id],note)) {
                    pendingLocalIds.delete(id);
                    if (validNote(remote,id)) { currentNotes[id] = remote; saveLocalNote(remote,false,note); if (activeNoteId === id) selectNote(id,false,true); }
                    else { delete currentNotes[id]; deleteLocalNote(id,false); }
                    renderList(searchInput.value);
                }
            }
            return false;
        }
        const acknowledged = await noteStore.acknowledge(owner, note, Object.fromEntries(writtenFields.map(key => [key, note[key]])));
        if (acknowledged && currentUserId === owner && generation === authGeneration && sameValue(currentNotes[id],note)) {
            pendingLocalIds.delete(id);
            // A no-op transaction need not emit another parent onValue event.
            // Adopt the committed merge only while this exact draft is unchanged.
            const committed = result.snapshot.val();
            if (validNote(committed, id)) {
                currentNotes[id] = committed;
                await saveLocalNote(committed, false);
                if (owner === currentUserId && generation === authGeneration) {
                    if (activeNoteId === id && sameValue(currentNotes[id],committed)) selectNote(id, false, true);
                    renderList(searchInput.value);
                }
            }
        }
        if (owner === currentUserId && generation === authGeneration) refreshCloudStatus();
        return true;
    } catch (error) { return owner === currentUserId && generation === authGeneration ? handleSyncError(error) : false; }
    finally { clearTimeout(readTimer); release?.(); }
}
function syncSaveNote(note) { return note?.id ? safeCloudWrite(note.id) : Promise.resolve(false); }
function syncUpdateNoteFields(id, fields) { return fields ? safeCloudWrite(id, fields) : Promise.resolve(false); }

async function syncDeleteNote(id) {
    if (!currentUserId || !id) return;
    if (localRecoveryIds.has(id)) return Promise.resolve(true);
    const owner = currentUserId, generation = authGeneration;
    const row = await noteStore.get(owner, id).catch(error => { localSaveError(error); return {localRecovery:true}; });
    if (row?.localRecovery || owner !== currentUserId || generation !== authGeneration) return false;
    const noteRef = ref(db, `users/${owner}/notes/${id}`);
    return remove(noteRef).then(() => {
        noteStore.delete(owner, id).catch(localSaveError);
        if (currentUserId === owner) pendingDeleteIds.delete(id);
        return true;
    }).catch(handleSyncError);
}

function syncClearTrash() {
    if (!currentUserId) return;
    const notesRef = ref(db, `users/${currentUserId}/notes`);
    get(notesRef).then(snapshot => {
        const data = snapshot.val();
        if (data) {
            const updates = {};
            Object.keys(data).forEach(key => {
                if (data[key].deletedAt) {
                    updates[key] = null;
                }
            });
            update(notesRef, updates);
        }
    }).catch(err => console.error("Clear trash error:", err));
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// DOM要素
const splashScreen = document.getElementById('splash-screen');
const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const mainLayout = document.getElementById('main-layout');
const listContainer = document.getElementById('list-container');
const noteList = document.getElementById('note-list');
const emptyState = document.getElementById('empty-state');
const editorArea = document.getElementById('editor-area');
const noteTitleInput = document.getElementById('note-title-input');
const noteBody = document.getElementById('note-body');
const noteCodeView = document.getElementById('note-code-view');

const statusBar = document.getElementById('status-bar');
const statusText = document.getElementById('status-text');
const btnBack = document.getElementById('btn-back');
const searchInput = document.getElementById('search-input');
const authLoading = document.getElementById('auth-loading');
const authButtons = document.getElementById('auth-buttons');
const editorToolbar = document.getElementById('editor-toolbar');
const recoveryTools = document.createElement('div'); recoveryTools.className = 'recovery-tools hidden';
recoveryTools.innerHTML = '<span>この端末の復旧メモ</span><button type="button" class="btn-secondary-sm">新しいメモとして同期</button>';
editorToolbar.after(recoveryTools);
recoveryTools.querySelector('button').onclick = () => {
    const draft = currentNotes[activeNoteId];
    if (!draft || !localRecoveryIds.has(draft.id)) return;
    const fields = { body: draft.body, title: (draft.title || '').replace(/（競合の控え）$/, ''), folderId: folders.effective(draft), pinned: !!draft.pinned, codeCollapsed: draft.codeCollapsed || {} };
    createNewNote(false); scheduleSaveNote(activeNoteId, fields); selectNote(activeNoteId,false,true); resetTextHistory(fields.body); flushPendingSave(activeNoteId);
    showToast('新しいメモとして端末に保存しました。接続中はクラウドへ同期します。');
};
const charCount = document.getElementById('char-count');
const dateDisplay = document.getElementById('date-display');
const btnPin = document.getElementById('btn-pin');
const btnTrashIndicator = document.getElementById('btn-trash-indicator');
const btnCopy = document.getElementById('btn-copy');
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const btnRestoreTrash = document.getElementById('btn-restore-trash');

const btnNew = document.getElementById('btn-new');
const btnEmptyTrash = document.getElementById('btn-empty-trash');
const trashNotice = document.getElementById('trash-notice');

// モーダル・ユーザー情報・タブ
const tabNotes = document.getElementById('tab-notes');
const tabTrash = document.getElementById('tab-trash');
const btnHeaderTransfer = document.getElementById('btn-header-transfer');
const btnBackToNotes = document.getElementById('btn-back-to-notes');
const transferPanel = document.getElementById('transfer-panel');
const deviceChipList = document.getElementById('device-chip-list');
const dropzoneArea = document.getElementById('dropzone-area');
const fileInput = document.getElementById('file-input');
const btnBrowseFiles = document.getElementById('btn-browse-files');
const transferProgressCard = document.getElementById('transfer-progress-card');
const transferFilename = document.getElementById('transfer-filename');
const transferSpeed = document.getElementById('transfer-speed');
const transferProgressFill = document.getElementById('transfer-progress-fill');
const transferStatusLabel = document.getElementById('transfer-status-label');
const transferPercent = document.getElementById('transfer-percent');
const transferHistoryList = document.getElementById('transfer-history-list');

let transferManager = null;
let selectedTargetDeviceId = null;
let transferStartTime = 0;

const deleteModal = document.getElementById('delete-modal');
const btnDeleteCancel = document.getElementById('btn-delete-cancel');
const btnDeleteConfirm = document.getElementById('btn-delete-confirm');

const emptyTrashModal = document.getElementById('empty-trash-modal');
const btnEmptyCancel = document.getElementById('btn-empty-cancel');
const btnEmptyConfirm = document.getElementById('btn-empty-confirm');

const logoutModal = document.getElementById('logout-modal');
const btnLogoutTrigger = document.getElementById('btn-logout-trigger');
const btnModalCancel = document.getElementById('btn-modal-cancel');
const btnModalConfirm = document.getElementById('btn-modal-confirm');

// 設定画面
const settingsModal = document.getElementById('settings-modal');
const btnSettingsTrigger = document.getElementById('btn-settings-trigger');
const btnSettingsClose = document.getElementById('btn-settings-close');
const btnUpdateCheck = document.getElementById('btn-update-check');
const appVersionDisplay = document.getElementById('app-version-display');
const userAvatar = document.getElementById('user-avatar');
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const userProviderTag = document.getElementById('user-provider-tag');
const btnSettingsLogoutAction = document.getElementById('btn-settings-logout-action');
const btnSettingsSwitchAction = document.getElementById('btn-settings-switch-action');

const toastMsg = document.getElementById('toast-msg');
const toastText = document.getElementById('toast-text');
const btnToastAction = document.getElementById('btn-toast-action');

let currentNotes = Object.create(null);
let activeNoteId = null;
let pendingDeleteId = null;
let lastMovedToTrashNote = null;
let currentTab = 'notes';
const initialLocation = { tab: 'notes', noteId: null, editor: false, folderId: 'all' };
const navigation = createNavigation({
    initial: initialLocation,
    valid: location => !location.noteId || (!!currentNotes[location.noteId] && !!currentNotes[location.noteId].deletedAt === (location.tab === 'trash')),
    changed: state => { btnBack.disabled = !state.back; document.getElementById('btn-forward').disabled = !state.forward; },
    apply: location => {
        folders.setActive(location.folderId || 'all');
        if (syncDebounceTimer && activeNoteId) flushPendingSave(activeNoteId);
        if (location.tab === 'transfer') openTransferView();
        else {
            if (location.tab === 'trash') tabTrash.onclick(); else openNotesView();
            if (location.noteId) selectNote(location.noteId, false, true);
            else {
                activeNoteId = null; noteBody.value = ''; noteTitleInput.value = '';
                noteBody.disabled = true; noteTitleInput.disabled = true;
                editorToolbar.classList.add('hidden'); noteCodeView.classList.add('hidden');
                noteTitleInput.classList.add('hidden'); charCount.classList.add('hidden'); dateDisplay.classList.add('hidden');
                renderList(searchInput.value);
            }
            mainLayout.classList.toggle('view-editor', location.editor);
        }
    }
});
function recordLocation() {
    if (applyingFolder) return;
    navigation.record({ folderId: folders.active, tab: currentTab, noteId: currentTab === 'transfer' ? null : (activeNoteId && currentNotes[activeNoteId] && !!currentNotes[activeNoteId].deletedAt === (currentTab === 'trash') ? activeNoteId : null), editor: mainLayout.classList.contains('view-editor') });
}
let toastTimer = null;
let currentUserId = null;
let isGuestMode = false;
const syncRecovery = createSyncRecovery({retry:resumeCloudSync,eligible:()=>isDesktop && !!currentUserId && navigator.onLine!==false && document.visibilityState!=='hidden' && !transferManager?.isSending && !transferManager?.incomingFileInfo});

// 省メモリ・通信節約用の最適化タイマー＆差分キャッシュ
let applyingFolder = false;
const folders = setupFolders({
    changed: () => renderList(searchInput.value), notes: () => currentNotes,
    openNote: id => selectNote(id, false),
    newNote: () => createNewNote(),
    select: () => {
        if (syncDebounceTimer && activeNoteId) flushPendingSave(activeNoteId);
        applyingFolder = true;
        try {
            openNotesView();
            if (!activeNoteId || !currentNotes[activeNoteId] || currentNotes[activeNoteId].deletedAt || !folders.matches(currentNotes[activeNoteId])) {
                const first = Object.values(currentNotes).filter(note => !note.deletedAt && folders.matches(note)).sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
                if (first) selectNote(first.id, false);
                else { activeNoteId = null; noteBody.value = ''; noteTitleInput.value = ''; noteBody.disabled = true; noteTitleInput.disabled = true; editorToolbar.classList.add('hidden'); noteTitleInput.classList.add('hidden'); noteCodeView.classList.add('hidden'); charCount.classList.add('hidden'); dateDisplay.classList.add('hidden'); mainLayout.classList.remove('view-editor'); }
            }
            if (window.innerWidth <= 768) mainLayout.classList.remove('view-editor');
        } finally { applyingFolder = false; recordLocation(); }
    },
    move: folderId => {
        if (!activeNoteId || !currentNotes[activeNoteId]) return;
        scheduleSaveNote(activeNoteId, { folderId }); flushPendingSave(activeNoteId);
        if (folders.active !== 'all') folders.setActive(folderId || 'unfiled');
        renderList(searchInput.value); folders.selected(currentNotes[activeNoteId]); recordLocation();
    },
    write: (id, value) => currentUserId ? set(ref(db, `users/${currentUserId}/folders/${id}`), value) : Promise.resolve(), notify: showToast
});
const noteMenu=setupNoteMenu({getNote:id=>currentNotes[id],choices:()=>folders.choices(),location:note=>folders.location(note),owner:()=>`${authGeneration}:${cacheOwner()}`,notify:showToast,
    move:(id,folderId)=>{
        if(!currentNotes[id]||currentNotes[id].deletedAt)return;
        scheduleSaveNote(id,{folderId});flushPendingSave(id);
        if(id===activeNoteId){if(folders.active!=='all')folders.setActive(folderId||'unfiled');folders.selected(currentNotes[id]);}
        renderList(searchInput.value);recordLocation();showToast(`「${folders.location(currentNotes[id]).name}」に移動しました`);
    },
    pin:id=>{const note=currentNotes[id];if(!note||note.deletedAt)return;scheduleSaveNote(id,{pinned:!note.pinned});flushPendingSave(id);renderList(searchInput.value);if(id===activeNoteId)btnPin.classList.toggle('active',!!note.pinned);}
});
const folderListButton = document.createElement('button'); folderListButton.id = 'btn-folder-list'; folderListButton.type = 'button'; folderListButton.className = 'm3-icon-button mobile-only'; folderListButton.title = 'フォルダとメモ一覧'; folderListButton.setAttribute('aria-label', folderListButton.title);
folderListButton.innerHTML = '<span class="material-symbols-outlined">folder_open</span>';
folderListButton.onclick = () => { if (syncDebounceTimer && activeNoteId) flushPendingSave(activeNoteId); mainLayout.classList.remove('view-editor'); recordLocation(); };
editorToolbar.querySelector('.toolbar-group')?.prepend(folderListButton);
let currentFolderRef = null;
const pendingEditFields = new Map();
let syncDebounceTimer = null;
let lastSyncedData = {};

function setupScrollFade(element) {
    if (!element) return;
    let timer = null;

    const triggerShow = () => {
        element.classList.add('is-scrolling');
        clearTimeout(timer);
        timer = setTimeout(() => {
            element.classList.remove('is-scrolling');
        }, 3000);
    };

    element.addEventListener('scroll', triggerShow);
    element.addEventListener('mousemove', triggerShow);
    element.addEventListener('mouseleave', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            element.classList.remove('is-scrolling');
        }, 1000);
    });
}

setupScrollFade(listContainer);
setupScrollFade(editorArea);
setupScrollFade(noteBody);
setupScrollFade(noteCodeView);

// エディタ領域・テキストエリア双方のスクロール位置を完全に維持・復元するヘルパー
function getEditorScrollState() {
    return {
        bodyTop: noteBody ? noteBody.scrollTop : 0,
        areaTop: editorArea ? editorArea.scrollTop : 0,
        codeTop: noteCodeView ? noteCodeView.scrollTop : 0
    };
}

function restoreEditorScrollState(state) {
    if (!state) return;
    if (noteBody && typeof state.bodyTop === 'number') noteBody.scrollTop = state.bodyTop;
    if (editorArea && typeof state.areaTop === 'number') editorArea.scrollTop = state.areaTop;
    if (noteCodeView && typeof state.codeTop === 'number') noteCodeView.scrollTop = state.codeTop;
}

function setStatus(type, text) {
    statusBar.className = `m3-badge status-${type}`;
    statusText.textContent = text;
    statusBar.title = currentUserId && !remoteConnected ? `${text} · クリックして再接続` : text;
    statusBar.setAttribute('aria-label',currentUserId&&!remoteConnected?`${text}。押すと再接続します`:text);
}

function showToast(msg, duration = 4000, actions = null) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'm3-toast-container';
        document.body.appendChild(container);
    }

    const toastEl = document.createElement('div');
    toastEl.className = 'm3-toast-item';

    let actionsHtml = '';
    if (actions && Array.isArray(actions) && actions.length > 0) {
        actionsHtml = `<div class="m3-toast-actions">` + actions.map((act, idx) => `
            <button type="button" class="m3-toast-action-btn" data-action-idx="${idx}">
                ${act.icon ? `<span class="material-symbols-outlined" style="font-size:14px;">${act.icon}</span>` : ''}
                ${escapeHTML(act.label || '')}
            </button>
        `).join('') + `</div>`;
    }

    toastEl.innerHTML = `
        <div class="m3-toast-content">
            <span class="material-symbols-outlined m3-toast-icon">info</span>
            <span class="m3-toast-text">${escapeHTML(msg)}</span>
        </div>
        ${actionsHtml}
        <button type="button" class="m3-toast-close" title="閉じる">
            <span class="material-symbols-outlined" style="font-size:16px;">close</span>
        </button>
    `;

    if (actions && Array.isArray(actions)) {
        toastEl.querySelectorAll('.m3-toast-action-btn').forEach(btn => {
            const idx = parseInt(btn.getAttribute('data-action-idx'), 10);
            if (actions[idx] && typeof actions[idx].onClick === 'function') {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    actions[idx].onClick();
                };
            }
        });
    }

    const btnClose = toastEl.querySelector('.m3-toast-close');
    const dismiss = () => {
        if (toastEl.classList.contains('dismissing')) return;
        toastEl.classList.add('dismissing');
        setTimeout(() => {
            if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
        }, 260);
    };

    btnClose.onclick = dismiss;
    container.appendChild(toastEl);

    // スタック数が3を超えた古い通知はフェードアウト
    const toasts = container.querySelectorAll('.m3-toast-item:not(.dismissing)');
    if (toasts.length > 3) {
        for (let i = 0; i < toasts.length - 3; i++) {
            toasts[i].remove();
        }
    }

    const autoDuration = typeof duration === 'number' ? duration : 4000;
    setTimeout(dismiss, autoDuration);
}

window.addEventListener('online', () => { void resumeCloudSync();syncRecovery.refresh(); });
window.addEventListener('offline', () => setStatus('offline', 'ローカル保存済み'));

function renderAppVersion() {
    appVersionDisplay.textContent = `v${APP_VERSION}`;
}

function getInitialsAvatar(name) {
    const initial = Array.from(String(name || 'U'))[0].toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="#042f66" rx="32"/><text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" fill="#a8c7fa" font-size="28" font-family="sans-serif" font-weight="bold">${escapeHTML(initial)}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function isFullSourceCode(text) {
    if (!text || !text.trim()) return false;

    const indicators = [
        /\bimport\s+[\s\S]*?\s+from\s+["']/,
        /\bexport\s+(default|const|let|var|function|class)\b/,
        /\binitializeApp\s*\(/,
        /\bgetAuth\s*\(/,
        /\bnew\s+Worker\s*\(/,
        /\bdocument\.getElementById\s*\(/,
        /\bwindow\.addEventListener\s*\(/,
        /\bfunction\s+\w+\s*\(/,
        /\bconst\s+\w+\s*=\s*/,
        /\blet\s+\w+\s*=\s*/,
        /\bclass\s+\w+/,
        /\bdef\s+\w+\s*\(/
    ];

    let matches = 0;
    for (const pat of indicators) {
        if (pat.test(text)) matches++;
    }
    return matches >= 2;
}

function isPureTextLine(line) {
    const l = line.trim();
    if (!l) return false;

    const hasJpChars = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(l);
    const hasCodeKeywords = /\b(function|const|let|var|if|else|for|while|return|import|export|class|def|async|await)\b/.test(l);

    return hasJpChars && !hasCodeKeywords;
}

function isCodeLine(line) {
    const l = line.trim();
    if (!l) return false;
    if (isPureTextLine(l)) return false;

    if (l.startsWith('//') || l.startsWith('/*') || l.startsWith('*')) {
        return true;
    }

    let cleanLine = l.replace(/\/\/.*$/, '').replace(/#.*$/, '');
    cleanLine = cleanLine.replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''");

    const hasKeywords = /\b(import|export|const|let|var|function|async|await|return|class|def|console\.log|document\.|window\.)\b/.test(cleanLine);
    const hasCodeSymbols = /(=>|===|!==|[{}\];]|<[a-zA-Z\/]|<\/)/.test(cleanLine);

    return hasKeywords || hasCodeSymbols;
}

function updateAutoCodeRender(forceRender = false) {
    const text = noteBody.value || '';
    // Avoid constructing a second full copy and token tree while typing or for huge notes.
    if ((!forceRender && document.activeElement === noteBody) || text.length > 100000) {
        noteCodeView.replaceChildren();
        noteBody.classList.remove('hidden');
        noteCodeView.classList.add('hidden');
        return;
    }
    if (!text.trim()) {
        noteBody.classList.remove('hidden');
        noteCodeView.classList.add('hidden');
        return;
    }

    const activeNote = activeNoteId ? currentNotes[activeNoteId] : null;
    const collapsedState = (activeNote && activeNote.codeCollapsed) ? activeNote.codeCollapsed : {};

    const isFullCode = isFullSourceCode(text);
    const hasMarkdownBlock = /```[\s\S]*?```/.test(text);

    let hasAnyCode = false;
    let html = '';
    let blockIndex = 0;

    if (isFullCode) {
        hasAnyCode = true;
        const isCollapsed = !!collapsedState[`block_0`];
        html = buildCodeBlockHTML('javascript', text.trim(), 0, isCollapsed);
    } else if (hasMarkdownBlock) {
        hasAnyCode = true;
        const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
        let lastIndex = 0;
        let match;

        while ((match = codeBlockRegex.exec(text)) !== null) {
            const plainText = text.substring(lastIndex, match.index);
            if (plainText.trim()) {
                html += `<p>${escapeHTML(plainText)}</p>`;
            }

            const lang = (match[1] || 'javascript').toLowerCase();
            const rawCode = match[2].trim();
            const isCollapsed = !!collapsedState[`block_${blockIndex}`];

            html += buildCodeBlockHTML(lang, rawCode, blockIndex, isCollapsed);
            blockIndex++;

            lastIndex = match.index + match[0].length;
        }

        const remaining = text.substring(lastIndex);
        if (remaining.trim()) {
            html += `<p>${escapeHTML(remaining)}</p>`;
        }
    } else {
        const lines = text.split('\n');
        let currentBlock = [];
        let currentIsCode = null;

        lines.forEach((line) => {
            const lineIsText = isPureTextLine(line);
            const lineIsCode = !lineIsText && isCodeLine(line);
            const isBlank = !line.trim();

            let targetType = 'TEXT';
            if (lineIsText) {
                targetType = 'TEXT';
            } else if (lineIsCode) {
                targetType = 'CODE';
            } else if (isBlank) {
                targetType = currentIsCode ?? 'TEXT';
            }

            if (currentIsCode === null) {
                currentIsCode = targetType;
                currentBlock.push(line);
            } else if (currentIsCode === targetType) {
                currentBlock.push(line);
            } else {
                const blockContent = currentBlock.join('\n').trim();
                if (blockContent) {
                    if (currentIsCode === 'CODE') {
                        hasAnyCode = true;
                        const isCollapsed = !!collapsedState[`block_${blockIndex}`];
                        html += buildCodeBlockHTML('javascript', blockContent, blockIndex, isCollapsed);
                        blockIndex++;
                    } else {
                        html += `<p>${escapeHTML(blockContent)}</p>`;
                    }
                }
                currentBlock = [line];
                currentIsCode = targetType;
            }
        });

        if (currentBlock.length > 0) {
            const blockContent = currentBlock.join('\n').trim();
            if (blockContent) {
                if (currentIsCode === 'CODE') {
                    hasAnyCode = true;
                    const isCollapsed = !!collapsedState[`block_${blockIndex}`];
                    html += buildCodeBlockHTML('javascript', blockContent, blockIndex, isCollapsed);
                    blockIndex++;
                } else {
                    html += `<p>${escapeHTML(blockContent)}</p>`;
                }
            }
        }
    }

    if (hasAnyCode && (forceRender || document.activeElement !== noteBody)) {
        noteCodeView.innerHTML = html;
        loadPrism().then(highlighter => {
            if (!noteCodeView.classList.contains('hidden')) highlighter.highlightAllUnder(noteCodeView);
        }).catch(error => console.warn('Code highlighting unavailable:', error.message));

        noteCodeView.querySelectorAll('.copy-code-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const code = decodeURIComponent(btn.getAttribute('data-code'));
                navigator.clipboard.writeText(code);
                showToast("コードをコピーしました");
            };
        });

        noteCodeView.querySelectorAll('.collapse-code-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const idx = btn.getAttribute('data-index');
                const wrapper = noteCodeView.querySelector(`.code-block-wrapper[data-index="${idx}"]`);

                if (activeNote) {
                    activeNote.codeCollapsed = activeNote.codeCollapsed || {};
                    const nextState = !wrapper.classList.contains('is-collapsed');
                    activeNote.codeCollapsed[`block_${idx}`] = nextState;

                    wrapper.classList.toggle('is-collapsed', nextState);
                    btn.querySelector('span').textContent = nextState ? 'unfold_more' : 'unfold_less';

                    if (activeNote.id) {
                        saveLocalNote(activeNote);
                        setStatus('saving', 'クラウドに保存中...');
                        syncUpdateNoteFields(activeNote.id, { codeCollapsed: activeNote.codeCollapsed });
                    }
                }
            };
        });

        noteBody.classList.add('hidden');
        noteCodeView.classList.remove('hidden');
    } else {
        noteBody.classList.remove('hidden');
        noteCodeView.classList.add('hidden');
    }
}

noteCodeView.onmouseup = (e) => {
    if (e.target.closest('.copy-code-btn') || e.target.closest('.collapse-code-btn')) return;

    const rect = noteCodeView.getBoundingClientRect();
    if (e.clientX >= rect.right - 14) return;

    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
        return;
    }

    const savedScrollTop = noteCodeView.scrollTop;
    const clickRelativeY = (e.clientY - rect.top) + savedScrollTop;
    const scrollHeight = noteCodeView.scrollHeight || 1;
    const clickRatio = Math.min(1, Math.max(0, clickRelativeY / scrollHeight));
    const targetCaretPos = Math.floor(noteBody.value.length * clickRatio);

    noteCodeView.classList.add('hidden');
    noteBody.classList.remove('hidden');

    noteBody.scrollTop = savedScrollTop;

    noteBody.focus({ preventScroll: true });
    setTimeout(() => {
        noteBody.setSelectionRange(targetCaretPos, targetCaretPos);
        noteBody.scrollTop = savedScrollTop;
    }, 10);
};

function buildCodeBlockHTML(lang, rawCode, index, isCollapsed) {
    const escapedCode = escapeHTML(rawCode);
    const iconName = isCollapsed ? 'unfold_more' : 'unfold_less';
    const collapseClass = isCollapsed ? 'is-collapsed' : '';

    return `
    <div class="code-block-wrapper ${collapseClass}" data-index="${index}">
      <div class="code-block-header">
        <span>${lang}</span>
        <div class="code-header-actions">
          <button class="code-header-btn collapse-code-btn" data-index="${index}" title="折りたたみ">
            <span class="material-symbols-outlined" style="font-size:16px;">${iconName}</span>
          </button>
          <button class="code-header-btn copy-code-btn" data-code="${escapeHTML(encodeURIComponent(rawCode))}" title="コピー">
            <span class="material-symbols-outlined" style="font-size:14px;">content_copy</span> コピー
          </button>
        </div>
      </div>
      <pre><code class="language-${lang}">${escapedCode}</code></pre>
    </div>
  `;
}

function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

let textHistory = [];
let historyIndex = -1;
let historyDebounceTimer = null;

function resetTextHistory(initialText = '') {
    clearTimeout(historyDebounceTimer);
    textHistory = [initialText];
    historyIndex = 0;
    updateUndoRedoButtons();
}

function pushTextHistory(text) {
    if (historyIndex >= 0 && textHistory[historyIndex] === text) return;
    clearTimeout(historyDebounceTimer);
    historyDebounceTimer = setTimeout(() => {
        textHistory = textHistory.slice(0, historyIndex + 1);
        textHistory.push(text);
        let historyChars = textHistory.reduce((sum, item) => sum + item.length, 0);
        while (textHistory.length > 1 && (textHistory.length > 25 || historyChars > 1000000)) {
            historyChars -= textHistory.shift().length;
        }
        historyIndex = textHistory.length - 1;
        updateUndoRedoButtons();
    }, 300);
}

// ★ アクティブなリスト項目だけのピンポイントDOM更新（全体DOM全破棄・全再構築を防止して省メモリ＆CPU化）
function updateActiveNoteItemDOM(id) {
    if (!id) return;
    if(id!==activeNoteId){renderList(searchInput.value);return;}
    const activeLi = noteList.querySelector(`.note-item.active`);
    if (!activeLi) {
        renderList(searchInput.value);
        return;
    }
    const note = currentNotes[id];
    if (!note) return;
    const titleSpan = activeLi.querySelector('.title');
    if (titleSpan) {
        const titleText = getNoteDisplayTitle(note);
        if (note.pinned && currentTab === 'notes') {
            titleSpan.innerHTML = `<span class="material-symbols-outlined pin-icon">push_pin</span> ${escapeHTML(titleText)}`;
        } else {
            titleSpan.textContent = titleText;
        }
    }
}

// ★ ローカル即時（0ms）反映＋RTDB通信デバウンス（750ms）で通信量を最少化
function scheduleSaveNote(id, updatedFields) {
    if (!id || !currentNotes[id]) return;
    if(syncDebounceTimer && activeNoteId && id!==activeNoteId)flushPendingSave(activeNoteId);

    const dirtyFields = pendingEditFields.get(id) || new Set();
    for (const key of Object.keys(updatedFields)) dirtyFields.add(key);
    pendingEditFields.set(id, dirtyFields);
    Object.assign(currentNotes[id], updatedFields);
    currentNotes[id].updatedAt = Date.now();
    saveLocalNote(currentNotes[id]);

    updateActiveNoteItemDOM(id);
    if(id===activeNoteId){updateTitlePlaceholder(currentNotes[id]);updateEditorFooter();}

    setStatus('saving', '保存中...');

    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
        flushPendingSave(id);
    }, 750);
}

function flushPendingSave(id) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;

    const note = id ? currentNotes[id] : (activeNoteId ? currentNotes[activeNoteId] : null);
    if (!note || !note.id) return;

    saveLocalNote(note);

    const keys = pendingEditFields.get(note.id); pendingEditFields.delete(note.id);
    if (!keys?.size) {
        if (!currentUserId) setStatus('synced', 'ローカル保存済み');
        return;
    }
    const fields = Object.fromEntries([...keys].map(key => [key, note[key] ?? null]));
    fields.updatedAt = note.updatedAt;
    const pendingWrite = syncUpdateNoteFields(note.id, fields);
    if (!currentUserId) setStatus('synced', 'ローカル保存済み');
    else pendingWrite?.then(result => { if (result !== false) refreshCloudStatus(); });
}

function updateExtensionBadge() {
    if (typeof chrome !== 'undefined' && chrome?.action?.setBadgeText) {
        chrome.action.setBadgeText({ text: "" });
    }
}

function checkPendingExtensionNotes() {
    if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
        chrome.storage.local.get(['pendingQuickNote'], (result) => {
            if (result && result.pendingQuickNote) {
                const text = result.pendingQuickNote;
                chrome.storage.local.remove('pendingQuickNote');
                createNewNote(true);
                if (activeNoteId && currentNotes[activeNoteId]) {
                    noteBody.value = text;
                    handleInput();
                    flushPendingSave(activeNoteId);
                    showToast("選択したテキストを新しいメモに追加しました");
                }
            }
        });
    }
}

function updateUndoRedoButtons() {
    btnUndo.disabled = historyIndex <= 0;
    btnRedo.disabled = historyIndex >= textHistory.length - 1;
}

function applyUndoRedoText(targetText) {
    noteBody.value = targetText;
    if (!activeNoteId || !currentNotes[activeNoteId]) return;

    const updatedNote = {
        ...currentNotes[activeNoteId],
        id: activeNoteId,
        title: currentNotes[activeNoteId].title || '',
        body: targetText,
        pinned: currentNotes[activeNoteId].pinned || false,
        codeCollapsed: currentNotes[activeNoteId].codeCollapsed || {},
        updatedAt: Date.now()
    };

    if (updatedNote.id) {
        currentNotes[activeNoteId] = updatedNote;
        saveLocalNote(updatedNote);
        updateTitlePlaceholder(updatedNote);
        updateEditorFooter();
        renderList(searchInput.value);
        updateAutoCodeRender(true);
        setStatus('saving', 'クラウドに保存中...');
        syncUpdateNoteFields(activeNoteId, { body: targetText, updatedAt: updatedNote.updatedAt });
    }
}

btnUndo.onclick = () => {
    if (historyIndex > 0) {
        historyIndex--;
        applyUndoRedoText(textHistory[historyIndex]);
        updateUndoRedoButtons();
    }
};

btnRedo.onclick = () => {
    if (historyIndex < textHistory.length - 1) {
        historyIndex++;
        applyUndoRedoText(textHistory[historyIndex]);
        updateUndoRedoButtons();
    }
};

function getNoteDisplayTitle(note) {
    if (!note) return "空のメモ";
    if (typeof note.title === 'string' && note.title.trim()) {
        return note.title.trim().slice(0, 500);
    }
    const body = typeof note.body === 'string' ? note.body : '';
    if (!body.trim()) return "空のメモ";
    const firstLine = body.trimStart().split('\n', 1)[0].trim().slice(0, 500);
    if (!firstLine) return '空のメモ';
    return firstLine.replace(/^([#*\-–—•>\d\.\s]+)/, '').trim() || firstLine;
}

function getDateGroup(timestamp) {
    if (!timestamp) return 'それ以前';
    const now = new Date();
    const date = new Date(timestamp);
    if (now.toDateString() === date.toDateString()) return '今日';
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (yesterday.toDateString() === date.toDateString()) return '昨日';
    return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatDateOnly(timestamp) {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function getDaysRemaining(deletedAt) {
    if (!deletedAt) return 7;
    const elapsed = Date.now() - deletedAt;
    const remainingMs = SEVEN_DAYS_MS - elapsed;
    const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
    return Math.max(0, days);
}

// Local caches are scoped to the authenticated UID; guest notes survive reloads.
const noteStore = new NoteStore();
let pendingLocalIds = new Set();
let pendingDeleteIds = new Set();
let cacheGeneration = 0;
let authGeneration = 0;
const cacheOwner = () => currentUserId || 'guest';
function localSaveError(error) {
    setStatus('offline', 'ローカル保存に失敗しました。空き容量を確認してください');
    console.error('Local cache error:', error.message);
}
async function loadLocalNotes() {
    const owner = cacheOwner();
    const generation = ++cacheGeneration;
    try {
        let entries = await noteStore.entries(owner);
        const protectedOriginals = entries.filter(row => row.localRecovery && row.note?.conflictOf === row.id);
        for (const row of protectedOriginals) await localWrites.track(`${owner}:${row.id}`,noteStore.separateRecovery(owner,row.id,'note_'+crypto.randomUUID()));
        if (protectedOriginals.length) entries = await noteStore.entries(owner);
        // Older versions may have left recursive backup writes in the outbox.
        // Quarantine those drafts locally before any reconnect replay.
        await Promise.all(entries.filter(row => row.pending && !row.localRecovery && validNote(row.note) && row.note.conflictOf).map(async row => {
            row.localRecovery = true; row.pending = false;
            try { row.note = await localWrites.track(`${owner}:${row.id}`,noteStore.putRecovery(owner,row.note)); }
            catch(error) { localSaveError(error); }
        }));
        const notes = entries.map(row => row.note).filter(note => validNote(note));
        if (generation !== cacheGeneration || owner !== cacheOwner()) return;
        currentNotes = Object.fromEntries(notes.map(note => [note.id, note]));
        localRecoveryIds.clear();
        for (const row of entries) if (row.localRecovery && validNote(row.note)) localRecoveryIds.add(row.id);
        folders.setOwner(owner);
        pendingLocalIds = new Set(entries.filter(row => row.pending && !row.localRecovery && validNote(row.note)).map(row => row.id));
        pendingDeleteIds = new Set(entries.filter(row => row.pending && row.note === null).map(row => row.id));
        renderList(searchInput.value);
        const restore = isDesktop ? localStorage.getItem(`desktop-active:${owner}`) : null;
        if (restore && currentNotes[restore] && !currentNotes[restore].deletedAt && folders.matches(currentNotes[restore])) selectNote(restore, false);
        else if (isGuestMode) initAutoNote();
    } catch (error) { localSaveError(error); }
}
function saveLocalNote(note, pending = true, expectedPending = undefined) {
    if (!note?.id) return;
    const recoveryEdit = pending && localRecoveryIds.has(note.id);
    pending = pending && !localRecoveryIds.has(note.id);
    if (pending && currentUserId) pendingLocalIds.add(note.id);
    const owner = cacheOwner(), snapshot = structuredClone(note);
    return localWrites.track(`${owner}:${note.id}`, noteStore.put(owner, snapshot, pending && !!currentUserId, expectedPending, recoveryEdit)).then(dirty => {
        if (dirty === false && owner === cacheOwner() && sameValue(currentNotes[note.id],snapshot)) pendingLocalIds.delete(note.id);
        if (owner === cacheOwner() && activeNoteId === note.id && localRecoveryIds.has(note.id)) setStatus('synced','復旧メモをこの端末に保存済み');
    }).catch(localSaveError);
}
function deleteLocalNote(id, pending = true) {
    if (!id) return;
    const recoveryEdit = pending && localRecoveryIds.has(id);
    pending = pending && !localRecoveryIds.has(id);
    pendingLocalIds.delete(id);
    if (pending && currentUserId) pendingDeleteIds.add(id);
    localWrites.track(`${cacheOwner()}:${id}`, noteStore.delete(cacheOwner(), id, pending && !!currentUserId, recoveryEdit)).catch(localSaveError);
}
async function clearLocalData() {
    ++cacheGeneration;
    noteMenu.close();
    localRecoveryIds.clear(); recoveryNotices.clear();
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
    lastSyncedData = {}; pendingEditFields.clear();
    pendingLocalIds = new Set();
    pendingDeleteIds = new Set();
    resetTextHistory();
    currentNotes = Object.create(null);
    activeNoteId = null;
    navigation.reset(); folders.setOwner(null);
    pendingDeleteId = null;
    lastMovedToTrashNote = null;
    noteBody.value = '';
    recoveryTools.classList.add('hidden');
    noteTitleInput.value = '';
    noteBody.disabled = true;
    noteTitleInput.disabled = true;
    editorToolbar.classList.add('hidden');
    noteTitleInput.classList.add('hidden');
    charCount.classList.add('hidden');
    dateDisplay.classList.add('hidden');
    noteCodeView.replaceChildren();
    noteCodeView.classList.add('hidden');
    closeImagePreviewModal();
    clearTransferHistoryUI();
    stagedFilesQueue = []; receiveDirectory = null;
    updateRoomUI(null);
    ++receiveChoiceEpoch;
    receiveTools.querySelector('[data-directory]').disabled = !canSelectReceiveDirectory;
    receiveHint.textContent = receiveDefaultHint;
    if (isDesktop) await desktopReady.then(({desktop}) => desktop.receiveForget()).catch(() => {});
    if (transferManager) { transferManager.cleanupPeerConnection?.(); transferManager.setReceiveSinkFactory?.(null); }
    void endTemporaryReceive();
    receiveTools.querySelector('[data-release]').hidden = true;
    renderStagedFilesUI();
    renderList('');
}

function cleanupEmptyNotes(exceptId = null) {
    let changed = false;
    Object.values(currentNotes).forEach(n => {
        if (n.id !== exceptId && !n.deletedAt && (!n.body || !n.body.trim()) && (!n.title || !n.title.trim())) {
            delete currentNotes[n.id];
            deleteLocalNote(n.id);
            syncDeleteNote(n.id);
            changed = true;
        }
    });
    if (changed) renderList(searchInput.value);
}

window.addEventListener('beforeunload', () => {
    cleanupEmptyNotes();
});

function initAutoNote() {
    if (currentTab !== 'notes') return;
    const isMobile = window.innerWidth <= 768;

    if (isMobile) {
        // スマホ閲覧時（幅768px以下）は勝手に新しいメモを作成せず、メモ一覧を表示
        mainLayout.classList.remove('view-editor');
        return;
    }

    if (folders.active !== 'all') {
        const latest = Object.values(currentNotes).filter(n=>!n.deletedAt && folders.matches(n)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0];
        if (latest) selectNote(latest.id, false, true);
        return;
    }
    const existingEmpty = Object.values(currentNotes).find(n => !n.deletedAt && (!n.body || !n.body.trim()) && (!n.title || !n.title.trim()));
    if (existingEmpty) {
        selectNote(existingEmpty.id, true);
    } else {
        createNewNote(true);
    }
}

function cleanExpiredTrash() {
    const now = Date.now();
    Object.values(currentNotes).forEach(n => {
        if (n.deletedAt && (now - n.deletedAt > SEVEN_DAYS_MS)) {
            delete currentNotes[n.id];
            deleteLocalNote(n.id);
            syncDeleteNote(n.id);
        }
    });
}

let listVisibleLimit = 150;
let lastListScope = '';
function renderList(filter = '') {
    recoveryTools.classList.toggle('hidden', !activeNoteId || !currentNotes[activeNoteId] || !localRecoveryIds.has(activeNoteId));
    navigation.refresh();
    folders.render();
    const scope = currentTab + ':' + folders.active + ':' + filter;
    if (scope !== lastListScope) { lastListScope = scope; listVisibleLimit = 150; }
    noteList.innerHTML = '';
    const now = Date.now();

    const filtered = Object.values(currentNotes)
        .filter(n => {
            if (currentTab === 'notes') return !n.deletedAt && folders.matches(n);
            return !!n.deletedAt && (now - n.deletedAt <= SEVEN_DAYS_MS);
        })
        .filter(n => (n.body || '').includes(filter) || (n.title || '').includes(filter))
        .sort((a, b) => {
            if (currentTab === 'notes') {
                const aPinned = !!a.pinned;
                const bPinned = !!b.pinned;
                if (aPinned !== bPinned) return aPinned ? -1 : 1;
            }
            return (b.updatedAt || 0) - (a.updatedAt || 0);
        });

    if (filtered.length === 0) {
        emptyState.textContent = currentTab === 'notes' ? "メモがありません" : "ゴミ箱は空です";
        emptyState.classList.remove('hidden');
        return;
    } else {
        emptyState.classList.add('hidden');
    }

    let currentGroupKey = '';

    filtered.slice(0, listVisibleLimit).forEach(n => {
        let groupKey = '';
        let groupHeaderHTML = '';

        if (currentTab === 'notes' && n.pinned) {
            groupKey = 'pinned';
            groupHeaderHTML = `<span class="material-symbols-outlined" style="font-size:15px; vertical-align:middle; color:var(--m3-primary);">push_pin</span> ピン留め`;
        } else {
            const dateText = getDateGroup(currentTab === 'notes' ? n.updatedAt : n.deletedAt);
            groupKey = dateText;
            groupHeaderHTML = dateText;
        }

        if (groupKey !== currentGroupKey) {
            currentGroupKey = groupKey;
            const groupHeader = document.createElement('div');
            groupHeader.className = 'date-group-header';
            groupHeader.innerHTML = groupHeaderHTML;
            noteList.appendChild(groupHeader);
        }

        const li = document.createElement('li');
        li.className = `note-item ${n.id === activeNoteId ? 'active' : ''}`;
        li.onclick = () => selectNote(n.id);

        const contentDiv = document.createElement('div');
        contentDiv.className = 'item-content';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'title';
        if (n.pinned && currentTab === 'notes') {
            titleSpan.innerHTML = `<span class="material-symbols-outlined pin-icon">push_pin</span> ${escapeHTML(getNoteDisplayTitle(n))}`;
        } else {
            titleSpan.textContent = getNoteDisplayTitle(n);
        }
        contentDiv.appendChild(titleSpan);
        if(currentTab==='notes' && folders.active==='all'){
            const place=document.createElement('span');place.className='note-folder-location';const icon=document.createElement('span');icon.className='material-symbols-outlined';icon.setAttribute('aria-hidden','true');icon.textContent='folder';const name=document.createElement('span');name.textContent=folders.location(n).name;place.append(icon,name);place.title=`保存先：${folders.location(n).name}`;contentDiv.append(place);
        }

        if (currentTab === 'trash') {
            const subMeta = document.createElement('span');
            subMeta.className = 'sub-meta';
            const daysLeft = getDaysRemaining(n.deletedAt);
            subMeta.textContent = `${formatDateOnly(n.deletedAt)} 移動 • 残り ${daysLeft}日`;
            contentDiv.appendChild(subMeta);
        }

        const delBtn = document.createElement('button');
        delBtn.className = 'btn-delete';
        delBtn.title = currentTab === 'notes' ? 'ゴミ箱へ' : '完全削除';
        delBtn.innerHTML = `<span class="material-symbols-outlined" style="font-size:16px;">${currentTab === 'notes' ? 'delete' : 'delete_forever'}</span>`;

        delBtn.onclick = (e) => {
            e.stopPropagation();
            if (currentTab === 'notes') {
                moveToTrash(n.id);
            } else {
                openDeleteModal(n.id);
            }
        };

        li.appendChild(contentDiv);
        if(currentTab==='notes'){
            const more=document.createElement('button');more.type='button';more.className='btn-note-more';more.title='メモの操作';more.setAttribute('aria-label',`${getNoteDisplayTitle(n)}：メモの操作`);more.setAttribute('aria-haspopup','dialog');more.setAttribute('aria-expanded','false');more.innerHTML='<span class="material-symbols-outlined" aria-hidden="true">more_horiz</span>';
            more.onclick=event=>{event.stopPropagation();noteMenu.open(n.id,more);};
            li.oncontextmenu=event=>{event.preventDefault();noteMenu.open(n.id,more,event);};li.append(more);
        }
        li.appendChild(delBtn);
        noteList.appendChild(li);
    });
    if (filtered.length > listVisibleLimit) {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'btn-text-subtle';
        more.textContent = `さらに表示（残り${filtered.length - listVisibleLimit}件）`;
        more.onclick = () => { listVisibleLimit += 150; renderList(filter); };
        noteList.appendChild(more);
    }
}

function selectNote(id, autoFocus = true, isRemoteSync = false) {
    if (!currentNotes[id]) return;
    if (syncDebounceTimer && activeNoteId && activeNoteId !== id) {
        flushPendingSave(activeNoteId);
    }
    if (!isRemoteSync) cleanupEmptyNotes(id);

    const isSameNote = (activeNoteId === id);
    // 同一メモ（自動保存やリモート差分受信）の場合は現在のスクロール位置を完全に退避
    const prevScroll = isSameNote ? getEditorScrollState() : null;
    activeNoteId = id;
    recoveryTools.classList.toggle('hidden', !localRecoveryIds.has(id));
    const n = currentNotes[id] || { title: '', body: '', pinned: false, codeCollapsed: {}, updatedAt: Date.now() };

    if (currentTab === 'notes' && !folders.matches(n)) folders.setActive(folders.effective(n) || 'unfiled');
    folders.selected(n);
    const isTrashNote = !!n.deletedAt;
    noteBody.disabled = isTrashNote;
    noteTitleInput.disabled = isTrashNote;

    // ★ 別のメモを選択した時のみスクロールを最上部にリセット！同一メモの自動保存では絶対にリセットしない！
    if (!isSameNote) {
        noteBody.scrollTop = 0;
        noteCodeView.scrollTop = 0;
        if (editorArea) editorArea.scrollTop = 0;
    }

    if (document.activeElement === noteTitleInput) {
        if (noteTitleInput.value !== (n.title || '')) {
            const start = noteTitleInput.selectionStart;
            const end = noteTitleInput.selectionEnd;
            noteTitleInput.value = n.title || '';
            noteTitleInput.setSelectionRange(start, end);
        }
    } else {
        if (noteTitleInput.value !== (n.title || '')) {
            noteTitleInput.value = n.title || '';
        }
    }

    if (document.activeElement === noteBody) {
        if (noteBody.value !== (n.body || '')) {
            const start = noteBody.selectionStart;
            const end = noteBody.selectionEnd;
            noteBody.value = n.body || '';
            noteBody.setSelectionRange(start, end);
            if (isSameNote) restoreEditorScrollState(prevScroll);
        }
    } else {
        // ★ 内容が変更されている場合のみ再代入（同一文字列の再代入によるブラウザのスクロールリセットを完全に防ぐ）
        if (noteBody.value !== (n.body || '')) {
            noteBody.value = n.body || '';
            if (isSameNote) restoreEditorScrollState(prevScroll);
        }
        if (!isSameNote) {
            resetTextHistory(n.body || '');
        }
    }

    updateTitlePlaceholder(n);

    editorToolbar.classList.remove('hidden');
    noteTitleInput.classList.remove('hidden');
    charCount.classList.remove('hidden');
    dateDisplay.classList.remove('hidden');

    if (isTrashNote) {
        btnRestoreTrash.classList.remove('hidden');
        btnPin.classList.add('hidden');
        btnTrashIndicator.classList.remove('hidden');
    } else {
        btnRestoreTrash.classList.add('hidden');
        btnTrashIndicator.classList.add('hidden');
        btnPin.classList.remove('hidden');
        btnPin.classList.toggle('active', !!n.pinned);
    }

    updateEditorFooter();
    renderList(searchInput.value);

    // ★ 同一メモの更新時は勝手にコードビューに切り替えずエディタとスクロール位置を完全維持
    if (!isSameNote) {
        updateAutoCodeRender();
    } else {
        restoreEditorScrollState(prevScroll);
    }

    // Keep the selected-note state across desktop/mobile width changes.
    mainLayout.classList.add('view-editor');

    if (!isRemoteSync) recordLocation();
    refreshCloudStatus();
    if (autoFocus && !isTrashNote && !isSameNote) {
        noteBody.focus({ preventScroll: true });
        noteBody.setSelectionRange(noteBody.value.length, noteBody.value.length);
    }
}

function updateTitlePlaceholder(note) {
    if (!note) return;
    const tempNote = { ...note, title: '' };
    const autoTitle = getNoteDisplayTitle(tempNote);
    noteTitleInput.placeholder = autoTitle === "空のメモ" ? "タイトル（未入力時は自動抽出）" : `自動: ${autoTitle}`;
}

noteTitleInput.oninput = () => {
    if (!activeNoteId || !currentNotes[activeNoteId]) return;
    scheduleSaveNote(activeNoteId, { title: noteTitleInput.value });
};

function moveToTrash(id) {
    if (syncDebounceTimer && activeNoteId === id) {
        flushPendingSave(id);
    }
    if (!currentNotes[id]) return;
    lastMovedToTrashNote = { ...currentNotes[id] };

    currentNotes[id].deletedAt = Date.now();
    saveLocalNote(currentNotes[id]);
    syncUpdateNoteFields(id, { deletedAt: currentNotes[id].deletedAt });

    if (activeNoteId === id) {
        activeNoteId = null;
        noteTitleInput.value = '';
        noteBody.value = '';
        noteBody.disabled = true;
        noteTitleInput.disabled = true;
        editorToolbar.classList.add('hidden');
        noteTitleInput.classList.add('hidden');
        charCount.classList.add('hidden');
        dateDisplay.classList.add('hidden');
        noteCodeView.classList.add('hidden');
    }

    renderList(searchInput.value);

    showToast("メモをゴミ箱に移動しました", () => {
        if (lastMovedToTrashNote) {
            delete currentNotes[lastMovedToTrashNote.id].deletedAt;
            saveLocalNote(currentNotes[lastMovedToTrashNote.id]);
            syncSaveNote(currentNotes[lastMovedToTrashNote.id]);
            selectNote(lastMovedToTrashNote.id);
            showToast("メモを復元しました");
            lastMovedToTrashNote = null;
        }
    });
}

function openDeleteModal(id) {
    pendingDeleteId = id;
    deleteModal.classList.remove('hidden');
}

function executeDelete() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    deleteModal.classList.add('hidden');

    delete currentNotes[id];
    deleteLocalNote(id);
    syncDeleteNote(id);
    showToast("メモを完全削除しました");

    if (activeNoteId === id) {
        activeNoteId = null;
        noteTitleInput.value = '';
        noteBody.value = '';
        noteBody.disabled = true;
        noteTitleInput.disabled = true;
        editorToolbar.classList.add('hidden');
        noteTitleInput.classList.add('hidden');
        charCount.classList.add('hidden');
        dateDisplay.classList.add('hidden');
        noteCodeView.classList.add('hidden');
    }
    pendingDeleteId = null;
    renderList(searchInput.value);
}

btnDeleteConfirm.onclick = executeDelete;
btnDeleteCancel.onclick = () => deleteModal.classList.add('hidden');

btnEmptyTrash.onclick = () => emptyTrashModal.classList.remove('hidden');
btnEmptyCancel.onclick = () => emptyTrashModal.classList.add('hidden');

function executeEmptyTrash() {
    emptyTrashModal.classList.add('hidden');

    Object.values(currentNotes).forEach(n => {
        if (n.deletedAt) {
            delete currentNotes[n.id];
            deleteLocalNote(n.id);
        }
    });

    syncClearTrash();

    if (activeNoteId && (!currentNotes[activeNoteId] || currentNotes[activeNoteId].deletedAt)) {
        activeNoteId = null;
        noteTitleInput.value = '';
        noteBody.value = '';
        noteBody.disabled = true;
        noteTitleInput.disabled = true;
        editorToolbar.classList.add('hidden');
        noteTitleInput.classList.add('hidden');
        charCount.classList.add('hidden');
        dateDisplay.classList.add('hidden');
        noteCodeView.classList.add('hidden');
    }

    renderList(searchInput.value);
    showToast("ゴミ箱を空にしました");
}

btnEmptyConfirm.onclick = executeEmptyTrash;

window.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
        if (!deleteModal.classList.contains('hidden')) {
            e.preventDefault();
            executeDelete();
        } else if (!emptyTrashModal.classList.contains('hidden')) {
            e.preventDefault();
            executeEmptyTrash();
        }
    } else if (e.key === 'Escape') {
        if (imagePreviewModal && !imagePreviewModal.classList.contains('hidden')) {
            e.preventDefault();
            closeImagePreviewModal();
        } else if (deleteModal && !deleteModal.classList.contains('hidden')) {
            e.preventDefault();
            deleteModal.classList.add('hidden');
        } else if (emptyTrashModal && !emptyTrashModal.classList.contains('hidden')) {
            e.preventDefault();
            emptyTrashModal.classList.add('hidden');
        } else if (logoutModal && !logoutModal.classList.contains('hidden')) {
            e.preventDefault();
            logoutModal.classList.add('hidden');
        } else if (settingsModal && !settingsModal.classList.contains('hidden')) {
            e.preventDefault();
            settingsModal.classList.add('hidden');
        } else if (customDropdown && customDropdown.classList.contains('open')) {
            e.preventDefault();
            dropdownMenuList?.classList.add('hidden');
            customDropdown.classList.remove('open');
        }
    }
});

btnRestoreTrash.onclick = () => {
    if (!activeNoteId || !currentNotes[activeNoteId]) return;
    delete currentNotes[activeNoteId].deletedAt;
    saveLocalNote(currentNotes[activeNoteId]);
    syncSaveNote(currentNotes[activeNoteId]);
    showToast("メモを復元しました");
    selectNote(activeNoteId);
};

function renderDeviceChips(devices) {
    if (!deviceChipList) return;
    deviceChipList.innerHTML = '';
    const keys = Object.keys(devices || {});

    if (keys.length === 0) {
        deviceChipList.innerHTML = '<span class="no-device-text">Googleアカウントの他デバイスを検索中...（他端末でFlickMemoを開くと自動表示）</span>';
        return;
    }

    keys.forEach(devId => {
        const dev = devices[devId];
        const chip = document.createElement('div');
        chip.className = `device-chip ${selectedTargetDeviceId === devId ? 'selected' : ''}`;
        chip.innerHTML = `<span class="material-symbols-outlined" style="font-size:16px;">smartphone</span> ${escapeHTML(dev.name || '端末')}`;
        chip.onclick = async () => {
            if (selectedTargetDeviceId === devId && transferManager?.dataChannel?.readyState === 'open') {
                // すでに接続中をタップした場合は切断して選択解除
                transferManager.cleanupPeerConnection();
                selectedTargetDeviceId = null;
                renderDeviceChips(devices);
                showToast("接続を切断しました");
                return;
            }
            selectedTargetDeviceId = devId;
            renderDeviceChips(devices);
            showToast(`${dev.name} へP2P接続を試みています...`);
            if (transferManager) {
                try {
                    await transferManager.connectToDevice(devId);
                } catch (e) {
                    selectedTargetDeviceId = null;
                    renderDeviceChips(devices);
                    showToast("接続エラー: " + e.message);
                }
            }
        };
        deviceChipList.appendChild(chip);
    });
}

let autoDismissProgressTimer = null;
let lastProgressPaint = 0;

function clearTransferHistoryUI() {
    archiveOperation?.abort();
    receivedArchive.clear();
    archiveButton.hidden = true;
    if (!transferHistoryList) return;
    transferHistoryList.innerHTML = '<li class="empty-history">履歴はありません</li>';
}

function scheduleProgressAutoDismiss() {
    if (autoDismissProgressTimer) clearTimeout(autoDismissProgressTimer);
    autoDismissProgressTimer = setTimeout(() => {
        if (transferProgressCard) transferProgressCard.classList.add('hidden');
        // 履歴はセッション中ずっと残す（接続が切れるまで消さない）
    }, 4000);
}

const transferStepConnect = document.getElementById('transfer-step-connect');
const transferStepSession = document.getElementById('transfer-step-session');
const sessionDeviceName = document.getElementById('session-device-name');
const btnDisconnectSession = document.getElementById('btn-disconnect-session');
const transferLockBanner = document.getElementById('transfer-lock-banner');
const guestReceiverBanner = document.getElementById('guest-receiver-banner');
const targetSegmentedTabs = document.querySelector('.target-segmented-tabs');
const roomSectionBoxFirst = document.querySelector('.room-section-box:first-child');
const roomDividerBadge = document.querySelector('.room-divider-badge');
const btnSettingsLoginAction = document.getElementById('btn-settings-login-action');
const e2eeToggleCard = document.querySelector('.e2ee-toggle-card');
const modeDropdownWrap = document.getElementById('custom-mode-dropdown');

function applyGuestUIRestrictions() {
    if (isGuestMode) {
        // ゲスト時はマイデバイスタブを非表示、共有リンクタブを常時表示
        if (targetSegmentedTabs) targetSegmentedTabs.classList.add('hidden');
        if (targetPanelDevices) targetPanelDevices.classList.add('hidden');
        if (targetPanelRoom) targetPanelRoom.classList.remove('hidden');
        if (guestReceiverBanner) guestReceiverBanner.classList.add('hidden');
    } else {
        if (targetSegmentedTabs) targetSegmentedTabs.classList.remove('hidden');
        if (guestReceiverBanner) guestReceiverBanner.classList.add('hidden');
    }
}

function updateTransferSteps(isConnected, devName) {
    applyGuestUIRestrictions();
    if (isConnected) {
        transferStepConnect?.classList.add('hidden');
        transferStepSession?.classList.remove('hidden');
        if (sessionDeviceName) {
            sessionDeviceName.textContent = `接続中: ${devName || '相手端末'}`;
        }
    } else {
        transferStepConnect?.classList.remove('hidden');
        transferStepSession?.classList.add('hidden');
        if (transferLockBanner) transferLockBanner.classList.add('hidden');
        if (btnStartSend) btnStartSend.disabled = false;
    }
}

if (btnDisconnectSession) {
    btnDisconnectSession.onclick = () => {
        if (transferManager) transferManager.disconnect();
        updateTransferSteps(false);
        showToast("接続を切断しました");
    };
}

function handleTransferStatus(event, data) {
    if (event === 'devices_updated') {
        renderDeviceChips(data);
    } else if (event === 'room_member_joined') {
        showToast("相手端末を検出しました！接続中...");
        if (transferManager && data.otherDeviceId) {
            transferManager.connectToDevice(data.otherDeviceId, true).catch(error => showToast('接続に失敗しました: ' + error.message));
        }
    } else if (event === 'channel_error') {
        showToast('ファイル転送エラー: ' + (data?.message || '接続を確認してください'), 10000);
        if (transferStatusLabel) transferStatusLabel.textContent = '転送失敗';
        clearTimeout(autoDismissProgressTimer);
        updateTransferSteps(false);
        setTransferUILock(false);
    } else if (event === 'channel_open') {
        showToast("P2P転送チャネルが開きました（接続完了）");
        const devName = selectedTargetDeviceId && transferManager?.activeDevices[selectedTargetDeviceId]?.name;
        settingsModal?.classList.add('hidden'); // 設定モーダルが開いていれば閉じる
        openTransferView(); // 自動的にファイル送信画面に遷移
        updateTransferSteps(true, devName);
    } else if (event === 'channel_close' || event === 'p2p_disconnected') {
        selectedTargetDeviceId = null;
        if (transferManager) renderDeviceChips(transferManager.activeDevices);
        showToast("接続が切断されました");
        updateTransferSteps(false);
        updateRoomUI(null); // 接続待機中カードも消す
        if (autoDismissProgressTimer) clearTimeout(autoDismissProgressTimer);
        if (transferProgressCard) transferProgressCard.classList.add('hidden');
        setTransferUILock(false); // ★ 送信中UIロックを強制解除して操作不能を防止
        // 履歴は消さずに保持し、直前に受信した画像のプレビューや再ダウンロードを可能にする
    } else if (event === 'p2p_connected') {
        if (!transferManager?.isReady) showToast('通信に接続しました。送受信の互換性と暗号鍵を確認しています...');
    } else if (event === 'remote_transfer_lock') {
        const isLocked = !!data;
        if (transferLockBanner) {
            if (isLocked) transferLockBanner.classList.remove('hidden');
            else transferLockBanner.classList.add('hidden');
        }
        if (btnStartSend) btnStartSend.disabled = isLocked || !!transferManager?.isSending;
    } else if (event === 'receive_capacity') {
        renderStagedFilesUI();
    }
}

const activeBlobUrls = new Set();

// ファイル形式に応じたアイコン絵文字を取得
function getFileIconEmoji(filename, type) {
    if (type?.startsWith('image/') || /\.(png|jpg|jpeg|gif|webp|svg|bmp|ico)$/i.test(filename)) return '🖼️';
    if (/\.(zip|tar|gz|rar|7z|bz2)$/i.test(filename) || type?.includes('zip')) return '📦';
    if (/\.(pdf)$/i.test(filename) || type?.includes('pdf')) return '📕';
    if (/\.(mp4|mov|avi|mkv|webm)$/i.test(filename) || type?.startsWith('video/')) return '🎬';
    if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(filename) || type?.startsWith('audio/')) return '🎵';
    if (/\.(txt|md|json|js|ts|py|html|css|csv|xml|yaml|yml|log|sh)$/i.test(filename) || type?.startsWith('text/')) return '📄';
    return '📎';
}

// クリップボードへ全形式（ZIP/PDF/画像/テキスト/バイナリ等）のファイルをコピーする共通関数
async function copyFileToClipboard(fileOrBlob, filename = '') {
    if (!fileOrBlob) return false;
    const name = filename || fileOrBlob.name || 'file';
    try {
        const kind = await copyClipboardFile(fileOrBlob, { name, env: window });
        showToast(kind === 'filename'
            ? 'この形式はファイル本体をコピーできないため、ファイル名をコピーしました。ファイルは「保存」から取得できます'
            : kind === 'image' ? '画像をクリップボードにコピーしました' : 'テキストをクリップボードにコピーしました');
        return true;
    } catch (error) {
        console.warn('Clipboard copy failed:', error.name, error.message);
        showToast(error.name === 'NotAllowedError'
            ? 'コピーが許可されませんでした。画面を開いてコピーを押し直すか「保存」を使用してください'
            : 'コピーできませんでした: ' + (error.message || '「保存」を使用してください'));
        return false;
    }
}

// 手動ダウンロード実行関数
function downloadBlob(blob, filename) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    activeBlobUrls.add(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'download_file';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => {
        URL.revokeObjectURL(url);
        activeBlobUrls.delete(url);
    }, 5000);
}

// 画像プレビューモーダル制御要素
const imagePreviewModal = document.getElementById('image-preview-modal');
const previewImageEl = document.getElementById('preview-image-el');
const previewImageTitle = document.getElementById('preview-image-title');
const previewImageInfo = document.getElementById('preview-image-info');
const btnPreviewClose = document.getElementById('btn-preview-close');
const btnPreviewCopy = document.getElementById('btn-preview-copy');
const btnPreviewDownload = document.getElementById('btn-preview-download');

let currentPreviewBlob = null;
let currentPreviewFilename = '';
let currentPreviewObjectUrl = null;

function isImageFile(filename, mimeType) {
    if (mimeType && mimeType.startsWith('image/')) return true;
    return /\.(png|jpg|jpeg|gif|webp|svg|bmp|ico)$/i.test(filename || '');
}

function openImagePreviewModal(blob, filename) {
    if (!blob || !imagePreviewModal) return;

    if (currentPreviewObjectUrl) {
        URL.revokeObjectURL(currentPreviewObjectUrl);
        activeBlobUrls.delete(currentPreviewObjectUrl);
        currentPreviewObjectUrl = null;
    }

    currentPreviewBlob = blob;
    currentPreviewFilename = filename || 'image.png';
    currentPreviewObjectUrl = URL.createObjectURL(blob);
    activeBlobUrls.add(currentPreviewObjectUrl);

    if (previewImageTitle) previewImageTitle.textContent = currentPreviewFilename;
    if (previewImageEl) {
        previewImageEl.src = currentPreviewObjectUrl;
        previewImageEl.onload = () => {
            const w = previewImageEl.naturalWidth || 0;
            const h = previewImageEl.naturalHeight || 0;
            const sizeMB = (blob.size / (1024 * 1024)).toFixed(2);
            if (previewImageInfo) {
                previewImageInfo.textContent = `${w} × ${h} px • ${sizeMB} MB`;
            }
        };
    }

    imagePreviewModal.classList.remove('hidden');
}

function closeImagePreviewModal() {
    if (imagePreviewModal) {
        imagePreviewModal.classList.add('hidden');
    }
    if (previewImageEl) { previewImageEl.onload = null; previewImageEl.src = ''; }
    if (currentPreviewObjectUrl) {
        URL.revokeObjectURL(currentPreviewObjectUrl);
        activeBlobUrls.delete(currentPreviewObjectUrl);
        currentPreviewObjectUrl = null;
    }
    currentPreviewBlob = null;
    currentPreviewFilename = '';
}

if (btnPreviewClose) btnPreviewClose.onclick = closeImagePreviewModal;
if (imagePreviewModal) {
    imagePreviewModal.onclick = (e) => {
        if (e.target === imagePreviewModal) closeImagePreviewModal();
    };
}
if (btnPreviewCopy) {
    btnPreviewCopy.onclick = () => {
        if (currentPreviewBlob) {
            copyFileToClipboard(currentPreviewBlob, currentPreviewFilename);
        }
    };
}
if (btnPreviewDownload) {
    btnPreviewDownload.onclick = () => {
        if (currentPreviewBlob) {
            downloadBlob(currentPreviewBlob, currentPreviewFilename);
            showToast(`💾 「${currentPreviewFilename}」をダウンロードしました`);
        }
    };
}

function handleFileReceived(blob, filename, mode, batch) {
    if (blob?.temporaryFile) {
        showTemporaryFile(blob,filename);
        if (transferStatusLabel) transferStatusLabel.textContent = '受信完了。ファイルに保存できます';
        setTransferUILock(false);
        scheduleProgressAutoDismiss();
        return;
    }
    receivedArchive.add(blob, filename, batch);
    archiveButton.hidden = !receivedArchive.ready();
    if (blob?.saved) {
        addTransferHistory(filename, blob.size, '受信・保存済み', mode || 'WAN_P2P');
        if (transferStatusLabel) transferStatusLabel.textContent = '保存先への書込みが完了しました';
        setTransferUILock(false); scheduleProgressAutoDismiss();
        showToast(`「${filename}」を選択したフォルダに保存しました`, 7000); return;
    }
    const emoji = getFileIconEmoji(filename, blob.type);
    if (transferStatusLabel) transferStatusLabel.textContent = '受信完了';
    // 履歴に追加（手動ダウンロード・コピーボタン付き）
    addTransferHistory(filename, blob.size, '受信', mode || 'LAN_P2P', blob);
    setTransferUILock(false);
    scheduleProgressAutoDismiss();

    showToast(`${emoji} 「${filename}」を受信しました`, 7000, [{
        label: '履歴を開く', icon: 'history', onClick: () => {
            openTransferView();
            document.querySelector('.transfers-history-card').open = true;
        }
    }]);
}

function handleTransferProgress(bytes, total, name, direction) {
    const paintTime = performance.now();
    if (bytes > 0 && bytes < total && paintTime - lastProgressPaint < 100) return;
    lastProgressPaint = paintTime;
    if (!transferProgressCard) return;
    if (autoDismissProgressTimer) clearTimeout(autoDismissProgressTimer);
    transferProgressCard.classList.remove('hidden');
    transferFilename.textContent = `${direction === 'send' ? '送信:' : '受信:'} ${name}`;

    const percent = total === 0 ? 100 : Math.min(100, Math.round((bytes / total) * 100));
    transferProgressFill.style.width = `${percent}%`;
    transferPercent.textContent = `${percent}%`;

    const now = Date.now();
    if (!transferStartTime || bytes === 0) transferStartTime = now;
    const elapsedSec = (now - transferStartTime) / 1000;
    if (elapsedSec > 0.2) {
        const speedMBs = ((bytes / (1024 * 1024)) / elapsedSec).toFixed(2);
        transferSpeed.textContent = `${speedMBs} MB/s`;
    }

    transferStatusLabel.textContent = percent >= 100 ? (direction === 'send' ? '相手の受信確認中...' : '受信データを確認中...') : `${(bytes / (1024 * 1024)).toFixed(1)} / ${(total / (1024 * 1024)).toFixed(1)} MB`;

    // Dismiss only after the received file or its completion ACK is verified.
}

function addTransferHistory(name, size, type, mode = 'LAN_P2P', fileOrBlob = null) {
    if (!transferHistoryList) return;
    const emptyLi = transferHistoryList.querySelector('.empty-history');
    if (emptyLi) emptyLi.remove();

    const isImage = fileOrBlob && isImageFile(name, fileOrBlob.type);

    let modeText = '同一Wi-Fi (LAN)';
    let modeIcon = 'bolt';
    if (mode === 'WAN_P2P') {
        modeText = 'ネット (P2P)';
        modeIcon = 'public';
    } else if (mode === 'WEB_RELAY') {
        modeText = 'Webリレイ (E2EE)';
        modeIcon = 'hub';
    } else {
        modeText = '同一Wi-Fi (LAN)';
        modeIcon = 'bolt';
    }

    const li = document.createElement('li');
    li.className = `transfer-history-item ${isImage ? 'is-image-file' : ''}`;
    if (isImage) {
        li.title = 'クリックして画像をプレビュー表示';
    }
    const sizeStr = (size / (1024 * 1024)).toFixed(2) + ' MB';
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    li.innerHTML = `
        <div class="transfer-history-info">
            <div class="transfer-history-name-row">
                <strong>${type === '送信' ? '[送信]' : '[受信]'} ${escapeHTML(name)}</strong>
                ${isImage ? '<span class="img-preview-badge"><span class="material-symbols-outlined" style="font-size:12px;">visibility</span> プレビュー</span>' : ''}
                <span style="color:var(--m3-text-muted); font-size:0.75rem;">(${sizeStr})</span>
            </div>
            <span class="m3-mode-badge">
                <span class="material-symbols-outlined">${modeIcon}</span> ${modeText}
            </span>
        </div>
        <div class="transfer-history-actions">
            ${isImage ? `
            <button class="m3-icon-button-sm btn-hist-preview" title="プレビューを表示" type="button">
                <span class="material-symbols-outlined" style="font-size:16px;">visibility</span>
            </button>` : ''}
            <button class="m3-icon-button-sm btn-hist-copy" title="クリップボードにコピー" type="button">
                <span class="material-symbols-outlined" style="font-size:16px;">content_copy</span>
            </button>
            <button class="m3-icon-button-sm btn-hist-dl" title="ダウンロード" type="button">
                <span class="material-symbols-outlined" style="font-size:16px;">download</span>
            </button>
            <span style="color:var(--m3-text-muted); font-size:0.72rem; margin-left:0.2rem;">${timeStr}</span>
        </div>
    `;

    if (fileOrBlob && canShareReceivedFiles) {
        const share = document.createElement('button');
        share.type = 'button'; share.className = 'm3-icon-button-sm btn-hist-share';
        share.title = '共有・「ファイル」に保存'; share.setAttribute('aria-label',share.title);
        share.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">ios_share</span>';
        share.onclick = async () => {
            try {
                const file = new File([fileOrBlob],name,{type:fileOrBlob.type || 'application/octet-stream'});
                if (!navigator.canShare({files:[file]})) {
                    showToast('このファイルは共有できません。ダウンロードをお使いください');
                    return;
                }
                await navigator.share({files:[file]});
            } catch (error) {
                if (error.name !== 'AbortError') showToast('共有できませんでした。ダウンロードをお使いください');
            }
        };
        li.querySelector('.btn-hist-dl').after(share);
    }

    // 画像の場合、ファイル名情報のクリックでプレビューを表示
    const infoDiv = li.querySelector('.transfer-history-info');
    if (infoDiv && isImage) {
        infoDiv.onclick = (e) => {
            e.stopPropagation();
            openImagePreviewModal(fileOrBlob, name);
        };
    }

    const btnPrev = li.querySelector('.btn-hist-preview');
    if (btnPrev && isImage) {
        btnPrev.onclick = (e) => {
            e.stopPropagation();
            openImagePreviewModal(fileOrBlob, name);
        };
    }

    const btnCopy = li.querySelector('.btn-hist-copy');
    if (btnCopy) {
        btnCopy.onclick = (e) => {
            e.stopPropagation();
            if (fileOrBlob) {
                copyFileToClipboard(fileOrBlob, name);
            } else {
                navigator.clipboard.writeText(name);
                showToast(`ファイル名「${name}」をコピーしました`);
            }
        };
    }

    const btnDl = li.querySelector('.btn-hist-dl');
    if (btnDl) {
        btnDl.onclick = (e) => {
            e.stopPropagation();
            if (fileOrBlob) {
                downloadBlob(fileOrBlob, name);
                showToast(`💾 「${name}」をダウンロードしました`);
            } else {
                showToast("ダウンロード可能なデータがありません");
            }
        };
    }

    li.dataset.bytes = String(fileOrBlob?.size || 0);
    transferHistoryList.prepend(li);
    // Event handlers retain the Blob. Removing old rows also releases their handlers.
    let retainedBytes = 0;
    [...transferHistoryList.children].forEach((row, index) => {
        retainedBytes += Number(row.dataset.bytes || 0);
        if (index > 0 && (index >= 10 || retainedBytes > 64 * 1024 * 1024)) row.remove();
    });
}

let stagedFilesQueue = [];
let receiveDirectory = null;
const receivedArchive = createReceivedArchive();
let archiveOperation = null;
const archiveButton = document.getElementById('btn-received-zip');
archiveButton.onclick = async () => {
    const entries = receivedArchive.ready();
    if (!entries || archiveOperation) return;
    const operation = new AbortController();
    archiveOperation = operation;
    archiveButton.disabled = true;
    let writer;
    try {
        if (entries.every(entry => entry.data.archiveId)) {
            const {desktop} = await desktopReady;
            operation.signal.throwIfAborted();
            const name = await desktop.receiveZip(entries.map(({data,name}) => [data.archiveId,name]));
            operation.signal.throwIfAborted();
            showToast(`受信フォルダに「${name}」を保存しました`);
        } else if (entries.some(entry => entry.data.handle)) {
            const directory = entries.find(entry => entry.data.directory).data.directory;
            const name = `FlickMemo-${crypto.randomUUID()}.zip`;
            try {
                const handle = await directory.getFileHandle(name, {create:true});
                writer = await handle.createWritable();
                await writeReceivedZip(entries, writer, operation.signal);
            } catch (error) {
                await writer?.abort().catch(() => {});
                await directory.removeEntry(name).catch(() => {});
                throw error;
            }
            showToast('受信フォルダにZIPを保存しました');
        } else {
            const archive = await writeReceivedZip(entries, undefined, operation.signal);
            operation.signal.throwIfAborted();
            downloadBlob(archive, 'FlickMemo.zip');
        }
    } catch (error) {
        if (!operation.signal.aborted) showToast(`ZIPを作成できませんでした: ${error.message}`);
    } finally {
        archiveOperation = null;
        archiveButton.disabled = false;
    }
};
let receiveChoiceEpoch = 0;
const canSelectReceiveDirectory = isDesktop || typeof window.showDirectoryPicker === 'function';
const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canShareReceivedFiles = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
const receiveTools = document.createElement('div'); receiveTools.className = 'transfer-storage-tools';
receiveTools.innerHTML = '<button type="button" class="btn-secondary-sm" data-directory><span class="material-symbols-outlined">folder_open</span>大容量受信の保存先を選ぶ</button><button type="button" class="btn-secondary-sm" data-release hidden>保存先を解除</button><button type="button" class="btn-danger-sm" data-cancel>転送を中止</button><p role="status"></p>';
document.getElementById('transfer-receive-settings')?.append(receiveTools);
const temporaryTools = document.createElement('section');
temporaryTools.className = 'temporary-receive';
temporaryTools.hidden = true;
temporaryTools.innerHTML = '<p role="status"></p><button type="button" class="btn-secondary-sm" data-enable>大容量受信を準備</button><button type="button" class="btn-secondary-sm" data-finish hidden>終了して一時ファイルを削除</button><ul></ul>';
receiveTools.after(temporaryTools);
const temporaryStatus = temporaryTools.querySelector('[role=status]');
const temporaryEnable = temporaryTools.querySelector('[data-enable]');
const temporaryFinish = temporaryTools.querySelector('[data-finish]');
const temporaryList = temporaryTools.querySelector('ul');
const temporaryEnv = {storage:navigator.storage,locks:navigator.locks,crypto:window.crypto};
const canUseTemporaryReceive = appleMobile && !canSelectReceiveDirectory &&
    typeof navigator.storage?.getDirectory === 'function' && typeof navigator.locks?.request === 'function' &&
    typeof window.FileSystemFileHandle?.prototype.createWritable === 'function' && typeof URL.createObjectURL === 'function';
let temporaryReceive = null;
let temporaryEpoch = 0;
const temporaryUrls = new Set();
temporaryTools.hidden = !canUseTemporaryReceive;
const temporaryHelp = '大容量の受信には端末の空き容量を使います。受信後に「ファイル」へ保存し、一時ファイルを削除してください。';
temporaryStatus.textContent = temporaryHelp;
const temporarySupport = canUseTemporaryReceive ? import('./platform/temporaryReceive.js') : null;
const temporaryStartupCleanup = temporarySupport?.then(module=>module.clearAbandonedReceives(temporaryEnv)).catch(() => {});

temporaryEnable.onclick = async () => {
    if (transferManager?.incomingFileInfo || transferManager?.isSending) {
        showToast('転送が終わってから大容量受信を準備してください');
        return;
    }
    const ticket = ++temporaryEpoch;
    temporaryEnable.disabled = true;
    let session;
    try {
        const {openTemporaryReceive} = await temporarySupport;
        await temporaryStartupCleanup;
        if (ticket !== temporaryEpoch) return;
        session = await openTemporaryReceive(temporaryEnv);
        if (ticket !== temporaryEpoch) { await session.close(); return; }
        ensureTransferManager().setReceiveSinkFactory(info=>session.createSink(info));
        temporaryReceive = session;
        temporaryEnable.hidden = true;
        temporaryFinish.hidden = false;
        temporaryStatus.textContent = '準備完了。相手に送信を始めてもらってください。保存が終わるまで画面を開いておいてください。';
    } catch (error) {
        await session?.close().catch(()=>{});
        if (ticket === temporaryEpoch) temporaryStatus.textContent = `大容量受信を準備できませんでした。${error.message}`;
    } finally { temporaryEnable.disabled = false; }
};

async function endTemporaryReceive() {
    const ticket = ++temporaryEpoch;
    const session = temporaryReceive;
    if (!session) return;
    temporaryReceive = null;
    temporaryFinish.hidden = true;
    temporaryList.replaceChildren();
    for (const url of temporaryUrls) URL.revokeObjectURL(url);
    temporaryUrls.clear();
    try {
        transferManager?.setReceiveSinkFactory(null);
    } catch (error) {
        transferManager?.cleanupPeerConnection(error);
        transferManager?.setReceiveSinkFactory(null);
    }
    try {
        await session.close();
        if (ticket === temporaryEpoch) temporaryStatus.textContent = temporaryHelp;
    } catch {
        if (ticket === temporaryEpoch) temporaryStatus.textContent = '一時ファイルを削除できませんでした。画面を開き直すと再試行します。';
    } finally { temporaryEnable.hidden = false; }
}

temporaryFinish.onclick = () => {
    if (transferManager?.incomingFileInfo || transferManager?.isSending) {
        showToast('転送を完了または中止してから終了してください');
        return;
    }
    void endTemporaryReceive();
};

function showTemporaryFile({temporaryFile, remove},filename) {
    const url = URL.createObjectURL(temporaryFile);
    temporaryUrls.add(url);
    const row = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = filename;
    const save = document.createElement('a');
    save.href = url;
    save.download = filename;
    save.className = 'btn-primary-sm';
    save.textContent = 'ダウンロード';
    const forget = document.createElement('button');
    forget.type = 'button';
    forget.className = 'btn-secondary-sm';
    forget.textContent = '一時ファイルを削除';
    forget.onclick = async () => {
        forget.disabled = true;
        try {
            await remove();
            URL.revokeObjectURL(url);
            temporaryUrls.delete(url);
            row.remove();
        } catch { showToast('一時ファイルを削除できませんでした'); }
        finally { forget.disabled = false; }
    };
    row.append(name,save,forget);
    if (canShareReceivedFiles) {
        const share = document.createElement('button');
        share.type = 'button'; share.className = 'btn-secondary-sm';
        share.textContent = '共有してファイルに保存';
        share.onclick = async () => {
            try {
                const file = new File([temporaryFile],filename,{type:temporaryFile.type || 'application/octet-stream'});
                if (!navigator.canShare({files:[file]})) throw new Error('共有できない形式です');
                await navigator.share({files:[file]});
            } catch (error) {
                if (error.name !== 'AbortError') showToast('このファイルは共有できません。「ダウンロード」をお使いください');
            }
        };
        save.after(share);
    }
    temporaryList.append(row);
    temporaryStatus.textContent = '受信完了。「ダウンロード」でファイルに保存し、保存を確認してから一時ファイルを削除してください。';
}

const receiveHint = receiveTools.querySelector('[role=status]');
const receiveDefaultHint = canSelectReceiveDirectory
    ? '大容量ファイルを受け取る前に、保存先フォルダを選んでください。'
    : appleMobile
        ? `${canShareReceivedFiles ? '通常受信は履歴から「ファイルに保存」できます。' : '通常受信は履歴からダウンロードできます。'}${canUseTemporaryReceive ? '64MiBを超える場合は大容量受信を準備してください。' : '64MiBを超える受信には、iPadOS 26以降の対応ブラウザか、直接保存に対応する端末をお使いください。'}`
        : '通常受信は1ファイル64MiBまでです。大容量の受信には、Windows版かフォルダへの直接保存に対応するブラウザをお使いください。';
receiveTools.querySelector('[data-directory]').disabled = !canSelectReceiveDirectory;
receiveTools.querySelector('[data-directory]').hidden = !canSelectReceiveDirectory;
receiveTools.querySelector('[data-cancel]').hidden = true;
receiveHint.textContent = receiveDefaultHint;
receiveTools.querySelector('[data-directory]').onclick = async () => {
    if (transferManager?.incomingFileInfo || transferManager?.isSending) { showToast('転送が終わってから保存先を変更してください'); return; }
    const choice = ++receiveChoiceEpoch, generation = cacheGeneration;
    const current = () => choice === receiveChoiceEpoch && generation === cacheGeneration;
    receiveTools.querySelector('[data-directory]').disabled = true;
    try { let directory;
        if (isDesktop) {
            const { desktop } = await desktopReady; if (!current()) return;
            const name = await desktop.receiveDirectory(); if (!name || !current()) return;
            if (receiveDirectory) { receivedArchive.clear(); archiveButton.hidden = true; }
            directory = { name, native: true }; receiveDirectory = directory; ensureTransferManager().setReceiveSinkFactory(info => desktop.receiveSink(info));
        } else { directory = await window.showDirectoryPicker({ mode: 'readwrite' }); if (!current()) return; receiveDirectory = directory; ensureTransferManager().setReceiveSinkFactory(info => directorySink(directory, info, window)); } receiveHint.textContent = `受信保存先: ${directory.name}（直接保存・ファイルサイズの固定上限なし）`; receiveTools.querySelector('[data-release]').hidden = false; }
    catch (error) { if (current() && error?.name !== 'AbortError') showToast('保存先を選べません: ' + String(error?.message || error)); }
    finally { if (current()) receiveTools.querySelector('[data-directory]').disabled = !canSelectReceiveDirectory; }
};
receiveTools.querySelector('[data-release]').onclick = async () => {
    let choice;
    try {
        transferManager?.setReceiveSinkFactory(null);
        choice = ++receiveChoiceEpoch; receiveDirectory = null;
        if (isDesktop) { receivedArchive.clear(); archiveButton.hidden = true; }
        receiveTools.querySelector('[data-directory]').disabled = true;
        receiveTools.querySelector('[data-release]').hidden = true;
        if (isDesktop) await desktopReady.then(({desktop}) => desktop.receiveForget());
        if (choice === receiveChoiceEpoch) receiveHint.textContent = '保存先を解除しました。通常受信は64MiBまでです。';
    } catch (error) { if (choice === undefined || choice === receiveChoiceEpoch) { if (choice !== undefined) receiveTools.querySelector('[data-release]').hidden = false; showToast('保存先を解除できません: ' + String(error?.message || error)); } }
    finally { if (choice === receiveChoiceEpoch) receiveTools.querySelector('[data-directory]').disabled = !canSelectReceiveDirectory; }
};
receiveTools.querySelector('[data-cancel]').onclick = () => { transferManager?.cleanupPeerConnection(new Error('転送を中止しました')); stagedFilesQueue = []; if (fileInput) fileInput.value = ''; renderStagedFilesUI(); setTransferUILock(false); showToast('転送を中止し、ファイル参照を解放しました'); };

const stagedFilesCard = document.getElementById('staged-files-card');
const stagedFileList = document.getElementById('staged-file-list');
const stagedFileCount = document.getElementById('staged-file-count');
const btnClearStaged = document.getElementById('btn-clear-staged');
const btnAddMoreFiles = document.getElementById('btn-add-more-files');
const btnStartSend = document.getElementById('btn-start-send');

function renderStagedFilesUI() {
    if (!stagedFilesCard || !stagedFileList) return;

    const hasFiles = stagedFilesQueue.length > 0;
    dropzoneArea.classList.toggle('hidden',hasFiles);
    const limit = transferManager?.peerReceiveLimit ?? 64*1024*1024;
    const needsFolder = stagedFilesQueue.some(file => file.size > limit);
    const largeBatch = stagedFilesQueue.length > 1 && stagedFilesQueue.reduce((sum,file)=>sum+file.size,0) > 64*1024*1024;
    document.getElementById('transfer-size-warning').textContent = needsFolder
        ? '相手に「大容量受信を準備」または「大容量受信の保存先を選ぶ」を押してもらってください。準備が終わると送信できます。'
        : largeBatch && limit <= 64*1024*1024 ? '相手がフォルダを選んでおくと、このファイル一式を受信後にZIPへまとめられます。' : '';
    if (!hasFiles) {
        stagedFilesCard.classList.add('hidden');
        stagedFileList.innerHTML = '';
        if (stagedFileCount) stagedFileCount.textContent = '0';
        return;
    }

    stagedFilesCard.classList.remove('hidden');
    if (stagedFileCount) stagedFileCount.textContent = stagedFilesQueue.length.toString();

    stagedFileList.innerHTML = '';
    stagedFilesQueue.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'staged-file-item';
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
        li.innerHTML = `
            <div>
                <span class="file-name">${escapeHTML(file.name)}</span>
                <span class="file-size">(${sizeMB})</span>
            </div>
            <button class="btn-remove-staged" title="削除" type="button">
                <span class="material-symbols-outlined" style="font-size:18px;">close</span>
            </button>
        `;
        li.querySelector('.btn-remove-staged').onclick = () => {
            stagedFilesQueue.splice(index, 1);
            renderStagedFilesUI();
        };
        stagedFileList.appendChild(li);
    });
}

function stageFiles(files) {
    if (isTransferring || !files || files.length === 0) return;
    Array.from(files).forEach(f => stagedFilesQueue.push(f));
    renderStagedFilesUI();
}

// ドロップゾーン＆ファイル選択バインド
if (dropzoneArea && fileInput && btnBrowseFiles) {
    btnBrowseFiles.onclick = (e) => {
        e.stopPropagation();
        fileInput.click();
    };

    dropzoneArea.onclick = event => { if (event.target !== fileInput) fileInput.click(); };

    dropzoneArea.ondragover = (e) => {
        e.preventDefault();
        dropzoneArea.classList.add('dragover');
    };

    dropzoneArea.ondragleave = () => dropzoneArea.classList.remove('dragover');

    dropzoneArea.ondrop = (e) => {
        e.preventDefault();
        dropzoneArea.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            stageFiles(e.dataTransfer.files);
        }
    };

    fileInput.onchange = () => {
        if (fileInput.files && fileInput.files.length > 0) {
            stageFiles(fileInput.files);
            fileInput.value = '';
        }
    };
}

if (btnAddMoreFiles) {
    btnAddMoreFiles.onclick = () => fileInput.click();
}

if (btnClearStaged) {
    btnClearStaged.onclick = () => {
        stagedFilesQueue = [];
        renderStagedFilesUI();
        showToast("送信リストをクリアしました");
    };
}

let isTransferring = false;

function setTransferUILock(isLocked) {
    isLocked = isLocked || !!transferManager?.isSending || !!transferManager?.incomingFileInfo;
    isTransferring = isLocked;
    receiveTools.querySelector('[data-cancel]').hidden = !isLocked;
    if(!isLocked)syncRecovery.refresh();
    const elementsToLock = [
        dropzoneArea,
        fileInput,
        btnBrowseFiles,
        btnClearStaged,
        btnAddMoreFiles,
        btnStartSend,
        btnDisconnectSession,
        btnLeaveRoom,
        btnCreateRoom
    ];

    elementsToLock.forEach(el => {
        if (el) {
            if (el.tagName === 'BUTTON' || el.tagName === 'INPUT') {
                el.disabled = isLocked;
            } else {
                el.style.pointerEvents = isLocked ? 'none' : 'auto';
                el.style.opacity = isLocked ? '0.6' : '1';
            }
        }
    });
}

if (btnStartSend) {
    btnStartSend.onclick = async () => {
        if (stagedFilesQueue.length === 0) {
            showToast("送信するファイルを選択してください");
            return;
        }

        if (!transferManager) {
            showToast("送信機能が準備できていません");
            return;
        }

        const limit = transferManager.peerReceiveLimit;
        if (limit !== undefined && stagedFilesQueue.some(file => file.size > limit)) {
            renderStagedFilesUI();
            showToast('相手の保存先が準備できたら、もう一度「送信開始」を押してください');
            return;
        }
        const total = stagedFilesQueue.length;
        const batchId = total > 1 && total <= 1000 ? crypto.randomUUID() : null;
        let fileToSend = null;
        setTransferUILock(true);
        try {
            while (stagedFilesQueue.length) {
                fileToSend = stagedFilesQueue[0];
                const name = fileToSend.name, size = fileToSend.size;
                if (transferStatusLabel) transferStatusLabel.textContent = `「${name}」を送信中`;
                const batch = batchId ? {id:batchId,total,index:total-stagedFilesQueue.length} : undefined;
                const actualMode = await transferManager.sendFileP2P(fileToSend, batch);
                addTransferHistory(name, size, '送信', actualMode);
                stagedFilesQueue.shift(); fileToSend = null; renderStagedFilesUI();
                showToast(`「${name}」の受信完了を確認しました`);
            }
            if (transferStatusLabel) transferStatusLabel.textContent = 'すべてのファイルの受信完了を確認しました';
            scheduleProgressAutoDismiss();
        } catch (err) { console.error('Send Error:', err); showToast('送信失敗: ' + (err.message || '接続を確認してください')); }
        finally {
            fileToSend = null; stagedFilesQueue = []; if (fileInput) fileInput.value = ''; renderStagedFilesUI(); setTransferUILock(false);
        }
    };
}

function openTransferView() {
    currentTab = 'transfer';
    if (auth.currentUser && !isGuestMode) ensureTransferManager().startDevicePresence();
    applyGuestUIRestrictions();
    if (mainLayout) mainLayout.classList.add('view-transfer');
    if (transferPanel) transferPanel.classList.remove('hidden');

    tabNotes?.classList.remove('active');
    tabTrash?.classList.remove('active');
    if (dateDisplay) dateDisplay.classList.add('hidden');
    if (charCount) charCount.classList.add('hidden');
    recordLocation();
}

function openNotesView() {
    currentTab = 'notes';
    if (mainLayout) mainLayout.classList.remove('view-transfer');

    tabNotes?.classList.add('active');
    tabTrash?.classList.remove('active');
    btnNew?.classList.remove('hidden');
    btnEmptyTrash?.classList.add('hidden');
    trashNotice?.classList.add('hidden');
    if (transferPanel) transferPanel.classList.add('hidden');
    noteBody?.classList.remove('hidden');
    if (noteTitleInput) noteTitleInput.classList.remove('hidden');
    renderList(searchInput.value);

    if (activeNoteId && currentNotes[activeNoteId]) {
        if (dateDisplay) dateDisplay.classList.remove('hidden');
        if (charCount) charCount.classList.remove('hidden');
        updateAutoCodeRender(true);
    }
    recordLocation();
}

if (btnHeaderTransfer) {
    btnHeaderTransfer.onclick = () => {
        openTransferView();
    };
}


// 100% 独自デザイン Material 3 カスタムドロップダウンロジック
const customDropdown = document.getElementById('custom-mode-dropdown');
const dropdownTrigger = document.getElementById('dropdown-trigger');
const dropdownMenuList = document.getElementById('dropdown-menu-list');
const selectedModeText = document.getElementById('selected-mode-text');

if (dropdownTrigger && dropdownMenuList) {
    dropdownTrigger.onclick = (e) => {
        e.stopPropagation();
        const isOpen = !dropdownMenuList.classList.contains('hidden');
        if (isOpen) {
            dropdownMenuList.classList.add('hidden');
            customDropdown?.classList.remove('open');
        } else {
            dropdownMenuList.classList.remove('hidden');
            customDropdown?.classList.add('open');
        }
    };

    document.addEventListener('click', () => {
        dropdownMenuList.classList.add('hidden');
        customDropdown?.classList.remove('open');
    });

    dropdownMenuList.querySelectorAll('.dropdown-menu-item').forEach(item => {
        item.onclick = (e) => {
            e.stopPropagation();
            const val = item.getAttribute('data-value');
            const iconElem = item.querySelector('.material-symbols-outlined:not(.check-icon)');
            const iconName = iconElem ? iconElem.textContent.trim() : 'bolt';
            const titleText = item.querySelector('.item-title').textContent.trim();

            dropdownMenuList.querySelectorAll('.dropdown-menu-item').forEach(i => {
                i.classList.remove('selected');
                const chk = i.querySelector('.check-icon');
                if (chk) chk.classList.add('hidden');
            });
            item.classList.add('selected');
            const currentChk = item.querySelector('.check-icon');
            if (currentChk) currentChk.classList.remove('hidden');

            selectedModeText.innerHTML = `<span class="material-symbols-outlined mode-icon">${iconName}</span> ${escapeHTML(titleText)}`;
            dropdownMenuList.classList.add('hidden');
            customDropdown?.classList.remove('open');

            if (transferManager) {
                transferManager.currentMode = val;
                showToast(`送信モードを「${titleText}」に変更しました`);
            }
        };
    });
}

// ★ 送信先セグメントタブ 切り替え
const btnTargetTabDevices = document.getElementById('btn-target-tab-devices');
const btnTargetTabRoom = document.getElementById('btn-target-tab-room');
const targetPanelDevices = document.getElementById('target-panel-devices');
const targetPanelRoom = document.getElementById('target-panel-room');

if (btnTargetTabDevices && btnTargetTabRoom) {
    btnTargetTabDevices.onclick = () => {
        btnTargetTabDevices.classList.add('active');
        btnTargetTabRoom.classList.remove('active');
        targetPanelDevices?.classList.remove('hidden');
        targetPanelRoom?.classList.add('hidden');
    };

    btnTargetTabRoom.onclick = () => {
        btnTargetTabRoom.classList.add('active');
        btnTargetTabDevices.classList.remove('active');
        targetPanelRoom?.classList.remove('hidden');
        targetPanelDevices?.classList.add('hidden');
    };
}

// ★ 安全なワンタイム共有ルーム Event Handlers & トークン生成
const btnCreateRoom = document.getElementById('btn-create-room');
const btnRecopyRoom = document.getElementById('btn-recopy-room');
const btnLeaveRoom = document.getElementById('btn-leave-room');
const roomActiveStatus = document.getElementById('room-active-status');
const roomStatusUrl = document.getElementById('room-status-url');
const roomCreateSection = document.getElementById('room-create-section');

let currentActiveShareUrl = null;
const shareQr = setupShareQr({ getUrl: () => currentActiveShareUrl });

// 暗号学的に安全な 192bit (24バイト) Base64URL ルームID生成 (被る確率ゼロ)
function generateSecureRoomId() {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    const binStr = Array.from(bytes, b => String.fromCharCode(b)).join('');
    const base64 = btoa(binStr).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'rm_' + base64;
}

// 暗号学的に安全な 256bit (32バイト HEX) E2EE鍵生成
function generateSecureEncryptionKey() {
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function updateRoomUI(roomId, fullShareUrl = null) {
    shareQr.reset();
    if (roomId) {
        roomActiveStatus?.classList.remove('hidden');
        roomCreateSection?.classList.add('hidden');
        currentActiveShareUrl = fullShareUrl || `${isDesktop ? AUTH_ORIGIN + '/' : window.location.origin + window.location.pathname}?room=${roomId}`;
        if (roomStatusUrl) roomStatusUrl.textContent = currentActiveShareUrl;
    } else {
        roomActiveStatus?.classList.add('hidden');
        roomCreateSection?.classList.remove('hidden');
        currentActiveShareUrl = null;
    }
}

function ensureTransferManager() {
    if (!transferManager) {
        transferManager = new FileTransferManager(
            auth,
            db,
            (event, data) => handleTransferStatus(event, data),
            (blob, filename, mode, batch) => handleFileReceived(blob, filename, mode, batch),
            (bytes, total, name, direction) => handleTransferProgress(bytes, total, name, direction)
        );
        if (receiveDirectory) { const directory = receiveDirectory; transferManager.setReceiveSinkFactory(info => directory.native ? desktopReady.then(({desktop}) => desktop.receiveSink(info)) : directorySink(directory, info, window)); }
    }
    if (transferManager) {
        transferManager.isGuestMode = isGuestMode;
    }
    return transferManager;
}

if (btnCreateRoom) {
    btnCreateRoom.onclick = () => {
        const tm = ensureTransferManager();
        if (!tm) return;

        const newRoomId = generateSecureRoomId();
        const randomKey = generateSecureEncryptionKey();

        tm.setCustomEncryptionKey(randomKey);
        tm.joinRoom(newRoomId);

        // クライアントローカルで処理される #key (ハッシュ) で E2EE 暗号化鍵を共有
        const shareUrl = `${AUTH_ORIGIN}/?room=${newRoomId}#key=${randomKey}`;
        updateRoomUI(newRoomId, shareUrl);

        navigator.clipboard.writeText(shareUrl).then(() => {
            showToast(`🔒【E2EE暗号化】共有リンクをコピーしました！相手に送信してください`);
        }).catch(() => {
            showToast(`共有リンクを作成しました`);
        });
    };
}

if (btnRecopyRoom) {
    btnRecopyRoom.onclick = () => {
        if (currentActiveShareUrl) {
            navigator.clipboard.writeText(currentActiveShareUrl).then(() => {
                showToast("共有リンクを再コピーしました！");
            });
        }
    };
}

if (btnLeaveRoom) {
    btnLeaveRoom.onclick = () => {
        if (transferManager) transferManager.disconnect();
        updateRoomUI(null);
        updateTransferSteps(false);
        showToast("共有リンクを停止しました");
    };
}

// 共有URL経由アクセスの即時自動バイパス判定
function checkAndHandleAutoJoinRoom() {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (!roomParam) return false;
    if (!/^rm_[A-Za-z0-9_-]{32}$/.test(roomParam)) { showToast('共有リンクが正しくありません'); return false; }

    // Preserve the signed-in account when opening a shared link.
    isGuestMode = !auth.currentUser;

    // ハッシュから暗号化キーを復元
    let keyParam = null;
    if (window.location.hash) {
        const hashStr = window.location.hash.substring(1);
        const hashParams = new URLSearchParams(hashStr);
        keyParam = hashParams.get('key') || hashStr.replace(/^key=/, '');
    }

    if (!/^[a-f0-9]{64}$/.test(keyParam || '')) { showToast('共有リンクの暗号化キーが正しくありません'); return false; }
    const tm = ensureTransferManager();
    if (keyParam) {
        tm.setCustomEncryptionKey(keyParam);
    }
    tm.isGuestMode = isGuestMode;

    // ログイン画面を強制スキップしてファイル転送画面へ直接遷移
    splashScreen?.classList.add('hidden');
    authContainer?.classList.add('hidden');
    appContainer?.classList.remove('hidden');

    openTransferView();
    if (btnTargetTabRoom) btnTargetTabRoom.click();

    tm.joinRoom(roomParam);
    updateRoomUI(roomParam, `${AUTH_ORIGIN}/?room=${roomParam}#key=${keyParam}`);
    showToast(`共有リンクに自動接続しました！相手の接続を待機中...`);
    return true;
}

// Join after auth initialization so its first callback cannot tear the room down.
let initialRoomHandled = false;

tabNotes.onclick = openNotesView;

tabTrash.onclick = () => {
    currentTab = 'trash';
    if (mainLayout) mainLayout.classList.remove('view-transfer');
    tabTrash.classList.add('active');
    tabNotes.classList.remove('active');
    btnNew.classList.add('hidden');
    btnEmptyTrash.classList.remove('hidden');
    trashNotice.classList.remove('hidden');
    if (transferPanel) transferPanel.classList.add('hidden');
    noteBody.classList.remove('hidden');
    if (noteTitleInput) noteTitleInput.classList.remove('hidden');
    renderList(searchInput.value);

    if (activeNoteId && currentNotes[activeNoteId]) {
        if (dateDisplay) dateDisplay.classList.remove('hidden');
        if (charCount) charCount.classList.remove('hidden');
        updateAutoCodeRender(true);
    }
    recordLocation();
};

btnPin.onclick = () => {
    if (!activeNoteId || !currentNotes[activeNoteId] || !currentNotes[activeNoteId].id) return;
    const isPinned = !currentNotes[activeNoteId].pinned;
    currentNotes[activeNoteId].pinned = isPinned;
    currentNotes[activeNoteId].updatedAt = Date.now();
    btnPin.classList.toggle('active', isPinned);
    saveLocalNote(currentNotes[activeNoteId]);
    renderList(searchInput.value);
    setStatus('saving', '保存中...');
    syncUpdateNoteFields(activeNoteId, { pinned: isPinned, updatedAt: Date.now() });
    showToast(isPinned ? "メモをピン留めしました" : "ピン留めを解除しました");
};

btnCopy.onclick = () => {
    if (!noteBody.value) return;
    navigator.clipboard.writeText(noteBody.value);
    showToast("全文をコピーしました");
};

function updateEditorFooter() {
    charCount.textContent = `${noteBody.value.length} 文字`;
    if (activeNoteId && currentNotes[activeNoteId]) {
        const time = currentNotes[activeNoteId].updatedAt || Date.now();
        dateDisplay.textContent = formatDateOnly(time);
    }
}

btnBack.onclick = () => navigation.move(-1);
document.getElementById('btn-forward').onclick = () => navigation.move(1);

// クイック検索ショートカットキー (Ctrl+F / /)
window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
    } else if (e.key === '/' && document.activeElement !== noteBody && document.activeElement !== noteTitleInput && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
    }
});

function handleInput() {
    if (!activeNoteId || !currentNotes[activeNoteId]) return;
    const val = noteBody.value;
    pushTextHistory(val);
    scheduleSaveNote(activeNoteId, { body: val });
}

noteBody.oninput = handleInput;

noteBody.addEventListener('paste', () => {
    setTimeout(() => {
        handleInput();
        updateAutoCodeRender(true);
    }, 50);
});

noteBody.onblur = () => {
    updateAutoCodeRender();
};

searchInput.oninput = () => renderList(searchInput.value);

function createNewNote(autoFocus = true) {
    if (syncDebounceTimer && activeNoteId) {
        flushPendingSave(activeNoteId);
    }
    cleanupEmptyNotes();

    const newId = 'note_' + crypto.randomUUID();
    currentNotes[newId] = { id: newId, folderId: ['all', 'unfiled'].includes(folders.active) ? '' : folders.active, title: '', body: '', pinned: false, codeCollapsed: {}, updatedAt: Date.now() };
    saveLocalNote(currentNotes[newId]);
    selectNote(newId, autoFocus);
    setStatus('saving', '新規作成中...');
    syncSaveNote(currentNotes[newId]);
}

document.getElementById('btn-new').onclick = () => createNewNote(true);

window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        if (currentTab === 'notes' && !document.querySelector('dialog[open]')) createNewNote(true);
    }
});

btnModalCancel.onclick = () => logoutModal.classList.add('hidden');
btnModalConfirm.onclick = async () => {
    logoutModal.classList.add('hidden');
    finishAuthAttempt();
    if (typeof chrome !== 'undefined' && chrome.storage?.session) chrome.storage.session.remove('pendingAuth').catch(() => {});
    if (syncDebounceTimer && activeNoteId) flushPendingSave(activeNoteId);
    await clipboardAdapter?.stopSelection().catch(() => {});
    signOut(auth).catch(error => showToast('ログアウトに失敗しました: ' + error.code));
};

// Discord風設定タブ切り替え
document.querySelectorAll('.settings-tab-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.settings-tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.add('hidden'));

        btn.classList.add('active');
        const tabName = btn.getAttribute('data-tab');
        document.getElementById(`tab-content-${tabName}`)?.classList.remove('hidden');
        if (tabName === 'zeypier') void refreshZeypierSettingsUI();
        updateDevConsoleUI();
    };
});

// Zeypier 遅延読込・Windows 待機ホスト・TURN 設定（メモ機能へ非干渉）
const ZEYPIER_TURN_KEY = 'zeypier_turn_config';
let zeypierHostBusy = false;
let zeypierPinStepOpen = false;
let zeypierLastStatus = { running: false, hostAvailable: false, ffmpegAvailable: false, pinConfigured: false };

function readSavedTurnConfig() {
    try {
        const raw = localStorage.getItem(ZEYPIER_TURN_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.url ? parsed : null;
    } catch { return null; }
}

function updateZeypierHostControls() {
    const badge = document.getElementById('zeypier-host-badge');
    const idleBox = document.getElementById('zeypier-host-idle-actions');
    const pinStep = document.getElementById('zeypier-host-pin-step');
    const runningBox = document.getElementById('zeypier-host-running-actions');
    const btnStart = document.getElementById('btn-zeypier-host-start');
    const btnStop = document.getElementById('btn-zeypier-host-stop');
    const btnReuse = document.getElementById('btn-zeypier-start-reuse');
    const btnConfirm = document.getElementById('btn-zeypier-start-confirm');
    const btnCancel = document.getElementById('btn-zeypier-start-cancel');
    const pinDesc = document.getElementById('zeypier-pin-step-desc');
    const ffHint = document.getElementById('zeypier-ffmpeg-hint');
    const virtualDisplayStatus = document.getElementById('zeypier-virtual-display-status');
    const displaySetup = document.getElementById('btn-zeypier-open-display-package');
    const forwardPorts = document.getElementById('zeypier-forward-ports');

    const { running, hostAvailable, ffmpegAvailable, pinConfigured, virtualDisplayActive, virtualDisplayMode } = zeypierLastStatus;
    if (running) zeypierPinStepOpen = false;

    if (badge) {
        badge.textContent = running ? 'トレイ待機中' : '停止中';
        badge.style.background = running ? 'color-mix(in srgb, var(--m3-primary) 18%, transparent)' : '';
        badge.style.color = running ? 'var(--m3-primary)' : '';
        badge.style.border = running ? '1px solid var(--m3-primary)' : '';
    }

    idleBox?.classList.toggle('hidden', running || zeypierPinStepOpen);
    pinStep?.classList.toggle('hidden', running || !zeypierPinStepOpen);
    runningBox?.classList.toggle('hidden', !running);

    if (btnStart) btnStart.disabled = running || zeypierHostBusy || !hostAvailable;
    if (btnStop) btnStop.disabled = !running || zeypierHostBusy;
    if (btnReuse) {
        btnReuse.classList.toggle('hidden', !pinConfigured);
        btnReuse.disabled = running || zeypierHostBusy;
    }
    if (btnConfirm) {
        btnConfirm.disabled = running || zeypierHostBusy;
        btnConfirm.innerHTML = pinConfigured
            ? '<span class="material-symbols-outlined" style="font-size:16px;">check</span> 新しいパスワードで開始'
            : '<span class="material-symbols-outlined" style="font-size:16px;">check</span> 決定して開始';
    }
    if (btnCancel) btnCancel.disabled = zeypierHostBusy;
    if (forwardPorts) forwardPorts.disabled = running || zeypierHostBusy;
    if (displaySetup) displaySetup.disabled = running || zeypierHostBusy;
    const virtualOnly = document.getElementById('zeypier-virtual-display-only');
    if (virtualOnly) {
        virtualOnly.disabled = running || zeypierHostBusy || virtualDisplayMode !== 'on';
    }
    document.querySelectorAll('[data-zeypier-display-mode]').forEach(button => {
        button.disabled = zeypierHostBusy || !hostAvailable;
        button.setAttribute('aria-pressed', String(button.dataset.zeypierDisplayMode === virtualDisplayMode));
    });
    if (pinDesc) {
        pinDesc.textContent = pinConfigured
            ? '前回のパスワードを使うか、新しい 8 文字以上のパスワードを設定してください。'
            : 'スマホから接続するときに入力する 8 文字以上のパスワードを決めてください。';
    }

    if (virtualDisplayStatus) {
        const state = virtualDisplayActive === true ? '接続中'
            : virtualDisplayActive === false ? '未接続' : '確認できません';
        if (virtualDisplayStatus.textContent !== state) virtualDisplayStatus.textContent = state;
        virtualDisplayStatus.dataset.active = String(virtualDisplayActive === true);
    }
    const note = document.getElementById('zeypier-display-mode-note');
    if (note) {
        const hints = {
            auto: '待機中に物理モニターがなくなると接続します。',
            on: '仮想画面を接続します。待機を停止すると外れます。',
            off: virtualDisplayActive
                ? '物理モニターを有効にすると、残っている仮想画面を外します。'
                : '仮想画面は Windows のデスクトップから外れています。',
        };
        note.textContent = hints[virtualDisplayMode] || '';
    }
    const resolution = document.getElementById('zeypier-display-resolution');
    if (resolution) resolution.querySelector('button').disabled = zeypierHostBusy;
    document.querySelectorAll('[data-zeypier-allow-game]').forEach(input => {
        input.disabled = running || zeypierHostBusy;
    });
    if (ffHint) {
        if (!hostAvailable) {
            ffHint.textContent = '⚠ 待機プログラム（zeypier-host.exe）が見つかりません。インストーラー版から起動してください。';
        } else if (!ffmpegAvailable) {
            ffHint.textContent = 'ℹ 映像配信には %LOCALAPPDATA%\\Programs\\FFmpeg\\bin\\ffmpeg.exe（または PATH 上の ffmpeg）が必要です。';
        } else if (running) {
            ffHint.textContent = '✓ 別トレイアイコンで待機中です（重複起動は自動でロックされています）。';
        } else {
            ffHint.textContent = '✓ 待機用プログラムと映像エンコーダの用意ができています。';
        }
    }
}

async function refreshZeypierSettingsUI() {
    const turnUrlEl = document.getElementById('zeypier-turn-url');
    const turnUserEl = document.getElementById('zeypier-turn-user');
    const turnPassEl = document.getElementById('zeypier-turn-pass');
    const netBadge = document.getElementById('zeypier-net-mode-badge');
    const savedTurn = readSavedTurnConfig();
    if (turnUrlEl) turnUrlEl.value = savedTurn?.url || '';
    if (turnUserEl) turnUserEl.value = savedTurn?.username || '';
    if (turnPassEl) turnPassEl.value = savedTurn?.credential || '';
    if (netBadge) {
        netBadge.textContent = savedTurn?.url ? '予備TURN設定済み' : '直接接続（標準）';
        netBadge.style.background = savedTurn?.url ? 'color-mix(in srgb, var(--m3-primary) 18%, transparent)' : '';
        netBadge.style.color = savedTurn?.url ? 'var(--m3-primary)' : '';
        netBadge.style.border = savedTurn?.url ? '1px solid var(--m3-primary)' : '';
    }

    const desktopBox = document.getElementById('zeypier-desktop-host-box');
    document.getElementById('zeypier-display-card')?.classList.toggle('hidden', !isDesktop);
    if (!desktopBox) return;
    desktopBox.classList.toggle('hidden', !isDesktop);
    if (!isDesktop) return;
    await refreshZeypierHostStatus();
}

let zeypierStatusRefreshing = false;
async function refreshZeypierHostStatus() {
    if (zeypierStatusRefreshing) return;
    zeypierStatusRefreshing = true;
    try {
        const { desktop } = await desktopReady;
        const previousActive = zeypierLastStatus.virtualDisplayActive;
        zeypierLastStatus = await desktop.zeypierStatus();
        if (previousActive !== zeypierLastStatus.virtualDisplayActive) {
            await refreshZeypierDisplayModes(desktop);
        }
        updateZeypierHostControls();
    } catch {
        // The installed app may still be starting.
    } finally {
        zeypierStatusRefreshing = false;
    }
}

window.setInterval(() => {
    const panel = document.getElementById('tab-content-zeypier');
    if (isDesktop && !zeypierHostBusy && !document.hidden &&
        settingsModal && !settingsModal.classList.contains('hidden') &&
        panel && !panel.classList.contains('hidden')) {
        void refreshZeypierHostStatus();
    }
}, 2000);

async function launchZeypierHost(pinValue) {
    if (!isDesktop || zeypierHostBusy) return;
    if (!auth?.currentUser || isGuestMode) {
        showToast('PC待機の開始には Google ログインが必要です');
        return;
    }
    const turn = readSavedTurnConfig();
    const forwardPorts = document.getElementById('zeypier-forward-ports');
    const turnJson = turn ? JSON.stringify([{
        urls: [turn.url],
        username: turn.username || '',
        credential: turn.credential || ''
    }]) : '';

    zeypierHostBusy = true;
    updateZeypierHostControls();
    try {
        const { desktop } = await desktopReady;
        const virtualDisplayOnly = zeypierLastStatus.virtualDisplayMode === 'on' &&
            !!document.getElementById('zeypier-virtual-display-only')?.checked;
        const launchOptions = [...document.querySelectorAll('[data-zeypier-allow-game]:checked')];
        const allowedGames = launchOptions.map(option => option.dataset.zeypierAllowGame);
        await desktop.zeypierStart({ pin: pinValue, turnJson, trayOnly: false, forwardPorts: !!forwardPorts?.checked, virtualDisplayOnly, allowedGames });
        launchOptions.forEach(option => { option.checked = false; });
        if (forwardPorts) forwardPorts.checked = false;
        const pinInput = document.getElementById('zeypier-host-pin');
        if (pinInput) { pinInput.value = ''; pinInput.type = 'password'; }
        zeypierPinStepOpen = false;
        showToast('Zeypier の PC 待機を開始しました');
    } catch (error) {
        showToast(String(error?.message || error));
    } finally {
        zeypierHostBusy = false;
        await refreshZeypierSettingsUI();
    }
}

document.getElementById('btn-open-zeypier')?.addEventListener('click', async () => {
    if (!auth?.currentUser || isGuestMode) {
        showToast('Zeypier を開くには Google ログインが必要です');
        return;
    }
    settingsModal?.classList.add('hidden');
    try {
        const { openZeypier } = await import('./zeypier/zeypierClient.js');
        openZeypier({
            auth,
            db,
            rtdbPrefix: 'zeypierRooms',
            turnConfig: readSavedTurnConfig()
        });
    } catch (error) {
        showToast('Zeypier の読み込みに失敗しました: ' + String(error?.message || error));
    }
});

async function refreshZeypierDisplayModes(desktop) {
    const form = document.getElementById('zeypier-display-resolution');
    const status = document.getElementById('zeypier-resolution-status');
    if (!form || !status) return;
    const select = form.querySelector('select');
    form.classList.add('hidden');
    status.textContent = '';
    if (zeypierLastStatus.virtualDisplayActive !== true) return;
    try {
        const { current, options } = await desktop.zeypierDisplayModes();
        select.replaceChildren(...options.map(([width, height, hz]) =>
            new Option(width + ' × ' + height + ' · ' + hz + ' Hz', [width, height, hz].join(','))));
        if (current) select.value = current.join(',');
        if (select.selectedIndex < 0) select.selectedIndex = 0;
        form.classList.toggle('hidden', options.length === 0);
        if (!options.length) status.textContent = '選べる画面モードがありません。';
    } catch (error) {
        status.textContent = String(error?.message || error);
    }
}

document.getElementById('zeypier-display-resolution')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (zeypierHostBusy) return;
    const [width, height, hz] = event.currentTarget.querySelector('select').value.split(',').map(Number);
    zeypierHostBusy = true;
    updateZeypierHostControls();
    try {
        const { desktop } = await desktopReady;
        await desktop.zeypierSetResolution({ width, height, hz });
        await refreshZeypierDisplayModes(desktop);
    } catch (error) {
        showToast(String(error?.message || error));
    } finally {
        zeypierHostBusy = false;
        updateZeypierHostControls();
    }
});

document.querySelectorAll('[data-zeypier-display-mode]').forEach(button => {
    button.addEventListener('click', async () => {
        if (!isDesktop || zeypierHostBusy) return;
        zeypierHostBusy = true;
        updateZeypierHostControls();
        try {
            const { desktop } = await desktopReady;
            await desktop.zeypierSetDisplayMode(button.dataset.zeypierDisplayMode);
        } catch (error) {
            showToast(String(error?.message || error));
        } finally {
            zeypierHostBusy = false;
            await refreshZeypierSettingsUI();
        }
    });
});

document.getElementById('btn-zeypier-open-display-package')?.addEventListener('click', async () => {
    if (!isDesktop) return;
    const pathLabel = document.getElementById('zeypier-display-package-path');
    try {
        const { desktop } = await desktopReady;
        pathLabel.textContent = await desktop.zeypierOpenDisplayPackage();
    } catch (error) {
        pathLabel.textContent = String(error?.message || error);
    }
});

const zeypierPairingPanel = document.getElementById('zeypier-browser-pairing');
const zeypierPairingForm = document.getElementById('zeypier-pair-browser');
zeypierPairingPanel?.classList.toggle('hidden', !isDesktop);

async function updateZeypierPairing(action) {
    if (!isDesktop) return;
    const status = document.getElementById('zeypier-pair-status');
    try {
        const { desktop } = await desktopReady;
        await action?.(desktop);
        const fingerprint = await desktop.zeypierPairingStatus();
        status.textContent = fingerprint ? `登録済み端末 ${fingerprint.slice(0, 16)}` : '登録済みの端末はありません。';
    } catch (error) {
        status.textContent = String(error?.message || error);
    }
}

zeypierPairingPanel?.addEventListener('toggle', () => {
    if (zeypierPairingPanel.open) void updateZeypierPairing();
});
zeypierPairingForm?.addEventListener('submit', event => {
    event.preventDefault();
    const code = document.getElementById('zeypier-pair-code');
    const comparison = document.getElementById('zeypier-pair-comparison');
    void updateZeypierPairing(async desktop => {
        await desktop.zeypierPairBrowser(code.value, comparison.value);
        zeypierPairingForm.reset();
    });
});
document.getElementById('zeypier-forget-browser')?.addEventListener('click', () => {
    void updateZeypierPairing(desktop => desktop.zeypierForgetBrowser());
});

document.getElementById('btn-zeypier-host-start')?.addEventListener('click', async () => {
    if (!isDesktop || zeypierHostBusy) return;
    if (!auth?.currentUser || isGuestMode) {
        showToast('PC待機の開始には Google ログインが必要です');
        return;
    }
    await refreshZeypierSettingsUI();
    if (zeypierLastStatus.running) {
        showToast('すでに PC 待機が動いています');
        return;
    }
    zeypierPinStepOpen = true;
    updateZeypierHostControls();
    document.getElementById('zeypier-host-pin')?.focus();
});

document.getElementById('btn-zeypier-pin-toggle')?.addEventListener('click', (e) => {
    const pinInput = document.getElementById('zeypier-host-pin');
    if (!pinInput) return;
    const nextType = pinInput.type === 'password' ? 'text' : 'password';
    pinInput.type = nextType;
    e.currentTarget.textContent = nextType === 'text' ? '隠す' : '表示';
});

document.getElementById('btn-zeypier-start-cancel')?.addEventListener('click', () => {
    if (zeypierHostBusy) return;
    const pinInput = document.getElementById('zeypier-host-pin');
    if (pinInput) { pinInput.value = ''; pinInput.type = 'password'; }
    zeypierPinStepOpen = false;
    updateZeypierHostControls();
});

document.getElementById('btn-zeypier-start-reuse')?.addEventListener('click', async () => {
    await launchZeypierHost('');
});

document.getElementById('btn-zeypier-start-confirm')?.addEventListener('click', async () => {
    const pin = document.getElementById('zeypier-host-pin')?.value?.trim() || '';
    if ([...pin].length < 8 || new TextEncoder().encode(pin).length > 256) {
        showToast('パスワードは8文字以上、UTF-8で256バイト以内にしてください');
        document.getElementById('zeypier-host-pin')?.focus();
        return;
    }
    await launchZeypierHost(pin);
});

document.getElementById('btn-zeypier-host-stop')?.addEventListener('click', async () => {
    if (!isDesktop || zeypierHostBusy) return;
    zeypierHostBusy = true;
    updateZeypierHostControls();
    try {
        const { desktop } = await desktopReady;
        await desktop.zeypierStop();
        showToast('PC 待機を停止しました');
    } catch (error) {
        showToast(String(error?.message || error));
    } finally {
        zeypierHostBusy = false;
        await refreshZeypierSettingsUI();
    }
});

document.getElementById('btn-zeypier-turn-save')?.addEventListener('click', () => {
    const url = document.getElementById('zeypier-turn-url')?.value?.trim() || '';
    const username = document.getElementById('zeypier-turn-user')?.value?.trim() || '';
    const credential = document.getElementById('zeypier-turn-pass')?.value || '';
    if (!url) {
        localStorage.removeItem(ZEYPIER_TURN_KEY);
        showToast('標準設定（直接 P2P 接続のみ）へ戻しました');
        void refreshZeypierSettingsUI();
        return;
    }
    if (!/^turns?:[^\s]+$/i.test(url)) {
        showToast('接続先 URL は turn: または turns: から始まる形式で入力してください');
        return;
    }
    localStorage.setItem(ZEYPIER_TURN_KEY, JSON.stringify({ url, username, credential }));
    showToast('予備 TURN サーバー設定を保存しました');
    void refreshZeypierSettingsUI();
});

document.getElementById('btn-zeypier-turn-clear')?.addEventListener('click', () => {
    localStorage.removeItem(ZEYPIER_TURN_KEY);
    if (document.getElementById('zeypier-turn-url')) document.getElementById('zeypier-turn-url').value = '';
    if (document.getElementById('zeypier-turn-user')) document.getElementById('zeypier-turn-user').value = '';
    if (document.getElementById('zeypier-turn-pass')) document.getElementById('zeypier-turn-pass').value = '';
    showToast('ネットワーク設定を標準（直接 P2P のみ）へ戻しました');
    void refreshZeypierSettingsUI();
});

// 拡張機能環境（chrome-extension://）の場合は導入案内ボタンを非表示にする
function updateExtensionGuideVisibility() {
    const isExtension = window.location.protocol === 'chrome-extension:' ||
        (typeof chrome !== 'undefined' && chrome?.runtime?.id && !window.location.protocol.startsWith('http'));

    const guideBox = document.getElementById('setting-extension-guide-box');
    if (guideBox) {
        if (isExtension) {
            guideBox.classList.add('hidden');
        } else {
            guideBox.classList.remove('hidden');
        }
    }
}

btnSettingsTrigger.onclick = () => {
    renderAppVersion();
    updateExtensionGuideVisibility();

    // ゲストモード: 設定モーダル内のUI切り替え
    const settingsNavAccount = document.querySelector('.settings-nav .settings-tab-btn[data-tab="account"]');
    const settingsNavSystem = document.querySelector('.settings-nav .settings-tab-btn[data-tab="system"]');
    const accountLabel = document.getElementById('settings-account-label');
    const accountDesc = document.getElementById('settings-account-desc');
    const btnLogout = document.getElementById('btn-settings-logout-action');
    const btnSwitch = document.getElementById('btn-settings-switch-action');

    if (isGuestMode) {
        if (accountLabel) accountLabel.textContent = 'Googleアカウントログイン';
        if (accountDesc) accountDesc.textContent = 'ログインするとメモの同期やファイル送信機能が有効になります';
        if (btnLogout) btnLogout.classList.add('hidden');
        if (btnSwitch) {
            btnSwitch.classList.remove('hidden');
            btnSwitch.innerHTML = `<span class="material-symbols-outlined" style="font-size:16px;">login</span> ログイン`;
            btnSwitch.onclick = switchGoogleAccount;
        }
        // Windows startup is a device preference, also available to guests.
        if (settingsNavSystem) settingsNavSystem.classList.toggle('hidden', !isDesktop);
        if (settingsNavAccount) settingsNavAccount.click();
    } else {
        if (accountLabel) accountLabel.textContent = 'アカウント管理';
        if (accountDesc) accountDesc.textContent = '別のアカウントへの切り替えまたはサインアウト';
        if (btnLogout) {
            btnLogout.classList.remove('hidden');
            btnLogout.onclick = () => {
                logoutModal.classList.remove('hidden');
            };
        }
        if (btnSwitch) {
            btnSwitch.classList.remove('hidden');
            btnSwitch.innerHTML = `<span class="material-symbols-outlined" style="font-size:16px;">sync_alt</span> 切り替え`;
            btnSwitch.onclick = switchGoogleAccount;
        }
        if (settingsNavSystem) settingsNavSystem.classList.remove('hidden');
    }

    settingsModal.classList.remove('hidden');
};
btnSettingsClose.onclick = () => settingsModal.classList.add('hidden');

// 設定内ログイン → Google ログインページへ
if (btnSettingsLoginAction) {
    btnSettingsLoginAction.onclick = () => {
        settingsModal.classList.add('hidden');
        // ゲストモードを解除してログイン画面へ
        isGuestMode = false;
        if (transferManager) transferManager.isGuestMode = false;
        authContainer.classList.remove('hidden');
        appContainer.classList.add('hidden');
        authLoading.classList.add('hidden');
        authButtons.classList.remove('hidden');
    };
}

btnSettingsLogoutAction.onclick = () => {
    settingsModal.classList.add('hidden');
    logoutModal.classList.remove('hidden');
};

function switchGoogleAccount() {
    settingsModal.classList.add('hidden');
    // Keep the current account until a different sign-in actually succeeds.
    return loginWithProvider(new GoogleAuthProvider(), { selectAccount: true });
}
if (btnSettingsSwitchAction) btnSettingsSwitchAction.onclick = switchGoogleAccount;

// 自動更新検出機能 (起動時にバックグラウンドで version.json を無キャッシュチェック)
async function checkForNewVersionAuto() {
    if (isDesktop) return;
    try {
        const versionUrl = location.protocol === 'chrome-extension:' ? AUTH_ORIGIN + '/version.json' : './version.json';
        const vRes = await fetch(`${versionUrl}?nocache=${Date.now()}`, { cache: 'no-store' });
        if (vRes.ok) {
            const vData = await vRes.json();
            if (vData.version && vData.version !== APP_VERSION) {
                console.log(`[Version Check] New version detected: v${vData.version} (current: v${APP_VERSION})`);
                showToast(`新しいバージョン (v${vData.version}) が利用可能です！【設定】から【更新を確認】を押してください`);
            }
        }
    } catch (e) {}
}

window.addEventListener('DOMContentLoaded', () => {
    setTimeout(checkForNewVersionAuto, 2500);
});

btnUpdateCheck.onclick = async () => {
    if (location.protocol === 'chrome-extension:') {
        showToast('拡張機能は画面の再読込みだけでは更新されません。ダウンロードページの最新ZIPへ入れ替え、Chromeの拡張機能画面で再読み込みしてください', 12000);
        await chrome.tabs.create({ url: AUTH_ORIGIN + '/download' });
        return;
    }
    setStatus('saving', '最新コード取得＆キャッシュ完全消去中...');
    showToast("最新コードを取得するため全キャッシュを完全破棄中...");
    
    let latestVersionText = "最新";
    try {
        const vRes = await fetch(`./version.json?force_reload=${Date.now()}`, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' }
        });
        if (vRes.ok) {
            const vData = await vRes.json();
            if (vData.version) latestVersionText = `v${vData.version}`;
        }
    } catch (e) {}

    // ServiceWorker & CacheStorage & Storage 完全解除
    try {
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            for (let r of regs) {
                await r.unregister();
            }
        }
        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
        }
        localStorage.removeItem('flickmemo_version_cache');
        sessionStorage.clear();
    } catch (err) {
        console.error("Cache purge error:", err);
    }

    showToast(`最新コード (${latestVersionText}) を適用して再読み込み中...`);

    setTimeout(() => {
        const targetUrl = new URL(window.location.origin + window.location.pathname);
        targetUrl.searchParams.set('v', Date.now());
        targetUrl.searchParams.set('hard_reload', 'true');
        window.location.href = targetUrl.toString();
    }, 400);
};

// ★ 開発者タブ コンソールログ コピー・クリア・フィルターイベント
const btnDevCopyAll = document.getElementById('btn-dev-copy-all');
const btnDevClearLogs = document.getElementById('btn-dev-clear-logs');

if (btnDevCopyAll) {
    btnDevCopyAll.onclick = () => {
        if (devLogs.length === 0) {
            showToast("コピーするコンソールログがありません");
            return;
        }
        const textToCopy = devLogs.map(item => `[${item.time}] [${item.level.toUpperCase()}] ${item.message}`).join('\n\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(() => {
                showToast(`コンソール全体をコピーしました (${devLogs.length}件)`);
            }).catch(() => {
                fallbackCopyText(textToCopy);
            });
        } else {
            fallbackCopyText(textToCopy);
        }
    };
}

function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast(`コンソール全体をコピーしました (${devLogs.length}件)`);
    } catch (e) {
        showToast("コピーに失敗しました");
    }
    document.body.removeChild(ta);
}

if (btnDevClearLogs) {
    btnDevClearLogs.onclick = () => {
        devLogs.length = 0;
        updateDevConsoleUI();
        showToast("コンソールログをクリアしました");
    };
}

document.querySelectorAll('.dev-filter-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.dev-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentDevFilter = btn.getAttribute('data-filter') || 'all';
        updateDevConsoleUI();
    };
});

// ★ スマホ等でのステータスドットタップイベント（状況テキストをトースト表示）
if (statusBar) {
    statusBar.onclick = () => {
        const text = statusText?.textContent || '同期完了';
        if(currentUserId && !remoteConnected){void resumeCloudSync();syncRecovery.refresh();showToast('クラウドへの再接続を試みています。端末に保存したメモは保持しています。');}
        else showToast(`ステータス: ${text}`);
    };
}

// リダイレクト認証結果のチェック（iOS PWA / Safari リダイレクト対応）
if (location.protocol !== 'chrome-extension:') getRedirectResult(auth).then(result => {
    if (result && result.user) {
        console.info("Redirect login successful");
    }
}).catch(err => {
    console.error("Redirect Result Error:", err);
});

let pendingAuth = null;
let authPopup = null;
let authWatchTimer = null;
let authBusy = false;

function finishAuthAttempt() {
    clearInterval(authWatchTimer);
    authWatchTimer = null;
    pendingAuth = null;
    authBusy = false;
    authLoading?.classList.add('hidden');
    authButtons?.classList.remove('hidden');
}

async function handleExternalAuthSuccess(data) {
    if (!validAuthResponse(data, pendingAuth)) return false;
    pendingAuth = null; // Consume before awaiting anything; reject duplicates/replays.
    clearInterval(authWatchTimer);
    await chrome.storage.session.remove('pendingAuth');
    try {
        const credential = GoogleAuthProvider.credential(data.googleIdToken, data.googleAccessToken);
        await setPersistence(auth, browserLocalPersistence);
        await signInWithCredential(auth, credential);
        showToast('Googleアカウントでログインしました');
        return true;
    } catch (error) {
        showToast('ログイン処理に失敗しました: ' + (error.code || '再試行してください'));
        return false;
    } finally { finishAuthAttempt(); }
}

window.addEventListener('message', event => {
    if (event.origin !== AUTH_ORIGIN || !authPopup || event.source !== authPopup) return;
    handleExternalAuthSuccess(event.data).catch(handleSyncError);
});

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (sender.id !== chrome.runtime.id || sender.tab) return;
        handleExternalAuthSuccess(message).then(received => sendResponse({ received })).catch(() => sendResponse({ received: false }));
        return true;
    });
}

async function openExtensionAuth() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    pendingAuth = { extensionId: chrome.runtime.id,
        state: Array.from(bytes, value => value.toString(16).padStart(2, '0')).join(''), createdAt: Date.now() };
    // Open synchronously within the button gesture, before storage awaits.
    const url = new URL('/auth.html', AUTH_ORIGIN);
    url.search = new URLSearchParams({ extension_id: pendingAuth.extensionId,
        state: pendingAuth.state, created_at: String(pendingAuth.createdAt) });
    authPopup = window.open(url.href, 'flickmemo_auth', 'width=500,height=620');
    await chrome.storage.session.set({ pendingAuth });
    if (!authPopup) await chrome.tabs.create({ url: url.href });
    authWatchTimer = setInterval(() => {
        if (!pendingAuth) return;
        if ((authPopup && authPopup.closed) || Date.now() - pendingAuth.createdAt >= AUTH_TTL_MS) {
            chrome.storage.session.remove('pendingAuth').catch(() => {});
            finishAuthAttempt();
            showToast('ログインを中止しました。もう一度お試しください');
        }
    }, 1000);
}

// 認証処理（Webアプリ / iOS PWA / Chrome・Edge拡張機能 自動対応）
async function loginWithProvider(provider, { selectAccount = false } = {}) {
    if (authBusy) return;
    authBusy = true;
    if (syncDebounceTimer && activeNoteId) flushPendingSave(activeNoteId);
    try {
        await clipboardAdapter?.stopSelection().catch(() => {});
        authLoading.classList.remove('hidden');
        authButtons.classList.add('hidden');

        if (isDesktop) {
            const native = await desktopReady;
            const result = await native.desktop.login();
            const credential = GoogleAuthProvider.credential(result.googleIdToken, result.googleAccessToken);
            await setPersistence(auth, browserLocalPersistence);
            await signInWithCredential(auth, credential);
            finishAuthAttempt();
            return;
        }

        if (!provider) {
            provider = new GoogleAuthProvider();
        }
        provider.setCustomParameters({ prompt: 'select_account' });

        const ua = navigator.userAgent;
        const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isStandalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
        const isEdge = /edg/i.test(ua);
        const isExtension = typeof chrome !== 'undefined' && !!chrome?.runtime?.id && !window.location.protocol.startsWith('http');

        // ── 拡張機能（サイドパネル）環境: Chrome & Microsoft Edge 対応 ────────
        if (isExtension) {
            // Chrome かつ chrome.identity.getAuthToken が利用可能な場合はまず試行
            if (!selectAccount && !isEdge && chrome?.identity?.getAuthToken) {
                try {
                    await new Promise((resolve, reject) => {
                        chrome.identity.getAuthToken({ interactive: false }, (existingToken) => {
                            const proceedGetToken = () => {
                                chrome.identity.getAuthToken({ interactive: true }, async (token) => {
                                    if (chrome.runtime.lastError || !token) {
                                        const errMsg = chrome.runtime.lastError?.message || 'Googleトークンの取得に失敗しました';
                                        reject(new Error(errMsg));
                                        return;
                                    }

                                    try {
                                        const credential = GoogleAuthProvider.credential(null, token);
                                        await setPersistence(auth, browserLocalPersistence);
                                        await signInWithCredential(auth, credential);
                                        resolve();
                                    } catch (err) {
                                        if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-token-expired') {
                                            chrome.identity.removeCachedAuthToken({ token }, () => {});
                                        }
                                        reject(err);
                                    }
                                });
                            };

                            if (existingToken) {
                                chrome.identity.removeCachedAuthToken({ token: existingToken }, proceedGetToken);
                            } else {
                                proceedGetToken();
                            }
                        });
                    });
                    finishAuthAttempt();
                    return;
                } catch (chromeAuthErr) {
                    console.warn("chrome.identity.getAuthToken fallback to web popup:", chromeAuthErr);
                }
            }

            // Microsoft Edge 拡張機能 または Chrome フォールバック: Web認証ポップアップ (auth.html) を開く
            await openExtensionAuth();
            return;
        } else if (isIOS || isStandalone) {
            // iOS Safari / iOS PWA: リダイレクト方式
            await setPersistence(auth, browserLocalPersistence);
            await signInWithRedirect(auth, provider);
        } else {
            // 通常 Web 環境
            try {
                await setPersistence(auth, browserLocalPersistence);
            } catch (pErr) {
                console.warn("Persistence set warning:", pErr);
            }
            try {
                await signInWithPopup(auth, provider);
                finishAuthAttempt();
            } catch (popupErr) {
                if (popupErr.code === 'auth/popup-blocked' || popupErr.code === 'auth/operation-not-supported-in-this-environment') {
                    console.warn("Popup blocked. Falling back to signInWithRedirect...");
                    await signInWithRedirect(auth, provider);
                } else {
                    throw popupErr;
                }
            }
        }
    } catch (error) {
        finishAuthAttempt();
        console.error("Login Error:", error.code || error.message);
        let msg = error.message || "認証に失敗しました";
        if (error.code === 'auth/popup-closed-by-user') {
            msg = "ログイン画面が閉じられました。";
        } else if (error.code === 'auth/popup-blocked') {
            msg = "ポップアップがブラウザにブロックされました。";
        } else if (error.code === 'auth/unauthorized-domain') {
            msg = "Firebase Console の「Authentication > 設定 > 承認済みドメイン」をご確認ください。";
        } else if (error.message?.includes('OAuth2 not granted or revoked') || error.message?.includes('Not granted')) {
            msg = "Googleアカウントへのアクセスが拒否されました。Chromeにログイン中のGoogleアカウントを確認してください。";
        }
        showToast('ログインに失敗しました: ' + msg);
        authLoading.classList.add('hidden');
        authButtons.classList.remove('hidden');
    }
}

const btnGuestLogin = document.getElementById('btn-guest-login');
if (btnGuestLogin) {
    btnGuestLogin.onclick = () => {
        isGuestMode = true;
        const tm = ensureTransferManager();
        if (tm) tm.isGuestMode = true;
        authContainer.classList.add('hidden');
        appContainer.classList.remove('hidden');

        userName.textContent = "ゲストユーザー";
        userEmail.textContent = "ログインしていません (ローカル保存のみ)";
        userAvatar.src = getInitialsAvatar("Guest");
        if (userProviderTag) userProviderTag.textContent = "ゲスト";

        showToast("ゲストモード (ローカルメモ / 共有リンク送受信)");
        loadLocalNotes();
    };
}

const toggleE2ee = document.getElementById('toggle-e2ee');
const toggleSessionE2ee = document.getElementById('toggle-session-e2ee');

function syncE2EEState(enabled, sourceToggle) {
    if (transferManager) {
        transferManager.isE2EEEnabled = enabled;
    }
    if (toggleE2ee && sourceToggle !== toggleE2ee) {
        toggleE2ee.checked = enabled;
    }
    if (toggleSessionE2ee && sourceToggle !== toggleSessionE2ee) {
        toggleSessionE2ee.checked = enabled;
    }
    showToast(enabled ? "AES-256 E2EE暗号化を有効にしました" : "E2EE暗号化をオフにしました");
}

if (toggleE2ee) {
    toggleE2ee.onchange = () => syncE2EEState(toggleE2ee.checked, toggleE2ee);
}
if (toggleSessionE2ee) {
    toggleSessionE2ee.onchange = () => syncE2EEState(toggleSessionE2ee.checked, toggleSessionE2ee);
}

document.getElementById('btn-google').onclick = () => loginWithProvider(new GoogleAuthProvider());
document.getElementById('btn-google-other').onclick = () => loginWithProvider(new GoogleAuthProvider(), { selectAccount: true });

onAuthStateChanged(auth, async user => {
    const generation = ++authGeneration;
    syncRecovery.session(user ? `${generation}:${user.uid}` : null);
    historySelection = '';
    historyPanel?.accountChanged();
    clipboardAdapter?.stopSelection().catch(() => {});
    if (isDesktop) {
        // Serialize notifications so a slow previous login cannot restore the wrong native owner.
        desktopSessionChain = desktopSessionChain.catch(() => {}).then(async () => {
            const { desktop } = await desktopReady;
            if (generation !== authGeneration) return;
            await desktop.session(user ? { uid: user.uid, refreshToken: user.refreshToken } : null);
        });
        desktopSessionChain.catch(error => showToast('Windowsのアカウント設定に失敗しました: ' + String(error)));
    }
    if (currentDbRef) { off(currentDbRef); currentDbRef = null; }
    stopSyncConnection?.(); stopSyncConnection = null; remoteConnected = false;
    if (currentFolderRef) { off(currentFolderRef); currentFolderRef = null; }
    // Stop using the previous UID's presence paths before starting the new one.
    if (transferManager && currentUserId !== (user?.uid || null)) transferManager.stopDevicePresence();
    if (user) finishAuthAttempt();
    splashScreen.classList.add('hidden');
    const hasRoomParam = /^rm_[A-Za-z0-9_-]{32}$/.test(new URLSearchParams(window.location.search).get('room') || '');

    if (user) {
        isGuestMode = false;
        if (transferManager) transferManager.isGuestMode = false;
        await clearLocalData();
        currentUserId = user.uid;
        await loadLocalNotes();
        if (generation !== authGeneration) return;

        authContainer.classList.add('hidden');
        appContainer.classList.remove('hidden');

        const nameText = user.displayName || user.email?.split('@')[0] || 'ユーザー';
        const emailText = user.email || 'メールアドレス非公開';

        userName.textContent = nameText;
        userEmail.textContent = emailText;

        userAvatar.onerror = () => {
            userAvatar.src = getInitialsAvatar(nameText);
        };

        if (user.photoURL) {
            userAvatar.src = user.photoURL;
        } else {
            userAvatar.src = getInitialsAvatar(nameText);
        }

        if (userProviderTag) userProviderTag.textContent = "Google";

        if (currentDbRef) {
            off(currentDbRef);
        }
        // Replay only this account's durable pending edits before attaching the snapshot listener.
        for (const id of pendingDeleteIds) syncDeleteNote(id);
        // Pending bodies are reconciled against the first remote snapshot before replay.
        if (currentFolderRef) off(currentFolderRef);
        currentFolderRef = ref(db, `users/${user.uid}/folders`);
        onValue(currentFolderRef, snapshot => { if (generation === authGeneration && auth.currentUser?.uid === user.uid) folders.receive(snapshot.val()); }, handleSyncError);
        stopSyncConnection = onValue(ref(db, '.info/connected'), snapshot => {
            if (generation !== authGeneration || auth.currentUser?.uid !== user.uid) return;
            remoteConnected = snapshot.val() === true; refreshCloudStatus();
            syncRecovery.connection(remoteConnected);
            if (remoteConnected) for (const id of pendingLocalIds) if (currentNotes[id]) syncSaveNote(currentNotes[id]);
        });
        currentDbRef = ref(db, `users/${user.uid}/notes`);
        let snapshotTicket = 0;
        onValue(currentDbRef, async snapshot => {
            const ticket = ++snapshotTicket;
            // Firebase can emit our commit before resolving runTransaction.
            // Reconcile its echo only after the durable base is acknowledged.
            let pendingWrites;
            while ((pendingWrites = [...cloudWrites.values()].filter(entry => entry.owner === user.uid && entry.generation === generation).map(entry => entry.promise)).length) {
                await Promise.allSettled(pendingWrites);
                if (ticket !== snapshotTicket || generation !== authGeneration || auth.currentUser?.uid !== user.uid) return;
            }
            if (ticket !== snapshotTicket || generation !== authGeneration || auth.currentUser?.uid !== user.uid) return;
            const pendingRows = new Map(await Promise.all([...pendingLocalIds].map(async id => [id, await noteStore.get(user.uid, id).catch(error => { localSaveError(error); return null; })])));
            if (ticket !== snapshotTicket || generation !== authGeneration || auth.currentUser?.uid !== user.uid) return;
            try {
                const remoteNotes = snapshot.val() || {};
                let hasChanges = false;

                Object.keys(currentNotes).forEach(id => {
                    if (!remoteNotes[id] && !pendingLocalIds.has(id) && !localRecoveryIds.has(id)) {
                        delete currentNotes[id];
                        deleteLocalNote(id, false);
                        hasChanges = true;
                        if (activeNoteId === id) {
                            activeNoteId = null;
                            noteTitleInput.value = '';
                            noteBody.value = '';
                            noteBody.disabled = true;
                            noteTitleInput.disabled = true;
                            editorToolbar.classList.add('hidden');
                            noteTitleInput.classList.add('hidden');
                            charCount.classList.add('hidden');
                            dateDisplay.classList.add('hidden');
                            noteCodeView.classList.add('hidden');
                        }
                    }
                });

                let activeNoteChanged = false;

                for (const [id,n] of Object.entries(remoteNotes)) {
                    if (!validNote(n, id) || pendingDeleteIds.has(id) || localRecoveryIds.has(id)) continue;
                    const local = currentNotes[n.id];
                    if (pendingLocalIds.has(n.id) && local && !sameValue(local,n)) {
                        const row = pendingRows.get(n.id);
                        const fields = new Set(row?.pendingFields || Object.keys(local));
                        for (const key of Object.keys(local)) if (!sameValue(local[key],row?.note?.[key])) fields.add(key);
                        const resolved = reconcileNote(local, n, row?.base, [...fields]);
                        if (resolved.conflict) {
                            if (!await recoverDraft(local)) continue;
                            if (ticket !== snapshotTicket || generation !== authGeneration || auth.currentUser?.uid !== user.uid) return;
                        }
                        if (resolved.patch) {
                            const merged = { ...resolved.note, updatedAt: Date.now() };
                            currentNotes[n.id] = merged; saveLocalNote(merged);
                            syncUpdateNoteFields(n.id, { ...resolved.patch, updatedAt: merged.updatedAt });
                            hasChanges = true; if (activeNoteId === n.id) activeNoteChanged = true; continue;
                        }
                        pendingLocalIds.delete(n.id);
                    }
                    { // Remote snapshot is authoritative for fields without pending local edits.
                        if (!local || !sameValue(local,n)) {
                            currentNotes[n.id] = n;
                            saveLocalNote(n, false, local);
                            hasChanges = true;
                            if (activeNoteId === n.id) {
                                activeNoteChanged = true;
                            }
                        }
                    }
                }

                for (const id of pendingLocalIds) {
                    if (!remoteNotes[id] && currentNotes[id] && !pendingDeleteIds.has(id)) syncSaveNote(currentNotes[id]);
                }
                cleanExpiredTrash();
                
                if (hasChanges) {
                    renderList(searchInput.value);
                }

                updateExtensionBadge();

                if (activeNoteId && currentNotes[activeNoteId]) {
                    // ★ 自身が更新したエコーバック等で内容差分がない時は無駄な再描画・スクロールリセットを100%抑止！
                    // 他端末からアクティブなメモが実際に更新された場合のみ位置を維持して同期
                    if (activeNoteChanged) {
                        selectNote(activeNoteId, false, true);
                    }
                } else {
                    const isMobile = window.innerWidth <= 768;
                    if (!isMobile) {
                        const validNotes = Object.values(currentNotes)
                            .filter(n => !n.deletedAt && (currentTab !== 'notes' || folders.matches(n)))
                            .sort((a, b) => Number(localRecoveryIds.has(a.id)) - Number(localRecoveryIds.has(b.id)) || (b.updatedAt || 0) - (a.updatedAt || 0));

                        if (validNotes.length > 0) {
                            selectNote(validNotes[0].id, false, true);
                        }
                    }
                }
                refreshCloudStatus();
                checkPendingExtensionNotes();
            } catch (err) {
                console.error("onValue processing error:", err);
                setStatus('offline', '同期処理中にエラーが発生しました');
            }
        }, error => {
            console.error("Sync Error:", error);
            setStatus('offline', '同期オフライン');
        });
        // Presence starts only when file transfer is opened.
        if (currentTab === 'transfer') ensureTransferManager().startDevicePresence();
    } else {
        await clearLocalData();
        if (currentDbRef) {
            off(currentDbRef);
            currentDbRef = null;
        }
        currentUserId = null;
        if (generation !== authGeneration) return;

        // 共有リンクアクセス時は未ログインでもログイン画面を表示せずゲストとして接続維持
        if (hasRoomParam) {
            isGuestMode = true;
            if (transferManager) transferManager.isGuestMode = true;
            authContainer.classList.add('hidden');
            appContainer.classList.remove('hidden');
            userName.textContent = "ゲストユーザー";
            userEmail.textContent = "ログインしていません (共有リンク送受信)";
            userAvatar.src = getInitialsAvatar("Guest");
            if (userProviderTag) userProviderTag.textContent = "ゲスト";
        } else {
            authContainer.classList.remove('hidden');
            appContainer.classList.add('hidden');
            authLoading.classList.add('hidden');
            authButtons.classList.remove('hidden');
        }
    }
    if (generation === authGeneration && !initialRoomHandled) {
        initialRoomHandled = true;
        checkAndHandleAutoJoinRoom();
    }
});

// ★ メモ保存のみ（ウィンドウ最小化・バックグラウンド移行では P2P 切断しない）
function handleNoteSave() {
    cleanupEmptyNotes();
    if (activeNoteId && syncDebounceTimer) {
        flushPendingSave(activeNoteId);
    }
}

// ★ アプリ完全終了時のみ P2P を切断（タスクキル・タブ閉じ・スマホスワイプ終了・メモリ完全解放）
function releaseTransferPayloads() {
    closeImagePreviewModal();
    // アクティブな全 Blob URL を一括破棄（iOS Safari メモリリーク防止）
    activeBlobUrls.forEach(url => {
        try { URL.revokeObjectURL(url); } catch (e) {}
    });
    activeBlobUrls.clear();
    clearTransferHistoryUI();
    clearTimeout(autoDismissProgressTimer);
    transferProgressCard?.classList.add('hidden');
    stagedFilesQueue = [];
    if (fileInput) fileInput.value = '';
    renderStagedFilesUI();
}

function handleAppExitCleanup() {
    if (transferManager) {
        transferManager.stopDevicePresence();
        transferManager.resetReceiveBuffer();
    }
    void endTemporaryReceive();
    releaseTransferPayloads();
    updateTransferSteps(false);
    setTransferUILock(false);
    handleNoteSave();
}

// タブ閉じ / ページ遷移 → P2P も含めて完全クリーンアップ
window.addEventListener('beforeunload', handleAppExitCleanup);

// iOS PWA / モバイルのスワイプ終了・ホームボタン長押し強制終了 → P2P クリーンアップ
// (pagehide の persisted=false =本当のページ破棄のみ対応)
window.addEventListener('pagehide', handleAppExitCleanup);
window.addEventListener('pageshow', event => {
    if (event.persisted && currentTab === 'transfer') openTransferView();
});

// ウィンドウ最小化・バックグラウンド移行 → メモ保存のみ、P2P 接続は維持
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        handleNoteSave(); // P2P は切断しない
        syncRecovery.refresh();
    } else if (document.visibilityState === 'visible') {
        checkPendingExtensionNotes();
        if (isDesktop) void resumeCloudSync();
        syncRecovery.refresh();
    }
});

// History UI and Firebase subscriptions are loaded only when explicitly opened.
const historyButton = document.createElement('button');
historyButton.type = 'button'; historyButton.className = 'm3-icon-button';
historyButton.title = 'クリップボード履歴・選択共有';
historyButton.setAttribute('aria-label', historyButton.title);
const historyIcon = document.createElement('span');
historyIcon.className = 'material-symbols-outlined'; historyIcon.textContent = 'content_paste';
historyButton.append(historyIcon);
document.querySelector('.header-right').prepend(historyButton);
historyButton.onpointerdown = () => {
    const target = document.activeElement;
    if ((target === noteBody || target === noteTitleInput) && target.selectionStart !== target.selectionEnd) {
        historySelection = target.value.slice(target.selectionStart, target.selectionEnd);
    } else { historySelection = window.getSelection()?.toString() || ''; }
};
historyButton.onclick = () => openHistoryPanel().catch(error => showToast(String(error?.message || error)));

setupColorPicker({ win: window, doc: document, isDesktop, native: desktopReady.then(module => module?.desktop), notify: showToast });
if (isDesktop) {
    desktopReady.then(async ({ setupDesktop, desktop }) => {
        await setupDesktop({ notify: showToast, resume: resumeCloudSync, probeConnection: async () => {
            // Only the disposable diagnostic profile calls this. No user data is read.
            localStorage.setItem('firebase:previous_websocket_failure','true');
            let stop, timer;
            try { await new Promise((resolve,reject)=>{
                timer=setTimeout(()=>reject(new Error('WindowsのFirebase WebSocket接続を確認できません')),15000);
                stop=onValue(ref(db,'.info/connected'),snapshot=>{if(snapshot.val()===true)resolve();},reject);
            }); } finally {clearTimeout(timer);stop?.();goOffline(db);}
        }, prepareClose: async () => {
            if (transferManager?.isSending || transferManager?.incomingFileInfo) {
                if (!window.confirm('ファイル転送中です。転送を中止して画面を閉じますか？')) throw new Error('画面を開いたまま転送を続けます');
                transferManager.stopDevicePresence();
            }
            document.body.inert = true;
            try {
                handleNoteSave();
                if (activeNoteId && currentNotes[activeNoteId]) await saveLocalNote(currentNotes[activeNoteId]);
                await localWrites.drain();
                localStorage.setItem(`desktop-active:${cacheOwner()}`, activeNoteId || '');
                releaseTransferPayloads();
            } finally { document.body.inert = false; }
        }});
    }).catch(error => showToast('Windows機能を開始できませんでした: ' + String(error)));
}
