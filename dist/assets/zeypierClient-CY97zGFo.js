import{_ as e,c as t,f as n,h as r,l as i,m as a,u as ee}from"./index.esm-92nQbeP6.js";var o=`zeypier_device_mode`,s=`zeypier_pointer_mode`,c=`zeypier_cmd_to_ctrl`,l=`zeypier_trackpad_sens`,u=`zeypier_turn_config`,te=28e3,ne=13,d=[{urls:`stun:stun.l.google.com:19302`},{urls:`stun:stun1.l.google.com:19302`},{urls:`stun:stun2.l.google.com:19302`},{urls:`stun:stun.cloudflare.com:3478`}],f=[{label:`標準60`,maxWidth:1920,fps:60,bitrateMbps:8},{label:`ゲーム60`,maxWidth:1920,fps:60,bitrateMbps:16},{label:`1080p120`,maxWidth:1920,fps:120,bitrateMbps:20},{label:`原寸60`,maxWidth:0,fps:60,bitrateMbps:20},{label:`軽量60`,maxWidth:1280,fps:60,bitrateMbps:4}];function re(){try{let e=localStorage.getItem(u);if(!e)return null;let t=JSON.parse(e);if(t&&t.url&&String(t.url).trim())return{url:String(t.url).trim(),username:String(t.username||``).trim(),credential:String(t.credential||``)}}catch{}return null}function ie(e){let t=[...d],n=e||re();if(n&&n.url){let e={urls:n.url};n.username&&(e.username=n.username),n.credential&&(e.credential=n.credential),t.push(e)}return t}function ae(){let e=document.createElement(`div`);return e.id=`zeypier-overlay-root`,e.innerHTML=`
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
          <div class="zp-sheet-desc">回線速度やゲーム用途に応じて解像度・フレームレート・ビットレートを切り替えます。</div>
          <div id="zp-q-seg" class="zp-seg-group q5">
            <button type="button" class="zp-seg-btn" data-q="0">標準60</button>
            <button type="button" class="zp-seg-btn" data-q="1">ゲーム60</button>
            <button type="button" class="zp-seg-btn" data-q="2">1080p120</button>
            <button type="button" class="zp-seg-btn" data-q="3">原寸60</button>
            <button type="button" class="zp-seg-btn" data-q="4">軽量60</button>
          </div>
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
  `,e}var p=null;function oe({auth:u,db:d,rtdbPrefix:re=`zeypierRooms`,turnConfig:oe=null,onClose:m=null}={}){let h=u?.currentUser;if(!h)throw Error(`Zeypier を開くには Google ログインが必要です。`);p&&=(p.destroy(),null);let g=ae();document.body.appendChild(g);let _=e=>g.querySelector(`#${e}`),v={setup:_(`zp-setup`),accountSub:_(`zp-account-sub`),hostPill:_(`zp-host-pill`),exitBtn:_(`zp-exit-btn`),connectCard:_(`zp-connect-card`),hostDot:_(`zp-host-dot`),hostStatusText:_(`zp-host-status-text`),netInfo:_(`zp-net-info`),connectBtn:_(`zp-connect-btn`),setupToolsBtn:_(`zp-setup-tools-btn`),pinCard:_(`zp-pin-card`),pinMsg:_(`zp-pin-msg`),pinForm:_(`zp-pin-form`),pinInput:_(`zp-pin-input`),cancelPinBtn:_(`zp-cancel-pin-btn`),viewport:_(`zp-viewport`),videoStage:_(`zp-video-stage`),remoteVideo:_(`zp-remote-video`),videoPlaceholder:_(`zp-video-placeholder`),hwCatcher:_(`zp-hw-catcher`),connBanner:_(`zp-conn-banner`),hudPill:_(`zp-hud-pill`),rttBtn:_(`zp-rtt-btn`),rttText:_(`zp-rtt-text`),monBtn:_(`zp-mon-btn`),pointerBtn:_(`zp-pointer-btn`),pointerLabel:_(`zp-pointer-label`),dragBtn:_(`zp-drag-btn`),gamepadBtn:_(`zp-gamepad-btn`),gamepadLayer:_(`zp-gamepad-layer`),gameLayout:_(`zp-game-layout`),gpSlotPrev:_(`zp-gp-slot-prev`),gpSlotNext:_(`zp-gp-slot-next`),kbBtn:_(`zp-kb-btn`),zoomResetBtn:_(`zp-zoom-reset-btn`),zoomLabel:_(`zp-zoom-label`),toolsBtn:_(`zp-tools-btn`),disconnectBtn:_(`zp-disconnect-btn`),collapseBtn:_(`zp-collapse-btn`),expandBtn:_(`zp-expand-btn`),miniRtt:_(`zp-mini-rtt`),kbDock:_(`zp-kb-dock`),rclickBtn:_(`zp-rclick-btn`),mclickBtn:_(`zp-mclick-btn`),imeForm:_(`zp-ime-form`),imeInput:_(`zp-ime-input`),kbCloseBtn:_(`zp-kb-close-btn`),disconnectOverlay:_(`zp-disconnect-overlay`),disconnectReason:_(`zp-disconnect-reason`),reconnectBtn:_(`zp-reconnect-btn`),backSetupBtn:_(`zp-back-setup-btn`),sheet:_(`zp-sheet`),sheetCloseBtn:_(`zp-sheet-close-btn`),monSection:_(`zp-mon-section`),monRefresh:_(`zp-mon-refresh`),monList:_(`zp-mon-list`),devSeg:_(`zp-dev-seg`),qSeg:_(`zp-q-seg`),sensRange:_(`zp-sens-range`),sensVal:_(`zp-sens-val`),cmdCtrlBtn:_(`zp-cmd-ctrl-btn`),hwImeBtn:_(`zp-hw-ime-btn`),plockBtn:_(`zp-plock-btn`),fsBtn:_(`zp-fs-btn`),clipPushBtn:_(`zp-clip-push-btn`),clipPullBtn:_(`zp-clip-pull-btn`),clipPreview:_(`zp-clip-preview`),sheetNet:_(`zp-sheet-net`),pingBtn:_(`zp-ping-btn`),kfBtn:_(`zp-kf-btn`),relBtn:_(`zp-rel-btn`),chatForm:_(`zp-chat-form`),chatInput:_(`zp-chat-input`),chatSend:_(`zp-chat-send`),chatLog:_(`zp-chat-log`)};v.accountSub.textContent=h.email||h.uid;let se=null,ce=!1,y=null,b=null,x=null,S=null,le=[],C=!1,w=!1,ue=null,de=null,T=null,fe=0,pe=0,me=0,he=-1,E=0,D=!1,ge=!1,_e=0,ve=0,O=[],k=0,A=localStorage.getItem(o)||`auto`,j=localStorage.getItem(s)||``,M=localStorage.getItem(c)!==`false`,N=Math.min(3.5,Math.max(.5,Number(localStorage.getItem(l))||1.6)),P=!1,F=!1,I=!1,L=1,R=0,z=0,ye=!1,be=[],B=(e,t,n,r)=>{e.addEventListener(t,n,r),be.push(()=>e.removeEventListener(t,n,r))};function V(e,t){let n=document.createElement(`div`);n.className=`zp-log-item`;let r=new Date().toLocaleTimeString(`ja-JP`,{hour12:!1}),i=document.createElement(`span`);i.className=`zp-log-time`,i.textContent=`[${r}]`,n.append(i,document.createTextNode(`${e}: ${t}`)),v.chatLog.appendChild(n),v.chatLog.scrollTop=v.chatLog.scrollHeight}function xe(){if(A!==`auto`)return A;let e=navigator.userAgent||``;return/iPad/i.test(e)||navigator.platform===`MacIntel`&&navigator.maxTouchPoints>1?`ipad`:/iPhone|iPod|Android.*Mobile/i.test(e)||navigator.maxTouchPoints>0&&window.innerWidth<680?`ios`:`desktop`}function H(){return j===`trackpad`||j===`direct`?j:xe()===`desktop`?`direct`:`trackpad`}function Se(){!Array.isArray(O)||O.length<=1?(v.monBtn.classList.add(`zp-hidden`),v.monSection.classList.add(`zp-hidden`)):(v.monBtn.classList.remove(`zp-hidden`),v.monBtn.textContent=`画面 ${k+1}/${O.length}`,v.monSection.classList.remove(`zp-hidden`),v.monList.innerHTML=``,O.forEach((e,t)=>{let n=document.createElement(`button`);n.type=`button`,n.className=`zp-tonal-btn zp-compact${t===k?` active`:``}`,n.textContent=e.name||`画面 ${t+1}`,n.onclick=()=>{G({type:`switch_monitor`,monitorIndex:t}),W(n)},v.monList.appendChild(n)}))}function U(){v.devSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,e.dataset.mode===A)),v.qSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,Number(e.dataset.q)===ve));let e=H();v.pointerLabel.textContent=e===`trackpad`?`トラックパッド`:`直接タッチ`,v.pointerBtn.classList.toggle(`active`,e===`trackpad`),v.gamepadBtn.classList.toggle(`active`,F),v.gamepadLayer.classList.toggle(`zp-hidden`,!F||!C),v.sensRange.value=String(N),v.sensVal.textContent=`${N.toFixed(1)}x`,v.cmdCtrlBtn.textContent=`⌘ Cmd → Ctrl: ${M?`ON`:`OFF`}`,v.cmdCtrlBtn.classList.toggle(`active`,M),v.hwImeBtn.textContent=`外部KB日本語: ${I?`ON`:`OFF`}`,v.hwImeBtn.classList.toggle(`active`,I),v.fsBtn.classList.toggle(`zp-hidden`,!document.fullscreenEnabled),Se()}function W(e){e?.blur?.(),C&&v.disconnectOverlay.classList.contains(`zp-hidden`)&&(I?v.hwCatcher:v.videoStage).focus({preventScroll:!0})}function G(e){b&&b.readyState===`open`&&b.send(JSON.stringify(e))}function Ce(e){let t=JSON.stringify(e);x&&x.readyState===`open`?x.send(t):b&&b.readyState===`open`&&b.send(t)}function we(e){C&&Ce(e)}function K(e){C&&G(e)}function Te(){if(L<=1.01)L=1,R=0,z=0,v.remoteVideo.style.transform=``,v.zoomResetBtn.classList.add(`zp-hidden`);else{let e=v.videoStage.clientWidth*(L-1)/2,t=v.videoStage.clientHeight*(L-1)/2;R=Math.min(e,Math.max(-e,R)),z=Math.min(t,Math.max(-t,z)),v.remoteVideo.style.transform=`translate3d(${R}px, ${z}px, 0) scale(${L})`,v.zoomLabel.textContent=`${L.toFixed(1)}x`,v.zoomResetBtn.classList.remove(`zp-hidden`)}}function Ee(e){e&&(`playoutDelayHint`in e&&(e.playoutDelayHint=0),`jitterBufferTarget`in e&&(e.jitterBufferTarget=0))}function De(){let e=se,t=Number(e?.updatedAt||0);if(ce=!!(e&&e.online===!0&&t>0&&Date.now()-t<te),ce){v.hostPill.textContent=`PCオンライン`,v.hostPill.className=`zp-pill-badge ok`,v.hostDot.classList.add(`online`);let t=Number(e.protocolVersion)>=2?``:`（旧版のPCホスト）`;v.hostStatusText.textContent=`「${e.hostName||`HomePC`}」が接続待機中です${t}`,S||(v.connectBtn.disabled=!1)}else v.hostPill.textContent=`PCオフライン`,v.hostPill.className=`zp-pill-badge warn`,v.hostDot.classList.remove(`online`),v.hostStatusText.textContent=e?.online===!1?`自宅PCの Zeypier ホストは停止しています`:`自宅PCの Zeypier ホストが起動するのを待っています...`,S||(v.connectBtn.disabled=!0)}let Oe=ee(a(d,`${re}/${h.uid}/host`),e=>{se=e.val(),De()},e=>{v.hostPill.textContent=`読取エラー`,v.hostStatusText.textContent=`RTDB エラー: ${e.message}`}),ke=setInterval(De,3e3);function Ae(e){if(ye)return;let t=e||`自宅PCとの接続が切断されました。`;v.connBanner.classList.add(`zp-hidden`),v.remoteVideo.classList.add(`stale`),v.disconnectReason.textContent=t,v.disconnectOverlay.classList.remove(`zp-hidden`),q({returnToSetup:!1})}function je(){Me(),me=Date.now(),he=-1,E=0,v.connBanner.classList.add(`zp-hidden`),v.remoteVideo.classList.remove(`stale`),v.disconnectOverlay.classList.add(`zp-hidden`),Ce({type:`ping`,ts:Date.now()}),ue=setInterval(()=>{Ce({type:`ping`,ts:Date.now()})},2e3),de=setInterval(async()=>{if(!y||!C)return;let e=Date.now(),t=e-me,n=y.iceConnectionState,r=y.connectionState;if(r===`failed`||r===`closed`||n===`failed`||n===`closed`){Ae(`WebRTC の通信経路が終了しました。`);return}let i=r===`disconnected`||n===`disconnected`||t>4500;if(v.connBanner.classList.toggle(`zp-hidden`,!i),i&&(v.connBanner.textContent=`通信が不安定です（無応答 ${Math.round(t/1e3)}秒）`),t>1e4)Ae(`PC側からの応答が10秒以上途絶えたため切断しました。`);else if(!(D||ge&&v.remoteVideo.videoWidth>0))try{v.remoteVideo.paused&&v.remoteVideo.srcObject&&v.remoteVideo.play().catch(()=>{});let t=await y.getStats(),n=-1;t.forEach(e=>{e.type===`inbound-rtp`&&e.kind===`video`&&typeof e.framesDecoded==`number`&&(n=e.framesDecoded)}),n>=0&&(n===he?(E++,E>=2&&e-_e>4e3&&(_e=e,E>=4?(V(`System`,`映像停止を検知したためストリーム再同期を要求しました。`),G({type:`restart_stream`}),E=0):G({type:`request_keyframe`}))):(he=n,E=0))}catch{}},1500)}function Me(){T&&=(clearTimeout(T),null),ue&&=(clearInterval(ue),null),de&&=(clearInterval(de),null)}async function Ne(){if(y)try{let e=await y.getStats(),t=null,n=new Map;if(e.forEach(e=>{(e.type===`local-candidate`||e.type===`remote-candidate`)&&n.set(e.id,e),e.type===`candidate-pair`&&(e.selected||e.nominated)&&e.state===`succeeded`&&(t=e)}),t){let e=n.get(t.localCandidateId),r=n.get(t.remoteCandidateId),i=e?.address||e?.ip||`?`,a=r?.address||r?.ip||`?`,ee=i.includes(`:`)||a.includes(`:`),o=(e?.protocol||`udp`).toUpperCase(),s=v.remoteVideo.videoWidth,c=v.remoteVideo.videoHeight,l=s&&c?` | ${s}x${c}`:``,u=`${ee?`IPv6`:`IPv4`} ${o} | Local(${e?.candidateType||`?`}) ${i}:${e?.port||`?`} <-> Remote(${r?.candidateType||`?`}) ${a}:${r?.port||`?`}${l}`;v.netInfo.textContent=u,v.sheetNet.textContent=u}}catch{}}function q({returnToSetup:e=!0}={}){if(fe++,pe=0,Me(),le.forEach(e=>{try{e()}catch{}}),le=[],document.pointerLockElement===v.videoStage&&document.exitPointerLock?.(),x){try{x.close()}catch{}x=null}if(b){try{b.close()}catch{}b=null}if(y){try{y.close()}catch{}y=null}S&&=(r(S).catch(()=>{}),null),C=!1,D=!1,ge=!1,P=!1,F=!1,L=1,R=0,z=0,Te(),v.dragBtn.classList.remove(`active`),v.gamepadBtn.classList.remove(`active`),v.gamepadLayer.classList.add(`zp-hidden`),v.connBanner.classList.add(`zp-hidden`),v.kbDock.classList.add(`zp-hidden`),v.kbBtn.classList.remove(`active`),v.hudPill.classList.remove(`zp-hidden`),v.expandBtn.classList.add(`zp-hidden`),v.pingBtn.disabled=!0,v.kfBtn.disabled=!0,v.relBtn.disabled=!0,v.clipPushBtn.disabled=!0,v.clipPullBtn.disabled=!0,v.chatInput.disabled=!0,v.chatSend.disabled=!0,v.rttText.textContent=`-- ms`,e&&(v.disconnectOverlay.classList.add(`zp-hidden`),v.remoteVideo.classList.remove(`stale`),v.remoteVideo.srcObject=null,v.videoPlaceholder.classList.remove(`zp-hidden`),v.videoPlaceholder.textContent=`映像ストリームを準備中...`,v.viewport.classList.add(`zp-hidden`),v.setup.classList.remove(`zp-hidden`),v.connectCard.classList.remove(`zp-hidden`),v.pinCard.classList.add(`zp-hidden`),v.connectBtn.textContent=`接続する`,De())}function Pe(){(y||S)&&q({returnToSetup:!1});let e=++fe,t=()=>!ye&&e===fe;return Fe(t).catch(e=>{if(t())throw e})}async function Fe(r){w=!1,C=!1,v.disconnectOverlay.classList.add(`zp-hidden`),v.remoteVideo.classList.remove(`stale`),v.connectBtn.disabled=!0,v.connectBtn.textContent=`接続中...`,v.netInfo.classList.remove(`zp-hidden`),v.netInfo.textContent=`経路情報: 接続経路を探しています...`,v.chatLog.innerHTML=``,T&&clearTimeout(T),T=setTimeout(()=>{r()&&(!b||b.readyState!==`open`)&&(V(`System`,`接続タイムアウト（18秒）のため中断しました。`),q({returnToSetup:!0}),v.netInfo.classList.remove(`zp-hidden`),v.netInfo.textContent=`タイムアウト: PC側の待機状態や制限Wi-Fiを確認し、再試行してください。`)},18e3);let o=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`,s=`${re}/${h.uid}/sessions/${o}`;if(S=a(d,s),await i(S).remove(),!r())return;let c=new RTCPeerConnection({iceServers:ie(oe)});y=c,c.addTransceiver(`video`,{direction:`recvonly`});let l,u=e=>{Ee(e.receiver);let[t]=e.streams;v.remoteVideo.srcObject=t||new MediaStream([e.track]),v.remoteVideo.play().catch(()=>{}),V(`System`,`低遅延 H.264 映像トラックを受信しました。`)};c.ontrack=e=>{r()&&e.track.kind===`video`&&(C?u(e):l=e)};let te=(e,t)=>{t?(e.onopen=()=>{r()&&(T&&=(clearTimeout(T),null),v.connectCard.classList.add(`zp-hidden`),v.pinInput.value=``,v.pinInput.inputMode=`text`,v.pinCard.classList.remove(`zp-hidden`),v.pinMsg.textContent=`PC側の待機開始時に設定したパスワードを入力してください。`,v.pinMsg.style.color=``,V(`System`,`制御チャネルが開通しました（パスワード入力待ち）。`))},e.onclose=()=>{r()&&(V(`System`,`制御チャネルが閉じられました。`),!w&&C?Ae(`PC側の待機ホストが終了したか、通信が切断されました。`):q({returnToSetup:!0}))}):e.onopen=()=>{r()&&V(`System`,`超低遅延入力/Pingチャネルが開通しました。`)},e.onmessage=e=>{if(!r())return;let n;try{n=JSON.parse(e.data)}catch{return}switch(n.type){case`auth_prompt`:t&&!C&&(v.pinInput.inputMode=n.pinMode===`numeric`?`numeric`:`text`);break;case`auth_result`:if(!t)break;n.ok?(C=!0,l&&=(u(l),null),O=Array.isArray(n.monitors)?n.monitors:[],k=Number(n.monitorIndex)||0,v.setup.classList.add(`zp-hidden`),v.pinCard.classList.add(`zp-hidden`),v.viewport.classList.remove(`zp-hidden`),v.chatInput.disabled=!1,v.chatSend.disabled=!1,v.kfBtn.disabled=!1,v.relBtn.disabled=!1,v.clipPushBtn.disabled=!1,v.clipPullBtn.disabled=!1,v.pingBtn.disabled=!1,U(),je(),Ne(),v.videoStage.focus({preventScroll:!0}),V(`System`,`PIN認証成功（エンコーダ: ${n.encoder||`auto`} / 画面数: ${O.length||1}）`),setTimeout(()=>{r()&&C&&v.remoteVideo.videoWidth===0&&G({type:`request_keyframe`})},1600)):(v.pinMsg.textContent=n.message||`PINコードが正しくありません。`,v.pinMsg.style.color=`var(--m3-danger, #f28b82)`);break;case`monitor_changed`:case`monitors`:O=Array.isArray(n.monitors)?n.monitors:O,k=Number(n.monitorIndex)||0,U(),V(`System`,`操作モニターを「${O[k]?.name||`画面 ${k+1}`}」へ設定しました。`);break;case`clipboard_data`:if(!t||!C||Date.now()>=pe)break;pe=0,v.clipPreview.value=n.text||``,navigator.clipboard?.writeText?.(n.text||``).catch(()=>{}),V(`Clipboard`,`PCクリップボードを取得しました。`);break;case`clipboard_ack`:V(`Clipboard`,`PCクリップボードへ送信しました。`);break;case`chat`:V(`PC`,n.text||``);break;case`pong`:if(ge=n.framesOnChange===!0,n.displayState===`waiting`||n.displayState===`protected`?(D=!0,v.videoPlaceholder.textContent=n.displayState===`protected`?`Windows の保護された画面を表示中です。PC 側で管理者確認またはロック解除を行ってください。`:`有効なディスプレイを待機中です。PC のモニターまたは仮想ディスプレイを有効にしてください。`,v.videoPlaceholder.classList.remove(`zp-hidden`)):D&&n.displayState===`active`&&(D=!1,G({type:`refresh_monitors`}),v.videoPlaceholder.classList.toggle(`zp-hidden`,v.remoteVideo.videoWidth>0),v.videoPlaceholder.textContent=`映像ストリームを準備中...`),me=Date.now(),typeof n.ts==`number`){let e=Math.max(0,Date.now()-n.ts);v.rttText.textContent=`${e} ms`,v.miniRtt.textContent=`${e}ms`,v.rttBtn.classList.toggle(`warn`,e>=80),v.sheet.classList.contains(`zp-hidden`)||V(`Ping`,`往復遅延 (RTT): ${e} ms`)}break;case`error`:V(`PC Error`,n.message||`エラー`)}}};b=y.createDataChannel(`control`,{ordered:!0}),te(b,!0),x=y.createDataChannel(`input`,{ordered:!1,maxRetransmits:0}),te(x,!1);let ne=!1,f=[];c.onicecandidate=t=>{if(!r()||!t.candidate)return;let i=t.candidate.toJSON();ne?e(n(a(d,`${s}/clientCandidates`)),i).catch(()=>{}):f.push(i)},c.onconnectionstatechange=()=>{if(!r())return;let e=c.connectionState;e===`connected`?(v.pingBtn.disabled=!1,v.connBanner.classList.add(`zp-hidden`),Ne()):e===`disconnected`?(v.connBanner.classList.remove(`zp-hidden`),v.connBanner.textContent=`通信が一時停止しました（復帰待機中...）`):(e===`failed`||e===`closed`)&&(V(`System`,`WebRTC 状態: ${e}`),!w&&C?Ae(`P2P 通信が切断されました（経路喪失）。`):q({returnToSetup:!0}))};let ae=await c.createOffer();if(!r()||(await c.setLocalDescription(ae),!r()))return;let p=!1,m=[],g=async e=>{if(e&&r())try{await c.addIceCandidate(new RTCIceCandidate(e))}catch{}};le.push(ee(a(d,`${s}/answer`),async e=>{let t=e.val();if(r()&&t?.sdp&&!p){try{await c.setRemoteDescription(new RTCSessionDescription({type:t.type||`answer`,sdp:t.sdp}))}catch{return}if(r()){p=!0;for(let e of m)await g(e);m.length=0}}})),le.push(t(a(d,`${s}/hostCandidates`),async e=>{let t=e.val();r()&&t&&(p?await g(t):m.push(t))})),await e(a(d,`${s}/offer`),{type:ae.type,sdp:ae.sdp,createdAt:Date.now()}),r()&&(ne=!0,f.length>0&&await Promise.all(f.map(t=>e(n(a(d,`${s}/clientCandidates`)),t))),f.length=0)}B(v.remoteVideo,`loadedmetadata`,()=>{y&&y.getReceivers().forEach(Ee),Ne()});function J(e,t){let n=v.videoStage.getBoundingClientRect(),r=v.remoteVideo.videoWidth||n.width,i=v.remoteVideo.videoHeight||n.height,a=Math.min(n.width/r,n.height/i),ee=r*a*L,o=i*a*L,s=n.left+n.width/2+R-ee/2,c=n.top+n.height/2+z-o/2;return{x:Math.min(1,Math.max(0,(e-s)/ee)),y:Math.min(1,Math.max(0,(t-c)/o))}}let Ie=e=>e===2?`right`:e===1?`middle`:`left`,Le=0,Y=new Map,Re=null,ze=0,Be=0,Ve=0,X=!1,He=!1,Z=!1,Ue=0,We=1,Ge=0,Ke=0,Q=!1,$=!1;B(v.videoStage,`contextmenu`,e=>e.preventDefault()),B(v.videoStage,`pointerdown`,e=>{if(C){if((I?v.hwCatcher:v.videoStage).focus({preventScroll:!0}),e.pointerType===`mouse`){let t=Ie(e.button);if(document.pointerLockElement===v.videoStage)K({type:`mouse`,button:t,action:`down`});else{let{x:n,y:r}=J(e.clientX,e.clientY);K({type:`mouse`,button:t,action:`down`,x:n,y:r})}}else if(Y.set(e.pointerId,{x:e.clientX,y:e.clientY}),v.videoStage.setPointerCapture?.(e.pointerId),Y.size===1){Be=e.clientX,Ve=e.clientY,X=!1,He=!1,Z=!1,$=!1,clearTimeout(Re);let t=H();Re=setTimeout(()=>{if(!X&&!Z&&Y.size===1&&!F){if(t===`trackpad`)K({type:`mouse`,button:`right`,action:`click`});else{let{x:e,y:t}=J(Be,Ve);K({type:`mouse`,button:`right`,action:`click`,x:e,y:t})}X=!0,Z=!0}},450)}else if(Y.size===2){clearTimeout(Re),Z=!0,Q=!1,$=!1,He&&=(K({type:`mouse`,button:`left`,action:`up`}),!1);let e=[...Y.values()];Ue=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),We=L,Ge=(e[0].x+e[1].x)/2,Ke=(e[0].y+e[1].y)/2}}}),B(v.videoStage,`pointermove`,e=>{if(!C)return;if(e.pointerType===`mouse`){if(document.pointerLockElement===v.videoStage){we({type:`move_rel`,dx:e.movementX*(N/1.6),dy:e.movementY*(N/1.6)});return}let t=performance.now();if(t-Le<5)return;Le=t;let{x:n,y:r}=J(e.clientX,e.clientY);we({type:`move_abs`,x:n,y:r});return}let t=Y.get(e.pointerId);if(!t)return;let n=e.clientX-t.x,r=e.clientY-t.y;Y.set(e.pointerId,{x:e.clientX,y:e.clientY});let i=H();if(Y.size===1&&!Z){if(Math.hypot(e.clientX-Be,e.clientY-Ve)>ne){if(!X&&i===`direct`&&!F){let{x:e,y:t}=J(Be,Ve);K({type:`mouse`,button:`left`,action:`down`,x:e,y:t}),He=!0}X=!0,clearTimeout(Re)}if(F||i===`trackpad`){let e=Math.hypot(n,r),t=N*(e>14?1.55:e>5?1.15:.82);we({type:`move_rel`,dx:n*t,dy:r*t})}else if(X){let{x:t,y:n}=J(e.clientX,e.clientY);we({type:`move_abs`,x:t,y:n})}}else if(Y.size===2){let e=[...Y.values()],t=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),n=(e[0].x+e[1].x)/2,r=(e[0].y+e[1].y)/2,i=n-Ge,a=r-Ke;Ge=n,Ke=r,!$&&Ue>0&&Math.abs(t-Ue)>18&&($=!0,Q=!0),$&&Ue>0?(L=Math.min(3.5,Math.max(1,t/Ue*We)),R+=i,z+=a,Te()):L>1.05&&(Math.abs(i)>2||Math.abs(a)>2)?(Q=!0,R+=i,z+=a,Te()):Math.abs(a)>2&&(Q=!0,K({type:`wheel`,dy:Math.round(a*3.5)}))}});let qe=e=>{if(e.pointerType===`mouse`){if(!C)return;let t=Ie(e.button);if(document.pointerLockElement===v.videoStage)K({type:`mouse`,button:t,action:`up`});else{let{x:n,y:r}=J(e.clientX,e.clientY);K({type:`mouse`,button:t,action:`up`,x:n,y:r})}return}clearTimeout(Re);let t=Y.size;if(Y.delete(e.pointerId),!C)return;let n=H();if(t===3)v.kbDock.classList.toggle(`zp-hidden`),v.kbBtn.classList.toggle(`active`,!v.kbDock.classList.contains(`zp-hidden`));else if(t===2&&!Q){if(n===`trackpad`)K({type:`mouse`,button:`right`,action:`click`});else{let{x:t,y:n}=J(e.clientX,e.clientY);K({type:`mouse`,button:`right`,action:`click`,x:t,y:n})}Q=!0}else if(t===1){if(He){let{x:t,y:n}=J(e.clientX,e.clientY);K({type:`mouse`,button:`left`,action:`up`,x:t,y:n}),He=!1}else if(!X&&!Z){let e=Date.now(),t=e-ze<280?`dblclick`:`click`;if(ze=e,F||n===`trackpad`)K({type:`mouse`,button:`left`,action:t});else{let{x:e,y:n}=J(Be,Ve);K({type:`mouse`,button:`left`,action:t,x:e,y:n})}}Z=!1,$=!1}};B(v.videoStage,`pointerup`,qe),B(v.videoStage,`pointercancel`,qe),B(v.videoStage,`wheel`,e=>{if(!C)return;e.preventDefault();let t=e.deltaY>0?-120:e.deltaY<0?120:0,n=e.deltaX>0?120:e.deltaX<0?-120:0;(t!==0||n!==0)&&K({type:`wheel`,dx:n,dy:t})},{passive:!1}),g.querySelectorAll(`.zp-gp-key`).forEach(e=>{let t=e.dataset.code,n=e.dataset.key,r=r=>{r.preventDefault(),r.stopPropagation(),e.setPointerCapture?.(r.pointerId),e.classList.add(`pressed`),K({type:`key`,action:`down`,code:t,key:n})},i=r=>{r.preventDefault(),r.stopPropagation(),e.classList.contains(`pressed`)&&(e.classList.remove(`pressed`),K({type:`key`,action:`up`,code:t,key:n}))};B(e,`pointerdown`,r),B(e,`pointerup`,i),B(e,`pointercancel`,i)}),g.querySelectorAll(`.zp-gp-mouse`).forEach(e=>{let t=e.dataset.button||`left`,n=n=>{n.preventDefault(),n.stopPropagation(),e.setPointerCapture?.(n.pointerId),e.classList.add(`pressed`),K({type:`mouse`,button:t,action:`down`})},r=n=>{n.preventDefault(),n.stopPropagation(),e.classList.contains(`pressed`)&&(e.classList.remove(`pressed`),K({type:`mouse`,button:t,action:`up`}))};B(e,`pointerdown`,n),B(e,`pointerup`,r),B(e,`pointercancel`,r)}),B(v.gpSlotPrev,`click`,e=>{e.stopPropagation(),K({type:`wheel`,dy:120})}),B(v.gpSlotNext,`click`,e=>{e.stopPropagation(),K({type:`wheel`,dy:-120})});function Je(e,t){let n=e.code||``,r=e.key||``,i=!!e.ctrlKey,a=!!e.metaKey;return M&&(a&&=(i=!0,!1),(r===`Meta`||n===`MetaLeft`||n===`MetaRight`)&&(n=`ControlLeft`,r=`Control`)),{type:`key`,action:t,key:r,code:n,ctrl:i,alt:!!e.altKey,shift:!!e.shiftKey,meta:a}}function Ye(e){if(!C||!v.sheet.classList.contains(`zp-hidden`)||!v.disconnectOverlay.classList.contains(`zp-hidden`))return!1;let t=document.activeElement;return!t||t===v.hwCatcher||t.tagName!==`INPUT`&&t.tagName!==`TEXTAREA`}B(window,`keydown`,e=>{Ye(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),K(Je(e,`down`))))}),B(window,`keyup`,e=>{Ye(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),K(Je(e,`up`))))}),B(window,`blur`,()=>{C&&K({type:`release_all`})});let Xe=!1;B(v.hwCatcher,`compositionstart`,()=>{Xe=!0}),B(v.hwCatcher,`compositionend`,()=>{Xe=!1;let e=v.hwCatcher.value;v.hwCatcher.value=``,e&&C&&K({type:`text`,text:e})}),B(v.hwCatcher,`input`,()=>{if(Xe)return;let e=v.hwCatcher.value;v.hwCatcher.value=``,e&&C&&K({type:`text`,text:e})}),B(v.exitBtn,`click`,()=>{w=!0,$e()}),B(v.connectBtn,`click`,()=>Pe().catch(e=>{V(`System`,`接続エラー: ${e.message}`),q({returnToSetup:!0})})),B(v.cancelPinBtn,`click`,()=>{w=!0,q({returnToSetup:!0})}),B(v.disconnectBtn,`click`,()=>{w=!0,q({returnToSetup:!0})}),B(v.reconnectBtn,`click`,()=>{Pe().catch(e=>{v.disconnectReason.textContent=`再接続に失敗しました: ${e.message}`})}),B(v.backSetupBtn,`click`,()=>{w=!0,q({returnToSetup:!0})}),B(v.pinForm,`submit`,e=>{e.preventDefault();let t=v.pinInput.value;t&&(G({type:`auth`,pin:t}),v.pinInput.value=``)}),B(v.monBtn,`click`,e=>{O.length>1&&G({type:`switch_monitor`,monitorIndex:(k+1)%O.length}),W(e.currentTarget)}),B(v.monRefresh,`click`,()=>G({type:`refresh_monitors`})),B(v.remoteVideo,`loadeddata`,()=>{D||v.videoPlaceholder.classList.add(`zp-hidden`)}),B(v.pointerBtn,`click`,e=>{j=H()===`trackpad`?`direct`:`trackpad`,localStorage.setItem(s,j),U(),W(e.currentTarget)}),B(v.dragBtn,`click`,e=>{P=!P,v.dragBtn.classList.toggle(`active`,P),K({type:`mouse`,button:`left`,action:P?`down`:`up`}),W(e.currentTarget)}),B(v.gamepadBtn,`click`,e=>{F=!F,F||Ze(),U(),W(e.currentTarget)});function Ze(){K({type:`release_all`}),v.gamepadLayer.querySelectorAll(`.pressed`).forEach(e=>e.classList.remove(`pressed`))}B(v.gameLayout,`change`,()=>{Ze();let e=v.gameLayout.value;v.gamepadLayer.querySelectorAll(`[data-games]`).forEach(t=>{t.hidden=!t.dataset.games.split(` `).includes(e)}),v.gamepadLayer.querySelector(`[data-button="right"]`).textContent=e===`minecraft`?`使う`:`回避`,v.gamepadLayer.querySelector(`[data-code="KeyQ"]`).setAttribute(`aria-label`,e===`genshin`?`元素爆発 (Q)`:`音骸スキル (Q)`)}),B(v.kbBtn,`click`,e=>{let t=v.kbDock.classList.toggle(`zp-hidden`)===!1;v.kbBtn.classList.toggle(`active`,t),t?v.imeInput.focus():W(e.currentTarget)}),B(v.kbCloseBtn,`click`,e=>{v.kbDock.classList.add(`zp-hidden`),v.kbBtn.classList.remove(`active`),W(e.currentTarget)}),B(v.rclickBtn,`click`,e=>{K({type:`mouse`,button:`right`,action:`click`}),W(e.currentTarget)}),B(v.mclickBtn,`click`,e=>{K({type:`mouse`,button:`middle`,action:`click`}),W(e.currentTarget)}),g.querySelectorAll(`.zp-qk`).forEach(e=>{B(e,`click`,t=>{K({type:`key`,action:`press`,code:e.dataset.code||``,key:e.dataset.key||``,ctrl:e.dataset.ctrl===`1`,alt:e.dataset.alt===`1`,shift:e.dataset.shift===`1`,meta:e.dataset.meta===`1`}),W(t.currentTarget)})}),B(v.imeForm,`submit`,e=>{e.preventDefault();let t=v.imeInput.value;t&&(K({type:`text`,text:t}),v.imeInput.value=``)}),B(v.zoomResetBtn,`click`,e=>{L=1,R=0,z=0,Te(),W(e.currentTarget)}),B(v.collapseBtn,`click`,e=>{v.hudPill.classList.add(`zp-hidden`),v.expandBtn.classList.remove(`zp-hidden`),W(e.currentTarget)}),B(v.expandBtn,`click`,e=>{v.hudPill.classList.remove(`zp-hidden`),v.expandBtn.classList.add(`zp-hidden`),W(e.currentTarget)});let Qe=()=>{U(),v.sheet.classList.remove(`zp-hidden`)};B(v.toolsBtn,`click`,Qe),B(v.rttBtn,`click`,Qe),B(v.setupToolsBtn,`click`,Qe),B(v.sheetCloseBtn,`click`,e=>{v.sheet.classList.add(`zp-hidden`),W(e.currentTarget)}),B(v.sheet,`click`,e=>{e.target===v.sheet&&(v.sheet.classList.add(`zp-hidden`),W(null))}),B(v.devSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);t&&(A=t.dataset.mode||`auto`,localStorage.setItem(o,A),U(),W(t))}),B(v.qSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);if(!t)return;ve=Number(t.dataset.q)||0;let n=f[ve]||f[0];U(),G({type:`stream_config`,maxWidth:n.maxWidth,fps:n.fps,bitrateMbps:n.bitrateMbps,monitorIndex:k}),W(t)}),B(v.sensRange,`input`,e=>{N=Math.min(3.5,Math.max(.5,Number(e.target.value)||1.6)),localStorage.setItem(l,String(N)),v.sensVal.textContent=`${N.toFixed(1)}x`}),B(v.cmdCtrlBtn,`click`,e=>{M=!M,localStorage.setItem(c,String(M)),U(),W(e.currentTarget)}),B(v.hwImeBtn,`click`,e=>{I=!I,U(),v.sheet.classList.add(`zp-hidden`),W(e.currentTarget)}),B(v.plockBtn,`click`,e=>{v.sheet.classList.add(`zp-hidden`),document.pointerLockElement===v.videoStage?document.exitPointerLock?.():v.videoStage.requestPointerLock?.(),e.currentTarget.blur()}),B(v.fsBtn,`click`,e=>{document.fullscreenElement?document.exitFullscreen?.():g.requestFullscreen?.().catch(()=>{}),W(e.currentTarget)}),B(v.clipPushBtn,`click`,async()=>{if(!C)return;let e=v.clipPreview.value;if(!e)try{e=await navigator.clipboard.readText()}catch{}e?G({type:`clipboard_set`,text:e}):V(`Clipboard`,`送信するテキストが空です。入力欄に貼り付けてください。`)}),B(v.clipPullBtn,`click`,()=>{C&&(pe=Date.now()+5e3,G({type:`clipboard_get`}))}),B(v.pingBtn,`click`,()=>Ce({type:`ping`,ts:Date.now()})),B(v.kfBtn,`click`,()=>G({type:`request_keyframe`})),B(v.relBtn,`click`,()=>K({type:`release_all`})),B(v.chatForm,`submit`,e=>{if(e.preventDefault(),!C)return;let t=v.chatInput.value.trim();t&&(G({type:`chat`,text:t}),V(`You`,t),v.chatInput.value=``)});function $e(){if(!ye){ye=!0,w=!0,clearInterval(ke),q({returnToSetup:!0});try{Oe()}catch{}be.forEach(e=>{try{e()}catch{}}),g.remove(),p===et&&(p=null),typeof m==`function`&&m()}}let et={destroy:$e};return p=et,U(),et}export{oe as openZeypier};