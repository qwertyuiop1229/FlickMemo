import{_ as e,c as t,f as n,h as r,l as i,m as a,u as o}from"./index.esm-92nQbeP6.js";var s=`zeypier_device_mode`,c=`zeypier_pointer_mode`,l=`zeypier_cmd_to_ctrl`,u=`zeypier_turn_config`,d=[{urls:`stun:stun.l.google.com:19302`},{urls:`stun:stun1.l.google.com:19302`},{urls:`stun:stun.cloudflare.com:3478`}],ee=[{label:`1080p60`,maxWidth:1920,fps:60,bitrateMbps:8},{label:`1080p120`,maxWidth:1920,fps:120,bitrateMbps:12},{label:`原寸60`,maxWidth:0,fps:60,bitrateMbps:12},{label:`720p60`,maxWidth:1280,fps:60,bitrateMbps:4}];function f(){try{let e=localStorage.getItem(u);if(!e)return null;let t=JSON.parse(e);if(t&&t.url&&String(t.url).trim())return{url:String(t.url).trim(),username:String(t.username||``).trim(),credential:String(t.credential||``)}}catch{}return null}function te(e){let t=[...d],n=e||f();if(n&&n.url){let e={urls:n.url};n.username&&(e.username=n.username),n.credential&&(e.credential=n.credential),t.push(e)}return t}function ne(){let e=document.createElement(`div`);return e.id=`zeypier-overlay-root`,e.innerHTML=`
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
  `,e}var p=null;function re({auth:u,db:d,rtdbPrefix:f=`zeypierRooms`,turnConfig:re=null,onClose:ie=null}={}){let m=u?.currentUser;if(!m)throw Error(`Zeypier を開くには Google ログインが必要です。`);p&&=(p.destroy(),null);let h=ne();document.body.appendChild(h);let g=e=>h.querySelector(`#${e}`),_={setup:g(`zp-setup`),accountSub:g(`zp-account-sub`),hostPill:g(`zp-host-pill`),exitBtn:g(`zp-exit-btn`),connectCard:g(`zp-connect-card`),hostDot:g(`zp-host-dot`),hostStatusText:g(`zp-host-status-text`),netInfo:g(`zp-net-info`),connectBtn:g(`zp-connect-btn`),setupToolsBtn:g(`zp-setup-tools-btn`),pinCard:g(`zp-pin-card`),pinMsg:g(`zp-pin-msg`),pinForm:g(`zp-pin-form`),pinInput:g(`zp-pin-input`),cancelPinBtn:g(`zp-cancel-pin-btn`),viewport:g(`zp-viewport`),videoStage:g(`zp-video-stage`),remoteVideo:g(`zp-remote-video`),videoPlaceholder:g(`zp-video-placeholder`),hwCatcher:g(`zp-hw-catcher`),hudPill:g(`zp-hud-pill`),rttBtn:g(`zp-rtt-btn`),rttText:g(`zp-rtt-text`),pointerBtn:g(`zp-pointer-btn`),pointerLabel:g(`zp-pointer-label`),dragBtn:g(`zp-drag-btn`),kbBtn:g(`zp-kb-btn`),zoomResetBtn:g(`zp-zoom-reset-btn`),zoomLabel:g(`zp-zoom-label`),toolsBtn:g(`zp-tools-btn`),disconnectBtn:g(`zp-disconnect-btn`),collapseBtn:g(`zp-collapse-btn`),expandBtn:g(`zp-expand-btn`),miniRtt:g(`zp-mini-rtt`),kbDock:g(`zp-kb-dock`),rclickBtn:g(`zp-rclick-btn`),imeForm:g(`zp-ime-form`),imeInput:g(`zp-ime-input`),kbCloseBtn:g(`zp-kb-close-btn`),sheet:g(`zp-sheet`),sheetCloseBtn:g(`zp-sheet-close-btn`),devSeg:g(`zp-dev-seg`),qSeg:g(`zp-q-seg`),cmdCtrlBtn:g(`zp-cmd-ctrl-btn`),hwImeBtn:g(`zp-hw-ime-btn`),plockBtn:g(`zp-plock-btn`),fsBtn:g(`zp-fs-btn`),sheetNet:g(`zp-sheet-net`),pingBtn:g(`zp-ping-btn`),kfBtn:g(`zp-kf-btn`),relBtn:g(`zp-rel-btn`),chatForm:g(`zp-chat-form`),chatInput:g(`zp-chat-input`),chatSend:g(`zp-chat-send`),chatLog:g(`zp-chat-log`)};_.accountSub.textContent=m.email||m.uid;let ae=!1,v=null,y=null,b=null,x=null,S=null,C=[],w=!1,oe=null,se=null,ce=-1,T=0,le=0,ue=0,E=localStorage.getItem(s)||`auto`,D=localStorage.getItem(c)||``,O=localStorage.getItem(l)!==`false`,k=!1,A=!1,j=1,M=0,N=0,de=!1,fe=[],P=(e,t,n,r)=>{e.addEventListener(t,n,r),fe.push(()=>e.removeEventListener(t,n,r))};function F(e,t){let n=document.createElement(`div`);n.className=`zp-log-item`;let r=new Date().toLocaleTimeString(`ja-JP`,{hour12:!1}),i=document.createElement(`span`);i.className=`zp-log-time`,i.textContent=`[${r}]`,n.append(i,document.createTextNode(`${e}: ${t}`)),_.chatLog.appendChild(n),_.chatLog.scrollTop=_.chatLog.scrollHeight}function pe(){if(E!==`auto`)return E;let e=navigator.userAgent||``;return/iPad/i.test(e)||navigator.platform===`MacIntel`&&navigator.maxTouchPoints>1?`ipad`:/iPhone|iPod|Android.*Mobile/i.test(e)||navigator.maxTouchPoints>0&&window.innerWidth<680?`ios`:`desktop`}function I(){return D===`trackpad`||D===`direct`?D:pe()===`desktop`?`direct`:`trackpad`}function L(){_.devSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,e.dataset.mode===E)),_.qSeg.querySelectorAll(`.zp-seg-btn`).forEach(e=>e.classList.toggle(`active`,Number(e.dataset.q)===ue));let e=I();_.pointerLabel.textContent=e===`trackpad`?`トラックパッド`:`直接タッチ`,_.pointerBtn.classList.toggle(`active`,e===`trackpad`),_.cmdCtrlBtn.textContent=`⌘ Cmd → Ctrl: ${O?`ON`:`OFF`}`,_.cmdCtrlBtn.classList.toggle(`active`,O),_.hwImeBtn.textContent=`外部KB日本語モード: ${A?`ON`:`OFF`}`,_.hwImeBtn.classList.toggle(`active`,A)}function R(e){e?.blur?.(),w&&(A?_.hwCatcher:_.videoStage).focus({preventScroll:!0})}function z(e){y&&y.readyState===`open`&&y.send(JSON.stringify(e))}function B(e){let t=JSON.stringify(e);b&&b.readyState===`open`?b.send(t):y&&y.readyState===`open`&&y.send(t)}function V(e){w&&B(e)}function H(e){w&&z(e)}function U(){if(j<=1.01)j=1,M=0,N=0,_.remoteVideo.style.transform=``,_.zoomResetBtn.classList.add(`zp-hidden`);else{let e=_.videoStage.clientWidth*(j-1)/2,t=_.videoStage.clientHeight*(j-1)/2;M=Math.min(e,Math.max(-e,M)),N=Math.min(t,Math.max(-t,N)),_.remoteVideo.style.transform=`translate3d(${M}px, ${N}px, 0) scale(${j})`,_.zoomLabel.textContent=`${j.toFixed(1)}x`,_.zoomResetBtn.classList.remove(`zp-hidden`)}}function me(e){e&&(`playoutDelayHint`in e&&(e.playoutDelayHint=0),`jitterBufferTarget`in e&&(e.jitterBufferTarget=0))}let he=o(a(d,`${f}/${m.uid}/host`),e=>{let t=e.val();ae=!!(t&&t.online===!0&&Date.now()-(t.updatedAt||0)<9e4),ae?(_.hostPill.textContent=`PCオンライン`,_.hostPill.className=`zp-pill-badge ok`,_.hostDot.classList.add(`online`),_.hostStatusText.textContent=`「${t.hostName||`HomePC`}」が接続待機中です`,v||(_.connectBtn.disabled=!1)):(_.hostPill.textContent=`PCオフライン`,_.hostPill.className=`zp-pill-badge warn`,_.hostDot.classList.remove(`online`),_.hostStatusText.textContent=`自宅PCの Zeypier ホストが起動するのを待っています...`,v||(_.connectBtn.disabled=!0))},e=>{_.hostPill.textContent=`読取エラー`,_.hostStatusText.textContent=`RTDB エラー: ${e.message}`});function ge(){_e(),ce=-1,T=0,B({type:`ping`,ts:Date.now()}),oe=setInterval(()=>{B({type:`ping`,ts:Date.now()})},3e3),se=setInterval(async()=>{if(v&&w)try{_.remoteVideo.paused&&_.remoteVideo.srcObject&&_.remoteVideo.play().catch(()=>{});let e=await v.getStats(),t=-1;if(e.forEach(e=>{e.type===`inbound-rtp`&&e.kind===`video`&&typeof e.framesDecoded==`number`&&(t=e.framesDecoded)}),t>=0){if(t===ce){T++;let e=Date.now();T>=2&&e-le>4e3&&(le=e,T>=4?(F(`System`,`映像停止を検知したためストリーム再同期を要求しました。`),z({type:`restart_stream`}),T=0):z({type:`request_keyframe`}))}else ce=t,T=0}}catch{}},2e3)}function _e(){oe&&=(clearInterval(oe),null),se&&=(clearInterval(se),null)}async function ve(){if(v)try{let e=await v.getStats(),t=null,n=new Map;if(e.forEach(e=>{(e.type===`local-candidate`||e.type===`remote-candidate`)&&n.set(e.id,e),e.type===`candidate-pair`&&(e.selected||e.nominated)&&e.state===`succeeded`&&(t=e)}),t){let e=n.get(t.localCandidateId),r=n.get(t.remoteCandidateId),i=e?.address||e?.ip||`?`,a=r?.address||r?.ip||`?`,o=i.includes(`:`)||a.includes(`:`),s=(e?.protocol||`udp`).toUpperCase(),c=`${o?`IPv6`:`IPv4`} ${s} | Local(${e?.candidateType||`?`}) ${i}:${e?.port||`?`} <-> Remote(${r?.candidateType||`?`}) ${a}:${r?.port||`?`}`;_.netInfo.textContent=c,_.sheetNet.textContent=c}}catch{}}function W(){if(_e(),C.forEach(e=>{try{e()}catch{}}),C=[],document.pointerLockElement===_.videoStage&&document.exitPointerLock?.(),b){try{b.close()}catch{}b=null}if(y){try{y.close()}catch{}y=null}if(v){try{v.close()}catch{}v=null}S&&=(r(S).catch(()=>{}),null),w=!1,k=!1,j=1,M=0,N=0,U(),_.dragBtn.classList.remove(`active`),_.remoteVideo.srcObject=null,_.videoPlaceholder.classList.remove(`zp-hidden`),_.viewport.classList.add(`zp-hidden`),_.kbDock.classList.add(`zp-hidden`),_.kbBtn.classList.remove(`active`),_.hudPill.classList.remove(`zp-hidden`),_.expandBtn.classList.add(`zp-hidden`),_.setup.classList.remove(`zp-hidden`),_.connectCard.classList.remove(`zp-hidden`),_.pinCard.classList.add(`zp-hidden`),_.connectBtn.textContent=`自宅PCへ P2P 接続`,_.connectBtn.disabled=!ae,_.pingBtn.disabled=!0,_.kfBtn.disabled=!0,_.relBtn.disabled=!0,_.chatInput.disabled=!0,_.chatSend.disabled=!0,_.rttText.textContent=`-- ms`}async function ye(){if(v)return;w=!1,_.connectBtn.disabled=!0,_.connectBtn.textContent=`接続中...`,_.netInfo.classList.remove(`zp-hidden`),_.netInfo.textContent=`経路情報: SDP / ICE Candidate 交換中...`,_.chatLog.innerHTML=``,x=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`,S=a(d,`${f}/${m.uid}/sessions/${x}`),await i(S).remove(),v=new RTCPeerConnection({iceServers:te(re)}),v.addTransceiver(`video`,{direction:`recvonly`}),v.ontrack=e=>{if(e.track.kind===`video`){me(e.receiver);let[t]=e.streams;_.remoteVideo.srcObject=t||new MediaStream([e.track]),_.remoteVideo.play().catch(()=>{}),_.videoPlaceholder.classList.add(`zp-hidden`),F(`System`,`低遅延 H.264 映像トラックを受信しました。`)}};let r=(e,t)=>{t?(e.onopen=()=>{_.connectCard.classList.add(`zp-hidden`),_.pinCard.classList.remove(`zp-hidden`),_.pinMsg.textContent=`PC側で設定したPINコードを入力して解除してください。`,_.pinMsg.style.color=``,_.pinInput.focus(),F(`System`,`制御チャネルが開通しました（PIN認証待ち）。`)},e.onclose=()=>{F(`System`,`接続が閉じられました。`),W()}):e.onopen=()=>F(`System`,`超低遅延入力/Pingチャネルが開通しました。`),e.onmessage=e=>{let t;try{t=JSON.parse(e.data)}catch{return}switch(t.type){case`auth_result`:t.ok?(w=!0,_.setup.classList.add(`zp-hidden`),_.pinCard.classList.add(`zp-hidden`),_.viewport.classList.remove(`zp-hidden`),_.chatInput.disabled=!1,_.chatSend.disabled=!1,_.kfBtn.disabled=!1,_.relBtn.disabled=!1,L(),ge(),ve(),_.videoStage.focus({preventScroll:!0}),F(`System`,`PIN認証成功（エンコーダ: ${t.encoder||`auto`}）`),setTimeout(()=>{w&&_.remoteVideo.videoWidth===0&&z({type:`request_keyframe`})},1800)):(_.pinMsg.textContent=t.message||`PINコードが正しくありません。`,_.pinMsg.style.color=`#ffb4ab`);break;case`chat`:F(`PC`,t.text||``);break;case`pong`:if(typeof t.ts==`number`){let e=Math.max(0,Date.now()-t.ts);_.rttText.textContent=`${e} ms`,_.miniRtt.textContent=`${e}ms`,_.rttBtn.classList.toggle(`warn`,e>=60),_.sheet.classList.contains(`zp-hidden`)||F(`Ping`,`往復遅延 (RTT): ${e} ms`)}break;case`error`:F(`PC Error`,t.message||`エラー`)}}};y=v.createDataChannel(`control`,{ordered:!0}),r(y,!0),b=v.createDataChannel(`input`,{ordered:!1,maxRetransmits:0}),r(b,!1);let s=!1,c=[];v.onicecandidate=async t=>{if(!t.candidate||!S)return;let r=t.candidate.toJSON();s?await e(n(a(d,`${f}/${m.uid}/sessions/${x}/clientCandidates`)),r):c.push(r)},v.onconnectionstatechange=()=>{if(!v)return;let e=v.connectionState;e===`connected`?(_.pingBtn.disabled=!1,ve()):(e===`failed`||e===`disconnected`||e===`closed`)&&(F(`System`,`WebRTC 状態: ${e}`),(e===`failed`||e===`closed`)&&W())};let l=await v.createOffer();await v.setLocalDescription(l),await e(a(d,`${f}/${m.uid}/sessions/${x}/offer`),{type:l.type,sdp:l.sdp,createdAt:Date.now()}),s=!0;for(let t of c){if(!S)break;await e(n(a(d,`${f}/${m.uid}/sessions/${x}/clientCandidates`)),t)}c.length=0;let u=!1;C.push(o(a(d,`${f}/${m.uid}/sessions/${x}/answer`),async e=>{let t=e.val();t&&t.sdp&&!u&&v&&(u=!0,await v.setRemoteDescription(new RTCSessionDescription({type:t.type||`answer`,sdp:t.sdp})))})),C.push(t(a(d,`${f}/${m.uid}/sessions/${x}/hostCandidates`),async e=>{let t=e.val();if(t&&v)try{await v.addIceCandidate(new RTCIceCandidate(t))}catch{}}))}P(_.remoteVideo,`loadedmetadata`,()=>{v&&v.getReceivers().forEach(me)});function G(e,t){let n=_.videoStage.getBoundingClientRect(),r=_.remoteVideo.videoWidth||n.width,i=_.remoteVideo.videoHeight||n.height,a=Math.min(n.width/r,n.height/i),o=r*a*j,s=i*a*j,c=n.left+n.width/2+M-o/2,l=n.top+n.height/2+N-s/2;return{x:Math.min(1,Math.max(0,(e-c)/o)),y:Math.min(1,Math.max(0,(t-l)/s))}}let be=e=>e===2?`right`:e===1?`middle`:`left`,xe=0,K=new Map,q=null,Se=0,Ce=0,we=0,J=!1,Y=!1,X=!1,Z=0,Te=1,Ee=0,De=0,Q=!1,$=!1;P(_.videoStage,`contextmenu`,e=>e.preventDefault()),P(_.videoStage,`pointerdown`,e=>{if(w){if((A?_.hwCatcher:_.videoStage).focus({preventScroll:!0}),e.pointerType===`mouse`){let t=be(e.button);if(document.pointerLockElement===_.videoStage)H({type:`mouse`,button:t,action:`down`});else{let{x:n,y:r}=G(e.clientX,e.clientY);H({type:`mouse`,button:t,action:`down`,x:n,y:r})}}else if(K.set(e.pointerId,{x:e.clientX,y:e.clientY}),_.videoStage.setPointerCapture?.(e.pointerId),K.size===1){Ce=e.clientX,we=e.clientY,J=!1,Y=!1,X=!1,$=!1,clearTimeout(q);let t=I();q=setTimeout(()=>{if(!J&&!X&&K.size===1){if(t===`trackpad`)H({type:`mouse`,button:`right`,action:`click`});else{let{x:e,y:t}=G(Ce,we);H({type:`mouse`,button:`right`,action:`click`,x:e,y:t})}J=!0,X=!0}},430)}else if(K.size===2){clearTimeout(q),X=!0,Q=!1,$=!1,Y&&=(H({type:`mouse`,button:`left`,action:`up`}),!1);let e=[...K.values()];Z=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),Te=j,Ee=(e[0].x+e[1].x)/2,De=(e[0].y+e[1].y)/2}}}),P(_.videoStage,`pointermove`,e=>{if(!w)return;if(e.pointerType===`mouse`){if(document.pointerLockElement===_.videoStage){V({type:`move_rel`,dx:e.movementX,dy:e.movementY});return}let t=performance.now();if(t-xe<6)return;xe=t;let{x:n,y:r}=G(e.clientX,e.clientY);V({type:`move_abs`,x:n,y:r});return}let t=K.get(e.pointerId);if(!t)return;let n=e.clientX-t.x,r=e.clientY-t.y;K.set(e.pointerId,{x:e.clientX,y:e.clientY});let i=I();if(K.size===1&&!X){if(Math.hypot(e.clientX-Ce,e.clientY-we)>6){if(!J&&i===`direct`){let{x:e,y:t}=G(Ce,we);H({type:`mouse`,button:`left`,action:`down`,x:e,y:t}),Y=!0}J=!0,clearTimeout(q)}if(i===`trackpad`){let e=Math.hypot(n,r),t=e>12?2.4:e>4?1.8:1.35;V({type:`move_rel`,dx:n*t,dy:r*t})}else if(J){let{x:t,y:n}=G(e.clientX,e.clientY);V({type:`move_abs`,x:t,y:n})}}else if(K.size===2){let e=[...K.values()],t=Math.hypot(e[1].x-e[0].x,e[1].y-e[0].y),n=(e[0].x+e[1].x)/2,r=(e[0].y+e[1].y)/2,i=n-Ee,a=r-De;Ee=n,De=r,!$&&Z>0&&Math.abs(t-Z)>18&&($=!0,Q=!0),$&&Z>0?(j=Math.min(3.5,Math.max(1,t/Z*Te)),M+=i,N+=a,U()):j>1.05&&(Math.abs(i)>2||Math.abs(a)>2)?(Q=!0,M+=i,N+=a,U()):Math.abs(a)>2&&(Q=!0,H({type:`wheel`,dy:Math.round(a*3.5)}))}});let Oe=e=>{if(e.pointerType===`mouse`){if(!w)return;let t=be(e.button);if(document.pointerLockElement===_.videoStage)H({type:`mouse`,button:t,action:`up`});else{let{x:n,y:r}=G(e.clientX,e.clientY);H({type:`mouse`,button:t,action:`up`,x:n,y:r})}return}clearTimeout(q);let t=K.size;if(K.delete(e.pointerId),!w)return;let n=I();if(t===2&&!Q){if(n===`trackpad`)H({type:`mouse`,button:`right`,action:`click`});else{let{x:t,y:n}=G(e.clientX,e.clientY);H({type:`mouse`,button:`right`,action:`click`,x:t,y:n})}Q=!0}else if(t===1){if(Y){let{x:t,y:n}=G(e.clientX,e.clientY);H({type:`mouse`,button:`left`,action:`up`,x:t,y:n}),Y=!1}else if(!J&&!X){let t=Date.now(),r=t-Se<280?`dblclick`:`click`;if(Se=t,n===`trackpad`)H({type:`mouse`,button:`left`,action:r});else{let{x:t,y:n}=G(e.clientX,e.clientY);H({type:`mouse`,button:`left`,action:r,x:t,y:n})}}X=!1,$=!1}};P(_.videoStage,`pointerup`,Oe),P(_.videoStage,`pointercancel`,Oe),P(_.videoStage,`wheel`,e=>{if(!w)return;e.preventDefault();let t=e.deltaY>0?-120:e.deltaY<0?120:0,n=e.deltaX>0?120:e.deltaX<0?-120:0;(t!==0||n!==0)&&H({type:`wheel`,dx:n,dy:t})},{passive:!1});function ke(e,t){let n=e.code||``,r=e.key||``,i=!!e.ctrlKey,a=!!e.metaKey;return O&&(a&&=(i=!0,!1),(r===`Meta`||n===`MetaLeft`||n===`MetaRight`)&&(n=`ControlLeft`,r=`Control`)),{type:`key`,action:t,key:r,code:n,ctrl:i,alt:!!e.altKey,shift:!!e.shiftKey,meta:a}}function Ae(e){if(!w||!_.sheet.classList.contains(`zp-hidden`))return!1;let t=document.activeElement;return!t||t===_.hwCatcher||t.tagName!==`INPUT`&&t.tagName!==`TEXTAREA`}P(window,`keydown`,e=>{Ae(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),H(ke(e,`down`))))}),P(window,`keyup`,e=>{Ae(e)&&(e.isComposing||e.key===`Process`||(e.preventDefault(),H(ke(e,`up`))))});let je=!1;P(_.hwCatcher,`compositionstart`,()=>{je=!0}),P(_.hwCatcher,`compositionend`,()=>{je=!1;let e=_.hwCatcher.value;_.hwCatcher.value=``,e&&w&&H({type:`text`,text:e})}),P(_.hwCatcher,`input`,()=>{if(je)return;let e=_.hwCatcher.value;_.hwCatcher.value=``,e&&w&&H({type:`text`,text:e})}),P(_.exitBtn,`click`,()=>Ne()),P(_.connectBtn,`click`,()=>ye().catch(e=>{F(`System`,`接続エラー: ${e.message}`),W()})),P(_.cancelPinBtn,`click`,()=>W()),P(_.disconnectBtn,`click`,()=>W()),P(_.pinForm,`submit`,e=>{e.preventDefault();let t=_.pinInput.value;t&&(z({type:`auth`,pin:t}),_.pinInput.value=``)}),P(_.pointerBtn,`click`,e=>{D=I()===`trackpad`?`direct`:`trackpad`,localStorage.setItem(c,D),L(),R(e.currentTarget)}),P(_.dragBtn,`click`,e=>{k=!k,_.dragBtn.classList.toggle(`active`,k),H({type:`mouse`,button:`left`,action:k?`down`:`up`}),R(e.currentTarget)}),P(_.kbBtn,`click`,e=>{let t=_.kbDock.classList.toggle(`zp-hidden`)===!1;_.kbBtn.classList.toggle(`active`,t),t?_.imeInput.focus():R(e.currentTarget)}),P(_.kbCloseBtn,`click`,e=>{_.kbDock.classList.add(`zp-hidden`),_.kbBtn.classList.remove(`active`),R(e.currentTarget)}),P(_.rclickBtn,`click`,e=>{H({type:`mouse`,button:`right`,action:`click`}),R(e.currentTarget)}),h.querySelectorAll(`.zp-qk`).forEach(e=>{P(e,`click`,t=>{H({type:`key`,action:`press`,code:e.dataset.code||``,key:e.dataset.key||``,ctrl:e.dataset.ctrl===`1`,alt:e.dataset.alt===`1`}),R(t.currentTarget)})}),P(_.imeForm,`submit`,e=>{e.preventDefault();let t=_.imeInput.value;t&&(H({type:`text`,text:t}),_.imeInput.value=``)}),P(_.zoomResetBtn,`click`,e=>{j=1,M=0,N=0,U(),R(e.currentTarget)}),P(_.collapseBtn,`click`,e=>{_.hudPill.classList.add(`zp-hidden`),_.expandBtn.classList.remove(`zp-hidden`),R(e.currentTarget)}),P(_.expandBtn,`click`,e=>{_.hudPill.classList.remove(`zp-hidden`),_.expandBtn.classList.add(`zp-hidden`),R(e.currentTarget)});let Me=()=>{L(),_.sheet.classList.remove(`zp-hidden`)};P(_.toolsBtn,`click`,Me),P(_.rttBtn,`click`,Me),P(_.setupToolsBtn,`click`,Me),P(_.sheetCloseBtn,`click`,e=>{_.sheet.classList.add(`zp-hidden`),R(e.currentTarget)}),P(_.sheet,`click`,e=>{e.target===_.sheet&&(_.sheet.classList.add(`zp-hidden`),R(null))}),P(_.devSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);t&&(E=t.dataset.mode||`auto`,localStorage.setItem(s,E),L(),R(t))}),P(_.qSeg,`click`,e=>{let t=e.target.closest(`.zp-seg-btn`);if(!t)return;ue=Number(t.dataset.q)||0;let n=ee[ue]||ee[0];L(),z({type:`stream_config`,maxWidth:n.maxWidth,fps:n.fps,bitrateMbps:n.bitrateMbps}),R(t)}),P(_.cmdCtrlBtn,`click`,e=>{O=!O,localStorage.setItem(l,String(O)),L(),R(e.currentTarget)}),P(_.hwImeBtn,`click`,e=>{A=!A,L(),_.sheet.classList.add(`zp-hidden`),R(e.currentTarget)}),P(_.plockBtn,`click`,e=>{_.sheet.classList.add(`zp-hidden`),document.pointerLockElement===_.videoStage?document.exitPointerLock?.():_.videoStage.requestPointerLock?.(),e.currentTarget.blur()}),P(_.fsBtn,`click`,e=>{document.fullscreenElement?document.exitFullscreen?.():h.requestFullscreen?.().catch(()=>{}),R(e.currentTarget)}),P(_.pingBtn,`click`,()=>B({type:`ping`,ts:Date.now()})),P(_.kfBtn,`click`,()=>z({type:`request_keyframe`})),P(_.relBtn,`click`,()=>H({type:`release_all`})),P(_.chatForm,`submit`,e=>{if(e.preventDefault(),!w)return;let t=_.chatInput.value.trim();t&&(z({type:`chat`,text:t}),F(`You`,t),_.chatInput.value=``)});function Ne(){if(!de){de=!0,W();try{he()}catch{}fe.forEach(e=>{try{e()}catch{}}),h.remove(),p===Pe&&(p=null),typeof ie==`function`&&ie()}}let Pe={destroy:Ne};return p=Pe,L(),Pe}export{re as openZeypier};