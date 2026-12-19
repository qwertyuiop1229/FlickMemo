function readOrSave(db, keyPair) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keys', keyPair ? 'readwrite' : 'readonly');
    const keys = tx.objectStore('keys');
    const request = keys.get('admin-pairing');
    let result;
    request.onsuccess = () => {
      result = request.result || keyPair;
      if (!request.result && keyPair) keys.add(keyPair, 'admin-pairing');
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('端末情報を保存できません'));
  });
}

const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');

function openPairingDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('zeypier-admin-pairing', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAdminPairingCode() {
  const db = await openPairingDatabase();
  try {
    let keyPair = await readOrSave(db);
    if (!keyPair) {
      keyPair = await readOrSave(db, await crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'],
      ));
    }
    const publicKey = await crypto.subtle.exportKey('raw', keyPair.publicKey);
    const fingerprint = hex(await crypto.subtle.digest('SHA-256', publicKey));
    return { code: `zp1-${hex(publicKey)}`, fingerprint };
  } finally {
    db.close();
  }
}

export async function signBrowserProof(nonce, game = '') {
  if (typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(nonce)) throw new Error('無効な照合要求');
  const db = await openPairingDatabase();
  try {
    const keys = await readOrSave(db);
    if (!keys?.privateKey) throw new Error('このブラウザーにペアリング鍵がありません');
    const prefix = game ? `zeypier-game-launch-v1:${game}:` : 'zeypier-browser-proof-v1:';
    const data = new TextEncoder().encode(prefix + nonce);
    const proof = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, data);
    return btoa(String.fromCharCode(...new Uint8Array(proof)));
  } finally {
    db.close();
  }
}
