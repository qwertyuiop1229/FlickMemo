import{t as e}from"./preload-helper-BLdHbfdN.js";import{_ as t,c as n,f as r,h as i,l as a,m as o,u as s}from"./index.esm-92nQbeP6.js";var c=`zeypier_device_mode`,l=`zeypier_pointer_mode`,u=`zeypier_cmd_to_ctrl`,d=`zeypier_trackpad_sens`,ee=`zeypier_turn_config`,te=28e3,f=13,p=[{urls:`stun:stun.l.google.com:19302`},{urls:`stun:stun1.l.google.com:19302`},{urls:`stun:stun2.l.google.com:19302`},{urls:`stun:stun.cloudflare.com:3478`}],m=[{label:`標準60`,maxWidth:1920,fps:60,bitrateMbps:8},{label:`ゲーム60`,maxWidth:1920,fps:60,bitrateMbps:16},{label:`1080p120`,maxWidth:1920,fps:120,bitrateMbps:20},{label:`原寸60`,maxWidth:0,fps:60,bitrateMbps:20},{label:`軽量60`,maxWidth:1280,fps:60,bitrateMbps:4}];function ne(){try{let e=localStorage.getItem(ee);if(!e)return null;let t=JSON.parse(e);if(t&&t.url&&String(t.url).trim())return{url:String(t.url).trim(),username:String(t.username||``).trim(),credential:String(t.credential||``)}}catch{}return null}function re(e){let t=[...p],n=e||ne();if(n&&n.url){let e={urls:n.url};n.username&&(e.username=n.username),n.credential&&(e.credential=n.credential),t.push(e)}return t}function ie(){let e=document.createElement(`div`);return e.id=`zeypier-overlay-root`,e.innerHTML=`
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
  `,e}var h=null;function ae({auth:ee,db:p,rtdbPrefix:ne=`zeypierRooms`,turnConfig:ae=null,onClose:g=null}={}){let _=ee?.currentUser;if(!_)throw Error(`Zeypier を開くには Google ログインが必要です。`);h&&=(h.destroy(),null);let v=ie();document.body.appendChild(v);let y=e=>v.querySelector(`#${e}`),b={setup:y(`zp-setup`),accountSub:y(`zp-account-sub`),hostPill:y(`zp-host-pill`),exitBtn:y(`zp-exit-btn`),connectCard:y(`zp-connect-card`),hostDot:y(`zp-host-dot`),hostStatusText:y(`zp-host-status-text`),netInfo:y(`zp-net-info`),connectBtn:y(`zp-connect-btn`),setupToolsBtn:y(`zp-setup-tools-btn`),pinCard:y(`zp-pin-card`),pinMsg:y(`zp-pin-msg`),pinForm:y(`zp-pin-form`),pinInput:y(`zp-pin-input`),cancelPinBtn:y(`zp-cancel-pin-btn`),viewport:y(`zp-viewport`),videoStage:y(`zp-video-stage`),remoteVideo:y(`zp-remote-video`),videoPlaceholder:y(`zp-video-placeholder`),hwCatcher:y(`zp-hw-catcher`),connBanner:y(`zp-conn-banner`),hudPill:y(`zp-hud-pill`),rttBtn:y(`zp-rtt-btn`),rttText:y(`zp-rtt-text`),monBtn:y(`zp-mon-btn`),pointerBtn:y(`zp-pointer-btn`),pointerLabel:y(`zp-pointer-label`),dragBtn:y(`zp-drag-btn`),gamepadBtn:y(`zp-gamepad-btn`),gamepadLayer:y(`zp-gamepad-layer`),gameLayout:y(`zp-game-layout`),gpSlotPrev:y(`zp-gp-slot-prev`),gpSlotNext:y(`zp-gp-slot-next`),kbBtn:y(`zp-kb-btn`),zoomResetBtn:y(`zp-zoom-reset-btn`),zoomLabel:y(`zp-zoom-label`),toolsBtn:y(`zp-tools-btn`),disconnectBtn:y(`zp-disconnect-btn`),collapseBtn:y(`zp-collapse-btn`),expandBtn:y(`zp-expand-btn`),miniRtt:y(`zp-mini-rtt`),kbDock:y(`zp-kb-dock`),rclickBtn:y(`zp-rclick-btn`),mclickBtn:y(`zp-mclick-btn`),imeForm:y(`zp-ime-form`),imeInput:y(`zp-ime-input`),kbCloseBtn:y(`zp-kb-close-btn`),disconnectOverlay:y(`zp-disconnect-overlay`),disconnectReason:y(`zp-disconnect-reason`),reconnectBtn:y(`zp-reconnect-btn`),backSetupBtn:y(`zp-back-setup-btn`),sheet:y(`zp-sheet`),sheetCloseBtn:y(`zp-sheet-close-btn`),monSection:y(`zp-mon-section`),monRefresh:y(`zp-mon-refresh`),monList:y(`zp-mon-list`),devSeg:y(`zp-dev-seg`),qSeg:y(`zp-q-seg`),sensRange:y(`zp-sens-range`),sensVal:y(`zp-sens-val`),cmdCtrlBtn:y(`zp-cmd-ctrl-btn`),hwImeBtn:y(`zp-hw-ime-btn`),plockBtn:y(`zp-plock-btn`),fsBtn:y(`zp-fs-btn`),clipPushBtn:y(`zp-clip-push-btn`),clipPullBtn:y(`zp-clip-pull-btn`),clipPreview:y(`zp-clip-preview`),sheetNet:y(`zp-sheet-net`),pingBtn:y(`zp-ping-btn`),kfBtn:y(`zp-kf-btn`),relBtn:y(`zp-rel-btn`),chatForm:y(`zp-chat-form`),chatInput:y(`zp-chat-input`),chatSend:y(`zp-chat-send`),chatLog:y(`zp-chat-log`)};b.accountSub.textContent=_.email||_.uid;let oe=null,se=!1,x=null,S=null,C=null,w=null,ce=[],T=!1,E=0,D=``,O=!1,le=null,ue=null,k=null,de=0,fe=0,pe=0,me=-1,A=0,j=!1,he=!1,ge=``,_e=0,ve=0,M=[],N=0,ye=localStorage.getItem(c)||`auto`,be=localStorage.getItem(l)||``,P=localStorage.getItem(u)!==`false`,F=Math.min(3.5,Math.max(.5,Number(localStorage.getItem(d))||1.6)),xe=!1,I=!1,L=!1,R=1,z=0,B=0,Se=!1,Ce=[],V=(e,t,n,r)=>{e.addEventListener(t,n,r),Ce.push(()=>e.removeEventListener(t,n,r))};function H(e,t){let n=document.createElement(`div`);n.className=`zp-log-item`;let r=new Date().toLocaleTimeString(`ja-JP`,{hour12:!1}),i=document.createElement(`span`);i.className=`zp-log-time`,i.textContent=`[${r}]`,n.append(i,document.createTextNode(`${e}: ${t}`)),b.chatLog.appendChild(n),b.chatLog.scrollTop=b.chatLog.scrollHeight}function we(){if(ye!==`auto`)return ye;let e=navigator.userAgent||``;return/iPad/i.test(e)||navigator.platform===`MacIntel`&&navigator.maxTouchPoints>1?`ipad`:/iPhone|iPod|Android.*Mobile/i.test(e)||navigator.maxTouchPoints>0&&window.innerWidth<680?`ios`:`desktop`}function Te(){return be===`trackpad`||be===`direct`?be:we()===`desktop`?`direct`:`trackpad`}function Ee(){!Array.isArray(M)||M.length<=1?(b.monBtn.classList.add(`zp-hidden`),b.monSection.classList.add(`zp-hidden`)):(b.monBtn.classList.remove(`zp-hidden`),b.monBtn.textContent=`画面 ${N+1}/${M.length}`,b.monSection.classList.remove(`zp-hidden`),b.monList.innerHTML=``,M.forEach((e,t)=>{let n=document.createElement(`button`);n.type=`button`,n.className=`zp-tonal-btn zp-compact${t===N?` active`:``}`,n.textContent=e.name||`画面 ${t+1}`,n.onclick=()=>{G({type:`switch_monitor`,monitorIndex:t}),W(n)},b.monList.appendChild(n)}))}function U(){b.devSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,e.dataset.mode===ye)),b.qSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,Number(e.dataset.q)===ve));let e=Te();b.pointerLabel.textContent=e===`trackpad`?`トラックパッド`:`直接タッチ`,b.pointerBtn.classList.toggle(`active`,e===`trackpad`),b.gamepadBtn.classList.toggle(`active`,I),b.gamepadLayer.classList.toggle(`zp-hidden`,!I||!T),b.sensRange.value=String(F),b.sensVal.textContent=`${F.toFixed(1)}x`,b.cmdCtrlBtn.textContent=`⌘ Cmd → Ctrl: ${P?`ON`:`OFF`}`,b.cmdCtrlBtn.classList.toggle(`active`,P),b.hwImeBtn.textContent=`外部KB日本語: ${L?`ON`:`OFF`}`,b.hwImeBtn.classList.toggle(`active`,L),b.fsBtn.classList.toggle(`zp-hidden`,!document.fullscreenEnabled),Ee()}function W(e){e?.blur?.(),T&&b.disconnectOverlay.classList.contains(`zp-hidden`)&&(L?b.hwCatcher:b.videoStage).focus({preventScroll:!0})}function G(e){if(!S||S.readyState!==`open`)return!1;try{return S.send(JSON.stringify(e)),!0}catch{return!1}}function De(e){let t=JSON.stringify(e);C&&C.readyState===`open`?C.send(t):S&&S.readyState===`open`&&S.send(t)}function Oe(e){T&&!j&&De(e)}function K(e){T&&(!j||e.action===`up`||e.type===`release_all`)&&G(e)}function ke(){if(R<=1.01)R=1,z=0,B=0,b.remoteVideo.style.transform=``,b.zoomResetBtn.classList.add(`zp-hidden`);else{let e=b.videoStage.clientWidth*(R-1)/2,t=b.videoStage.clientHeight*(R-1)/2;z=Math.min(e,Math.max(-e,z)),B=Math.min(t,Math.max(-t,B)),b.remoteVideo.style.transform=`translate3d(${z}px, ${B}px, 0) scale(${R})`,b.zoomLabel.textContent=`${R.toFixed(1)}x`,b.zoomResetBtn.classList.remove(`zp-hidden`)}}function Ae(e){e&&(`playoutDelayHint`in e&&(e.playoutDelayHint=0),`jitterBufferTarget`in e&&(e.jitterBufferTarget=0))}function je(){let e=oe,t=Number(e?.updatedAt||0);if(se=!!(e&&e.online===!0&&t>0&&Date.now()-t<te),se){b.hostPill.textContent=`PCオンライン`,b.hostPill.className=`zp-pill-badge ok`,b.hostDot.classList.add(`online`);let t=Number(e.protocolVersion)>=2?``:`（旧版のPCホスト）`;b.hostStatusText.textContent=`「${e.hostName||`HomePC`}」が接続待機中です${t}`,w||(b.connectBtn.disabled=!1)}else b.hostPill.textContent=`PCオフライン`,b.hostPill.className=`zp-pill-badge warn`,b.hostDot.classList.remove(`online`),b.hostStatusText.textContent=e?.online===!1?`自宅PCの Zeypier ホストは停止しています`:`自宅PCの Zeypier ホストが起動するのを待っています...`,w||(b.connectBtn.disabled=!0)}let Me=s(o(p,`${ne}/${_.uid}/host`),e=>{oe=e.val(),je()},e=>{b.hostPill.textContent=`読取エラー`,b.hostStatusText.textContent=`RTDB エラー: ${e.message}`}),Ne=setInterval(je,3e3);function Pe(e){if(Se)return;let t=e||`自宅PCとの接続が切断されました。`;b.connBanner.classList.add(`zp-hidden`),b.remoteVideo.classList.add(`stale`),b.disconnectReason.textContent=t,b.disconnectOverlay.classList.remove(`zp-hidden`),q({returnToSetup:!1})}function Fe(){Ie(),pe=Date.now(),me=-1,A=0,b.connBanner.classList.add(`zp-hidden`),b.remoteVideo.classList.remove(`stale`),b.disconnectOverlay.classList.add(`zp-hidden`),De({type:`ping`,ts:Date.now()}),le=setInterval(()=>{De({type:`ping`,ts:Date.now()})},2e3),ue=setInterval(async()=>{if(!x||!T)return;let e=Date.now(),t=e-pe,n=x.iceConnectionState,r=x.connectionState;if(r===`failed`||r===`closed`||n===`failed`||n===`closed`){Pe(`WebRTC の通信経路が終了しました。`);return}let i=r===`disconnected`||n===`disconnected`||t>4500;if(b.connBanner.classList.toggle(`zp-hidden`,!i),i&&(b.connBanner.textContent=`通信が不安定です（無応答 ${Math.round(t/1e3)}秒）`),t>1e4)Pe(`PC側からの応答が10秒以上途絶えたため切断しました。`);else if(!(j||he&&b.remoteVideo.videoWidth>0))try{b.remoteVideo.paused&&b.remoteVideo.srcObject&&b.remoteVideo.play().catch(()=>{});let t=await x.getStats(),n=-1;t.forEach(e=>{e.type===`inbound-rtp`&&e.kind===`video`&&typeof e.framesDecoded==`number`&&(n=e.framesDecoded)}),n>=0&&(n===me?(A++,A>=2&&e-_e>4e3&&(_e=e,A>=4?(H(`System`,`映像停止を検知したためストリーム再同期を要求しました。`),G({type:`restart_stream`}),A=0):G({type:`request_keyframe`}))):(me=n,A=0))}catch{}},1500)}function Ie(){k&&=(clearTimeout(k),null),le&&=(clearInterval(le),null),ue&&=(clearInterval(ue),null)}async function Le(){if(!x)return;let e=x;try{let t=await e.getStats();if(x!==e)return;let n=null,r=null,i=new Map;if(t.forEach(e=>{e.type===`inbound-rtp`&&e.kind===`video`&&Number.isFinite(e.framesPerSecond)&&(r=e.framesPerSecond),(e.type===`local-candidate`||e.type===`remote-candidate`)&&i.set(e.id,e),e.type===`candidate-pair`&&(e.selected||e.nominated)&&e.state===`succeeded`&&(n=e)}),n){let e=i.get(n.localCandidateId),t=i.get(n.remoteCandidateId),a=e?.address||e?.ip||`?`,o=t?.address||t?.ip||`?`,s=a.includes(`:`)||o.includes(`:`),c=(e?.protocol||`udp`).toUpperCase(),l=b.remoteVideo.videoWidth,u=b.remoteVideo.videoHeight,d=l&&u?` | ${l}x${u}`:``,ee=r===null?``:` | 受信 ${Math.round(r)} fps`,te=ge?` | ${ge}`:``,f=`${s?`IPv6`:`IPv4`} ${c} | Local(${e?.candidateType||`?`}) ${a}:${e?.port||`?`} <-> Remote(${t?.candidateType||`?`}) ${o}:${t?.port||`?`}${d}${ee}${te}`;b.netInfo.textContent=f,b.sheetNet.textContent=f}}catch{}}function q({returnToSetup:e=!0}={}){if(E=0,D=``,v.querySelectorAll(`[data-zp-launch-game]`).forEach(e=>e.classList.add(`zp-hidden`)),y(`zp-browser-proof-btn`).classList.add(`zp-hidden`),y(`zp-browser-proof-status`).classList.add(`zp-hidden`),de++,fe=0,Ie(),ce.forEach(e=>{try{e()}catch{}}),ce=[],document.pointerLockElement===b.videoStage&&document.exitPointerLock?.(),C){try{C.close()}catch{}C=null}if(S){try{S.close()}catch{}S=null}if(x){try{x.close()}catch{}x=null}w&&=(i(w).catch(()=>{}),null),T=!1,j=!1,he=!1,ge=``,xe=!1,I=!1,R=1,z=0,B=0,ke(),b.dragBtn.classList.remove(`active`),b.gamepadBtn.classList.remove(`active`),b.gamepadLayer.classList.add(`zp-hidden`),b.connBanner.classList.add(`zp-hidden`),b.kbDock.classList.add(`zp-hidden`),b.kbBtn.classList.remove(`active`),b.hudPill.classList.remove(`zp-hidden`),b.expandBtn.classList.add(`zp-hidden`),b.pingBtn.disabled=!0,b.kfBtn.disabled=!0,b.relBtn.disabled=!0,b.clipPushBtn.disabled=!0,b.clipPullBtn.disabled=!0,b.chatInput.disabled=!0,b.chatSend.disabled=!0,b.rttText.textContent=`-- ms`,e&&(b.disconnectOverlay.classList.add(`zp-hidden`),b.remoteVideo.classList.remove(`stale`),b.remoteVideo.srcObject=null,b.videoPlaceholder.classList.remove(`zp-hidden`),b.videoPlaceholder.textContent=`映像ストリームを準備中...`,b.viewport.classList.add(`zp-hidden`),b.setup.classList.remove(`zp-hidden`),b.connectCard.classList.remove(`zp-hidden`),b.pinCard.classList.add(`zp-hidden`),b.connectBtn.textContent=`接続する`,je())}function Re(){(x||w)&&q({returnToSetup:!1});let e=++de,t=()=>!Se&&e===de;return ze(t).catch(e=>{if(t())throw e})}async function ze(i){O=!1,T=!1,b.disconnectOverlay.classList.add(`zp-hidden`),b.remoteVideo.classList.remove(`stale`),b.connectBtn.disabled=!0,b.connectBtn.textContent=`接続中...`,b.netInfo.classList.remove(`zp-hidden`),b.netInfo.textContent=`経路情報: 接続経路を探しています...`,b.chatLog.innerHTML=``,k&&clearTimeout(k),k=setTimeout(()=>{i()&&(!S||S.readyState!==`open`)&&(H(`System`,`接続タイムアウト（18秒）のため中断しました。`),q({returnToSetup:!0}),b.netInfo.classList.remove(`zp-hidden`),b.netInfo.textContent=`タイムアウト: PC側の待機状態や制限Wi-Fiを確認し、再試行してください。`)},18e3);let c=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`,l=`${ne}/${_.uid}/sessions/${c}`;if(w=o(p,l),await a(w).remove(),!i())return;let u=new RTCPeerConnection({iceServers:re(ae)});x=u,u.addTransceiver(`video`,{direction:`recvonly`});let d,ee=e=>{Ae(e.receiver);let[t]=e.streams;b.remoteVideo.srcObject=t||new MediaStream([e.track]),b.remoteVideo.play().catch(()=>{}),H(`System`,`低遅延 H.264 映像トラックを受信しました。`)};u.ontrack=e=>{i()&&e.track.kind===`video`&&(T?ee(e):d=e)};let te=(t,n)=>{n?(t.onopen=()=>{i()&&(k&&=(clearTimeout(k),null),b.connectCard.classList.add(`zp-hidden`),b.pinInput.value=``,b.pinInput.inputMode=`text`,b.pinCard.classList.remove(`zp-hidden`),b.pinMsg.textContent=`PC側の待機開始時に設定したパスワードを入力してください。`,b.pinMsg.style.color=``,H(`System`,`制御チャネルが開通しました（パスワード入力待ち）。`))},t.onclose=()=>{i()&&(H(`System`,`制御チャネルが閉じられました。`),!O&&T?Pe(`PC側の待機ホストが終了したか、通信が切断されました。`):q({returnToSetup:!0}))}):t.onopen=()=>{i()&&H(`System`,`超低遅延入力/Pingチャネルが開通しました。`)},t.onmessage=t=>{if(!i())return;let r;try{r=JSON.parse(t.data)}catch{return}switch(r.type){case`auth_prompt`:n&&!T&&(b.pinInput.inputMode=r.pinMode===`numeric`?`numeric`:`text`);break;case`auth_result`:if(!n)break;if(r.ok){T=!0,y(`zp-browser-proof-btn`).classList.toggle(`zp-hidden`,r.browserProofSupported!==!0);let e=Array.isArray(r.allowedGames)?r.allowedGames:[];v.querySelectorAll(`[data-zp-launch-game]`).forEach(t=>{t.classList.toggle(`zp-hidden`,!e.includes(t.dataset.zpLaunchGame))}),d&&=(ee(d),null),M=Array.isArray(r.monitors)?r.monitors:[],N=Number(r.monitorIndex)||0,b.setup.classList.add(`zp-hidden`),b.pinCard.classList.add(`zp-hidden`),b.viewport.classList.remove(`zp-hidden`),b.chatInput.disabled=!1,b.chatSend.disabled=!1,b.kfBtn.disabled=!1,b.relBtn.disabled=!1,b.clipPushBtn.disabled=!1,b.clipPullBtn.disabled=!1,b.pingBtn.disabled=!1,U(),Fe(),Le(),b.videoStage.focus({preventScroll:!0}),H(`System`,`PIN認証成功（エンコーダ: ${r.encoder||`auto`} / 画面数: ${M.length||1}）`),setTimeout(()=>{i()&&T&&b.remoteVideo.videoWidth===0&&G({type:`request_keyframe`})},1600)}else b.pinMsg.textContent=r.message||`PINコードが正しくありません。`,b.pinMsg.style.color=`var(--m3-danger, #f28b82)`;break;case`monitor_changed`:case`monitors`:M=Array.isArray(r.monitors)?r.monitors:M,N=Number(r.monitorIndex)||0,U(),H(`System`,`操作モニターを「${M[N]?.name||`画面 ${N+1}`}」へ設定しました。`);break;case`clipboard_data`:if(!n||!T||Date.now()>=fe)break;fe=0,b.clipPreview.value=r.text||``,navigator.clipboard?.writeText?.(r.text||``).catch(()=>{}),H(`Clipboard`,`PCクリップボードを取得しました。`);break;case`clipboard_ack`:H(`Clipboard`,`PCクリップボードへ送信しました。`);break;case`chat`:H(`PC`,r.text||``);break;case`browser_proof_challenge`:if(n&&T&&(r.game||``)===D&&Date.now()<E){let t=E,n=D;e(async()=>{let{signBrowserProof:e}=await import(`./adminPairing-BzBgK4cv.js`);return{signBrowserProof:e}},[]).then(({signBrowserProof:e})=>e(r.browserNonce,n)).then(e=>{i()&&T&&E===t&&Date.now()<t&&G({type:`browser_proof_reply`,browserNonce:r.browserNonce,browserProof:e,game:n})}).catch(()=>{i()&&E===t&&(E=0,y(`zp-browser-proof-status`).textContent=`このブラウザーの鍵を使えませんでした。`)})}break;case`browser_proof_result`:n&&T&&(r.game||``)===D&&Date.now()<E&&(E=0,y(`zp-browser-proof-status`).textContent=D?r.ok?`PC にランチャーの起動を要求しました。`:r.message||`PC がゲームの起動を許可しませんでした。`:r.ok?`PC に登録済みのブラウザーです。`:`PC でこのブラウザーの登録を確認できませんでした。`);break;case`pong`:if(he=r.framesOnChange===!0,ge=r.captureSource&&r.encoder?`${r.captureSource} / ${r.encoder}`:``,b.sheet.classList.contains(`zp-hidden`)||Le(),r.displayState===`waiting`||r.displayState===`protected`?(j||tt(),j=!0,b.videoPlaceholder.textContent=r.displayState===`protected`?`Windows の保護された画面を表示中です。PC 側で管理者確認またはロック解除を行ってください。`:`有効なディスプレイを待機中です。PC のモニターまたは仮想ディスプレイを有効にしてください。`,b.videoPlaceholder.classList.remove(`zp-hidden`)):j&&r.displayState===`active`&&(j=!1,G({type:`refresh_monitors`}),b.videoPlaceholder.classList.toggle(`zp-hidden`,b.remoteVideo.videoWidth>0),b.videoPlaceholder.textContent=`映像ストリームを準備中...`),pe=Date.now(),typeof r.ts==`number`){let e=Math.max(0,Date.now()-r.ts);b.rttText.textContent=`${e} ms`,b.miniRtt.textContent=`${e}ms`,b.rttBtn.classList.toggle(`warn`,e>=80),b.sheet.classList.contains(`zp-hidden`)||H(`Ping`,`往復遅延 (RTT): ${e} ms`)}break;case`error`:H(`PC Error`,r.message||`エラー`)}}};S=x.createDataChannel(`control`,{ordered:!0}),te(S,!0),C=x.createDataChannel(`input`,{ordered:!1,maxRetransmits:0}),te(C,!1);let f=!1,m=[];u.onicecandidate=e=>{if(!i()||!e.candidate)return;let n=e.candidate.toJSON();f?t(r(o(p,`${l}/clientCandidates`)),n).catch(()=>{}):m.push(n)},u.onconnectionstatechange=()=>{if(!i())return;let e=u.connectionState;e===`connected`?(b.pingBtn.disabled=!1,b.connBanner.classList.add(`zp-hidden`),Le()):e===`disconnected`?(b.connBanner.classList.remove(`zp-hidden`),b.connBanner.textContent=`通信が一時停止しました（復帰待機中...）`):(e===`failed`||e===`closed`)&&(H(`System`,`WebRTC 状態: ${e}`),!O&&T?Pe(`P2P 通信が切断されました（経路喪失）。`):q({returnToSetup:!0}))};let ie=await u.createOffer();if(!i()||(await u.setLocalDescription(ie),!i()))return;let h=!1,g=[],oe=async e=>{if(e&&i())try{await u.addIceCandidate(new RTCIceCandidate(e))}catch{}};ce.push(s(o(p,`${l}/answer`),async e=>{let t=e.val();if(i()&&t?.sdp&&!h){try{await u.setRemoteDescription(new RTCSessionDescription({type:t.type||`answer`,sdp:t.sdp}))}catch{return}if(i()){h=!0;for(let e of g)await oe(e);g.length=0}}})),ce.push(n(o(p,`${l}/hostCandidates`),async e=>{let t=e.val();i()&&t&&(h?await oe(t):g.push(t))})),await t(o(p,`${l}/offer`),{type:ie.type,sdp:ie.sdp,createdAt:Date.now()}),i()&&(f=!0,m.length>0&&await Promise.all(m.map(e=>t(r(o(p,`${l}/clientCandidates`)),e))),m.length=0)}V(b.remoteVideo,`loadedmetadata`,()=>{x&&x.getReceivers().forEach(Ae),Le()});function J(e,t){let n=b.videoStage.getBoundingClientRect(),r=b.remoteVideo.videoWidth||n.width,i=b.remoteVideo.videoHeight||n.height,a=Math.min(n.width/r,n.height/i),o=r*a*R,s=i*a*R,c=n.left+n.width/2+z-o/2,l=n.top+n.height/2+B-s/2;return{x:Math.min(1,Math.max(0,(e-c)/o)),y:Math.min(1,Math.max(0,(t-l)/s))}}let Be=e=>e===2?`right`:e===1?`middle`:`left`,Ve=0,Y=new Map,He=null,Ue=0,We=0,Ge=0,X=!1,Ke=!1,Z=!1,qe=0,Je=1,Ye=0,Xe=0,Q=!1,$=!1;V(b.videoStage,`contextmenu`,e=>e.preventDefault()),V(b.videoStage,`pointerdown`,e=>{if(T){if((L?b.hwCatcher:b.videoStage).focus({preventScroll:!0}),e.pointerType===`mouse`){let t=Be(e.button);if(document.pointerLockElement===b.videoStage)K({type:`mouse`,button:t,action:`down`});else{let{x:n,y:r}=J(e.clientX,e.clientY);K({type:`mouse`,button:t,action:`down`,x:n,y:r})}}else if(Y.set(e.pointerId,{x:e.clientX,y:e.clientY}),b.videoStage.setPointerCapture?.(e.pointerId),Y.size===1){We=e.clientX,Ge=e.clientY,X=!1,Ke=!1,Z=!1,$=!1,clearTimeout(He);let t=Te();He=setTimeout(()=>{if(!X&&!Z&&Y.size===1&&!I){if(t===`trackpad`)K({type:`mouse`,button:`right`,action:`click`});else{let{x:e,y:t}=J(We,Ge);K({type:`mouse`,button:`right`,action:`click`,x:e,y:t})}X=!0,Z=!0}},450)}else if(Y.size===2){clearTimeout(He),Z=!0,Q=!1,$=!1,Ke&&=(K({type:`mouse`,button:`left`,action:`up`}),!1);let e=[...Y.values()];qe=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),Je=R,Ye=(e[0].x+e[1].x)/2,Xe=(e[0].y+e[1].y)/2}}}),V(b.videoStage,`pointermove`,e=>{if(!T)return;if(e.pointerType===`mouse`){if(document.pointerLockElement===b.videoStage){Oe({type:`move_rel`,dx:e.movementX*(F/1.6),dy:e.movementY*(F/1.6)});return}let t=performance.now();if(t-Ve<5)return;Ve=t;let{x:n,y:r}=J(e.clientX,e.clientY);Oe({type:`move_abs`,x:n,y:r});return}let t=Y.get(e.pointerId);if(!t)return;let n=e.clientX-t.x,r=e.clientY-t.y;Y.set(e.pointerId,{x:e.clientX,y:e.clientY});let i=Te();if(Y.size===1&&!Z){if(Math.hypot(e.clientX-We,e.clientY-Ge)>f){if(!X&&i===`direct`&&!I){let{x:e,y:t}=J(We,Ge);K({type:`mouse`,button:`left`,action:`down`,x:e,y:t}),Ke=!0}X=!0,clearTimeout(He)}if(I||i===`trackpad`){let e=Math.hypot(n,r),t=F*(e>14?1.55:e>5?1.15:.82);Oe({type:`move_rel`,dx:n*t,dy:r*t})}else if(X){let{x:t,y:n}=J(e.clientX,e.clientY);Oe({type:`move_abs`,x:t,y:n})}}else if(Y.size===2){let e=[...Y.values()],t=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),n=(e[0].x+e[1].x)/2,r=(e[0].y+e[1].y)/2,i=n-Ye,a=r-Xe;Ye=n,Xe=r,!$&&qe>0&&Math.abs(t-qe)>18&&($=!0,Q=!0),$&&qe>0?(R=Math.min(3.5,Math.max(1,t/qe*Je)),z+=i,B+=a,ke()):R>1.05&&(Math.abs(i)>2||Math.abs(a)>2)?(Q=!0,z+=i,B+=a,ke()):Math.abs(a)>2&&(Q=!0,K({type:`wheel`,dy:Math.round(a*3.5)}))}});let Ze=e=>{if(e.pointerType===`mouse`){if(!T)return;let t=Be(e.button);if(document.pointerLockElement===b.videoStage)K({type:`mouse`,button:t,action:`up`});else{let{x:n,y:r}=J(e.clientX,e.clientY);K({type:`mouse`,button:t,action:`up`,x:n,y:r})}return}clearTimeout(He);let t=Y.size;if(Y.delete(e.pointerId),!T)return;let n=Te();if(t===3)b.kbDock.classList.toggle(`zp-hidden`),b.kbBtn.classList.toggle(`active`,!b.kbDock.classList.contains(`zp-hidden`));else if(t===2&&!Q){if(n===`trackpad`)K({type:`mouse`,button:`right`,action:`click`});else{let{x:t,y:n}=J(e.clientX,e.clientY);K({type:`mouse`,button:`right`,action:`click`,x:t,y:n})}Q=!0}else if(t===1){if(Ke){let{x:t,y:n}=J(e.clientX,e.clientY);K({type:`mouse`,button:`left`,action:`up`,x:t,y:n}),Ke=!1}else if(!X&&!Z){let e=Date.now(),t=e-Ue<280?`dblclick`:`click`;if(Ue=e,I||n===`trackpad`)K({type:`mouse`,button:`left`,action:t});else{let{x:e,y:n}=J(We,Ge);K({type:`mouse`,button:`left`,action:t,x:e,y:n})}}Z=!1,$=!1}};V(b.videoStage,`pointerup`,Ze),V(b.videoStage,`pointercancel`,Ze),V(b.videoStage,`wheel`,e=>{if(!T)return;e.preventDefault();let t=e.deltaY>0?-120:e.deltaY<0?120:0,n=e.deltaX>0?120:e.deltaX<0?-120:0;(t!==0||n!==0)&&K({type:`wheel`,dx:n,dy:t})},{passive:!1}),v.querySelectorAll(`.zp-gp-key`).forEach(e=>{let t=e.dataset.code,n=e.dataset.key,r=r=>{r.preventDefault(),r.stopPropagation(),e.setPointerCapture?.(r.pointerId),e.classList.add(`pressed`),K({type:`key`,action:`down`,code:t,key:n})},i=r=>{r.preventDefault(),r.stopPropagation(),e.classList.contains(`pressed`)&&(e.classList.remove(`pressed`),K({type:`key`,action:`up`,code:t,key:n}))};V(e,`pointerdown`,r),V(e,`pointerup`,i),V(e,`pointercancel`,i)}),v.querySelectorAll(`.zp-gp-mouse`).forEach(e=>{let t=e.dataset.button||`left`,n=n=>{n.preventDefault(),n.stopPropagation(),e.setPointerCapture?.(n.pointerId),e.classList.add(`pressed`),K({type:`mouse`,button:t,action:`down`})},r=n=>{n.preventDefault(),n.stopPropagation(),e.classList.contains(`pressed`)&&(e.classList.remove(`pressed`),K({type:`mouse`,button:t,action:`up`}))};V(e,`pointerdown`,n),V(e,`pointerup`,r),V(e,`pointercancel`,r)}),V(b.gpSlotPrev,`click`,e=>{e.stopPropagation(),K({type:`wheel`,dy:120})}),V(b.gpSlotNext,`click`,e=>{e.stopPropagation(),K({type:`wheel`,dy:-120})});function Qe(e,t){let n=e.code||``,r=e.key||``,i=!!e.ctrlKey,a=!!e.metaKey;return P&&(a&&=(i=!0,!1),(r===`Meta`||n===`MetaLeft`||n===`MetaRight`)&&(n=`ControlLeft`,r=`Control`)),{type:`key`,action:t,key:r,code:n,ctrl:i,alt:!!e.altKey,shift:!!e.shiftKey,meta:a}}function $e(e){if(!T||!b.sheet.classList.contains(`zp-hidden`)||!b.disconnectOverlay.classList.contains(`zp-hidden`))return!1;let t=document.activeElement;return!t||t===b.hwCatcher||t.tagName!==`INPUT`&&t.tagName!==`TEXTAREA`}V(window,`keydown`,e=>{$e(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),K(Qe(e,`down`))))}),V(window,`keyup`,e=>{$e(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),K(Qe(e,`up`))))}),V(window,`blur`,()=>{T&&K({type:`release_all`})});let et=!1;V(b.hwCatcher,`compositionstart`,()=>{et=!0}),V(b.hwCatcher,`compositionend`,()=>{et=!1;let e=b.hwCatcher.value;b.hwCatcher.value=``,e&&T&&K({type:`text`,text:e})}),V(b.hwCatcher,`input`,()=>{if(et)return;let e=b.hwCatcher.value;b.hwCatcher.value=``,e&&T&&K({type:`text`,text:e})}),V(b.exitBtn,`click`,()=>{O=!0,it()}),V(b.connectBtn,`click`,()=>Re().catch(e=>{H(`System`,`接続エラー: ${e.message}`),q({returnToSetup:!0})})),V(y(`zp-pairing-code-btn`),`click`,async t=>{let n=t.currentTarget,r=y(`zp-pairing-status`);n.disabled=!0;try{let{getAdminPairingCode:t}=await e(async()=>{let{getAdminPairingCode:e}=await import(`./adminPairing-BzBgK4cv.js`);return{getAdminPairingCode:e}},[]),{code:n,fingerprint:i}=await t();y(`zp-pairing-code`).value=n,r.textContent=`照合コード ${i.slice(0,16)}`}catch{r.textContent=`このブラウザーで端末の鍵を保存できませんでした。`}finally{n.disabled=!1}}),V(b.cancelPinBtn,`click`,()=>{O=!0,q({returnToSetup:!0})}),V(b.disconnectBtn,`click`,()=>{O=!0,q({returnToSetup:!0})}),V(b.reconnectBtn,`click`,()=>{Re().catch(e=>{b.disconnectReason.textContent=`再接続に失敗しました: ${e.message}`})}),V(b.backSetupBtn,`click`,()=>{O=!0,q({returnToSetup:!0})}),V(b.pinForm,`submit`,e=>{e.preventDefault();let t=b.pinInput.value;t&&(G({type:`auth`,pin:t}),b.pinInput.value=``)}),V(b.monBtn,`click`,e=>{M.length>1&&G({type:`switch_monitor`,monitorIndex:(N+1)%M.length}),W(e.currentTarget)}),V(b.monRefresh,`click`,()=>G({type:`refresh_monitors`})),V(b.remoteVideo,`loadeddata`,()=>{j||b.videoPlaceholder.classList.add(`zp-hidden`)}),V(b.pointerBtn,`click`,e=>{be=Te()===`trackpad`?`direct`:`trackpad`,localStorage.setItem(l,be),U(),W(e.currentTarget)}),V(b.dragBtn,`click`,e=>{xe=!xe,b.dragBtn.classList.toggle(`active`,xe),K({type:`mouse`,button:`left`,action:xe?`down`:`up`}),W(e.currentTarget)}),V(b.gamepadBtn,`click`,e=>{I=!I,I||tt(),U(),W(e.currentTarget)});function tt(){K({type:`release_all`}),b.gamepadLayer.querySelectorAll(`.pressed`).forEach(e=>e.classList.remove(`pressed`))}V(b.gameLayout,`change`,()=>{tt();let e=b.gameLayout.value;b.gamepadLayer.querySelectorAll(`[data-games]`).forEach(t=>{t.hidden=!t.dataset.games.split(` `).includes(e)}),b.gamepadLayer.querySelector(`[data-button="right"]`).textContent=e===`minecraft`?`使う`:`回避`,b.gamepadLayer.querySelector(`[data-code="KeyQ"]`).setAttribute(`aria-label`,e===`genshin`?`元素爆発 (Q)`:`音骸スキル (Q)`)}),V(b.kbBtn,`click`,e=>{let t=b.kbDock.classList.toggle(`zp-hidden`)===!1;b.kbBtn.classList.toggle(`active`,t),t?b.imeInput.focus():W(e.currentTarget)}),V(b.kbCloseBtn,`click`,e=>{b.kbDock.classList.add(`zp-hidden`),b.kbBtn.classList.remove(`active`),W(e.currentTarget)}),V(b.rclickBtn,`click`,e=>{K({type:`mouse`,button:`right`,action:`click`}),W(e.currentTarget)}),V(b.mclickBtn,`click`,e=>{K({type:`mouse`,button:`middle`,action:`click`}),W(e.currentTarget)}),v.querySelectorAll(`.zp-qk`).forEach(e=>{V(e,`click`,t=>{K({type:`key`,action:`press`,code:e.dataset.code||``,key:e.dataset.key||``,ctrl:e.dataset.ctrl===`1`,alt:e.dataset.alt===`1`,shift:e.dataset.shift===`1`,meta:e.dataset.meta===`1`}),W(t.currentTarget)})}),V(b.imeForm,`submit`,e=>{e.preventDefault();let t=b.imeInput.value;t&&(K({type:`text`,text:t}),b.imeInput.value=``)}),V(b.zoomResetBtn,`click`,e=>{R=1,z=0,B=0,ke(),W(e.currentTarget)}),V(b.collapseBtn,`click`,e=>{b.hudPill.classList.add(`zp-hidden`),b.expandBtn.classList.remove(`zp-hidden`),W(e.currentTarget)}),V(b.expandBtn,`click`,e=>{b.hudPill.classList.remove(`zp-hidden`),b.expandBtn.classList.add(`zp-hidden`),W(e.currentTarget)});let nt=()=>{U(),b.sheet.classList.remove(`zp-hidden`)};V(b.toolsBtn,`click`,nt),V(b.rttBtn,`click`,nt),V(b.setupToolsBtn,`click`,nt),V(b.sheetCloseBtn,`click`,e=>{b.sheet.classList.add(`zp-hidden`),W(e.currentTarget)}),V(b.sheet,`click`,e=>{e.target===b.sheet&&(b.sheet.classList.add(`zp-hidden`),W(null))}),V(b.devSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);t&&(ye=t.dataset.mode||`auto`,localStorage.setItem(c,ye),U(),W(t))}),V(b.qSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);if(!t)return;b.sheet.querySelector(`#zp-custom-quality-status`).textContent=``,ve=Number(t.dataset.q)||0;let n=m[ve]||m[0];U(),G({type:`stream_config`,maxWidth:n.maxWidth,fps:n.fps,bitrateMbps:n.bitrateMbps,monitorIndex:N}),W(t)}),V(b.sheet.querySelector(`#zp-custom-quality`),`submit`,e=>{e.preventDefault();let t=e.currentTarget,n=b.sheet.querySelector(`#zp-custom-quality-status`),r=new FormData(t);G({type:`stream_config`,maxWidth:Number(r.get(`width`)),fps:Number(r.get(`fps`)),bitrateMbps:Number(r.get(`bitrate`)),monitorIndex:N})===!1?n.textContent=`PC に接続してから適用してください。`:(ve=-1,U(),n.textContent=`設定を PC に送信しました。`)}),V(b.sensRange,`input`,e=>{F=Math.min(3.5,Math.max(.5,Number(e.target.value)||1.6)),localStorage.setItem(d,String(F)),b.sensVal.textContent=`${F.toFixed(1)}x`}),V(b.cmdCtrlBtn,`click`,e=>{P=!P,localStorage.setItem(u,String(P)),U(),W(e.currentTarget)}),V(b.hwImeBtn,`click`,e=>{L=!L,U(),b.sheet.classList.add(`zp-hidden`),W(e.currentTarget)}),V(b.plockBtn,`click`,e=>{b.sheet.classList.add(`zp-hidden`),document.pointerLockElement===b.videoStage?document.exitPointerLock?.():b.videoStage.requestPointerLock?.(),e.currentTarget.blur()}),V(b.fsBtn,`click`,e=>{document.fullscreenElement?document.exitFullscreen?.():v.requestFullscreen?.().catch(()=>{}),W(e.currentTarget)}),V(b.clipPushBtn,`click`,async()=>{if(!T)return;let e=b.clipPreview.value;if(!e)try{e=await navigator.clipboard.readText()}catch{}e?G({type:`clipboard_set`,text:e}):H(`Clipboard`,`送信するテキストが空です。入力欄に貼り付けてください。`)}),V(b.clipPullBtn,`click`,()=>{T&&(fe=Date.now()+5e3,G({type:`clipboard_get`}))}),V(b.pingBtn,`click`,()=>De({type:`ping`,ts:Date.now()}));function rt(e=``){if(!T||Date.now()<E)return;let t=y(`zp-browser-proof-status`);t.classList.remove(`zp-hidden`),t.textContent=e?`PC にゲームの起動を確認しています。`:`PC に登録を確認しています。`;let n=Date.now()+15e3;E=n,D=e,G({type:`browser_proof_begin`,game:e}),setTimeout(()=>{E===n&&(E=0,t.textContent=`確認がタイムアウトしました。`)},15e3)}V(y(`zp-browser-proof-btn`),`click`,()=>rt()),v.querySelectorAll(`[data-zp-launch-game]`).forEach(e=>{V(e,`click`,()=>rt(e.dataset.zpLaunchGame))}),V(b.kfBtn,`click`,()=>G({type:`request_keyframe`})),V(b.relBtn,`click`,()=>K({type:`release_all`})),V(b.chatForm,`submit`,e=>{if(e.preventDefault(),!T)return;let t=b.chatInput.value.trim();t&&(G({type:`chat`,text:t}),H(`You`,t),b.chatInput.value=``)});function it(){if(!Se){Se=!0,O=!0,clearInterval(Ne),q({returnToSetup:!0});try{Me()}catch{}Ce.forEach(e=>{try{e()}catch{}}),v.remove(),h===at&&(h=null),typeof g==`function`&&g()}}let at={destroy:it};return h=at,U(),at}export{ae as openZeypier};