/* Čtení nahrávky: spojuje dekódování (reader-video) a rozpoznávání (reader-core).
   Běží ve workeru. Když prohlížeč WebCodecs nebo formát videa neumí, přehraje video zrychleně na stránce. */
NZ.def('reader-job', function (NZ, root) {
'use strict';
const E = NZ.video.VideoError;
function checkSize(w, h) {
  if (h <= w) throw new E('shape', 'Nahrávka je na šířku. Seznam nahraj s telefonem nastojato.');
  if (w < 560) throw new E('small', `Nahrávka má jen ${w} × ${h} px, to je na čtení jmen málo. Pošli si původní soubor, ne kopii z WhatsAppu nebo Messengeru.`);
}
/* Co říct, když jsme nic nepřečetli */
function empty() { return new E('unreadable', 'V nahrávce jsem nenašel seznam sledujících. Otevři na svém profilu Sledující nebo Sleduji a nahraj, jak seznamem projíždíš.'); }

/* Výsledek: {lists: [{kind, items, unread, gaps, head, sheets…}], frames, ms, duration, width, height} */
NZ.readRecording = function (w, h, extra = {}) {
  const sheets = new Map();
  const rec = NZ.reader.createRecording(w, h, { ...extra, onCrop: (ses, tr, img, yc, st) => { try { let s = sheets.get(ses); if (!s) sheets.set(ses, s = NZ.video.createSheets()); return { k: s.put(tr, img, yc, st) }; } catch (e) { return null; } } });
  rec.collect = async () => { const out = []; for (const { s, r } of rec.finish()) { r.sheets = sheets.has(s) ? await sheets.get(s).finish() : null; out.push(r); } return out; };
  return rec;
};
NZ.readJob = async function (file, { signal, progress }) {
  await NZ.loadFaces();
  const V = await NZ.video.openVideo(file); checkSize(V.rot % 180 ? V.height : V.width, V.rot % 180 ? V.width : V.height);
  if (V.rot) throw new E('codec', 'Otočenou nahrávku přečtu přehráním.');
  const run = async (level, every, again) => {
    let tick = 0; const t0 = performance.now(), rec = NZ.readRecording(V.width, V.height);
    const frames = await NZ.video.decodeVideo(file, V, level, (img, t) => {
      const r = rec.push(img, t), now = performance.now();
      if (now - tick > 90) { tick = now; progress({ at: t / V.duration, count: rec.count(), last: r && r.last, kind: rec.kind, again }); }
    }, signal, every);
    return { lists: await rec.collect(), frames, duration: V.duration, ms: performance.now() - t0, level, width: V.width, height: V.height, way: 'webcodecs' };
  }, holes = r => r.lists.reduce((s, l) => s + l.gaps.length, 0), names = r => r.lists.reduce((s, l) => s + l.items.length, 0);
  let err = null;
  for (let level = V.level; level >= 0; level--) {
    try {
      let r = await run(level, 1 / 9, false); if (!r.lists.length) { if (level) continue; throw empty(); }
      // seznam někde proletěl moc rychle: přečteme úplně každý snímek a vezmeme lepší výsledek
      if (holes(r)) { const q = await run(0, 0, true).catch(e => { if (e.name === 'AbortError') throw e; return null; }); if (q) { q.ms += r.ms; if (holes(q) < holes(r) || (holes(q) === holes(r) && names(q) > names(r))) r = q; else r.ms = q.ms; } }
      r.ms = Math.round(r.ms); return r;
    } catch (e) { if (e.name === 'AbortError' || ['codec', 'unreadable', 'font'].includes(e.code)) throw e; err = e; }
  }
  throw err || empty();
};
});

/* Část, která běží na stránce */
(function () {
'use strict';
function workerMain() {
  let ctl = null;
  self.onmessage = async e => {
    if (e.data.stop) { if (ctl) ctl.abort(); return; }
    ctl = new AbortController();
    try { self.postMessage({ result: await NZ.readJob(e.data.file, { signal: ctl.signal, progress: p => self.postMessage({ progress: p }) }) }); }
    catch (x) { self.postMessage({ error: { name: x.name, code: x.code || '', message: x.message } }); }
  };
}
function inWorker(file, { signal, progress }) {
  return new Promise((ok, no) => {
    let w; try { w = NZ.spawn(['reader-glyphs', 'reader-core', 'reader-fonts', 'reader-video', 'reader-job'], workerMain); } catch (e) { e.code = 'worker'; no(e); return; }
    const end = f => { signal.removeEventListener('abort', stop); w.terminate(); f(); };
    const stop = () => { w.postMessage({ stop: 1 }); setTimeout(() => end(() => no(new DOMException('Čtení zrušeno.', 'AbortError'))), 400); };
    signal.addEventListener('abort', stop, { once: true });
    w.onmessage = e => { const m = e.data; if (m.progress) progress(m.progress); else if (m.result) end(() => ok(m.result)); else if (m.error) end(() => { const x = m.error.name === 'AbortError' ? new DOMException(m.error.message, 'AbortError') : Object.assign(new Error(m.error.message), { code: m.error.code }); no(x); }); };
    w.onerror = e => end(() => no(Object.assign(new Error(e.message || 'Čtečku se nepodařilo spustit.'), { code: 'worker' })));
    w.postMessage({ file });
  });
}

/* Záložní cesta: zrychlené přehrání. Rychlost se řídí tím, jak stíháme číst. */
async function byPlaying(file, { signal, progress }) {
  await NZ.loadFaces();
  const E = NZ.video.VideoError, src = URL.createObjectURL(file), v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v);
  let raf = 0, watch = 0, off = () => { };
  try {
    return await new Promise((ok, no) => {
      let over = false, ses, cv, cx, Y, lastT = -1, seen = performance.now(), busy = 0, retry = -9, tries = 0, tick = 0, frames = 0; const t0 = performance.now();
      const fail = e => { if (!over) { over = true; no(e); } };
      const stop = () => fail(new DOMException('Čtení zrušeno.', 'AbortError')); signal.addEventListener('abort', stop, { once: true }); off = () => signal.removeEventListener('abort', stop);
      v.onerror = () => fail(new E('codec', /iPhone|iPad|Mac/.test(navigator.userAgent) ? 'Tuhle nahrávku prohlížeč nepřehraje. Zkus Safari nebo Chrome.' : 'Tenhle prohlížeč formát nahrávky z iPhonu nepřehraje. Otevři stránku v Chromu nebo Edgi, případně přímo v iPhonu v Safari.'));
      v.onloadedmetadata = () => {
        const w = v.videoWidth, h = v.videoHeight; try { checkVideo(w, h, v.duration); } catch (e) { fail(e); return; }
        cv = document.createElement('canvas'); cv.width = w; cv.height = h; cx = cv.getContext('2d', { alpha: false, willReadFrequently: true }); Y = new Uint8Array(w * h);
        ses = NZ.readRecording(w, h, {
          retryGap: t => { if (tries > 2 && t - retry < 2) return false; tries = t - retry < 2 ? tries + 1 : 1; retry = t; v.playbackRate = Math.max(.5, v.playbackRate * .5); v.currentTime = Math.max(0, t - 1.2); return true; }
        });
        v.playbackRate = 2;
      };
      const read = t => {
        if (over || !ses || v.readyState < 2 || Math.abs(t - lastT) < .03) return; const a = performance.now(); seen = a; lastT = t; frames++;
        try { cx.drawImage(v, 0, 0, cv.width, cv.height); const r = ses.push(NZ.video.fromRGBA(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, Y), t);
          if (a - tick > 90) { tick = a; progress({ at: t / v.duration, count: ses.count(), last: r && r.last, kind: ses.kind }); } } catch (e) { fail(e); return; }
        busy = busy * .9 + (performance.now() - a) * .1; const want = Math.max(1, Math.min(6, 110 / Math.max(12, busy))); if (t - retry > 1.5) v.playbackRate += (want - v.playbackRate) * .1;
      };
      const loop = (_, info) => { if (over) return; read(info && info.mediaTime !== undefined ? info.mediaTime : v.currentTime); raf = v.requestVideoFrameCallback ? v.requestVideoFrameCallback(loop) : requestAnimationFrame(loop); };
      v.onloadeddata = () => { if (over) return; loop(); v.play().catch(() => fail(new E('play', 'Prohlížeč zastavil přehrávání. Spusť čtení znovu.'))); };
      v.onended = async () => { if (over) return; over = true; const lists = await ses.collect(); if (!lists.length) { no(new E('unreadable', 'V nahrávce jsem nenašel seznam sledujících. Otevři na svém profilu Sledující nebo Sleduji a nahraj, jak seznamem projíždíš.')); return; }
        ok({ lists, frames, duration: v.duration, ms: Math.round(performance.now() - t0), width: cv.width, height: cv.height, way: 'video' }); };
      watch = setInterval(() => { if (!over && performance.now() - seen > 25000) fail(new E('stalled', 'Čtení se zastavilo. Nech stránku otevřenou a v popředí a spusť ho znovu.')); }, 2000);
      v.src = src; v.load();
    });
  } finally { off(); clearInterval(watch); if (raf) { if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(raf); else cancelAnimationFrame(raf); } v.onerror = v.onended = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(src); }
}
function checkVideo(w, h, d) {
  const E = NZ.video.VideoError; if (h <= w) throw new E('shape', 'Nahrávka je na šířku. Seznam nahraj s telefonem nastojato.');
  if (w < 560) throw new E('small', `Nahrávka má jen ${w} × ${h} px, to je na čtení jmen málo. Pošli si původní soubor, ne kopii z WhatsAppu nebo Messengeru.`);
  if (!isFinite(d) || d <= 0) throw new E('format', 'Délku nahrávky se nepodařilo zjistit.');
}

NZ.readVideo = async function (file, { signal = new AbortController().signal, progress = () => { }, way } = {}) {
  if (way !== 'video' && typeof VideoDecoder !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try { return await inWorker(file, { signal, progress }); }
    catch (e) { if (!['codec', 'worker', 'decode', 'fragment', 'format'].includes(e.code)) throw e; }
  }
  return byPlaying(file, { signal, progress });
};
})();
