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

    assert.ok(tabBtn, 'Zeypier tab button must exist in settings nav');
    assert.ok(tabPanel, 'Zeypier tab panel must exist');
    assert.ok(openBtn, 'Zeypier open button must exist');
    assert.ok(turnUrl, 'Optional TURN input must exist');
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
