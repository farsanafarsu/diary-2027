/* =========================================================
   Store — IndexedDB persistence with optional PIN encryption
   Each page has one record: { f: {fields}, ink: [strokes], items: [stickers] }
   Special records: "global" (name etc.), "meta" (bookmarks, extra pages)
   ========================================================= */
'use strict';

const Store = (() => {
  const DB_NAME = 'mydiary2027';
  const OS = 'records';
  const SEC_KEY = 'd27-security';
  const ITER = 210000;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  let db = null;
  let key = null;            // CryptoKey when unlocked with PIN
  const cache = new Map();   // id -> record (plain)
  const dirty = new Set();
  let timer = null;
  let onStatus = () => {};

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const os = mode => db.transaction(OS, mode).objectStore(OS);

  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(OS);
      r.onsuccess = () => { db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  }

  /* ---------- crypto helpers ---------- */
  const b64 = u8 => { let s = ''; u8.forEach(b => s += String.fromCharCode(b)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const security = () => { try { return JSON.parse(localStorage.getItem(SEC_KEY)); } catch { return null; } };
  const cryptoOK = () => !!(window.crypto && crypto.subtle);

  async function derive(pin, salt) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptWith(k, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj)));
    return { __enc: 1, iv, ct: new Uint8Array(ct) };
  }
  async function decryptWith(k, rec) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, k, rec.ct);
    return JSON.parse(dec.decode(pt));
  }

  /* ---------- loading ---------- */
  async function readAll() {
    const store = os('readonly');
    const [keys, vals] = await Promise.all([req(store.getAllKeys()), req(store.getAll())]);
    return keys.map((k, i) => [k, vals[i]]);
  }
  async function load() {
    cache.clear();
    for (const [id, raw] of await readAll()) {
      if (raw && raw.__enc) {
        if (!key) continue;
        try { cache.set(id, await decryptWith(key, raw)); } catch (e) { console.warn('decrypt failed', id); }
      } else cache.set(id, raw);
    }
  }

  /* ---------- record access ---------- */
  function rec(id) {
    let r = cache.get(id);
    if (!r) { r = { f: {}, ink: [], items: [] }; cache.set(id, r); }
    r.f ||= {}; r.ink ||= []; r.items ||= [];
    return r;
  }
  const peek = id => cache.get(id);
  const getField = (id, f) => { const r = cache.get(id); return r && r.f ? r.f[f] : undefined; };
  function setField(id, f, v) {
    const r = rec(id);
    if (v === '' || v === false || v === null || v === undefined) delete r.f[f]; else r.f[f] = v;
    touch(id);
  }
  function touch(id) {
    dirty.add(id);
    onStatus('saving');
    clearTimeout(timer);
    timer = setTimeout(flush, 450);
  }
  async function flush() {
    clearTimeout(timer);
    if (!dirty.size || !db) { onStatus('saved'); return; }
    const ids = [...dirty]; dirty.clear();
    const out = [];
    for (const id of ids) {
      const r = cache.get(id);
      out.push([id, r === undefined ? undefined : (key ? await encryptWith(key, r) : r)]);
    }
    await new Promise((res, rej) => {
      const t = db.transaction(OS, 'readwrite'); const s = t.objectStore(OS);
      out.forEach(([id, v]) => v === undefined ? s.delete(id) : s.put(v, id));
      t.oncomplete = res; t.onerror = () => rej(t.error);
    }).then(() => onStatus('saved')).catch(e => { console.error(e); onStatus('error'); });
  }
  function remove(id) { cache.delete(id); touch(id); }

  /* ---------- PIN ---------- */
  const hasPin = () => !!security();
  const isLocked = () => hasPin() && !key;

  async function unlock(pin) {
    const sec = security();
    if (!sec) return true;
    const k = await derive(pin, unb64(sec.salt));
    try {
      const chk = await decryptWith(k, { iv: unb64(sec.iv), ct: unb64(sec.ct) });
      if (chk !== 'diary-2027-ok') return false;
    } catch { return false; }
    key = k;
    await load();
    return true;
  }
  async function rewriteAll() {
    const entries = [...cache.entries()];
    const out = [];
    for (const [id, r] of entries) out.push([id, key ? await encryptWith(key, r) : r]);
    await new Promise((res, rej) => {
      const t = db.transaction(OS, 'readwrite'); const s = t.objectStore(OS);
      s.clear(); out.forEach(([id, v]) => s.put(v, id));
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
  }
  async function setPin(pin) {
    if (!cryptoOK()) throw new Error('Encryption is not available in this browser context (use https or localhost).');
    await flush();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const k = await derive(pin, salt);
    const chk = await encryptWith(k, 'diary-2027-ok');
    key = k;
    await rewriteAll();
    localStorage.setItem(SEC_KEY, JSON.stringify({ salt: b64(salt), iv: b64(chk.iv), ct: b64(chk.ct) }));
  }
  async function removePin() {
    await flush();
    key = null;
    localStorage.removeItem(SEC_KEY);
    await rewriteAll();
  }
  async function lock() {
    if (!hasPin()) return;
    await flush();
    key = null;
    cache.clear();
  }

  /* ---------- backup ---------- */
  async function exportAll(settings) {
    await flush();
    const records = {};
    for (const [id, r] of cache) records[id] = r;
    return { app: 'my-diary-2027', version: 1, exported: new Date().toISOString(), settings, records };
  }
  async function importAll(data) {
    if (!data || data.app !== 'my-diary-2027' || !data.records) throw new Error('This file is not a My Diary 2027 backup.');
    cache.clear();
    for (const [id, r] of Object.entries(data.records)) cache.set(id, r);
    await rewriteAll();
  }
  async function eraseAll() {
    cache.clear(); dirty.clear(); key = null;
    localStorage.removeItem(SEC_KEY);
    await new Promise((res, rej) => { const t = db.transaction(OS, 'readwrite'); t.objectStore(OS).clear(); t.oncomplete = res; t.onerror = () => rej(t.error); });
  }

  return {
    open, load, rec, peek, getField, setField, touch, flush, remove,
    hasPin, isLocked, unlock, setPin, removePin, lock, cryptoOK,
    exportAll, importAll, eraseAll,
    entries: () => cache.entries(),
    set onStatus(fn) { onStatus = fn; },
  };
})();
