/* Otevření nahrávky a její dekódování.
   Nahrávka z iPhonu má v souboru vyznačeno, které snímky žádný jiný snímek nepotřebuje.
   Přeskočíme je ještě před dekódováním: obraz zbylých snímků se tím nezmění a práce je čtvrtinová. */
NZ.def('reader-video', function (NZ, root) {
'use strict';

/* ---------- MP4 / MOV bez knihoven ---------- */
const u32 = (d, p) => d.getUint32(p), tag = (d, p) => String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3));
async function slice(file, a, b) { return new DataView(await file.slice(a, b).arrayBuffer()); }
function* boxes(d, from, to) {
  let p = from;
  while (p + 8 <= to) {
    let n = u32(d, p), h = 8; const t = tag(d, p + 4);
    if (n === 1) { n = Number(d.getBigUint64(p + 8)); h = 16; } else if (n === 0) n = to - p;
    if (n < h) return; yield { t, a: p + h, b: Math.min(to, p + n) }; p += n;
  }
}
function find(d, path, from, to) {
  for (const x of boxes(d, from, to)) if (x.t === path[0]) return path.length === 1 ? x : find(d, path.slice(1), x.a, x.b);
  return null;
}
class VideoError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

async function openVideo(file) {
  let p = 0, moov = null, frag = false;
  while (p + 8 <= file.size) {
    const h = await slice(file, p, Math.min(file.size, p + 16)); let n = u32(h, 0); const t = tag(h, 4);
    if (n === 1 && h.byteLength >= 16) n = Number(h.getBigUint64(8)); else if (n === 0) n = file.size - p;
    if (n < 8 || !/^[\w .\-©]{4}$/.test(t)) break;
    if (t === 'moov') moov = [p, p + n]; if (t === 'moof') frag = true;
    p += n; if (moov && frag) break;
  }
  if (!moov) throw new VideoError('format', 'Tenhle soubor nejde otevřít jako nahrávka obrazovky.');
  const d = await slice(file, moov[0], moov[1]), top = { a: 8, b: d.byteLength };
  let best = null;
  for (const tr of boxes(d, top.a, top.b)) {
    if (tr.t !== 'trak') continue; const hd = find(d, ['mdia', 'hdlr'], tr.a, tr.b);
    if (hd && tag(d, hd.a + 8) === 'vide') { best = tr; break; }
  }
  if (!best) throw new VideoError('format', 'V souboru není žádné video.');
  const stbl = find(d, ['mdia', 'minf', 'stbl'], best.a, best.b), B = {}; for (const x of boxes(d, stbl.a, stbl.b)) B[x.t] = x;
  const md = find(d, ['mdia', 'mdhd'], best.a, best.b), v1 = d.getUint8(md.a) === 1, scale = u32(d, md.a + (v1 ? 20 : 12));
  const tk = find(d, ['tkhd'], best.a, best.b), m = tk.a + (d.getUint8(tk.a) === 1 ? 52 : 40), rot = d.getInt32(m) === 0 ? (d.getInt32(m + 4) > 0 ? 90 : 270) : d.getInt32(m) < 0 ? 180 : 0;

  // kodek
  const e = B.stsd.a + 8, kind = tag(d, e + 4), width = d.getUint16(e + 32), height = d.getUint16(e + 34); let codec = '', desc = null;
  const cfg = {}; for (const x of boxes(d, e + 86, e + u32(d, e))) cfg[x.t] = x;
  const hex = n => n.toString(16).padStart(2, '0'), raw = x => new Uint8Array(d.buffer.slice(d.byteOffset + x.a, d.byteOffset + x.b));
  if (cfg.hvcC) {
    const c = raw(cfg.hvcC); desc = c; const sp = ['', 'A', 'B', 'C'][c[1] >> 6], comp = ((c[2] << 24) | (c[3] << 16) | (c[4] << 8) | c[5]) >>> 0; let r = 0; for (let i = 0; i < 32; i++) if (comp & (1 << i)) r |= 1 << (31 - i);
    const con = Array.from(c.slice(6, 12)); while (con.length && !con[con.length - 1]) con.pop();
    codec = `${kind === 'hev1' ? 'hev1' : 'hvc1'}.${sp}${c[1] & 31}.${(r >>> 0).toString(16).toUpperCase()}.${c[1] & 32 ? 'H' : 'L'}${c[12]}${con.map(q => '.' + q.toString(16).toUpperCase()).join('')}`;
  } else if (cfg.avcC) { const c = raw(cfg.avcC); desc = c; codec = 'avc1.' + hex(c[1]) + hex(c[2]) + hex(c[3]); }
  else if (cfg.vpcC) { const c = raw(cfg.vpcC); codec = `vp09.${String(c[4]).padStart(2, '0')}.${String(c[5]).padStart(2, '0')}.${String(c[6] >> 4).padStart(2, '0')}`; }
  else if (cfg.av1C) { const c = raw(cfg.av1C); desc = null; codec = `av01.${c[1] >> 5}.${String(c[1] & 31).padStart(2, '0')}${c[2] & 128 ? 'H' : 'M'}.08`; }

  // tabulky vzorků
  const n = u32(d, B.stsz.a + 8), one = u32(d, B.stsz.a + 4), size = new Uint32Array(n), off = new Float64Array(n), pts = new Float64Array(n), key = new Uint8Array(n), free = new Uint8Array(n);
  for (let i = 0; i < n; i++) size[i] = one || u32(d, B.stsz.a + 12 + 4 * i);
  if (!n) throw new VideoError('fragment', 'Tahle nahrávka je uložená po částech a přímo ji číst neumím.');
  const co = B.co64 || B.stco, wide = !!B.co64, nc = u32(d, co.a + 4), ns = u32(d, B.stsc.a + 4); let i = 0, q = 0;
  for (let c = 0; c < nc; c++) {
    while (q + 1 < ns && u32(d, B.stsc.a + 8 + 12 * (q + 1)) <= c + 1) q++;
    let o = wide ? Number(d.getBigUint64(co.a + 8 + 8 * c)) : u32(d, co.a + 8 + 4 * c);
    for (let k = u32(d, B.stsc.a + 12 + 12 * q); k > 0 && i < n; k--) { off[i] = o; o += size[i++]; }
  }
  i = 0; let t = 0; for (let k = 0, m2 = u32(d, B.stts.a + 4); k < m2; k++) for (let c = u32(d, B.stts.a + 8 + 8 * k), dt = u32(d, B.stts.a + 12 + 8 * k); c > 0 && i < n; c--) { pts[i++] = t; t += dt; }
  if (B.ctts) { i = 0; for (let k = 0, m2 = u32(d, B.ctts.a + 4); k < m2; k++) for (let c = u32(d, B.ctts.a + 8 + 8 * k), o = d.getInt32(B.ctts.a + 12 + 8 * k); c > 0 && i < n; c--) pts[i++] += o; }
  if (B.stss) for (let k = 0, m2 = u32(d, B.stss.a + 4); k < m2; k++) key[u32(d, B.stss.a + 8 + 4 * k) - 1] = 1; else key.fill(1);
  let nf = 0; if (B.sdtp) for (let k = 0; k < n; k++) if ((d.getUint8(B.sdtp.a + 4 + k) >> 2 & 3) === 2) { free[k] = 1; nf++; }
  let lo = Infinity; for (let k = 0; k < n; k++) if (pts[k] < lo) lo = pts[k];
  for (let k = 0; k < n; k++) pts[k] = (pts[k] - lo) / scale;

  /* Které snímky dekódovat. Úroveň 2: jen snímky, které jdou v čase dopředu (u iPhonu každý čtvrtý).
     Úroveň 1: bez výslovně postradatelných. Úroveň 0: všechny. */
  let max = -1; const ahead = new Uint8Array(n); let na = 0; for (let k = 0; k < n; k++) if (pts[k] > max) { ahead[k] = 1; na++; max = pts[k]; }
  const level = nf > n * .3 && na < n * .6 ? 2 : nf ? 1 : 0;
  const pick = lvl => { const out = []; for (let k = 0; k < n; k++) if (lvl === 2 ? ahead[k] : lvl === 1 ? !free[k] : 1) out.push(k); return out; };
  return { codec, desc, width, height, rot, n, size, off, pts, key, duration: max, level, pick };
}

/* ---------- dekódování přes WebCodecs ---------- */
/* onFrame(img, čas, snímek) dostane jasovou složku a funkci pro barvu. Vrací počet snímků. */
/* every: nejkratší odstup čtených snímků v sekundách. Osm za sekundu stačí i na velmi rychlé projíždění. */
async function decodeVideo(file, V, level, onFrame, signal, every = 0) {
  const conf = { codec: V.codec, codedWidth: V.width, codedHeight: V.height, optimizeForLatency: false }; if (V.desc) conf.description = V.desc;
  let sup = null; try { sup = await VideoDecoder.isConfigSupported(conf); } catch (e) { }
  if (!sup || !sup.supported) throw new VideoError('codec', 'Prohlížeč neumí přehrát formát ' + V.codec.slice(0, 4) + '.');
  const list = V.pick(level), wait = []; let fail = null, frames = 0, done = false; const waiting = new Set();
  const poke = () => { for (const f of [...waiting]) f(); }, sleep = () => new Promise(r => { const f = () => { waiting.delete(f); clearTimeout(t); r(); }, t = setTimeout(f, 250); waiting.add(f); });
  const dec = new VideoDecoder({ output: f => { wait.push(f); poke(); }, error: e => { fail = e; poke(); } });
  dec.configure(conf);
  const planes = createPlanes(); let last = -9;
  const consume = (async () => {
    while (!fail && !signal.aborted) {
      const f = wait.shift(); if (!f) { if (done) break; await sleep(); continue; }
      const t = f.timestamp / 1e6; if (every && t >= last && t - last < every && (wait.length || !done)) { f.close(); poke(); continue; } last = t;
      try { const img = await planes.read(f); frames++; onFrame(img, f.timestamp / 1e6, f); } catch (e) { fail = e; } finally { f.close(); }
      poke();
    }
    for (const f of wait) f.close(); wait.length = 0;
  })();
  try {
    const CH = 6 << 20; let buf = null, ba = 0, bb = 0;
    for (let k = 0; k < list.length && !fail && !signal.aborted; k++) {
      const s = list[k], a = V.off[s], b = a + V.size[s];
      if (!buf || a < ba || b > bb) { ba = a; bb = Math.min(file.size, Math.max(b, a + CH)); buf = new Uint8Array(await file.slice(ba, bb).arrayBuffer()); }
      while ((dec.decodeQueueSize > 12 || wait.length > 5) && !fail && !signal.aborted) await sleep();
      if (fail || signal.aborted) break;
      dec.decode(new EncodedVideoChunk({ type: V.key[s] ? 'key' : 'delta', timestamp: Math.round(V.pts[s] * 1e6), data: buf.subarray(a - ba, b - ba) }));
    }
    if (!fail && !signal.aborted) await Promise.race([dec.flush().catch(e => { fail = fail || e; }), new Promise(r => { const t = setInterval(() => { if (fail || signal.aborted) { clearInterval(t); r(); } }, 200); })]);
  } catch (e) { fail = fail || e; }
  done = true; poke(); await consume; try { dec.close(); } catch (e) { }
  if (signal.aborted) throw new DOMException('Čtení zrušeno.', 'AbortError');
  if (fail) throw fail.code && typeof fail.code === 'string' ? fail : new VideoError('decode', String(fail.message || fail));
  return frames;
}
/* Ze snímku vytáhne jas a barvu. Nejdřív přímo, jinak přes plátno.
   Některé prohlížeče u přímé cesty hlásí špatnou šířku řádku a obraz je pak zkosený. Proto první snímek porovnáme s plátnem. */
function createPlanes() {
  let buf = null, cv = null, cx = null, Y = null, direct = null;
  const canvas = (f, w, h) => { if (!cv) { cv = new OffscreenCanvas(w, h); cx = cv.getContext('2d', { alpha: false, willReadFrequently: true }); } cx.drawImage(f, 0, 0, w, h); return fromRGBA(cx.getImageData(0, 0, w, h).data, w, h, Y || (Y = new Uint8Array(w * h))); };
  return { async read(f) {
    const w = f.visibleRect ? f.visibleRect.width : f.displayWidth, h = f.visibleRect ? f.visibleRect.height : f.displayHeight, fm = f.format;
    if (direct !== false && (fm === 'NV12' || fm === 'I420')) {
      const n = f.allocationSize(); if (!buf || buf.byteLength < n) buf = new Uint8Array(n);
      const L = await f.copyTo(buf), y = buf.subarray(L[0].offset, L[0].offset + L[0].stride * h), a = L[1], b = L[2];
      const chroma = fm === 'NV12' ? (x, yy) => { const p = a.offset + (yy >> 1) * a.stride + (x >> 1) * 2; return [buf[p], buf[p + 1]]; } : (x, yy) => [buf[a.offset + (yy >> 1) * a.stride + (x >> 1)], buf[b.offset + (yy >> 1) * b.stride + (x >> 1)]];
      const cs = f.colorSpace || {}, img = { y, stride: L[0].stride, w, h, chroma, yuv: { d: buf, u: a.offset, v: fm === 'NV12' ? a.offset + 1 : b.offset, us: a.stride, vs: fm === 'NV12' ? a.stride : b.stride, step: fm === 'NV12' ? 2 : 1, full: !!cs.fullRange, old: /470|170/.test(cs.matrix || '') } }; if (direct) return img;
      const c = canvas(f, w, h), same = alike(img, c); if (same !== null) direct = same; return same === false ? c : img;
    }
    return canvas(f, w, h);
  } };
}
/* Je na obou obrazech totéž? Porovnáváme průběh, ne hodnoty, ty se mohou lišit rozsahem. null: obraz je skoro jednolitý, nejde rozhodnout */
function alike(p, q) {
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let y = p.h >> 4; y < p.h; y += 13) for (let x = 5; x < p.w; x += 11) { const u = p.y[y * p.stride + x], v = q.y[y * q.stride + x]; n++; a += u; b += v; aa += u * u; bb += v * v; ab += u * v; }
  const va = aa / n - a * a / n / n, vb = bb / n - b * b / n / n; return va < 25 || vb < 25 ? null : (ab / n - a * b / n / n) / Math.sqrt(va * vb) > .95;
}
function fromRGBA(d, w, h, Y) {
  for (let i = 0, p = 0; i < Y.length; i++, p += 4) Y[i] = (d[p] * 54 + d[p + 1] * 183 + d[p + 2] * 19) >> 8;
  return { y: Y, stride: w, w, h, rgba: d, chroma: (x, y) => { const p = ((y | 0) * w + (x | 0)) * 4, r = d[p], g = d[p + 1], b = d[p + 2], l = (r * 54 + g * 183 + b * 19) / 256; return [128 + (b - l) * .539, 128 + (r - l) * .635]; } };
}

/* ---------- archy s výřezy řádků ---------- */
/* Výřezy ukládáme po 24 do jednoho obrázku. Je to rychlejší i menší než soubor pro každý účet. */
const SHEET = 24, PX = 1.6;
/* Zmenšený výřez rovnou z dat snímku. Kreslit pokaždé celý snímek přes plátno by zabralo víc času než samotné čtení. */
function crop(img, x0, y0, r, out) {
  const D = out.data, W = out.width, H = out.height, S = img.stride, mx = img.w - 1, my = img.h - 1, Y = img.y, q = img.yuv, R = img.rgba, at = (v, m) => v < 0 ? 0 : v > m ? m : v | 0, xa = new Int32Array(W), xb = new Int32Array(W);
  for (let x = 0; x < W; x++) { xa[x] = at(x0 + (x + .25) * r, mx); xb[x] = at(x0 + (x + .75) * r, mx); }
  const k = q && !q.full ? 255 / 219 : 1, o = q && !q.full ? 16 : 0, c = q && !q.full ? 255 / 224 : 1, rv = (q && q.old ? 1.402 : 1.5748) * c, gu = (q && q.old ? .3441 : .1873) * c, gv = (q && q.old ? .7141 : .4681) * c, bu = (q && q.old ? 1.772 : 1.8556) * c;
  for (let y = 0, p = 0; y < H; y++) {
    const ya = at(y0 + (y + .25) * r, my), yb = at(y0 + (y + .75) * r, my);
    if (R) { const A = ya * img.w * 4, B = yb * img.w * 4; for (let x = 0; x < W; x++, p += 4) { const a = xa[x] * 4, b = xb[x] * 4; for (let j = 0; j < 3; j++) D[p + j] = (R[A + a + j] + R[A + b + j] + R[B + a + j] + R[B + b + j]) >> 2; D[p + 3] = 255; } continue; }
    const A = ya * S, B = yb * S, U = q.u + (ya >> 1) * q.us, V = q.v + (ya >> 1) * q.vs;
    for (let x = 0; x < W; x++, p += 4) { const a = xa[x], b = xb[x], l = ((Y[A + a] + Y[A + b] + Y[B + a] + Y[B + b]) / 4 - o) * k, i = (a >> 1) * q.step, u = q.d[U + i] - 128, v = q.d[V + i] - 128; D[p] = l + rv * v; D[p + 1] = l - gu * u - gv * v; D[p + 2] = l + bu * u; D[p + 3] = 255; }
  }
}
function createSheets() {
  const live = new Map(), done = [], slots = new Map(); let next = 0, geo = null, jobs = [], pic = null;
  async function close(n) { const c = live.get(n); live.delete(n); let b = await c.convertToBlob({ type: 'image/webp', quality: .74 }); if (b.type !== 'image/webp') b = await c.convertToBlob({ type: 'image/jpeg', quality: .8 }); done[n] = b; }
  return {
    put(track, img, yc, st) {
      const s = st.scale; if (!geo) { const right = st.kind === 'following' ? st.w / s - 186 : st.w / s - 98; geo = { x: 8, w: Math.max(150, Math.min(300, right - 8)), h: 66 }; geo.pw = Math.round(geo.w * PX); geo.ph = Math.round(geo.h * PX); }
      let k = slots.get(track); if (k === undefined) { k = next++; slots.set(track, k); }
      const n = Math.floor(k / SHEET); if (done[n]) return k;
      let c = live.get(n); if (!c) { c = new OffscreenCanvas(geo.pw, geo.ph * SHEET); c.getContext('2d', { alpha: false }); live.set(n, c); for (const m of [...live.keys()]) if (m < n - 1) jobs.push(close(m)); }
      if (!pic) pic = new ImageData(geo.pw, geo.ph); crop(img, geo.x * s, yc - geo.h / 2 * s, s / PX, pic); c.getContext('2d').putImageData(pic, 0, (k % SHEET) * geo.ph);
      return k;
    },
    async finish() { for (const m of [...live.keys()]) jobs.push(close(m)); await Promise.all(jobs); return geo ? { per: SHEET, w: geo.pw, h: geo.ph, ax: (16 - geo.x) * PX, ay: (geo.h / 2 - 28) * PX, ad: 56 * PX, files: done } : null; }
  };
}

NZ.video = { openVideo, decodeVideo, fromRGBA, createSheets, VideoError };
});
