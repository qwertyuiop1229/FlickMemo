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
const TRACKPAD_SENS_KEY = 'zeypier_trackpad_sens';
export const TURN_STORAGE_KEY = 'zeypier_turn_config';

const HOST_FRESHNESS_MS = 28_000;
const TAP_SLOP_PX = 13;

const DEFAULT_STUN = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

const QUALITY_PRESETS = [
  { label: '標準60', maxWidth: 1920, fps: 60, bitrateMbps: 8 },
  { label: 'ゲーム60', maxWidth: 1920, fps: 60, bitrateMbps: 16 },
  { label: '1080p120', maxWidth: 1920, fps: 120, bitrateMbps: 20 },
  { label: '原寸60', maxWidth: 0, fps: 60, bitrateMbps: 20 },
  { label: '軽量60', maxWidth: 1280, fps: 60, bitrateMbps: 4 }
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
          <h1 class="zp-headline">PC 接続</h1>
          <p id="zp-connect-desc" class="zp-body">FlickMemo と同じ Google アカウントで待機中の自宅 PC に直接つなぎ、画面表示と遠隔操作を行います。</p>
          <div class="zp-surface-box">
            <span id="zp-host-dot" class="zp-status-dot"></span>
            <span id="zp-host-status-text">自宅PCの状態を確認中...</span>
          </div>
          <div id="zp-net-info" class="zp-mono-box zp-hidden">経路情報: 待機中</div>
          <button id="zp-connect-btn" type="button" class="zp-filled-btn full" disabled>接続する</button>
          <details>
            <summary>PCと端末をペアリング</summary>
            <p class="zp-body">コードを作成し、PCのFlickMemo設定に貼り付けてください。</p>
            <button id="zp-pairing-code-btn" type="button" class="zp-tonal-btn">ペアリングコードを表示</button>
            <label for="zp-pairing-code">ペアリングコード</label>
            <input id="zp-pairing-code" class="zp-input" type="text" readonly>
            <p id="zp-pairing-status" class="zp-body" role="status"></p>
          </details>
          <div style="display:flex;justify-content:center;">
            <button id="zp-setup-tools-btn" type="button" class="zp-text-btn">詳細・ログ</button>
          </div>
        </section>

        <section id="zp-pin-card" class="zp-card zp-hidden">
          <div class="zp-hero-icon lock" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <h2 class="zp-headline">パスワード入力</h2>
          <p id="zp-pin-msg" class="zp-body">自宅 PC の待機開始時に決めたパスワードを入力すると、画面と操作のロックが解除されます。</p>
          <form id="zp-pin-form" style="display:flex;flex-direction:column;gap:10px;">
            <input id="zp-pin-input" class="zp-input zp-pin-input" type="password" inputmode="text" autocomplete="off" placeholder="パスワード" required />
            <button type="submit" class="zp-filled-btn full">解除して操作</button>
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

      <div id="zp-conn-banner" class="zp-conn-banner zp-hidden">通信が不安定です（再応答待機中...）</div>

      <nav id="zp-hud-pill" class="zp-hud-pill" aria-label="Zeypier 操作バー">
        <button id="zp-rtt-btn" type="button" class="zp-hud-chip">
          <span class="zp-dot-live"></span>
          <span id="zp-rtt-text">-- ms</span>
        </button>
        <button id="zp-mon-btn" type="button" class="zp-hud-btn zp-hidden">画面 1</button>
        <button id="zp-pointer-btn" type="button" class="zp-hud-btn">
          <span id="zp-pointer-label">トラックパッド</span>
        </button>
        <button id="zp-drag-btn" type="button" class="zp-hud-btn">ドラッグ</button>
        <button id="zp-gamepad-btn" type="button" class="zp-hud-btn">ゲーム</button>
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

      <!-- Optional Virtual Touch Gamepad Layer -->
      <div id="zp-gamepad-layer" class="zp-gamepad-layer zp-hidden" aria-label="ゲームパッド">
        <div class="zp-gp-cluster">
          <div class="zp-gp-row">
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Escape" data-key="Escape">Esc</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyE" data-key="e">E</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="ShiftLeft" data-key="Shift">Shift</button>
          </div>
          <div class="zp-gp-dpad">
            <div></div>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyW" data-key="w">W</button>
            <div></div>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyA" data-key="a">A</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyS" data-key="s">S</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyD" data-key="d">D</button>
          </div>
        </div>
        <div class="zp-gp-cluster">
          <div class="zp-gp-row zp-gp-shortcuts" data-games="genshin wuwa" hidden>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Digit1" data-key="1" aria-label="キャラ1">1</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Digit2" data-key="2" aria-label="キャラ2">2</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Digit3" data-key="3" aria-label="キャラ3">3</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Digit4" data-key="4" aria-label="キャラ4" data-games="genshin" hidden>4</button>
          </div>
          <div class="zp-gp-row zp-gp-shortcuts" data-games="genshin wuwa" hidden>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyF" data-key="f" aria-label="調べる・拾う (F)">F</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyQ" data-key="q">Q</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="KeyR" data-key="r" aria-label="共鳴解放 (R)" data-games="wuwa" hidden>R</button>
          </div>
          <div class="zp-gp-row zp-gp-shortcuts" data-games="minecraft">
            <button type="button" class="zp-gp-btn" id="zp-gp-slot-prev">◀</button>
            <button type="button" class="zp-gp-btn" id="zp-gp-slot-next">▶</button>
          </div>
          <div class="zp-gp-actions">
            <button type="button" class="zp-gp-btn primary zp-gp-mouse" data-button="left">左 (攻撃)</button>
            <button type="button" class="zp-gp-btn zp-gp-mouse" data-button="right">使う</button>
            <button type="button" class="zp-gp-btn zp-gp-key" data-code="Space" data-key=" " style="grid-column:span 2;">ジャンプ (Space)</button>
          </div>
        </div>
      </div>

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
          <button type="button" class="zp-key zp-qk" data-code="KeyD" data-key="d" data-meta="1">Win+D</button>
          <button type="button" class="zp-key zp-qk" data-code="Escape" data-key="Escape" data-ctrl="1" data-shift="1">タスク管理</button>
          <button type="button" class="zp-key zp-qk" data-code="F4" data-key="F4" data-alt="1">Alt+F4</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowLeft" data-key="ArrowLeft">←</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowUp" data-key="ArrowUp">↑</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowDown" data-key="ArrowDown">↓</button>
          <button type="button" class="zp-key zp-qk" data-code="ArrowRight" data-key="ArrowRight">→</button>
          <button type="button" class="zp-key" id="zp-rclick-btn">右クリック</button>
          <button type="button" class="zp-key" id="zp-mclick-btn">中クリック</button>
        </div>
        <form id="zp-ime-form" class="zp-ime-row">
          <input id="zp-ime-input" class="zp-input zp-ime-field" type="text" placeholder="文字・日本語を入力して送信..." autocomplete="off" />
          <button type="submit" class="zp-filled-btn zp-compact">送信</button>
          <button id="zp-kb-close-btn" type="button" class="zp-tonal-btn zp-compact">閉じる</button>
        </form>
      </div>

      <!-- Clear Disconnection Overlay -->
      <div id="zp-disconnect-overlay" class="zp-disconnect-overlay zp-hidden">
        <div class="zp-card">
          <div class="zp-hero-icon danger" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="1" y1="1" x2="23" y2="23"></line>
              <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"></path>
              <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"></path>
              <path d="M10.71 5.05A16 16 0 0 1 22.58 9"></path>
              <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"></path>
              <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
              <circle cx="12" cy="20" r="1"></circle>
            </svg>
          </div>
          <h2 class="zp-headline">接続が切断されました</h2>
          <p id="zp-disconnect-reason" class="zp-body">自宅PCとの通信が途切れました。</p>
          <div class="zp-disconnect-actions">
            <button id="zp-reconnect-btn" type="button" class="zp-filled-btn">再接続する</button>
            <button id="zp-back-setup-btn" type="button" class="zp-tonal-btn">接続画面へ戻る</button>
          </div>
        </div>
      </div>
    </section>

    <aside id="zp-sheet" class="zp-sheet zp-hidden" aria-label="Zeypier 設定と診断">
      <div class="zp-sheet-card">
        <div class="zp-sheet-handle" aria-hidden="true"></div>
        <div class="zp-sheet-head">
          <h2>設定・診断</h2>
          <button id="zp-sheet-close-btn" type="button" class="zp-text-btn zp-compact">閉じる</button>
        </div>

        <div id="zp-mon-section" class="zp-sheet-section zp-hidden">
          <div class="zp-sheet-label">表示画面 <button id="zp-mon-refresh" type="button" class="zp-text-btn zp-compact">再検出</button></div>
          <div class="zp-sheet-desc">2台以上のモニターをつないでいるとき、操作したい画面を切り替えます。</div>
          <div id="zp-mon-list" class="zp-row-switches"></div>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">端末UI</div>
          <div class="zp-sheet-desc">使っている端末の種類に合わせて操作ボタンやタッチ動作を合わせます。</div>
          <div id="zp-dev-seg" class="zp-seg-group">
            <button type="button" class="zp-seg-btn" data-mode="auto">自動</button>
            <button type="button" class="zp-seg-btn" data-mode="ios">iPhone</button>
            <button type="button" class="zp-seg-btn" data-mode="ipad">iPad</button>
            <button type="button" class="zp-seg-btn" data-mode="desktop">PC</button>
          </div>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">画質</div>
          <div class="zp-sheet-desc">配信の画質を調整します。仮想画面の解像度と Hz は PC 側で設定できます。</div>
          <div id="zp-q-seg" class="zp-seg-group q5">
            <button type="button" class="zp-seg-btn" data-q="0">標準60</button>
            <button type="button" class="zp-seg-btn" data-q="1">ゲーム60</button>
            <button type="button" class="zp-seg-btn" data-q="2">1080p120</button>
            <button type="button" class="zp-seg-btn" data-q="3">原寸60</button>
            <button type="button" class="zp-seg-btn" data-q="4">軽量60</button>
          </div>
          <details class="zp-quality-details">
            <summary>カスタム画質</summary>
            <form id="zp-custom-quality" class="zp-quality-form">
              <label>最大幅（px、0 は原寸）<input name="width" type="number" min="0" max="3840" value="1920" required></label>
              <label>フレームレート（fps）<input name="fps" type="number" min="1" max="120" value="60" required></label>
              <label>ビットレート（Mbps）<input name="bitrate" type="number" min="1" max="25" value="8" required></label>
              <button type="submit" class="zp-text-btn">配信に適用</button>
            </form>
            <div id="zp-custom-quality-status" class="zp-sheet-desc" role="status"></div>
          </details>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">
            <span>操作感度</span>
            <span id="zp-sens-val">1.6x</span>
          </div>
          <div class="zp-sheet-desc">トラックパッドやゲーム視点操作で指を動かしたときのカーソル移動速度を調整します。</div>
          <div class="zp-range-row">
            <input id="zp-sens-range" class="zp-range" type="range" min="0.5" max="3.5" step="0.1" value="1.6" />
          </div>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">入力補助</div>
          <div class="zp-sheet-desc">外部キーボードの Cmd キー変換や日本語入力、ゲーム向けマウス固定を切り替えます。</div>
          <div class="zp-row-switches">
            <button id="zp-cmd-ctrl-btn" type="button" class="zp-tonal-btn zp-compact">⌘ Cmd → Ctrl: ON</button>
            <button id="zp-hw-ime-btn" type="button" class="zp-tonal-btn zp-compact">外部KB日本語: OFF</button>
            <button id="zp-plock-btn" type="button" class="zp-tonal-btn zp-compact">マウス固定</button>
            <button id="zp-fs-btn" type="button" class="zp-tonal-btn zp-compact">全画面</button>
          </div>
          <label for="zp-game-layout" class="zp-sheet-desc">スマホのゲーム操作</label>
          <select id="zp-game-layout" class="zp-input">
            <option value="minecraft">マイクラ</option>
            <option value="genshin">原神</option>
            <option value="wuwa">鳴潮</option>
          </select>
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">クリップボード</div>
          <div class="zp-sheet-desc">この端末と自宅 PC の間でテキストをコピー・貼り付け連携します。</div>
          <div class="zp-row-switches">
            <button id="zp-clip-push-btn" type="button" class="zp-tonal-btn zp-compact" disabled>端末 → PCへ送る</button>
            <button id="zp-clip-pull-btn" type="button" class="zp-tonal-btn zp-compact" disabled>PC → 端末へ取得</button>
          </div>
          <input id="zp-clip-preview" class="zp-input" type="text" placeholder="取得した文字 / PCへ送る文字" style="padding:8px 10px;font-size:0.84rem;" />
        </div>

        <div class="zp-sheet-section">
          <div class="zp-sheet-label">通信診断</div>
          <div class="zp-sheet-desc">現在の接続経路、応答速度（Ping）、画面再描画、押しっぱなしキー解除を確認・実行します。</div>
          <div id="zp-sheet-net" class="zp-mono-box">経路情報: 未接続</div>
          <div class="zp-row-switches">
            <button id="zp-ping-btn" type="button" class="zp-tonal-btn zp-compact" disabled>応答速度</button>
            <button id="zp-browser-proof-btn" type="button" class="zp-tonal-btn zp-compact zp-hidden">登録端末か確認</button>
            <button type="button" class="zp-tonal-btn zp-compact zp-hidden" data-zp-launch-game="genshin">HoYoPlay を開く</button>
            <button type="button" class="zp-tonal-btn zp-compact zp-hidden" data-zp-launch-game="wuthering">Steam で鳴潮を起動</button>
            <button type="button" class="zp-tonal-btn zp-compact zp-hidden" data-zp-launch-game="minecraft">Minecraft Launcher を開く</button>
            <p id="zp-browser-proof-status" class="zp-body zp-hidden" role="status"></p>
            <button id="zp-kf-btn" type="button" class="zp-tonal-btn zp-compact" disabled>画面更新</button>
            <button id="zp-rel-btn" type="button" class="zp-tonal-btn zp-compact" disabled>キー解除</button>
          </div>
        </div>

        <form id="zp-chat-form" class="zp-ime-row">
          <input id="zp-chat-input" class="zp-input zp-ime-field" type="text" placeholder="PC側ログ端末へメモ送信..." disabled />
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
    connBanner: q('zp-conn-banner'),
    hudPill: q('zp-hud-pill'),
    rttBtn: q('zp-rtt-btn'),
    rttText: q('zp-rtt-text'),
    monBtn: q('zp-mon-btn'),
    pointerBtn: q('zp-pointer-btn'),
    pointerLabel: q('zp-pointer-label'),
    dragBtn: q('zp-drag-btn'),
    gamepadBtn: q('zp-gamepad-btn'),
    gamepadLayer: q('zp-gamepad-layer'),
    gameLayout: q('zp-game-layout'),
    gpSlotPrev: q('zp-gp-slot-prev'),
    gpSlotNext: q('zp-gp-slot-next'),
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
    mclickBtn: q('zp-mclick-btn'),
    imeForm: q('zp-ime-form'),
    imeInput: q('zp-ime-input'),
    kbCloseBtn: q('zp-kb-close-btn'),
    disconnectOverlay: q('zp-disconnect-overlay'),
    disconnectReason: q('zp-disconnect-reason'),
    reconnectBtn: q('zp-reconnect-btn'),
    backSetupBtn: q('zp-back-setup-btn'),
    sheet: q('zp-sheet'),
    sheetCloseBtn: q('zp-sheet-close-btn'),
    monSection: q('zp-mon-section'),
    monRefresh: q('zp-mon-refresh'),
    monList: q('zp-mon-list'),
    devSeg: q('zp-dev-seg'),
    qSeg: q('zp-q-seg'),
    sensRange: q('zp-sens-range'),
    sensVal: q('zp-sens-val'),
    cmdCtrlBtn: q('zp-cmd-ctrl-btn'),
    hwImeBtn: q('zp-hw-ime-btn'),
    plockBtn: q('zp-plock-btn'),
    fsBtn: q('zp-fs-btn'),
    clipPushBtn: q('zp-clip-push-btn'),
    clipPullBtn: q('zp-clip-pull-btn'),
    clipPreview: q('zp-clip-preview'),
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

  let latestHostData = null;
  let hostOnline = false;
  let pc = null;
  let controlDc = null;
  let inputDc = null;
  let sessionRef = null;
  let unsubs = [];
  let unlocked = false;
  let browserProofUntil = 0;
  let pendingBrowserGame = '';
  let intentionalClose = false;
  let pingTimer = null;
  let healthTimer = null;
  let connectTimer = null;
  let connectionGeneration = 0;
  let clipboardPullUntil = 0;
  let lastPongAt = 0;
  let lastFramesDecoded = -1;
  let stallStrikes = 0;
  let waitingForDisplay = false;
  let framesOnChange = false;
  let capturePipeline = '';
  let lastRecoveryAt = 0;
  let qualityIndex = 0;
  let monitors = [];
  let activeMonitorIndex = 0;

  let devicePreference = localStorage.getItem(DEVICE_MODE_KEY) || 'auto';
  let pointerPreference = localStorage.getItem(POINTER_MODE_KEY) || '';
  let cmdToCtrl = localStorage.getItem(CMD_TO_CTRL_KEY) !== 'false';
  let trackpadSens = Math.min(3.5, Math.max(0.5, Number(localStorage.getItem(TRACKPAD_SENS_KEY)) || 1.6));
  let dragLocked = false;
  let gamepadMode = false;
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

  function renderMonitorControls() {
    if (!Array.isArray(monitors) || monitors.length <= 1) {
      dom.monBtn.classList.add('zp-hidden');
      dom.monSection.classList.add('zp-hidden');
      return;
    }
    dom.monBtn.classList.remove('zp-hidden');
    dom.monBtn.textContent = `画面 ${activeMonitorIndex + 1}/${monitors.length}`;
    dom.monSection.classList.remove('zp-hidden');
    dom.monList.innerHTML = '';
    monitors.forEach((m, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `zp-tonal-btn zp-compact${i === activeMonitorIndex ? ' active' : ''}`;
      btn.textContent = m.name || `画面 ${i + 1}`;
      btn.onclick = () => {
        sendControl({ type: 'switch_monitor', monitorIndex: i });
        refocusStage(btn);
      };
      dom.monList.appendChild(btn);
    });
  }

  function updateUIState() {
    dom.devSeg.querySelectorAll('.zp-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === devicePreference));
    dom.qSeg.querySelectorAll('.zp-seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.q) === qualityIndex));
    const pMode = getPointerMode();
    dom.pointerLabel.textContent = pMode === 'trackpad' ? 'トラックパッド' : '直接タッチ';
    dom.pointerBtn.classList.toggle('active', pMode === 'trackpad');
    dom.gamepadBtn.classList.toggle('active', gamepadMode);
    dom.gamepadLayer.classList.toggle('zp-hidden', !gamepadMode || !unlocked);
    dom.sensRange.value = String(trackpadSens);
    dom.sensVal.textContent = `${trackpadSens.toFixed(1)}x`;
    dom.cmdCtrlBtn.textContent = `⌘ Cmd → Ctrl: ${cmdToCtrl ? 'ON' : 'OFF'}`;
    dom.cmdCtrlBtn.classList.toggle('active', cmdToCtrl);
    dom.hwImeBtn.textContent = `外部KB日本語: ${hwImeActive ? 'ON' : 'OFF'}`;
    dom.hwImeBtn.classList.toggle('active', hwImeActive);
    dom.fsBtn.classList.toggle('zp-hidden', !document.fullscreenEnabled);
    renderMonitorControls();
  }

  function refocusStage(el) {
    el?.blur?.();
    if (unlocked && dom.disconnectOverlay.classList.contains('zp-hidden')) {
      (hwImeActive ? dom.hwCatcher : dom.videoStage).focus({ preventScroll: true });
    }
  }

  function sendControl(payload) {
    if (!controlDc || controlDc.readyState !== 'open') return false;
    try {
      controlDc.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function sendUnreliable(payload) {
    const raw = JSON.stringify(payload);
    if (inputDc && inputDc.readyState === 'open') inputDc.send(raw);
    else if (controlDc && controlDc.readyState === 'open') controlDc.send(raw);
  }

  function sendUnreliableInput(payload) {
    if (unlocked && !waitingForDisplay) sendUnreliable(payload);
  }

  function sendReliableInput(payload) {
    if (unlocked && (!waitingForDisplay || payload.action === 'up' || payload.type === 'release_all')) sendControl(payload);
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

  function evaluateHostStatus() {
    const data = latestHostData;
    const updatedAt = Number(data?.updatedAt || 0);
    const fresh = Boolean(data && data.online === true && updatedAt > 0 && (Date.now() - updatedAt) < HOST_FRESHNESS_MS);
    hostOnline = fresh;
    if (hostOnline) {
      dom.hostPill.textContent = 'PCオンライン';
      dom.hostPill.className = 'zp-pill-badge ok';
      dom.hostDot.classList.add('online');
      const versionHint = Number(data.protocolVersion) >= 2 ? '' : '（旧版のPCホスト）';
      dom.hostStatusText.textContent = `「${data.hostName || 'HomePC'}」が接続待機中です${versionHint}`;
      if (!sessionRef) dom.connectBtn.disabled = false;
    } else {
      dom.hostPill.textContent = 'PCオフライン';
      dom.hostPill.className = 'zp-pill-badge warn';
      dom.hostDot.classList.remove('online');
      dom.hostStatusText.textContent = data?.online === false
        ? '自宅PCの Zeypier ホストは停止しています'
        : '自宅PCの Zeypier ホストが起動するのを待っています...';
      if (!sessionRef) dom.connectBtn.disabled = true;
    }
  }

  // Host presence listener + 3s expiry ticker on isolated zeypierRooms/<uid>/host
  const hostUnsub = onValue(ref(db, `${rtdbPrefix}/${user.uid}/host`), (snap) => {
    latestHostData = snap.val();
    evaluateHostStatus();
  }, (err) => {
    dom.hostPill.textContent = '読取エラー';
    dom.hostStatusText.textContent = `RTDB エラー: ${err.message}`;
  });
  const presenceTicker = setInterval(evaluateHostStatus, 3000);

  function showDisconnectState(reasonText) {
    if (destroyed) return;
    const msg = reasonText || '自宅PCとの接続が切断されました。';
    dom.connBanner.classList.add('zp-hidden');
    dom.remoteVideo.classList.add('stale');
    dom.disconnectReason.textContent = msg;
    dom.disconnectOverlay.classList.remove('zp-hidden');
    cleanupConn({ returnToSetup: false });
  }

  function startWatchdogs() {
    stopWatchdogs();
    lastPongAt = Date.now();
    lastFramesDecoded = -1;
    stallStrikes = 0;
    dom.connBanner.classList.add('zp-hidden');
    dom.remoteVideo.classList.remove('stale');
    dom.disconnectOverlay.classList.add('zp-hidden');

    sendUnreliable({ type: 'ping', ts: Date.now() });
    pingTimer = setInterval(() => {
      sendUnreliable({ type: 'ping', ts: Date.now() });
    }, 2000);

    // Dual watchdog: (1) disconnect/hang detector via pong RTT, (2) decoder stall recovery via framesDecoded
    healthTimer = setInterval(async () => {
      if (!pc || !unlocked) return;
      const now = Date.now();
      const pongAge = now - lastPongAt;
      const iceState = pc.iceConnectionState;
      const connState = pc.connectionState;

      if (connState === 'failed' || connState === 'closed' || iceState === 'failed' || iceState === 'closed') {
        showDisconnectState('WebRTC の通信経路が終了しました。');
        return;
      }

      const unstable = connState === 'disconnected' || iceState === 'disconnected' || pongAge > 4500;
      dom.connBanner.classList.toggle('zp-hidden', !unstable);
      if (unstable) {
        dom.connBanner.textContent = `通信が不安定です（無応答 ${Math.round(pongAge / 1000)}秒）`;
      }
      if (pongAge > 10000) {
        showDisconnectState('PC側からの応答が10秒以上途絶えたため切断しました。');
        return;
      }
      if (waitingForDisplay || (framesOnChange && dom.remoteVideo.videoWidth > 0)) return;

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
    }, 1500);
  }

  function stopWatchdogs() {
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (healthTimer) { clearInterval(healthTimer); healthTimer = null; }
  }

  async function updateStats() {
    if (!pc) return;
    const peer = pc;
    try {
      const stats = await peer.getStats();
      if (pc !== peer) return;
      let pair = null;
      let receiveFps = null;
      const cands = new Map();
      stats.forEach((r) => {
        if (r.type === 'inbound-rtp' && r.kind === 'video' && Number.isFinite(r.framesPerSecond)) receiveFps = r.framesPerSecond;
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
        const vw = dom.remoteVideo.videoWidth;
        const vh = dom.remoteVideo.videoHeight;
        const res = vw && vh ? ` | ${vw}x${vh}` : '';
        const fps = receiveFps === null ? '' : ` | 受信 ${Math.round(receiveFps)} fps`;
        const pipeline = capturePipeline ? ` | ${capturePipeline}` : '';
        const text = `${isV6 ? 'IPv6' : 'IPv4'} ${proto} | Local(${loc?.candidateType || '?'}) ${lip}:${loc?.port || '?'} <-> Remote(${rem?.candidateType || '?'}) ${rip}:${rem?.port || '?'}${res}${fps}${pipeline}`;
        dom.netInfo.textContent = text;
        dom.sheetNet.textContent = text;
      }
    } catch {}
  }

  function cleanupConn({ returnToSetup = true } = {}) {
    browserProofUntil = 0;
    pendingBrowserGame = '';
    root.querySelectorAll('[data-zp-launch-game]').forEach(button => button.classList.add('zp-hidden'));
    q('zp-browser-proof-btn').classList.add('zp-hidden');
    q('zp-browser-proof-status').classList.add('zp-hidden');
    connectionGeneration++;
    clipboardPullUntil = 0;
    stopWatchdogs();
    unsubs.forEach((fn) => { try { fn(); } catch {} });
    unsubs = [];
    if (document.pointerLockElement === dom.videoStage) document.exitPointerLock?.();
    if (inputDc) { try { inputDc.close(); } catch {} inputDc = null; }
    if (controlDc) { try { controlDc.close(); } catch {} controlDc = null; }
    if (pc) { try { pc.close(); } catch {} pc = null; }
    if (sessionRef) { remove(sessionRef).catch(() => {}); sessionRef = null; }

    unlocked = false;
    waitingForDisplay = false;
    framesOnChange = false;
    capturePipeline = '';
    dragLocked = false;
    gamepadMode = false;
    zoomScale = 1; panX = 0; panY = 0;
    applyVideoTransform();
    dom.dragBtn.classList.remove('active');
    dom.gamepadBtn.classList.remove('active');
    dom.gamepadLayer.classList.add('zp-hidden');
    dom.connBanner.classList.add('zp-hidden');
    dom.kbDock.classList.add('zp-hidden');
    dom.kbBtn.classList.remove('active');
    dom.hudPill.classList.remove('zp-hidden');
    dom.expandBtn.classList.add('zp-hidden');
    dom.pingBtn.disabled = true;
    dom.kfBtn.disabled = true;
    dom.relBtn.disabled = true;
    dom.clipPushBtn.disabled = true;
    dom.clipPullBtn.disabled = true;
    dom.chatInput.disabled = true;
    dom.chatSend.disabled = true;
    dom.rttText.textContent = '-- ms';

    if (returnToSetup) {
      dom.disconnectOverlay.classList.add('zp-hidden');
      dom.remoteVideo.classList.remove('stale');
      dom.remoteVideo.srcObject = null;
      dom.videoPlaceholder.classList.remove('zp-hidden');
      dom.videoPlaceholder.textContent = '映像ストリームを準備中...';
      dom.viewport.classList.add('zp-hidden');
      dom.setup.classList.remove('zp-hidden');
      dom.connectCard.classList.remove('zp-hidden');
      dom.pinCard.classList.add('zp-hidden');
      dom.connectBtn.textContent = '接続する';
      evaluateHostStatus();
    }
  }

  function startConnect() {
    if (pc || sessionRef) {
      cleanupConn({ returnToSetup: false });
    }
    const generation = ++connectionGeneration;
    const isCurrent = () => !destroyed && generation === connectionGeneration;
    return connectPeer(isCurrent).catch(err => {
      if (isCurrent()) throw err;
    });
  }

  async function connectPeer(isCurrent) {
    intentionalClose = false;
    unlocked = false;
    dom.disconnectOverlay.classList.add('zp-hidden');
    dom.remoteVideo.classList.remove('stale');
    dom.connectBtn.disabled = true;
    dom.connectBtn.textContent = '接続中...';
    dom.netInfo.classList.remove('zp-hidden');
    dom.netInfo.textContent = '経路情報: 接続経路を探しています...';
    dom.chatLog.innerHTML = '';

    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = setTimeout(() => {
      if (isCurrent() && (!controlDc || controlDc.readyState !== 'open')) {
        appendLog('System', '接続タイムアウト（18秒）のため中断しました。');
        cleanupConn({ returnToSetup: true });
        dom.netInfo.classList.remove('zp-hidden');
        dom.netInfo.textContent = 'タイムアウト: PC側の待機状態や制限Wi-Fiを確認し、再試行してください。';
      }
    }, 18_000);

    const sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const peerPath = `${rtdbPrefix}/${user.uid}/sessions/${sessionId}`;
    sessionRef = ref(db, peerPath);
    await onDisconnect(sessionRef).remove();
    if (!isCurrent()) return;

    const peer = new RTCPeerConnection({ iceServers: buildIceServers(turnConfig) });
    pc = peer;
    peer.addTransceiver('video', { direction: 'recvonly' });

    let pendingVideo;
    const showVideo = event => {
      tuneReceiver(event.receiver);
      const [stream] = event.streams;
      dom.remoteVideo.srcObject = stream || new MediaStream([event.track]);
      dom.remoteVideo.play().catch(() => {});
      appendLog('System', '低遅延 H.264 映像トラックを受信しました。');
    };
    peer.ontrack = (event) => {
      if (!isCurrent() || event.track.kind !== 'video') return;
      if (unlocked) showVideo(event);
      else pendingVideo = event;
    };

    const bindDc = (ch, isCtrl) => {
      if (isCtrl) {
        ch.onopen = () => {
          if (!isCurrent()) return;
          if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
          dom.connectCard.classList.add('zp-hidden');
          dom.pinInput.value = '';
          dom.pinInput.inputMode = 'text';
          dom.pinCard.classList.remove('zp-hidden');
          dom.pinMsg.textContent = 'PC側の待機開始時に設定したパスワードを入力してください。';
          dom.pinMsg.style.color = '';
          appendLog('System', '制御チャネルが開通しました（パスワード入力待ち）。');
        };
        ch.onclose = () => {
          if (!isCurrent()) return;
          appendLog('System', '制御チャネルが閉じられました。');
          if (!intentionalClose && unlocked) {
            showDisconnectState('PC側の待機ホストが終了したか、通信が切断されました。');
          } else {
            cleanupConn({ returnToSetup: true });
          }
        };
      } else {
        ch.onopen = () => { if (isCurrent()) appendLog('System', '超低遅延入力/Pingチャネルが開通しました。'); };
      }

      ch.onmessage = (ev) => {
        if (!isCurrent()) return;
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        switch (msg.type) {
          case 'auth_prompt':
            if (isCtrl && !unlocked) {
              dom.pinInput.inputMode = msg.pinMode === 'numeric' ? 'numeric' : 'text';
            }
            break;
          case 'auth_result':
            if (!isCtrl) break;
            if (msg.ok) {
              unlocked = true;
              q('zp-browser-proof-btn').classList.toggle('zp-hidden', msg.browserProofSupported !== true);
              const games = Array.isArray(msg.allowedGames) ? msg.allowedGames : [];
              root.querySelectorAll('[data-zp-launch-game]').forEach(button => {
                button.classList.toggle('zp-hidden', !games.includes(button.dataset.zpLaunchGame));
              });
              if (pendingVideo) {
                showVideo(pendingVideo);
                pendingVideo = null;
              }
              monitors = Array.isArray(msg.monitors) ? msg.monitors : [];
              activeMonitorIndex = Number(msg.monitorIndex) || 0;
              dom.setup.classList.add('zp-hidden');
              dom.pinCard.classList.add('zp-hidden');
              dom.viewport.classList.remove('zp-hidden');
              dom.chatInput.disabled = false;
              dom.chatSend.disabled = false;
              dom.kfBtn.disabled = false;
              dom.relBtn.disabled = false;
              dom.clipPushBtn.disabled = false;
              dom.clipPullBtn.disabled = false;
              dom.pingBtn.disabled = false;
              updateUIState();
              startWatchdogs();
              updateStats();
              dom.videoStage.focus({ preventScroll: true });
              appendLog('System', `PIN認証成功（エンコーダ: ${msg.encoder || 'auto'} / 画面数: ${monitors.length || 1}）`);
              setTimeout(() => {
                if (isCurrent() && unlocked && dom.remoteVideo.videoWidth === 0) sendControl({ type: 'request_keyframe' });
              }, 1600);
            } else {
              dom.pinMsg.textContent = msg.message || 'PINコードが正しくありません。';
              dom.pinMsg.style.color = 'var(--m3-danger, #f28b82)';
            }
            break;
          case 'monitor_changed':
          case 'monitors':
            monitors = Array.isArray(msg.monitors) ? msg.monitors : monitors;
            activeMonitorIndex = Number(msg.monitorIndex) || 0;
            updateUIState();
            appendLog('System', `操作モニターを「${monitors[activeMonitorIndex]?.name || `画面 ${activeMonitorIndex + 1}`}」へ設定しました。`);
            break;
          case 'clipboard_data':
            if (!isCtrl || !unlocked || Date.now() >= clipboardPullUntil) break;
            clipboardPullUntil = 0;
            dom.clipPreview.value = msg.text || '';
            navigator.clipboard?.writeText?.(msg.text || '').catch(() => {});
            appendLog('Clipboard', 'PCクリップボードを取得しました。');
            break;
          case 'clipboard_ack':
            appendLog('Clipboard', 'PCクリップボードへ送信しました。');
            break;
          case 'chat':
            appendLog('PC', msg.text || '');
            break;
          case 'browser_proof_challenge':
            if (isCtrl && unlocked && (msg.game || '') === pendingBrowserGame && Date.now() < browserProofUntil) {
              const deadline = browserProofUntil;
              const game = pendingBrowserGame;
              import('./adminPairing.js').then(({ signBrowserProof }) => signBrowserProof(msg.browserNonce, game)).then(browserProof => {
                if (isCurrent() && unlocked && browserProofUntil === deadline && Date.now() < deadline) {
                  sendControl({ type: 'browser_proof_reply', browserNonce: msg.browserNonce, browserProof, game });
                }
              }).catch(() => {
                if (isCurrent() && browserProofUntil === deadline) {
                  browserProofUntil = 0;
                  q('zp-browser-proof-status').textContent = 'このブラウザーの鍵を使えませんでした。';
                }
              });
            }
            break;
          case 'browser_proof_result':
            if (isCtrl && unlocked && (msg.game || '') === pendingBrowserGame && Date.now() < browserProofUntil) {
              browserProofUntil = 0;
              q('zp-browser-proof-status').textContent = pendingBrowserGame
                ? (msg.ok ? 'PC にランチャーの起動を要求しました。' : msg.message || 'PC がゲームの起動を許可しませんでした。')
                : (msg.ok ? 'PC に登録済みのブラウザーです。' : 'PC でこのブラウザーの登録を確認できませんでした。');
            }
            break;
          case 'pong':
            framesOnChange = msg.framesOnChange === true;
            capturePipeline = msg.captureSource && msg.encoder ? `${msg.captureSource} / ${msg.encoder}` : '';
            if (!dom.sheet.classList.contains('zp-hidden')) updateStats();
            if (msg.displayState === 'waiting' || msg.displayState === 'protected') {
              if (!waitingForDisplay) releaseGameKeys();
              waitingForDisplay = true;
              dom.videoPlaceholder.textContent = msg.displayState === 'protected'
                ? 'Windows の保護された画面を表示中です。PC 側で管理者確認またはロック解除を行ってください。'
                : '有効なディスプレイを待機中です。PC のモニターまたは仮想ディスプレイを有効にしてください。';
              dom.videoPlaceholder.classList.remove('zp-hidden');
            } else if (waitingForDisplay && msg.displayState === 'active') {
              waitingForDisplay = false;
              sendControl({ type: 'refresh_monitors' });
              dom.videoPlaceholder.classList.toggle('zp-hidden', dom.remoteVideo.videoWidth > 0);
              dom.videoPlaceholder.textContent = '映像ストリームを準備中...';
            }
            lastPongAt = Date.now();
            if (typeof msg.ts === 'number') {
              const rtt = Math.max(0, Date.now() - msg.ts);
              dom.rttText.textContent = `${rtt} ms`;
              dom.miniRtt.textContent = `${rtt}ms`;
              dom.rttBtn.classList.toggle('warn', rtt >= 80);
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
    peer.onicecandidate = (ev) => {
      if (!isCurrent() || !ev.candidate) return;
      const c = ev.candidate.toJSON();
      if (!offerWritten) { candQueue.push(c); return; }
      set(push(ref(db, `${peerPath}/clientCandidates`)), c).catch(() => {});
    };

    peer.onconnectionstatechange = () => {
      if (!isCurrent()) return;
      const st = peer.connectionState;
      if (st === 'connected') {
        dom.pingBtn.disabled = false;
        dom.connBanner.classList.add('zp-hidden');
        updateStats();
      } else if (st === 'disconnected') {
        dom.connBanner.classList.remove('zp-hidden');
        dom.connBanner.textContent = '通信が一時停止しました（復帰待機中...）';
      } else if (st === 'failed' || st === 'closed') {
        appendLog('System', `WebRTC 状態: ${st}`);
        if (!intentionalClose && unlocked) {
          showDisconnectState('P2P 通信が切断されました（経路喪失）。');
        } else {
          cleanupConn({ returnToSetup: true });
        }
      }
    };

    const offer = await peer.createOffer();
    if (!isCurrent()) return;
    await peer.setLocalDescription(offer);
    if (!isCurrent()) return;

    // Subscribe answer & remote ICE candidates before uploading offer so fast responses never race,
    // while buffering ICE until setRemoteDescription(answer) finishes.
    let remoteDescSet = false;
    const pendingRemoteCands = [];
    const flushRemoteCand = async (cand) => {
      if (!cand || !isCurrent()) return;
      try { await peer.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
    };

    unsubs.push(onValue(ref(db, `${peerPath}/answer`), async (snap) => {
      const val = snap.val();
      if (!isCurrent() || !val?.sdp || remoteDescSet) return;
      try {
        await peer.setRemoteDescription(new RTCSessionDescription({ type: val.type || 'answer', sdp: val.sdp }));
      } catch {
        return;
      }
      if (!isCurrent()) return;
      remoteDescSet = true;
      for (const c of pendingRemoteCands) await flushRemoteCand(c);
      pendingRemoteCands.length = 0;
    }));
    unsubs.push(onChildAdded(ref(db, `${peerPath}/hostCandidates`), async (snap) => {
      const cand = snap.val();
      if (!isCurrent() || !cand) return;
      if (!remoteDescSet) {
        pendingRemoteCands.push(cand);
        return;
      }
      await flushRemoteCand(cand);
    }));

    await set(ref(db, `${peerPath}/offer`), {
      type: offer.type,
      sdp: offer.sdp,
      createdAt: Date.now()
    });
    if (!isCurrent()) return;
    offerWritten = true;
    if (candQueue.length > 0) {
      await Promise.all(candQueue.map((c) => set(push(ref(db, `${peerPath}/clientCandidates`)), c)));
    }
    candQueue.length = 0;
  }

  listen(dom.remoteVideo, 'loadedmetadata', () => {
    if (pc) pc.getReceivers().forEach(tuneReceiver);
    updateStats();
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
        if (!gMoved && !suppressTap && touches.size === 1 && !gamepadMode) {
          if (pMode === 'trackpad') sendReliableInput({ type: 'mouse', button: 'right', action: 'click' });
          else {
            const { x, y } = clientToNorm(gStartX, gStartY);
            sendReliableInput({ type: 'mouse', button: 'right', action: 'click', x, y });
          }
          gMoved = true; suppressTap = true;
        }
      }, 450);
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
        sendUnreliableInput({ type: 'move_rel', dx: e.movementX * (trackpadSens / 1.6), dy: e.movementY * (trackpadSens / 1.6) });
        return;
      }
      const now = performance.now();
      if (now - lastMoveSent < 5) return;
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
      if (Math.hypot(e.clientX - gStartX, e.clientY - gStartY) > TAP_SLOP_PX) {
        if (!gMoved && pMode === 'direct' && !gamepadMode) {
          const { x, y } = clientToNorm(gStartX, gStartY);
          sendReliableInput({ type: 'mouse', button: 'left', action: 'down', x, y });
          touchLeftDown = true;
        }
        gMoved = true;
        clearTimeout(lpTimer);
      }
      if (gamepadMode || pMode === 'trackpad') {
        const sp = Math.hypot(dx, dy);
        const accel = sp > 14 ? 1.55 : sp > 5 ? 1.15 : 0.82;
        const scale = trackpadSens * accel;
        sendUnreliableInput({ type: 'move_rel', dx: dx * scale, dy: dy * scale });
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

    if (count === 3) {
      dom.kbDock.classList.toggle('zp-hidden');
      dom.kbBtn.classList.toggle('active', !dom.kbDock.classList.contains('zp-hidden'));
      return;
    }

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
        if (gamepadMode || pMode === 'trackpad') sendReliableInput({ type: 'mouse', button: 'left', action });
        else {
          const { x, y } = clientToNorm(gStartX, gStartY);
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

  // Touch Virtual Gamepad Bindings (Hold-safe with pointercancel cleanup)
  root.querySelectorAll('.zp-gp-key').forEach((btn) => {
    const code = btn.dataset.code;
    const key = btn.dataset.key;
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('pressed');
      sendReliableInput({ type: 'key', action: 'down', code, key });
    };
    const up = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!btn.classList.contains('pressed')) return;
      btn.classList.remove('pressed');
      sendReliableInput({ type: 'key', action: 'up', code, key });
    };
    listen(btn, 'pointerdown', down);
    listen(btn, 'pointerup', up);
    listen(btn, 'pointercancel', up);
  });

  root.querySelectorAll('.zp-gp-mouse').forEach((btn) => {
    const button = btn.dataset.button || 'left';
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('pressed');
      sendReliableInput({ type: 'mouse', button, action: 'down' });
    };
    const up = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!btn.classList.contains('pressed')) return;
      btn.classList.remove('pressed');
      sendReliableInput({ type: 'mouse', button, action: 'up' });
    };
    listen(btn, 'pointerdown', down);
    listen(btn, 'pointerup', up);
    listen(btn, 'pointercancel', up);
  });

  listen(dom.gpSlotPrev, 'click', (e) => { e.stopPropagation(); sendReliableInput({ type: 'wheel', dy: 120 }); });
  listen(dom.gpSlotNext, 'click', (e) => { e.stopPropagation(); sendReliableInput({ type: 'wheel', dy: -120 }); });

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
    if (!unlocked || !dom.sheet.classList.contains('zp-hidden') || !dom.disconnectOverlay.classList.contains('zp-hidden')) return false;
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

  listen(window, 'blur', () => { if (unlocked) sendReliableInput({ type: 'release_all' }); });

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
  listen(dom.exitBtn, 'click', () => { intentionalClose = true; destroy(); });
  listen(dom.connectBtn, 'click', () => startConnect().catch((err) => { appendLog('System', `接続エラー: ${err.message}`); cleanupConn({ returnToSetup: true }); }));
  listen(q('zp-pairing-code-btn'), 'click', async (event) => {
    const button = event.currentTarget;
    const status = q('zp-pairing-status');
    button.disabled = true;
    try {
      const { getAdminPairingCode } = await import('./adminPairing.js');
      const { code, fingerprint } = await getAdminPairingCode();
      q('zp-pairing-code').value = code;
      status.textContent = `照合コード ${fingerprint.slice(0, 16)}`;
    } catch {
      status.textContent = 'このブラウザーで端末の鍵を保存できませんでした。';
    } finally {
      button.disabled = false;
    }
  });
  listen(dom.cancelPinBtn, 'click', () => { intentionalClose = true; cleanupConn({ returnToSetup: true }); });
  listen(dom.disconnectBtn, 'click', () => { intentionalClose = true; cleanupConn({ returnToSetup: true }); });
  listen(dom.reconnectBtn, 'click', () => {
    startConnect().catch((err) => {
      dom.disconnectReason.textContent = `再接続に失敗しました: ${err.message}`;
    });
  });
  listen(dom.backSetupBtn, 'click', () => { intentionalClose = true; cleanupConn({ returnToSetup: true }); });

  listen(dom.pinForm, 'submit', (e) => {
    e.preventDefault();
    const pin = dom.pinInput.value;
    if (!pin) return;
    sendControl({ type: 'auth', pin });
    dom.pinInput.value = '';
  });

  listen(dom.monBtn, 'click', (e) => {
    if (monitors.length > 1) {
      const next = (activeMonitorIndex + 1) % monitors.length;
      sendControl({ type: 'switch_monitor', monitorIndex: next });
    }
    refocusStage(e.currentTarget);
  });
  listen(dom.monRefresh, 'click', () => sendControl({ type: 'refresh_monitors' }));
  listen(dom.remoteVideo, 'loadeddata', () => {
    if (!waitingForDisplay) dom.videoPlaceholder.classList.add('zp-hidden');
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

  listen(dom.gamepadBtn, 'click', (e) => {
    gamepadMode = !gamepadMode;
    if (!gamepadMode) releaseGameKeys();
    updateUIState();
    refocusStage(e.currentTarget);
  });

  function releaseGameKeys() {
    sendReliableInput({ type: 'release_all' });
    dom.gamepadLayer.querySelectorAll('.pressed').forEach(btn => btn.classList.remove('pressed'));
  }

  listen(dom.gameLayout, 'change', () => {
    releaseGameKeys();
    const layout = dom.gameLayout.value;
    dom.gamepadLayer.querySelectorAll('[data-games]').forEach(el => {
      el.hidden = !el.dataset.games.split(' ').includes(layout);
    });
    dom.gamepadLayer.querySelector('[data-button="right"]').textContent = layout === 'minecraft' ? '使う' : '回避';
    const qKey = dom.gamepadLayer.querySelector('[data-code="KeyQ"]');
    qKey.setAttribute('aria-label', layout === 'genshin' ? '元素爆発 (Q)' : '音骸スキル (Q)');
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
  listen(dom.mclickBtn, 'click', (e) => {
    sendReliableInput({ type: 'mouse', button: 'middle', action: 'click' });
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
        alt: btn.dataset.alt === '1',
        shift: btn.dataset.shift === '1',
        meta: btn.dataset.meta === '1'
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
    dom.sheet.querySelector('#zp-custom-quality-status').textContent = '';
    qualityIndex = Number(b.dataset.q) || 0;
    const preset = QUALITY_PRESETS[qualityIndex] || QUALITY_PRESETS[0];
    updateUIState();
    sendControl({
      type: 'stream_config',
      maxWidth: preset.maxWidth,
      fps: preset.fps,
      bitrateMbps: preset.bitrateMbps,
      monitorIndex: activeMonitorIndex
    });
    refocusStage(b);
  });

  listen(dom.sheet.querySelector('#zp-custom-quality'), 'submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = dom.sheet.querySelector('#zp-custom-quality-status');
    const settings = new FormData(form);
    const sent = sendControl({
      type: 'stream_config',
      maxWidth: Number(settings.get('width')),
      fps: Number(settings.get('fps')),
      bitrateMbps: Number(settings.get('bitrate')),
      monitorIndex: activeMonitorIndex
    });
    if (sent === false) {
      status.textContent = 'PC に接続してから適用してください。';
      return;
    }
    qualityIndex = -1;
    updateUIState();
    status.textContent = '設定を PC に送信しました。';
  });
  listen(dom.sensRange, 'input', (e) => {
    trackpadSens = Math.min(3.5, Math.max(0.5, Number(e.target.value) || 1.6));
    localStorage.setItem(TRACKPAD_SENS_KEY, String(trackpadSens));
    dom.sensVal.textContent = `${trackpadSens.toFixed(1)}x`;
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

  listen(dom.clipPushBtn, 'click', async () => {
    if (!unlocked) return;
    let txt = dom.clipPreview.value;
    if (!txt) {
      try { txt = await navigator.clipboard.readText(); } catch {}
    }
    if (!txt) {
      appendLog('Clipboard', '送信するテキストが空です。入力欄に貼り付けてください。');
      return;
    }
    sendControl({ type: 'clipboard_set', text: txt });
  });
  listen(dom.clipPullBtn, 'click', () => {
    if (unlocked) {
      clipboardPullUntil = Date.now() + 5000;
      sendControl({ type: 'clipboard_get' });
    }
  });

  listen(dom.pingBtn, 'click', () => sendUnreliable({ type: 'ping', ts: Date.now() }));
  function requestBrowserProof(game = '') {
    if (!unlocked || Date.now() < browserProofUntil) return;
    const status = q('zp-browser-proof-status');
    status.classList.remove('zp-hidden');
    status.textContent = game ? 'PC にゲームの起動を確認しています。' : 'PC に登録を確認しています。';
    const deadline = Date.now() + 15000;
    browserProofUntil = deadline;
    pendingBrowserGame = game;
    sendControl({ type: 'browser_proof_begin', game });
    setTimeout(() => {
      if (browserProofUntil !== deadline) return;
      browserProofUntil = 0;
      status.textContent = '確認がタイムアウトしました。';
    }, 15000);
  }
  listen(q('zp-browser-proof-btn'), 'click', () => requestBrowserProof());
  root.querySelectorAll('[data-zp-launch-game]').forEach(button => {
    listen(button, 'click', () => requestBrowserProof(button.dataset.zpLaunchGame));
  });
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
    intentionalClose = true;
    clearInterval(presenceTicker);
    cleanupConn({ returnToSetup: true });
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
