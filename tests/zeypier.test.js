import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = new URL('../', import.meta.url);

test('FlickMemo settings modal exposes Zeypier tab without eager loading zeypierClient', async () => {
    const html = await fs.readFile(new URL('index.html', root), 'utf8');
    const dom = new JSDOM(html);
    const doc = dom.window.document;

    const tabBtn = doc.querySelector('.settings-tab-btn[data-tab="zeypier"]');
    const tabPanel = doc.getElementById('tab-content-zeypier');
    const openBtn = doc.getElementById('btn-open-zeypier');
    const turnUrl = doc.getElementById('zeypier-turn-url');
    const idleBox = doc.getElementById('zeypier-host-idle-actions');
    const pinStep = doc.getElementById('zeypier-host-pin-step');
    const runningBox = doc.getElementById('zeypier-host-running-actions');
    const startBtn = doc.getElementById('btn-zeypier-host-start');
    const stopBtn = doc.getElementById('btn-zeypier-host-stop');

    assert.ok(tabBtn, 'Zeypier tab button must exist in settings nav');
    assert.ok(tabPanel, 'Zeypier tab panel must exist');
    assert.ok(openBtn, 'Zeypier open button must exist');
    assert.ok(turnUrl, 'Optional TURN input must exist');
    assert.ok(idleBox && pinStep && runningBox, 'Step-by-step host start/pin/stop containers must exist');
    assert.ok(startBtn && stopBtn, 'Host start and stop buttons must exist in separate containers');
    assert.ok(pinStep.classList.contains('hidden'), 'Password step must start hidden until start clicked');
    assert.ok(runningBox.classList.contains('hidden'), 'Running actions (stop button) must start hidden when not running');
    assert.equal(html.includes('zeypierClient'), false, 'index.html must not eagerly load zeypierClient');
    dom.window.close();
});

test('Zeypier uses a text keyboard for older hosts and a numeric keypad only on host request', async () => {
    const dom = new JSDOM('', { url: 'https://example.test', runScripts: 'outside-only' });
    const context = dom.getInternalVMContext();
    const channels = new Map();
    const sent = [];
    let deferNextConnection = null;
    dom.window.RTCPeerConnection = class {
        addTransceiver() {}
        createDataChannel(label) {
            const channel = { readyState: 'open', send: data => sent.push(JSON.parse(data)), close() {} };
            channels.set(label, channel);
            return channel;
        }
        async createOffer() { return { type: 'offer', sdp: 'test' }; }
        async setLocalDescription() {}
        close() {}
    };
    const bindings = {
        ref: (_, path) => path,
        set: async () => {},
        push: () => {},
        onValue: (path, callback) => {
            if (path.endsWith('/host')) {
                callback({ val: () => ({ online: true, updatedAt: Date.now() }) });
            }
            return () => {};
        },
        onChildAdded: () => () => {},
        onDisconnect: () => ({ remove: async () => deferNextConnection }),
        remove: async () => {},
    };
    const source = await fs.readFile(new URL('zeypier/zeypierClient.js', root), 'utf8');
    const client = new vm.SourceTextModule(source, { context });
    const database = new vm.SyntheticModule(Object.keys(bindings), function () {
        for (const [name, value] of Object.entries(bindings)) this.setExport(name, value);
    }, { context });
    await client.link(name => name === 'firebase/database' ? database : new vm.SyntheticModule([], () => {}, { context }));
    await client.evaluate();
    const controller = client.namespace.openZeypier({ auth: { currentUser: { uid: 'test' } }, db: {} });
    try {
        const doc = dom.window.document;
        assert.equal(doc.getElementById('zp-connect-btn').disabled, false);
        assert.match(doc.getElementById('zp-host-status-text').textContent, /旧版/);
        doc.getElementById('zp-connect-btn').dispatchEvent(new dom.window.Event('click'));
        await new Promise(resolve => setImmediate(resolve));
        const control = channels.get('control');
        const input = channels.get('input');
        assert.ok(control && input);
        control.onopen();

        const password = doc.getElementById('zp-pin-input');
        const prompt = mode => ({ data: JSON.stringify({ type: 'auth_prompt', pinMode: mode }) });
        assert.equal(password.inputMode, 'text');
        input.onmessage(prompt('numeric'));
        assert.equal(password.inputMode, 'text');
        control.onmessage(prompt('numeric'));
        assert.equal(password.inputMode, 'numeric');
        control.onmessage(prompt('text'));
        assert.equal(password.inputMode, 'text');
        password.value = 'aB12@!';
        doc.getElementById('zp-pin-form').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
        assert.deepEqual(sent.at(-1), { type: 'auth', pin: 'aB12@!' });

        const layout = doc.getElementById('zp-game-layout');
        const gamepad = doc.getElementById('zp-gamepad-layer');
        layout.value = 'wuwa';
        layout.dispatchEvent(new dom.window.Event('change'));
        assert.equal(gamepad.querySelector('[data-code="KeyR"]').hidden, false);
        assert.equal(gamepad.querySelector('[data-code="Digit4"]').hidden, true);
        layout.value = 'genshin';
        layout.dispatchEvent(new dom.window.Event('change'));
        assert.equal(gamepad.querySelector('[data-code="KeyR"]').hidden, true);
        assert.equal(gamepad.querySelector('[data-code="Digit4"]').hidden, false);

        doc.getElementById('zp-cancel-pin-btn').dispatchEvent(new dom.window.Event('click'));
        let finishStaleSetup;
        deferNextConnection = new Promise(resolve => { finishStaleSetup = resolve; });
        doc.getElementById('zp-connect-btn').dispatchEvent(new dom.window.Event('click'));
        deferNextConnection = null;
        doc.getElementById('zp-connect-btn').dispatchEvent(new dom.window.Event('click'));
        await new Promise(resolve => setImmediate(resolve));
        const nextControl = channels.get('control');
        assert.notEqual(nextControl, control);
        nextControl.onopen();
        control.onclose();
        finishStaleSetup();
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(channels.get('control'), nextControl);
        assert.equal(doc.getElementById('zp-pin-card').classList.contains('zp-hidden'), false);
    } finally {
        controller.destroy();
        dom.window.close();
    }
});

test('FlickMemo database.rules.json isolates zeypierRooms per uid without altering users or public_rooms', async () => {
    const rules = JSON.parse(await fs.readFile(new URL('database.rules.json', root), 'utf8'));
    assert.ok(rules.rules.users?.$uid, 'users rules must remain intact');
    assert.ok(rules.rules.public_rooms?.$roomId, 'public_rooms rules must remain intact');
    assert.equal(rules.rules.zeypierRooms?.$uid?.['.read'], 'auth != null && auth.uid === $uid');
    assert.equal(rules.rules.zeypierRooms?.$uid?.['.write'], 'auth != null && auth.uid === $uid');
});

test('Zeypier overlay follows FlickMemo theme tokens and includes multi-monitor, disconnect, gamepad, and ICE buffering', async () => {
    const css = await fs.readFile(new URL('zeypier/zeypier.css', root), 'utf8');
    const js = await fs.readFile(new URL('zeypier/zeypierClient.js', root), 'utf8');

    assert.equal(css.includes('#0842a0'), false, 'zeypier.css must not fall back to unrelated blue accent');
    assert.ok(css.includes('var(--m3-primary'), 'zeypier.css must use FlickMemo primary token');
    for (const id of ['zp-mon-btn', 'zp-disconnect-overlay', 'zp-conn-banner', 'zp-gamepad-layer', 'zp-clip-push-btn', 'zp-sens-range']) {
        assert.ok(js.includes(id), `zeypierClient.js must include ${id}`);
    }
    assert.ok(js.includes('pendingRemoteCands'), 'zeypierClient.js must buffer remote ICE candidates until remoteDescription is set');
});
