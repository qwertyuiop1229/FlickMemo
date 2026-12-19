import { setupStartup } from './startup.js';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { createDesktopUpdates } from './desktopUpdates.js';
import './desktopUpdates.css';

let expectedOwner = 'guest';
export const desktop = {
    receiveDirectory: () => invoke('desktop_receive_directory'),
    receiveZip: entries => invoke('desktop_receive_zip', { entries }),
    receiveForget: () => invoke('desktop_receive_abort', { id: null }),
    receiveSink: async info => {
        const { id } = await invoke('desktop_receive_begin', { name: info.name, size: info.size }); let offset = 0;
        return {
            write: async chunk => { await invoke('desktop_receive_write', chunk, { headers: { 'x-flickmemo-transfer': id, 'x-flickmemo-offset': String(offset) } }); offset += chunk.byteLength; },
            close: () => invoke('desktop_receive_finish', { id }),
            abort: () => invoke('desktop_receive_abort', { id })
        };
    },
    startupStatus: () => invoke('desktop_startup_status'),
    startupSet: enable => invoke('desktop_startup_set', { enable }),
    status: () => invoke('desktop_status', { expectedOwner }),
    settings: value => invoke('desktop_settings', { ...value, expectedOwner }),
    session: session => { expectedOwner = session?.uid || 'guest'; return invoke('desktop_session', { session }); },
    history: (offset = 0, search = '') => invoke('desktop_history', { offset, search, expectedOwner }),
    mutate: (id, action) => invoke('desktop_mutate', { id, action, expectedOwner }),
    copy: text => invoke('desktop_copy', { text }),
    importWindows: () => invoke('desktop_import', { expectedOwner }),
    login: () => invoke('desktop_login'),
    updateCheck: () => invoke('desktop_update_check'),
    updateDownload: () => invoke('desktop_update_download'),
    updateInstall: () => invoke('desktop_update_install'),
    openDownload: (section = 'windows') => invoke('desktop_open_download', { section }),
    changed: callback => listen('desktop-history-changed', callback),
    colorPick: () => invoke('desktop_color_pick'),
    colorStatus: () => invoke('desktop_color_status'),
    colorSettings: preferences => invoke('desktop_color_settings', { preferences }),
    colorClear: () => invoke('desktop_color_clear'),
    zeypierStatus: () => invoke('zeypier_host_status'),
    zeypierPairingStatus: () => invoke('zeypier_pairing_status'),
    zeypierPairBrowser: (code, comparison) => invoke('zeypier_pair_browser', { code, comparison }),
    zeypierForgetBrowser: () => invoke('zeypier_forget_browser'),
    zeypierDisplayModes: () => invoke('zeypier_display_modes'),
    zeypierSetResolution: ({ width, height, hz }) => invoke('zeypier_set_resolution', { width, height, hz }),
    zeypierStart: ({ pin = '', turnJson = '', trayOnly = false, forwardPorts = false, virtualDisplayOnly = false, allowedGames = [] } = {}) => invoke('zeypier_host_start', { pin, turnJson, trayOnly, forwardPorts, virtualDisplayOnly, allowedGames }),
    zeypierStop: () => invoke('zeypier_host_stop'),
    zeypierOpenDisplayPackage: () => invoke('zeypier_open_display_package'),
    zeypierSetDisplayMode: mode => invoke('zeypier_set_display_mode', { mode }),
    colorChanged: async callback => {
        const listeners = await Promise.all([
            listen('desktop-color-picked', event => callback(event.payload)),
            listen('desktop-color-cancelled', () => callback({ cancelled: true })),
            listen('desktop-color-started', () => callback({ active: true })),
            listen('desktop-color-error', event => callback({ error: event.payload }))
        ]);
        return () => listeners.forEach(remove => remove());
    }
};

export async function setupDesktop({ prepareClose, notify, resume = () => {}, probeConnection = async () => {} }) {
    let closing = false;
    await listen('desktop-close-requested', async () => {
        if (closing) return;
        closing = true;
        try {
            await prepareClose();
            await invoke('desktop_close');
        } catch (error) {
            await invoke('desktop_cancel_close').catch(() => {});
            notify(String(error?.message || error));
        } finally { closing = false; }
    });
    // The retained WebView keeps its DOM and listeners when hidden.
    document.documentElement.dataset.platform = 'windows';
    document.querySelector('link[rel="manifest"]')?.remove();
    for (const link of document.querySelectorAll('a[data-download-section]')) {
        link.addEventListener('click', event => {
            event.preventDefault();
            desktop.openDownload(link.dataset.downloadSection).catch(error => notify(String(error)));
        });
    }
    const diagnostic = await invoke('desktop_ready', { verified: false });
    if(!diagnostic){
        void setupStartup({ api: desktop, notify });
        const updates=createDesktopUpdates({api:desktop,prepareClose,notify});
        await listen('desktop-window-opened',()=>{ void resume(); void updates.check(); });
        void updates.check();
    }
    if (diagnostic) {
        // Runs only in a fresh native diagnostic profile. No real notes/account/clipboard.
        try {
            await probeConnection();
            const waitFor = async predicate => {
                const deadline = Date.now() + 10_000;
                while (!predicate()) {
                    if (Date.now() > deadline) throw new Error('Diagnostic UI did not become ready');
                    await new Promise(resolve => setTimeout(resolve, 20));
                }
            };
            await waitFor(() => document.getElementById('splash-screen').classList.contains('hidden'));
            document.getElementById('btn-guest-login').click();
            const editor = document.getElementById('note-body');
            await waitFor(() => !editor.disabled);
            const expected = 'FlickMemo diagnostic 日本語😀\nlocal persistence';
            if (localStorage.getItem('diagnostic-note-written')) {
                if (editor.value !== expected) throw new Error('Diagnostic memo did not survive WebView destruction');
            } else {
                editor.value = expected;
                editor.dispatchEvent(new Event('input', { bubbles: true }));
                localStorage.setItem('diagnostic-note-written', 'true');
            }
            await listen('desktop-window-opened', async () => {
                if (editor.value !== expected) { await invoke('desktop_smoke_failed', { error: 'Retained editor state changed' }); return; }
                await invoke('desktop_ready', { verified: true });
            });
            const sink = await desktop.receiveSink({ name: 'diagnostic-native.bin', size: 32771 });
            const bytes = Uint8Array.from({ length: 32768 }, (_, i) => i % 251);
            await sink.write(bytes); await sink.write(new Uint8Array([4,5,6])); await sink.close();
            await invoke('desktop_ready', { verified: true });
        } catch (error) {
            await invoke('desktop_smoke_failed', { error: String(error?.message || error) });
            throw error;
        }
    }
}
