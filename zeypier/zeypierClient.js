import {
  ref,
  set,
  push,
  onValue,
  onChildAdded,
  onDisconnect,
  remove
} from 'firebase/database';
import './zeypier.css';

const DEVICE_MODE_KEY = 'zeypier_device_mode';
const POINTER_MODE_KEY = 'zeypier_pointer_mode';
const CMD_TO_CTRL_KEY = 'zeypier_cmd_to_ctrl';
export const TURN_STORAGE_KEY = 'zeypier_turn_config';

const DEFAULT_STUN = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

const QUALITY_PRESETS = [
  { label: '1080p60', maxWidth: 1920, fps: 60, bitrateMbps: 8 },
  { label: '1080p120', maxWidth: 1920, fps: 120, bitrateMbps: 12 },
  { label: '原寸60', maxWidth: 0, fps: 60, bitrateMbps: 12 },
  { label: '720p60', maxWidth: 1280, fps: 60, bitrateMbps: 4 }
];

export function loadTurnConfig() {
  try {
    const raw = localStorage.getItem(TURN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.url && String(parsed.url).trim()) {
      return {
        url: String(parsed.url).trim(),
        username: String(parsed.username || '').trim(),
        credential: String(parsed.credential || '')
      };
    }
  } catch {}
  return null;
}

function buildIceServers(turnOverride) {
  const servers = [...DEFAULT_STUN];
  const turn = turnOverride || loadTurnConfig();
  if (turn && turn.url) {
    const entry = { urls: turn.url };
    if (turn.username) entry.username = turn.username;
    if (turn.credential) entry.credential = turn.credential;
    servers.push(entry);
  }
  return servers;
}

function createOverlayMarkup() {
  const root = document.createElement('div');
  root.id = 'zeypier-overlay-root';
  root.innerHTML = `
    <section id="zp-setup" class="zp-setup-screen">
      <header class="zp-setup-header">
        <div class="zp-brand-lockup">
          <div class="zp-brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="4" width="20" height="13" rx="3"></rect>
              <path d="M8 21h8M12 17v4"></path>
            </svg>
          </div>
          <div>
            <div class="zp-brand-name">Zeypier</div>
            <div id="zp-account-sub" class="zp-brand-sub">アカウント確認中</div>
          </div>
        </div>
        <div class="zp-header-actions">
          <span id="zp-host-pill" class="zp-pill-badge">待機中</span>
          <button id="zp-exit-btn" type="button" class="zp-tonal-btn zp-compact">メモへ戻る</button>
        </div>
      </header>

      <div class="zp-setup-center">
        <section id="zp-connect-card" class="zp-card">
          <div class="zp-hero-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
              <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
              <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
              <circle cx="12" cy="20" r="1"></circle>
            </svg>
          </div>
          <h1 class="zp-headline">自宅PCリモート接続</h1>
          <p id="zp-connect-desc" class="zp-body">FlickMemo と同じ Google アカウントで自宅PCへ P2P 接続します。</p>
          <div class="zp-surface-box">
            <span id="zp-host-dot" class="zp-status-dot"></span>
            <span id="zp-host-status-text">自宅PCの状態を確認中...</span>
          </div>
          <div id="zp-net-info" class="zp-mono-box zp-hidden">経路情報: 待機中</div>
          <button id="zp-connect-btn" type="button" class="zp-filled-btn full" disabled>自宅PCへ P2P 接続</button>
          <div style="display:flex;justify-content:center;">
            <button id="zp-setup-tools-btn" type="button" class="zp-text-btn">通信詳細・ログ</button>
          </div>
        </section>

        <section id="zp-pin-card" class="zp-card zp-hidden">
          <div class="zp-hero-icon lock" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <h2 class="zp-headline">PIN コード入力</h2>
          <p id="zp-pin-msg" class="zp-body">PC側で設定したPINコードを入力して画面と操作を解除します。</p>
          <form id="zp-pin-form" style="display:flex;flex-direction:column;gap:10px;">
            <input id="zp-pin-input" class="zp-input zp-pin-input" type="password" inputmode="numeric" autocomplete="off" placeholder="PINコード" required />
            <button type="submit" class="zp-filled-btn full">ロック解除</button>
          </form>
          <button id="zp-cancel-pin-btn" type="button" class="zp-text-btn">キャンセル</button>
        </section>
      </div>
    </section>

    <section id="zp-viewport" class="zp-viewport zp-hidden">
      <div id="zp-video-stage" class="zp-video-stage" tabindex="0">
        <video id="zp-remote-video" autoplay playsinline muted disablePictureInPicture></video>
        <div id="zp-video-placeholder" class="zp-video-placeholder">映像ストリームを準備中...</div>
      </div>

      <input id="zp-hw-catcher" class="zp-hw-catcher" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-hidden="true" />

      <nav id="zp-hud-pill" class="zp-hud-pill" aria-label="Zeypier 操作バー">
        <button id="zp-rtt-btn" type="button" class="zp-hud-chip">
          <span class="zp-dot-live"></span>
          <span id="zp-rtt-text">-- ms</span>
        </button>
        <button id="zp-pointer-btn" type="button" class="zp-hud-btn">
          <span id="zp-pointer-label">トラックパッド</span>
        </button>
        <button id="zp-drag-btn" type="button" class="zp-hud-btn">ドラッグ</button>
        <button id="zp-kb-btn" type="button" class="zp-hud-btn">キーボード</button>
        <button id="zp-zoom-reset-btn" type="button" class="zp-hud-btn zp-hidden">
          <span id="zp-zoom-label">1.0x</span>
        </button>
        <button id="zp-tools-btn" type="button" class="zp-hud-btn">設定</button>
        <button id="zp-disconnect-btn" type="button" class="zp-hud-btn danger">切断</button>
        <button id="zp-collapse-btn" type="button" class="zp-hud-icon-btn" title="最小化" aria-label="最小化">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="18 15 12 9 6 15"></polyline>
          </svg>
        </button>
      </nav>

      <button id="zp-expand-btn" type="button" class="zp-hud-restore zp-hidden">
        <span class="zp-dot-live"></span>
        <span id="zp-mini-rtt">Z</span>
      </button>

      <div id="zp-kb-dock" class="zp-kb-dock zp-hidden">
        <div class="zp-keys-strip">
          <button type="button" class="zp-key zp-qk" data-code="Escape" data-key="Escape">Esc</button>
          <button type="button" class="zp-key zp-qk" data-code="Tab" data-key="Tab">Tab</button>
          <button type="button" class="zp-key zp-qk" data-code="MetaLeft" data-key="Meta">Win</button>
          <button type="button" class="zp-key zp-qk" data-code="Enter" data-key="Enter">Enter</button>
          <button type="button" class="zp-key zp-qk" data-code="Backspace" data-key="Backspace">⌫</button>
          <button type="button" class="zp-key zp-qk" data-code="KeyC" data-key="c" data-ctrl="1">Ctrl+C</button>
          <button type="button" class="zp-key zp-qk" data-code="KeyV" data-key="v" data-ctrl="1">Ctrl+V</button>
          <button type="button" class="zp-key zp-qk" data-code="Tab" data-key="Tab" data-alt="1">Alt+Tab</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowLeft" data-key="ArrowLeft">←</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowUp" data-key="ArrowUp">↑</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowDown" data-key="ArrowDown">↓</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowRight" data-key="ArrowRight">→</button>
          <button type="button" class="zp-key" id="zp-rclick-btn">右クリック</button>
        </div>
        <form id="zp-ime-form" class="zp-ime-row">
          <input id="zp-ime-input" class="zp-input zp-ime-field" type="text" placeholder="文字・日本語を入力して送信..." autocomplete="off" />
          <button type="submit" class="zp-filled-btn zp-compact">送信</button>
          <button id="zp-kb-close-btn" type="button" class="zp-tonal-btn zp-compact">閉じる</button>
        </form>
      </div>
    </section>

    <aside id="zp-sheet" class="zp-sheet zp-hidden" aria-label="Zeypier 設定と診断">
      <div class="zp-sheet-card">
        <div class="zp-sheet-handle" aria-hidden="true"></div>
        <div class="zp-sheet-head">
          <h2>設定・通信診断</h2>
          <button id="zp-sheet-close-btn" type="button" class="zp-text-btn zp-compact">閉じる</button>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">操作デバイスUI</div>
          <div id="zp-dev-seg" class="zp-seg-group">
            <button type="button" class="zp-seg-btn" data-mode="auto">自動</button>
            <button type="button" class="zp-seg-btn" data-mode="ios">iPhone</button>
            <button type="button" class="zp-seg-btn" data-mode="ipad">iPad</button>
            <button type="button" class="zp-seg-btn" data-mode="desktop">PC</button>
          </div>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">映像品質・フレームレート</div>
          <div id="zp-q-seg" class="zp-seg-group">
            <button type="button" class="zp-seg-btn" data-q="0">1080p60</button>
            <button type="button" class="zp-seg-btn" data-q="1">1080p120</button>
            <button type="button" class="zp-seg-btn" data-q="2">原寸60</button>
            <button type="button" class="zp-seg-btn" data-q="3">720p60</button>
          </div>
        </div>

        <div class="zp-row-switches">
          <button id="zp-cmd-ctrl-btn" type="button" class="zp-tonal-btn zp-compact">⌘ Cmd → Ctrl: ON</button>
          <button id="zp-hw-ime-btn" type="button" class="zp-tonal-btn zp-compact">外部KB日本語モード: OFF</button>
          <button id="zp-plock-btn" type="button" class="zp-tonal-btn zp-compact">ポインターロック</button>
          <button id="zp-fs-btn" type="button" class="zp-tonal-btn zp-compact">全画面</button>
        </div>

        <div id="zp-sheet-net" class="zp-mono-box">経路情報: 未接続</div>

        <div class="zp-row-switches">
          <button id="zp-ping-btn" type="button" class="zp-tonal-btn zp-compact" disabled>Ping 測定</button>
          <button id="zp-kf-btn" type="button" class="zp-tonal-btn zp-compact" disabled>映像リフレッシュ</button>
          <button id="zp-rel-btn" type="button" class="zp-tonal-btn zp-compact" disabled>キー押下解除</button>
        </div>

        <form id="zp-chat-form" class="zp-ime-row">
          <input id="zp-chat-input" class="zp-input zp-ime-field" type="text" placeholder="PC側ログ端末へメッセージ送信..." disabled />
          <button id="zp-chat-send" type="submit" class="zp-filled-btn zp-compact" disabled>送信</button>
        </form>

        <div id="zp-chat-log" class="zp-chat-log" aria-live="polite"></div>
      </div>
    </aside>
  `;
  return root;
}

let activeController = null;

export function openZeypier({ auth, db, rtdbPrefix = 'zeypierRooms', turnConfig = null, onClose = null } = {}) {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Zeypier を開くには Google ログインが必要です。');
  }
  if (activeController) {
    activeController.destroy();
    activeController = null;
  }

  const root = createOverlayMarkup();
  document.body.appendChild(root);

  const q = (id) => root.querySelector(`#${id}`);
  const dom = {
    setup: q('zp-setup'),
    accountSub: q('zp-account-sub'),
    hostPill: q('zp-host-pill'),
    exitBtn: q('zp-exit-btn'),
    connectCard: q('zp-connect-card'),
    hostDot: q('zp-host-dot'),
    hostStatusText: q('zp-host-status-text'),
    netInfo: q('zp-net-info'),
    connectBtn: q('zp-connect-btn'),
    setupToolsBtn: q('zp-setup-tools-btn'),
    pinCard: q('zp-pin-card'),
    pinMsg: q('zp-pin-msg'),
    pinForm: q('zp-pin-form'),
    pinInput: q('zp-pin-input'),
    cancelPinBtn: q('zp-cancel-pin-btn'),
    viewport: q('zp-viewport'),
    videoStage: q('zp-video-stage'),
    remoteVideo: q('zp-remote-video'),
    videoPlaceholder: q('zp-video-placeholder'),
    hwCatcher: q('zp-hw-catcher'),
    hudPill: q('zp-hud-pill'),
    rttBtn: q('zp-rtt-btn'),
    rttText: q('zp-rtt-text'),
    pointerBtn: q('zp-pointer-btn'),
    pointerLabel: q('zp-pointer-label'),
    dragBtn: q('zp-drag-btn'),
    kbBtn: q('zp-kb-btn'),
    zoomResetBtn: q('zp-zoom-reset-btn'),
    zoomLabel: q('zp-zoom-label'),
    toolsBtn: q('zp-tools-btn'),
    disconnectBtn: q('zp-disconnect-btn'),
    collapseBtn: q('zp-collapse-btn'),
    expandBtn: q('zp-expand-btn'),
    miniRtt: q('zp-mini-rtt'),
    kbDock: q('zp-kb-dock'),
    rclickBtn: q('zp-rclick-btn'),
    imeForm: q('zp-ime-form'),
    imeInput: q('zp-ime-input'),
    kbCloseBtn: q('zp-kb-close-btn'),
    sheet: q('zp-sheet'),
    sheetCloseBtn: q('zp-sheet-close-btn'),
    devSeg: q('zp-dev-seg'),
    qSeg: q('zp-q-seg'),
    cmdCtrlBtn: q('zp-cmd-ctrl-btn'),
    hwImeBtn: q('zp-hw-ime-btn'),
    plockBtn: q('zp-plock-btn'),
    fsBtn: q('zp-fs-btn'),
    sheetNet: q('zp-sheet-net'),
    pingBtn: q('zp-ping-btn'),
    kfBtn: q('zp-kf-btn'),
    relBtn: q('zp-rel-btn'),
    chatForm: q('zp-chat-form'),
    chatInput: q('zp-chat-input'),
    chatSend: q('zp-chat-send'),
    chatLog: q('zp-chat-log')
  };

  dom.accountSub.textContent = user.email || user.uid;

  let hostOnline = false;
  let pc = null;
  let controlDc = null;
  let inputDc = null;
  let sessionId = null;
  let sessionRef = null;
  let unsubs = [];
  let unlocked = false;
  let pingTimer = null;
  let stallTimer = null;
  let lastFramesDecoded = -1;
  let stallStrikes = 0;
  let lastRecoveryAt = 0;
  let qualityIndex = 0;

  let devicePreference = localStorage.getItem(DEVICE_MODE_KEY) || 'auto';
  let pointerPreference = localStorage.getItem(POINTER_MODE_KEY) || '';
  let cmdToCtrl = localStorage.getItem(CMD_TO_CTRL_KEY) !== 'false';
  let dragLocked = false;
  let hwImeActive = false;
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;
  let destroyed = false;

  const cleanups = [];
  const listen = (el, type, fn, opts) => {
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener(type, fn, opts));
  };

  function appendLog(sender, text) {
    const item = document.createElement('div');
    item.className = 'zp-log-item';
    const time = new Date().toLocaleTimeString('ja-JP', { hour12: false });
    const ts = document.createElement('span');
    ts.className = 'zp-log-time';
    ts.textContent = `[${time}]`;
    item.append(ts, document.createTextNode(`${sender}: ${text}`));
    dom.chatLog.appendChild(item);
    dom.chatLog.scrollTop = dom.chatLog.scrollHeight;
  }

  function detectDeviceKind() {
    if (devicePreference !== 'auto') return devicePreference;
    const ua = navigator.userAgent || '';
    const isIPadOS = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIPadOS) return 'ipad';
    if (/iPhone|iPod|Android.*Mobile/i.test(ua) || (navigator.maxTouchPoints > 0 && window.innerWidth < 680)) return 'ios';
    return 'desktop';
  }

  function getPointerMode() {
    if (pointerPreference === 'trackpad' || pointerPreference === 'direct') return pointerPreference;
    return detectDeviceKind() === 'desktop' ? 'direct' : 'trackpad';
  }

  function updateUIState() {
    dom.devSeg.querySelectorAll('.zp-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === devicePreference));
    dom.qSeg.querySelectorAll('.zp-seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.q) === qualityIndex));
    const pMode = getPointerMode();
    dom.pointerLabel.textContent = pMode === 'trackpad' ? 'トラックパッド' : '直接タッチ';
    dom.pointerBtn.classList.toggle('active', pMode === 'trackpad');
    dom.cmdCtrlBtn.textContent = `⌘ Cmd → Ctrl: ${cmdToCtrl ? 'ON' : 'OFF'}`;
    dom.cmdCtrlBtn.classList.toggle('active', cmdToCtrl);
    dom.hwImeBtn.textContent = `外部KB日本語モード: ${hwImeActive ? 'ON' : 'OFF'}`;
    dom.hwImeBtn.classList.toggle('active', hwImeActive);
  }

  function refocusStage(el) {
    el?.blur?.();
    if (unlocked) {
      (hwImeActive ? dom.hwCatcher : dom.videoStage).focus({ preventScroll: true });
    }
  }

  function sendControl(payload) {
    if (controlDc && controlDc.readyState === 'open') controlDc.send(JSON.stringify(payload));
  }

  function sendUnreliable(payload) {
    const raw = JSON.stringify(payload);
    if (inputDc && inputDc.readyState === 'open') inputDc.send(raw);
    else if (controlDc && controlDc.readyState === 'open') controlDc.send(raw);
  }

  function sendUnreliableInput(payload) {
    if (unlocked) sendUnreliable(payload);
  }

  function sendReliableInput(payload) {
    if (unlocked) sendControl(payload);
  }

  function applyVideoTransform() {
    if (zoomScale <= 1.01) {
      zoomScale = 1; panX = 0; panY = 0;
      dom.remoteVideo.style.transform = '';
      dom.zoomResetBtn.classList.add('zp-hidden');
    } else {
      const maxX = (dom.videoStage.clientWidth * (zoomScale - 1)) / 2;
      const maxY = (dom.videoStage.clientHeight * (zoomScale - 1)) / 2;
      panX = Math.min(maxX, Math.max(-maxX, panX));
      panY = Math.min(maxY, Math.max(-maxY, panY));
      dom.remoteVideo.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoomScale})`;
      dom.zoomLabel.textContent = `${zoomScale.toFixed(1)}x`;
      dom.zoomResetBtn.classList.remove('zp-hidden');
    }
  }

  function tuneReceiver(r) {
    if (!r) return;
    if ('playoutDelayHint' in r) r.playoutDelayHint = 0;
    if ('jitterBufferTarget' in r) r.jitterBufferTarget = 0;
  }

  // Host presence listener on isolated zeypierRooms/<uid>/host
  const hostUnsub = onValue(ref(db, `${rtdbPrefix}/${user.uid}/host`), (snap) => {
    const data = snap.val();
    const fresh = data && data.online === true && Date.now() - (data.updatedAt || 0) < 90_000;
    hostOnline = Boolean(fresh);
    if (hostOnline) {
      dom.hostPill.textContent = 'PCオンライン';
      dom.hostPill.className = 'zp-pill-badge ok';
      dom.hostDot.classList.add('online');
      dom.hostStatusText.textContent = `「${data.hostName || 'HomePC'}」が接続待機中です`;
      if (!pc) dom.connectBtn.disabled = false;
    } else {
      dom.hostPill.textContent = 'PCオフライン';
      dom.hostPill.className = 'zp-pill-badge warn';
      dom.hostDot.classList.remove('online');
      dom.hostStatusText.textContent = '自宅PCの Zeypier ホストが起動するのを待っています...';
      if (!pc) dom.connectBtn.disabled = true;
    }
  }, (err) => {
    dom.hostPill.textContent = '読取エラー';
    dom.hostStatusText.textContent = `RTDB エラー: ${err.message}`;
  });

  function startWatchdogs() {
    stopWatchdogs();
    lastFramesDecoded = -1;
    stallStrikes = 0;
    sendUnreliable({ type: 'ping', ts: Date.now() });
    pingTimer = setInterval(() => {
      sendUnreliable({ type: 'ping', ts: Date.now() });
    }, 3000);

    // Anti-freeze watchdog: detects stalled H.264 decoder while connection is still alive
    stallTimer = setInterval(async () => {
      if (!pc || !unlocked) return;
      try {
        if (dom.remoteVideo.paused && dom.remoteVideo.srcObject) {
          dom.remoteVideo.play().catch(() => {});
        }
        const stats = await pc.getStats();
        let decoded = -1;
        stats.forEach((rep) => {
          if (rep.type === 'inbound-rtp' && rep.kind === 'video' && typeof rep.framesDecoded === 'number') {
            decoded = rep.framesDecoded;
          }
        });
        if (decoded >= 0) {
          if (decoded === lastFramesDecoded) {
            stallStrikes++;
            const now = Date.now();
            if (stallStrikes >= 2 && now - lastRecoveryAt > 4000) {
              lastRecoveryAt = now;
              if (stallStrikes >= 4) {
                appendLog('System', '映像停止を検知したためストリーム再同期を要求しました。');
                sendControl({ type: 'restart_stream' });
                stallStrikes = 0;
              } else {
                sendControl({ type: 'request_keyframe' });
              }
            }
          } else {
            lastFramesDecoded = decoded;
            stallStrikes = 0;
          }
        }
      } catch {}
    }, 2000);
  }

  function stopWatchdogs() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (stallTimer) { clearInterval(stallTimer); stallTimer = null; }
  }

  async function updateStats() {
    if (!pc) return;
    try {
      const stats = await pc.getStats();
      let pair = null;
      const cands = new Map();
      stats.forEach((r) => {
        if (r.type === 'local-candidate' || r.type === 'remote-candidate') cands.set(r.id, r);
        if (r.type === 'candidate-pair' && (r.selected || r.nominated) && r.state === 'succeeded') pair = r;
      });
      if (pair) {
        const loc = cands.get(pair.localCandidateId);
        const rem = cands.get(pair.remoteCandidateId);
        const lip = loc?.address || loc?.ip || '?';
        const rip = rem?.address || rem?.ip || '?';
        const isV6 = lip.includes(':') || rip.includes(':');
        const proto = (loc?.protocol || 'udp').toUpperCase();
        const text = `${isV6 ? 'IPv6' : 'IPv4'} ${proto} | Local(${loc?.candidateType || '?'}) ${lip}:${loc?.port || '?'} <-> Remote(${rem?.candidateType || '?'}) ${rip}:${rem?.port || '?'}`;
        dom.netInfo.textContent = text;
        dom.sheetNet.textContent = text;
      }
    } catch {}
  }

  function cleanupConn() {
    stopWatchdogs();
    unsubs.forEach((fn) => { try { fn(); } catch {} });
    unsubs = [];
    if (document.pointerLockElement === dom.videoStage) document.exitPointerLock?.();
    if (inputDc) { try { inputDc.close(); } catch {} inputDc = null; }
    if (controlDc) { try { controlDc.close(); } catch {} controlDc = null; }
    if (pc) { try { pc.close(); } catch {} pc = null; }
    if (sessionRef) { remove(sessionRef).catch(() => {}); sessionRef = null; }

    unlocked = false;
    dragLocked = false;
    zoomScale = 1; panX = 0; panY = 0;
    applyVideoTransform();
    dom.dragBtn.classList.remove('active');
    dom.remoteVideo.srcObject = null;
    dom.videoPlaceholder.classList.remove('zp-hidden');
    dom.viewport.classList.add('zp-hidden');
    dom.kbDock.classList.add('zp-hidden');
    dom.kbBtn.classList.remove('active');
    dom.hudPill.classList.remove('zp-hidden');
    dom.expandBtn.classList.add('zp-hidden');
    dom.setup.classList.remove('zp-hidden');
    dom.connectCard.classList.remove('zp-hidden');
    dom.pinCard.classList.add('zp-hidden');
    dom.connectBtn.textContent = '自宅PCへ P2P 接続';
    dom.connectBtn.disabled = !hostOnline;
    dom.pingBtn.disabled = true;
    dom.kfBtn.disabled = true;
    dom.relBtn.disabled = true;
    dom.chatInput.disabled = true;
    dom.chatSend.disabled = true;
    dom.rttText.textContent = '-- ms';
  }

  async function startConnect() {
    if (pc) return;
    unlocked = false;
    dom.connectBtn.disabled = true;
    dom.connectBtn.textContent = '接続中...';
    dom.netInfo.classList.remove('zp-hidden');
    dom.netInfo.textContent = '経路情報: SDP / ICE Candidate 交換中...';
    dom.chatLog.innerHTML = '';

    sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    sessionRef = ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}`);
    await onDisconnect(sessionRef).remove();

    pc = new RTCPeerConnection({ iceServers: buildIceServers(turnConfig) });
    pc.addTransceiver('video', { direction: 'recvonly' });

    pc.ontrack = (event) => {
      if (event.track.kind === 'video') {
        tuneReceiver(event.receiver);
        const [stream] = event.streams;
        dom.remoteVideo.srcObject = stream || new MediaStream([event.track]);
        dom.remoteVideo.play().catch(() => {});
        dom.videoPlaceholder.classList.add('zp-hidden');
        appendLog('System', '低遅延 H.264 映像トラックを受信しました。');
      }
    };

    const bindDc = (ch, isCtrl) => {
      if (isCtrl) {
        ch.onopen = () => {
          dom.connectCard.classList.add('zp-hidden');
          dom.pinCard.classList.remove('zp-hidden');
          dom.pinMsg.textContent = 'PC側で設定したPINコードを入力して解除してください。';
          dom.pinMsg.style.color = '';
          dom.pinInput.focus();
          appendLog('System', '制御チャネルが開通しました（PIN認証待ち）。');
        };
        ch.onclose = () => {
          appendLog('System', '接続が閉じられました。');
          cleanupConn();
        };
      } else {
        ch.onopen = () => appendLog('System', '超低遅延入力/Pingチャネルが開通しました。');
      }

      ch.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        switch (msg.type) {
          case 'auth_result':
            if (msg.ok) {
              unlocked = true;
              dom.setup.classList.add('zp-hidden');
              dom.pinCard.classList.add('zp-hidden');
              dom.viewport.classList.remove('zp-hidden');
              dom.chatInput.disabled = false;
              dom.chatSend.disabled = false;
              dom.kfBtn.disabled = false;
              dom.relBtn.disabled = false;
              updateUIState();
              startWatchdogs();
              updateStats();
              dom.videoStage.focus({ preventScroll: true });
              appendLog('System', `PIN認証成功（エンコーダ: ${msg.encoder || 'auto'}）`);
              setTimeout(() => {
                if (unlocked && dom.remoteVideo.videoWidth === 0) sendControl({ type: 'request_keyframe' });
              }, 1800);
            } else {
              dom.pinMsg.textContent = msg.message || 'PINコードが正しくありません。';
              dom.pinMsg.style.color = '#ffb4ab';
            }
            break;
          case 'chat':
            appendLog('PC', msg.text || '');
            break;
          case 'pong':
            if (typeof msg.ts === 'number') {
              const rtt = Math.max(0, Date.now() - msg.ts);
              dom.rttText.textContent = `${rtt} ms`;
              dom.miniRtt.textContent = `${rtt}ms`;
              dom.rttBtn.classList.toggle('warn', rtt >= 60);
              if (!dom.sheet.classList.contains('zp-hidden')) appendLog('Ping', `往復遅延 (RTT): ${rtt} ms`);
            }
            break;
          case 'error':
            appendLog('PC Error', msg.message || 'エラー');
            break;
        }
      };
    };

    controlDc = pc.createDataChannel('control', { ordered: true });
    bindDc(controlDc, true);
    inputDc = pc.createDataChannel('input', { ordered: false, maxRetransmits: 0 });
    bindDc(inputDc, false);

    let offerWritten = false;
    const candQueue = [];
    pc.onicecandidate = async (ev) => {
      if (!ev.candidate || !sessionRef) return;
      const c = ev.candidate.toJSON();
      if (!offerWritten) { candQueue.push(c); return; }
      await set(push(ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}/clientCandidates`)), c);
    };

    pc.onconnectionstatechange = () => {
      if (!pc) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        dom.pingBtn.disabled = false;
        updateStats();
      } else if (st === 'failed' || st === 'disconnected' || st === 'closed') {
        appendLog('System', `WebRTC 状態: ${st}`);
        if (st === 'failed' || st === 'closed') cleanupConn();
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await set(ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}/offer`), {
      type: offer.type,
      sdp: offer.sdp,
      createdAt: Date.now()
    });
    offerWritten = true;
    for (const c of candQueue) {
      if (!sessionRef) break;
      await set(push(ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}/clientCandidates`)), c);
    }
    candQueue.length = 0;

    let applied = false;
    unsubs.push(onValue(ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}/answer`), async (snap) => {
      const val = snap.val();
      if (!val || !val.sdp || applied || !pc) return;
      applied = true;
      await pc.setRemoteDescription(new RTCSessionDescription({ type: val.type || 'answer', sdp: val.sdp }));
    }));
    unsubs.push(onChildAdded(ref(db, `${rtdbPrefix}/${user.uid}/sessions/${sessionId}/hostCandidates`), async (snap) => {
      const cand = snap.val();
      if (!cand || !pc) return;
      try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
    }));
  }

  listen(dom.remoteVideo, 'loadedmetadata', () => {
    if (pc) pc.getReceivers().forEach(tuneReceiver);
  });

  // Coordinate mapping accounting for object-fit: contain + pinch zoom/pan
  function clientToNorm(clientX, clientY) {
    const sr = dom.videoStage.getBoundingClientRect();
    const vw = dom.remoteVideo.videoWidth || sr.width;
    const vh = dom.remoteVideo.videoHeight || sr.height;
    const base = Math.min(sr.width / vw, sr.height / vh);
    const rw = vw * base * zoomScale;
    const rh = vh * base * zoomScale;
    const left = sr.left + sr.width / 2 + panX - rw / 2;
    const top = sr.top + sr.height / 2 + panY - rh / 2;
    return {
      x: Math.min(1, Math.max(0, (clientX - left) / rw)),
      y: Math.min(1, Math.max(0, (clientY - top) / rh))
    };
  }

  const btnName = (b) => (b === 2 ? 'right' : b === 1 ? 'middle' : 'left');

  let lastMoveSent = 0;
  const touches = new Map();
  let lpTimer = null;
  let lastTap = 0;
  let gStartX = 0;
  let gStartY = 0;
  let gMoved = false;
  let touchLeftDown = false;
  let suppressTap = false;
  let twoDist0 = 0;
  let twoScale0 = 1;
  let twoMidX = 0;
  let twoMidY = 0;
  let twoMoved = false;
  let pinching = false;

  listen(dom.videoStage, 'contextmenu', (e) => e.preventDefault());
  listen(dom.videoStage, 'pointerdown', (e) => {
    if (!unlocked) return;
    (hwImeActive ? dom.hwCatcher : dom.videoStage).focus({ preventScroll: true });
    if (e.pointerType === 'mouse') {
      const button = btnName(e.button);
      if (document.pointerLockElement === dom.videoStage) {
        sendReliableInput({ type: 'mouse', button, action: 'down' });
      } else {
        const { x, y } = clientToNorm(e.clientX, e.clientY);
        sendReliableInput({ type: 'mouse', button, action: 'down', x, y });
      }
      return;
    }

    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dom.videoStage.setPointerCapture?.(e.pointerId);

    if (touches.size === 1) {
      gStartX = e.clientX; gStartY = e.clientY;
      gMoved = false; touchLeftDown = false; suppressTap = false; pinching = false;
      clearTimeout(lpTimer);
      const pMode = getPointerMode();
      lpTimer = setTimeout(() => {
        if (!gMoved && !suppressTap && touches.size === 1) {
          if (pMode === 'trackpad') sendReliableInput({ type: 'mouse', button: 'right', action: 'click' });
          else {
            const { x, y } = clientToNorm(gStartX, gStartY);
            sendReliableInput({ type: 'mouse', button: 'right', action: 'click', x, y });
          }
          gMoved = true; suppressTap = true;
        }
      }, 430);
    } else if (touches.size === 2) {
      clearTimeout(lpTimer);
      suppressTap = true; twoMoved = false; pinching = false;
      if (touchLeftDown) {
        sendReliableInput({ type: 'mouse', button: 'left', action: 'up' });
        touchLeftDown = false;
      }
      const pts = [...touches.values()];
      twoDist0 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      twoScale0 = zoomScale;
      twoMidX = (pts[0].x + pts[1].x) / 2;
      twoMidY = (pts[0].y + pts[1].y) / 2;
    }
  });

  listen(dom.videoStage, 'pointermove', (e) => {
    if (!unlocked) return;
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === dom.videoStage) {
        sendUnreliableInput({ type: 'move_rel', dx: e.movementX, dy: e.movementY });
        return;
      }
      const now = performance.now();
      if (now - lastMoveSent < 6) return;
      lastMoveSent = now;
      const { x, y } = clientToNorm(e.clientX, e.clientY);
      sendUnreliableInput({ type: 'move_abs', x, y });
      return;
    }

    const prev = touches.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pMode = getPointerMode();

    if (touches.size === 1 && !suppressTap) {
      if (Math.hypot(e.clientX - gStartX, e.clientY - gStartY) > 6) {
        if (!gMoved && pMode === 'direct') {
          const { x, y } = clientToNorm(gStartX, gStartY);
          sendReliableInput({ type: 'mouse', button: 'left', action: 'down', x, y });
          touchLeftDown = true;
        }
        gMoved = true;
        clearTimeout(lpTimer);
      }
      if (pMode === 'trackpad') {
        const sp = Math.hypot(dx, dy);
        const gain = sp > 12 ? 2.4 : sp > 4 ? 1.8 : 1.35;
        sendUnreliableInput({ type: 'move_rel', dx: dx * gain, dy: dy * gain });
      } else if (gMoved) {
        const { x, y } = clientToNorm(e.clientX, e.clientY);
        sendUnreliableInput({ type: 'move_abs', x, y });
      }
    } else if (touches.size === 2) {
      const pts = [...touches.values()];
      const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const dmx = midX - twoMidX;
      const dmy = midY - twoMidY;
      twoMidX = midX; twoMidY = midY;

      if (!pinching && twoDist0 > 0 && Math.abs(curDist - twoDist0) > 18) {
        pinching = true; twoMoved = true;
      }
      if (pinching && twoDist0 > 0) {
        zoomScale = Math.min(3.5, Math.max(1, twoScale0 * (curDist / twoDist0)));
        panX += dmx; panY += dmy;
        applyVideoTransform();
      } else if (zoomScale > 1.05 && (Math.abs(dmx) > 2 || Math.abs(dmy) > 2)) {
        twoMoved = true; panX += dmx; panY += dmy;
        applyVideoTransform();
      } else if (Math.abs(dmy) > 2) {
        twoMoved = true;
        sendReliableInput({ type: 'wheel', dy: Math.round(dmy * 3.5) });
      }
    }
  });

  const onPointerEnd = (e) => {
    if (e.pointerType === 'mouse') {
      if (!unlocked) return;
      const button = btnName(e.button);
      if (document.pointerLockElement === dom.videoStage) sendReliableInput({ type: 'mouse', button, action: 'up' });
      else {
        const { x, y } = clientToNorm(e.clientX, e.clientY);
        sendReliableInput({ type: 'mouse', button, action: 'up', x, y });
      }
      return;
    }
    clearTimeout(lpTimer);
    const count = touches.size;
    touches.delete(e.pointerId);
    if (!unlocked) return;
    const pMode = getPointerMode();

    if (count === 2 && !twoMoved) {
      if (pMode === 'trackpad') sendReliableInput({ type: 'mouse', button: 'right', action: 'click' });
      else {
        const { x, y } = clientToNorm(e.clientX, e.clientY);
        sendReliableInput({ type: 'mouse', button: 'right', action: 'click', x, y });
      }
      twoMoved = true;
      return;
    }
    if (count === 1) {
      if (touchLeftDown) {
        const { x, y } = clientToNorm(e.clientX, e.clientY);
        sendReliableInput({ type: 'mouse', button: 'left', action: 'up', x, y });
        touchLeftDown = false;
      } else if (!gMoved && !suppressTap) {
        const now = Date.now();
        const action = now - lastTap < 280 ? 'dblclick' : 'click';
        lastTap = now;
        if (pMode === 'trackpad') sendReliableInput({ type: 'mouse', button: 'left', action });
        else {
          const { x, y } = clientToNorm(e.clientX, e.clientY);
          sendReliableInput({ type: 'mouse', button: 'left', action, x, y });
        }
      }
      suppressTap = false; pinching = false;
    }
  };

  listen(dom.videoStage, 'pointerup', onPointerEnd);
  listen(dom.videoStage, 'pointercancel', onPointerEnd);
  listen(dom.videoStage, 'wheel', (e) => {
    if (!unlocked) return;
    e.preventDefault();
    const dy = e.deltaY > 0 ? -120 : e.deltaY < 0 ? 120 : 0;
    const dx = e.deltaX > 0 ? 120 : e.deltaX < 0 ? -120 : 0;
    if (dy !== 0 || dx !== 0) sendReliableInput({ type: 'wheel', dx, dy });
  }, { passive: false });

  // Keyboard + iPad External Keyboard Support
  function mapKey(e, action) {
    let code = e.code || '';
    let key = e.key || '';
    let ctrl = Boolean(e.ctrlKey);
    let meta = Boolean(e.metaKey);
    if (cmdToCtrl) {
      if (meta) { ctrl = true; meta = false; }
      if (key === 'Meta' || code === 'MetaLeft' || code === 'MetaRight') {
        code = 'ControlLeft'; key = 'Control';
      }
    }
    return { type: 'key', action, key, code, ctrl, alt: Boolean(e.altKey), shift: Boolean(e.shiftKey), meta };
  }

  function shouldForwardKey(e) {
    if (!unlocked || !dom.sheet.classList.contains('zp-hidden')) return false;
    const active = document.activeElement;
    if (active && active !== dom.hwCatcher && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return false;
    return true;
  }

  listen(window, 'keydown', (e) => {
    if (!shouldForwardKey(e)) return;
    if (e.isComposing || e.key === 'Process') return;
    e.preventDefault();
    sendReliableInput(mapKey(e, 'down'));
  });

  listen(window, 'keyup', (e) => {
    if (!shouldForwardKey(e)) return;
    if (e.isComposing || e.key === 'Process') return;
    e.preventDefault();
    sendReliableInput(mapKey(e, 'up'));
  });

  let catcherComposing = false;
  listen(dom.hwCatcher, 'compositionstart', () => { catcherComposing = true; });
  listen(dom.hwCatcher, 'compositionend', () => {
    catcherComposing = false;
    const val = dom.hwCatcher.value;
    dom.hwCatcher.value = '';
    if (val && unlocked) sendReliableInput({ type: 'text', text: val });
  });
  listen(dom.hwCatcher, 'input', () => {
    if (catcherComposing) return;
    const val = dom.hwCatcher.value;
    dom.hwCatcher.value = '';
    if (val && unlocked) sendReliableInput({ type: 'text', text: val });
  });

  // UI Bindings
  listen(dom.exitBtn, 'click', () => destroy());
  listen(dom.connectBtn, 'click', () => startConnect().catch((err) => { appendLog('System', `接続エラー: ${err.message}`); cleanupConn(); }));
  listen(dom.cancelPinBtn, 'click', () => cleanupConn());
  listen(dom.disconnectBtn, 'click', () => cleanupConn());

  listen(dom.pinForm, 'submit', (e) => {
    e.preventDefault();
    const pin = dom.pinInput.value;
    if (!pin) return;
    sendControl({ type: 'auth', pin });
    dom.pinInput.value = '';
  });

  listen(dom.pointerBtn, 'click', (e) => {
    pointerPreference = getPointerMode() === 'trackpad' ? 'direct' : 'trackpad';
    localStorage.setItem(POINTER_MODE_KEY, pointerPreference);
    updateUIState();
    refocusStage(e.currentTarget);
  });

  listen(dom.dragBtn, 'click', (e) => {
    dragLocked = !dragLocked;
    dom.dragBtn.classList.toggle('active', dragLocked);
    sendReliableInput({ type: 'mouse', button: 'left', action: dragLocked ? 'down' : 'up' });
    refocusStage(e.currentTarget);
  });

  listen(dom.kbBtn, 'click', (e) => {
    const open = dom.kbDock.classList.toggle('zp-hidden') === false;
    dom.kbBtn.classList.toggle('active', open);
    if (open) dom.imeInput.focus();
    else refocusStage(e.currentTarget);
  });
  listen(dom.kbCloseBtn, 'click', (e) => {
    dom.kbDock.classList.add('zp-hidden');
    dom.kbBtn.classList.remove('active');
    refocusStage(e.currentTarget);
  });
  listen(dom.rclickBtn, 'click', (e) => {
    sendReliableInput({ type: 'mouse', button: 'right', action: 'click' });
    refocusStage(e.currentTarget);
  });
  root.querySelectorAll('.zp-qk').forEach((btn) => {
    listen(btn, 'click', (e) => {
      sendReliableInput({
        type: 'key',
        action: 'press',
        code: btn.dataset.code || '',
        key: btn.dataset.key || '',
        ctrl: btn.dataset.ctrl === '1',
        alt: btn.dataset.alt === '1'
      });
      refocusStage(e.currentTarget);
    });
  });

  listen(dom.imeForm, 'submit', (e) => {
    e.preventDefault();
    const text = dom.imeInput.value;
    if (!text) return;
    sendReliableInput({ type: 'text', text });
    dom.imeInput.value = '';
  });

  listen(dom.zoomResetBtn, 'click', (e) => { zoomScale = 1; panX = 0; panY = 0; applyVideoTransform(); refocusStage(e.currentTarget); });
  listen(dom.collapseBtn, 'click', (e) => { dom.hudPill.classList.add('zp-hidden'); dom.expandBtn.classList.remove('zp-hidden'); refocusStage(e.currentTarget); });
  listen(dom.expandBtn, 'click', (e) => { dom.hudPill.classList.remove('zp-hidden'); dom.expandBtn.classList.add('zp-hidden'); refocusStage(e.currentTarget); });

  const openSheet = () => { updateUIState(); dom.sheet.classList.remove('zp-hidden'); };
  listen(dom.toolsBtn, 'click', openSheet);
  listen(dom.rttBtn, 'click', openSheet);
  listen(dom.setupToolsBtn, 'click', openSheet);
  listen(dom.sheetCloseBtn, 'click', (e) => { dom.sheet.classList.add('zp-hidden'); refocusStage(e.currentTarget); });
  listen(dom.sheet, 'click', (e) => { if (e.target === dom.sheet) { dom.sheet.classList.add('zp-hidden'); refocusStage(null); } });

  listen(dom.devSeg, 'click', (e) => {
    const b = e.target.closest('.zp-seg-btn');
    if (!b) return;
    devicePreference = b.dataset.mode || 'auto';
    localStorage.setItem(DEVICE_MODE_KEY, devicePreference);
    updateUIState();
    refocusStage(b);
  });

  listen(dom.qSeg, 'click', (e) => {
    const b = e.target.closest('.zp-seg-btn');
    if (!b) return;
    qualityIndex = Number(b.dataset.q) || 0;
    const preset = QUALITY_PRESETS[qualityIndex] || QUALITY_PRESETS[0];
    updateUIState();
    sendControl({ type: 'stream_config', maxWidth: preset.maxWidth, fps: preset.fps, bitrateMbps: preset.bitrateMbps });
    refocusStage(b);
  });

  listen(dom.cmdCtrlBtn, 'click', (e) => {
    cmdToCtrl = !cmdToCtrl;
    localStorage.setItem(CMD_TO_CTRL_KEY, String(cmdToCtrl));
    updateUIState();
    refocusStage(e.currentTarget);
  });

  listen(dom.hwImeBtn, 'click', (e) => {
    hwImeActive = !hwImeActive;
    updateUIState();
    dom.sheet.classList.add('zp-hidden');
    refocusStage(e.currentTarget);
  });

  listen(dom.plockBtn, 'click', (e) => {
    dom.sheet.classList.add('zp-hidden');
    if (document.pointerLockElement === dom.videoStage) document.exitPointerLock?.();
    else dom.videoStage.requestPointerLock?.();
    e.currentTarget.blur();
  });

  listen(dom.fsBtn, 'click', (e) => {
    if (!document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
    refocusStage(e.currentTarget);
  });

  listen(dom.pingBtn, 'click', () => sendUnreliable({ type: 'ping', ts: Date.now() }));
  listen(dom.kfBtn, 'click', () => sendControl({ type: 'request_keyframe' }));
  listen(dom.relBtn, 'click', () => sendReliableInput({ type: 'release_all' }));
  listen(dom.chatForm, 'submit', (e) => {
    e.preventDefault();
    if (!unlocked) return;
    const text = dom.chatInput.value.trim();
    if (!text) return;
    sendControl({ type: 'chat', text });
    appendLog('You', text);
    dom.chatInput.value = '';
  });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cleanupConn();
    try { hostUnsub(); } catch {}
    cleanups.forEach((fn) => { try { fn(); } catch {} });
    root.remove();
    if (activeController === controller) activeController = null;
    if (typeof onClose === 'function') onClose();
  }

  const controller = { destroy };
  activeController = controller;
  updateUIState();
  return controller;
}
