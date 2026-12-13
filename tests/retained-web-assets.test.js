import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { retainWebReleaseAssets } from '../scripts/retain-web-release-assets.mjs';

test('a Web release keeps lazy chunks and their dependencies from older Zeypier releases', async t => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'flickmemo-release-test-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const commit = title => {
        git('add', '.');
        git('-c', 'user.name=Release Test', '-c', 'user.email=release-test@example.invalid', 'commit', '-m', title);
    };
    git('init');
    const assets = path.join(root, 'dist', 'assets');
    await fs.mkdir(assets, { recursive: true });
    await fs.mkdir(path.join(root, 'zeypier'));
    await fs.writeFile(path.join(root, 'zeypier', 'zeypierClient.js'), 'export {};');
    await fs.writeFile(path.join(assets, 'zeypierClient-old.js'), 'import "./shared-old.js";');
    await fs.writeFile(path.join(assets, 'shared-old.js'), 'export {};');
    commit('release: Web and Windows v1.0.0');
    await fs.unlink(path.join(assets, 'zeypierClient-old.js'));
    await fs.unlink(path.join(assets, 'shared-old.js'));
    await fs.writeFile(path.join(assets, 'zeypierClient-new.js'), 'export {};');
    commit('release: Web and Windows v1.0.1');

    const head = git('rev-parse', 'HEAD');
    assert.equal(await retainWebReleaseAssets(root, head), 2);
    assert.equal(await fs.readFile(path.join(assets, 'zeypierClient-old.js'), 'utf8'), 'import "./shared-old.js";');
    assert.equal(await fs.readFile(path.join(assets, 'shared-old.js'), 'utf8'), 'export {};');
    assert.equal(await fs.readFile(path.join(assets, 'zeypierClient-new.js'), 'utf8'), 'export {};');
    assert.equal(await retainWebReleaseAssets(root, head), 0);
});
