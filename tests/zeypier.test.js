import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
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
