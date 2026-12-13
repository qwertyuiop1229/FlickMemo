import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';

const exec = promisify(execFile);

// An already-open Web or PWA session can lazy-load an old hashed chunk after
// Hosting moves to the next release. Keep those files at their original URLs.
export async function retainWebReleaseAssets(root, head) {
    const git = async (...args) => (await exec('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 })).stdout.trim();
    const first = (await git('log', '--format=%H', '--diff-filter=A', head, '--', 'zeypier/zeypierClient.js'))
        .split(/\s+/).filter(Boolean).at(-1);
    if (!first) return 0;

    const previousReleases = (await git('log', '--first-parent', '--format=%H',
        '--grep=^release: Web and Windows v', `${first}..${head}`)).split(/\s+/).filter(Boolean);
    const commits = [...new Set([...previousReleases, first])].filter(commit => commit !== head);
    const directory = path.join(root, 'dist', 'assets');
    const present = new Set(await fs.readdir(directory));
    let added = 0;

    for (const commit of commits) {
        const entries = (await git('ls-tree', '-r', '--name-only', commit, '--', 'dist/assets'))
            .split('\n').map(file => file.trim()).filter(Boolean);
        if (!entries.some(file => /^dist\/assets\/zeypierClient-[\w-]+\.js$/.test(file))) continue;
        for (const file of entries) {
            if (!/^dist\/assets\/[\w.-]+$/.test(file)) throw new Error(`Unsupported release asset: ${file}`);
            const name = path.posix.basename(file);
            if (present.has(name)) continue;
            const { stdout: bytes } = await exec('git', ['show', `${commit}:${file}`], {
                cwd: root, encoding: 'buffer', maxBuffer: 16 * 1024 * 1024
            });
            await fs.writeFile(path.join(directory, name), bytes, { flag: 'wx' });
            present.add(name);
            added++;
        }
    }
    return added;
}
