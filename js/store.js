/* Ukládání v prohlížeči (IndexedDB). Když ho prohlížeč nedovolí, drží data jen v paměti a appka to řekne. */
NZ.def('store', function (NZ, root) {
'use strict';
const S = { mode: 'none' }; let db = null; const mem = { m: new Map(), img: new Map(), kv: new Map() };
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
S.open = async () => {
  try {
    db = await new Promise((ok, no) => { const r = root.indexedDB.open('nesleduje-zpet', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('m', { keyPath: 'id' }); d.createObjectStore('img'); d.createObjectStore('kv'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); setTimeout(() => no(new Error('timeout')), 4000); });
    db.onversionchange = () => db.close(); S.mode = 'idb';
  } catch (e) { db = null; S.mode = 'mem'; }
  return S.mode;
};
const tx = (st, mode, f) => { if (!db) return f(null); const t = db.transaction(st, mode), o = t.objectStore(st), r = f(o); return mode === 'readonly' ? r : new Promise((ok, no) => { t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('abort')); }); };
S.all = async () => (db ? await tx('m', 'readonly', o => req(o.getAll())) : [...mem.m.values()]).sort((a, b) => a.at < b.at ? -1 : 1);
S.putM = m => db ? tx('m', 'readwrite', o => o.put(m)) : mem.m.set(m.id, m);
S.delM = async id => { if (db) await tx('m', 'readwrite', o => o.delete(id)); else mem.m.delete(id); await S.delImgs(id); };
/* Safari v anonymním okně neumí do databáze uložit Blob, proto ukládáme holá data. */
S.putImg = async (k, b) => { if (!db) { mem.img.set(k, b); return; } const v = { t: b.type, b: await b.arrayBuffer() }; await tx('img', 'readwrite', o => o.put(v, k)); };
S.getImg = async k => { if (!db) return mem.img.get(k); const v = await tx('img', 'readonly', o => req(o.get(k))); return v && v.b ? new Blob([v.b], { type: v.t }) : v; };
S.delImgs = async id => { if (!db) { for (const k of [...mem.img.keys()]) if (k.startsWith(id + '/')) mem.img.delete(k); return; } await tx('img', 'readwrite', o => o.delete(IDBKeyRange.bound(id + '/', id + '/\uffff'))); };
S.get = async k => db ? tx('kv', 'readonly', o => req(o.get(k))) : mem.kv.get(k);
S.set = (k, v) => db ? tx('kv', 'readwrite', o => o.put(v, k)) : mem.kv.set(k, v);
S.wipe = async () => { if (!db) { mem.m.clear(); mem.img.clear(); mem.kv.clear(); return; } for (const st of ['m', 'img', 'kv']) await tx(st, 'readwrite', o => o.clear()); };
S.size = async () => { try { const e = await navigator.storage.estimate(); return e.usage || 0; } catch (e) { return 0; } };
S.keep = async () => { try { return await navigator.storage.persist(); } catch (e) { return false; } };
NZ.store = S;
});
