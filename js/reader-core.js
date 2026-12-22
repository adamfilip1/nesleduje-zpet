/* Čtení seznamu z obrazu nahrávky.
   Čisté funkce nad jasovou složkou snímku: žádné DOM, žádná síť.
   Stejný soubor běží ve workeru, v hlavním vlákně i v testech v Node.

   Jak to funguje:
   1. Řádky seznamu mají stálou výšku 72 bodů a mezi nimi je prázdný pruh.
      Podle pruhů najdeme mřížku, takže nezáleží na šířce displeje ani na textu tlačítek.
   2. V řádku najdeme první textovou linku a složíme ji z předloh znaků tak,
      aby co nejlíp vysvětlila celý obrázek jména.
   3. Mezi snímky řádky sledujeme, každý účet přečteme několikrát a čtení porovnáme. */
NZ.def('reader-core', function (NZ, root) {
'use strict';
const PT = 3;            // předlohy mají 3 px na bod
const HALF = 24;         // výška pracovního pruhu (48 řádků zprůměrovaných po dvou)
const LINE_TOP = 36;     // kolik px (při 3 px/bod) je nad účařím
const NAME_X = 84;       // vodorovný začátek jména v bodech
const ROW_PT = 72;       // výška řádku v bodech

/* ---------- předlohy ---------- */
let base = null;
function loadGlyphs() {
  if (base) return base;
  const G = NZ.glyphs, bin = s => root.atob(s);
  base = G.list.map(([ch, w, adv, lsb, data]) => {
    const raw = bin(data), cols = w + 4, px = new Float32Array(cols * G.rows);
    for (let i = 0; i < px.length; i++) { const b = raw.charCodeAt(i >> 1); px[i] = ((i & 1 ? b & 15 : b >> 4)) / 15; }
    return { ch, w, adv, lsb, rsb: adv - lsb - w, cols, px };
  });
  return base;
}
/* Pro jiné měřítko než 3 px/bod předlohy stejně rozostříme, jako je rozostřený obraz.
   set: jiná sada předloh než iPhone, viz reader-fonts. */
function makeFont(scale, set) {
  const src = set ? set.list : loadGlyphs(), R = set ? set.rows : NZ.glyphs.rows, r = scale / PT, kern = set ? set.kern : NZ.glyphs.kern;
  const list = src.map(g => {
    let px = g.px;
    if (r < 0.93) px = soften(px, g.cols, R, r);
    const half = new Float32Array(g.cols * HALF);
    let e = 0;
    for (let x = 0; x < g.cols; x++) for (let y = 0; y < HALF; y++) {
      const v = (px[x * R + 2 * y] + px[x * R + 2 * y + 1]) / 2; half[x * HALF + y] = v; e += v * v;
    }
    let ei = 0; for (let i = 2 * HALF; i < (g.w + 2) * HALF; i++) ei += half[i] * half[i];
    return { ch: g.ch, w: g.w, lsb: g.lsb, rsb: g.rsb, px: half, energy: e, root: Math.sqrt(ei) };
  });
  return { scale, list, kern, digits: list.filter(g => /[0-9]/.test(g.ch)) };
}
function soften(px, cols, rows, r) {
  const w = Math.max(2, Math.round(cols * r)), h = Math.max(2, Math.round(rows * r)), small = new Float32Array(w * h), out = new Float32Array(px.length);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const x0 = x * cols / w, x1 = (x + 1) * cols / w, y0 = y * rows / h, y1 = (y + 1) * rows / h; let s = 0, a = 0;
    for (let i = Math.floor(x0); i < x1; i++) { const wx = Math.min(i + 1, x1) - Math.max(i, x0); if (wx <= 0) continue;
      for (let j = Math.floor(y0); j < y1; j++) { const wy = Math.min(j + 1, y1) - Math.max(j, y0); if (wy > 0) { s += px[i * rows + j] * wx * wy; a += wx * wy; } } }
    small[x * h + y] = s / a;
  }
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const u = Math.min(w - 1, Math.max(0, (x + .5) * w / cols - .5)), v = Math.min(h - 1, Math.max(0, (y + .5) * h / rows - .5));
    const i = Math.floor(u), j = Math.floor(v), i1 = Math.min(w - 1, i + 1), j1 = Math.min(h - 1, j + 1), fu = u - i, fv = v - j;
    out[x * rows + y] = (small[i * h + j] * (1 - fu) + small[i1 * h + j] * fu) * (1 - fv) + (small[i * h + j1] * (1 - fu) + small[i1 * h + j1] * fu) * fv;
  }
  return out;
}

/* ---------- výřez textové linky ---------- */
const PATCH_UP = 20, PATCH_H = 76;   // px (3 px/bod) nad horním okrajem písma a výška výřezu
/* Celý řádek jednou převedeme na 3 px/bod a 0 (pozadí) až 1 (písmo). Uloženo po sloupcích. */
function makePatch(img, x0, top, width, scale, bg, fg) {
  const r = scale / PT, out = new Float32Array(width * PATCH_H), inv = 1 / (fg - bg), Y = img.y, S = img.stride, W = img.w, H = img.h;
  if (Math.abs(r - 1) < 0.004) {
    const n = Math.min(width, W - x0);
    for (let j = 0; j < PATCH_H; j++) {
      const y = top - PATCH_UP + j; if (y < 0 || y >= H) continue;
      for (let x = 0, p = y * S + x0, q = j; x < n; x++, p++, q += PATCH_H) { const v = (Y[p] - bg) * inv; if (v > 0.04) out[q] = v > 1 ? 1 : v; }
    }
    return out;
  }
  // bilineárně; při zmenšování průměrujeme dva vzorky svisle
  const xi = new Int32Array(width), xf = new Float32Array(width), two = r > 1.2;
  for (let x = 0; x < width; x++) { const u = x0 + (x + .5) * r - .5, i = Math.floor(u); xi[x] = i; xf[x] = i < 0 || i + 1 >= W ? -1 : u - i; }
  for (let j = 0; j < PATCH_H; j++) for (let k = two ? -1 : 0; k <= (two ? 1 : 0); k += 2) {
    const v = top + (j - PATCH_UP + .5 + k * .25) * r - .5, i = Math.floor(v), fv = v - i; if (i < 0 || i + 1 >= H) { if (!two) continue; else continue; }
    const p0 = i * S, p1 = p0 + S, g = two ? .5 : 1;
    for (let x = 0, q = j; x < width; x++, q += PATCH_H) { const f = xf[x]; if (f < 0) continue; const a = xi[x];
      out[q] += g * ((Y[p0 + a] * (1 - f) + Y[p0 + a + 1] * f) * (1 - fv) + (Y[p1 + a] * (1 - f) + Y[p1 + a + 1] * f) * fv - bg) * inv; }
  }
  for (let i = 0; i < out.length; i++) { const v = out[i]; out[i] = v < 0.04 ? 0 : v > 1 ? 1 : v; }
  return out;
}
/* Pruh pro dané účaří (v px výřezu od horního okraje písma): po dvou řádcích zprůměrovaný. */
function patchStrip(patch, width, d) {
  const out = new Float32Array(width * HALF), o = d - LINE_TOP + PATCH_UP;
  for (let x = 0; x < width; x++) for (let j = 0; j < HALF; j++) { const y = o + 2 * j; if (y >= 0 && y + 1 < PATCH_H) out[x * HALF + j] = (patch[x * PATCH_H + y] + patch[x * PATCH_H + y + 1]) / 2; }
  return out;
}
/* Samostatný pruh přímo ze snímku (záhlaví, čísla). */
function strip(img, x0, yb, width, scale, bg, fg) {
  const top = yb - 28 * scale / PT; return patchStrip(makePatch(img, x0, top, width, scale, bg, fg), width, 28);
}

/* ---------- skládání jména z předloh ---------- */
/* Rozdíl obrázku a předlohy ve sloupcích kresby [from, to). Překročí-li limit, vrátí velké číslo. */
function glyphCost(I, cols, x, g, limit, from = 0, to = g.w) {
  let s = 0; if (x + from < 0 || x + to > cols) return 1e9;
  for (let k = from; k < to; k++) {
    const a = (x + k) * HALF, b = (k + 2) * HALF;
    for (let j = 0; j < HALF; j += 4) {
      const d0 = I[a + j] - g.px[b + j], d1 = I[a + j + 1] - g.px[b + j + 1], d2 = I[a + j + 2] - g.px[b + j + 2], d3 = I[a + j + 3] - g.px[b + j + 3];
      s += d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3;
    }
    if (s > limit) return 1e9;
  }
  return s;
}
/* Sloupce mezi dvěma znaky (nebo jejich překryv) vysvětlí oba sousedé dohromady. */
function seamCost(I, cols, pe, p, x, g) {
  let s = 0; const a = Math.min(pe, x), b = Math.max(pe, x);
  for (let c = a; c < b; c++) {
    if (c < 0 || c >= cols) return 1e9;
    const k = p.w + 2 + (c - pe), m = 2 + (c - x), A = k >= 0 && k < p.w + 4 ? k * HALF : -1, B = m >= 0 && m < g.w + 4 ? m * HALF : -1;
    for (let j = 0, q = c * HALF; j < HALF; j++) {
      let e = (A < 0 ? 0 : p.px[A + j]) + (B < 0 ? 0 : g.px[B + j]); if (e > 1) e = 1;
      const d = I[q + j] - e; s += d * d;
    }
  }
  return s;
}
const END_GAP = 13;      // tolik prázdných sloupců už znamená konec jména
/* I: pruh, cols: počet sloupců, start: očekávaný začátek pera. Vrací {text, err, worst, end} nebo null */
function decode(I, cols, font, start, opts = {}) {
  const tol = opts.tol || 0.12, glyphs = opts.digits ? font.digits : font.list, pen = opts.pen || 0, more = pen ? 0 : 1.5;
  const ink = new Float32Array(cols + 1);
  for (let x = 0; x < cols; x++) { let s = 0; for (let j = 0, a = x * HALF; j < HALF; j++) { const v = I[a + j]; s += v * v; } ink[x + 1] = ink[x] + s; }
  const blank = (a, b) => b > a ? ink[Math.max(0, Math.min(cols, b))] - ink[Math.max(0, Math.min(cols, a))] : 0;
  const lim = g => g.energy * tol + 2.5, rel = (c, g) => c / (g.energy + 12);
  let states = [], best = null;
  for (const g of glyphs) for (let d = -2; d <= 2; d++) {
    const x = Math.round(start + g.lsb) + d; if (x < 0 || x + g.w > cols) continue;
    const q = Math.sqrt(ink[x + g.w] - ink[x]) - g.root; if (q * q > lim(g)) continue;
    const c = glyphCost(I, cols, x, g, lim(g)) + blank(0, x - 2);
    if (c < lim(g)) states.push({ x: x + g.w, last: g, text: g.ch, cost: c + Math.abs(d) * .1, worst: rel(c, g), n: 1 });
  }
  states = prune(states, 6);
  for (let step = 0; step < 34 && states.length; step++) {
    const next = [];
    for (const s of states) {
      if (blank(s.x + 2, s.x + END_GAP) < 0.6) {
        if (!best || s.cost - best.cost < (s.n - best.n) * more) best = { text: s.text, cost: s.cost, err: s.cost / s.n, worst: s.worst, end: s.x, n: s.n, path: opts.path ? s : null };
        continue;
      }
      if (s.last.ch === '…' || s.x >= cols - 3) continue;
      for (const g of glyphs) {
        const g0 = s.last.rsb + g.lsb + (font.kern[s.last.ch + g.ch] || 0), mid = Math.round(g0), L = lim(g);
        for (let d = -3; d <= 2; d++) {
          const x = s.x + mid + d, over = Math.max(0, s.x - x); if (over > 4 || over >= s.last.w) continue;
          if (!over) { // levný odhad zdola: |‖obraz‖ − ‖předloha‖|² nikdy nepřekročí skutečný rozdíl
            if (x + g.w > cols) continue; const q = Math.sqrt(ink[x + g.w] - ink[x]) - g.root; if (q * q > L) continue;
          }
          let c = glyphCost(I, cols, x, g, L, over); if (c > L) continue;
          if (x !== s.x) c += seamCost(I, cols, s.x, s.last, x, g) - (over ? glyphCost(I, cols, s.x - s.last.w, s.last, 1e8, s.last.w - over) : 0);
          if (c > L) continue;
          const off = Math.abs(x - s.x - g0);
          next.push({ x: x + g.w, last: g, text: s.text + g.ch, prev: s, gap: x - s.x, cost: s.cost + c + off * off * .22 + pen, worst: Math.max(s.worst, rel(c, g)), n: s.n + 1 });
        }
      }
    }
    states = prune(next, 6);
  }
  return best;
}
/* Stejná poloha pera: necháme jen nejlepší cestu. Zbytek ořežeme podle ceny na znak. */
function prune(list, width) {
  list.sort((a, b) => a.cost - b.cost);
  const out = [], seen = new Set();
  for (const s of list) { const k = s.x + s.last.ch; if (seen.has(k)) continue; seen.add(k); out.push(s); if (out.length === width) break; }
  return out;
}
const VALID = /^[a-z0-9_][a-z0-9._]{0,29}…?$/;
function clean(text) {
  let t = text.replace(/\.\.\.$/, '…').replace(/\.…$/, m => m);
  return VALID.test(t) && !t.includes('..') && !t.endsWith('.') ? t : null;
}

/* ---------- jeden snímek ---------- */
function median(a) { const b = Array.from(a).sort((x, y) => x - y); return b[b.length >> 1]; }
function createReader(w, h) {
  const st = { w, h, scale: 0, dark: null, bg: 0, fg: 0, font: null, face: 0, top: 0, kind: null, head: {}, right: 0 };
  const guess = guessScale(w);

  function ground(img) {
    const v = []; const x = Math.round(guess * 6);
    for (let y = Math.round(h * .3); y < h * .95; y += 7) v.push(img.y[y * img.stride + x]);
    st.bg = median(v); st.dark = st.bg < 128;
    // jas písma změříme: nejkontrastnější body ve sloupci se jmény
    const H = new Uint32Array(256); let n = 0; const x0 = Math.round(guess * 84), x1 = Math.round(guess * 150);
    for (let y = Math.round(h * .25); y < h * .97; y++) for (let x = x0, p = y * img.stride + x0; x < x1; x++, p++) { H[Math.min(255, Math.abs(img.y[p] - st.bg))]++; n++; }
    let k = 255, m = 0; while (k > 0 && (m += H[k]) < n * .004) k--;
    st.fg = st.dark ? st.bg + Math.max(90, k) : st.bg - Math.max(90, k);
  }
  /* Počet „popsaných“ bodů v každém řádku pixelů. Prázdné pruhy oddělují řádky seznamu. */
  function profile(img, from, to) {
    const P = new Float32Array(h + 1), x0 = Math.round(14 * guess), x1 = Math.round(w - 14 * guess), step = Math.max(2, Math.round(guess * 2));
    for (let y = from; y < to; y++) { let n = 0; for (let x = x0, p = y * img.stride + x0; x < x1; x += step, p += step) { const d = img.y[p] - st.bg; if (d > 11 || d < -11) n++; } P[y + 1] = n; }
    for (let y = 1; y <= h; y++) P[y] += P[y - 1];
    return P;
  }
  function grid(P, from, to, pitch) {
    // střed prázdného pruhu: hledáme posun, při kterém je okolí hranic řádků prázdné
    const win = pitch / ROW_PT * 3.5; let bestV = 1e18; const cost = new Float32Array(Math.ceil(pitch));
    for (let f = 0; f < cost.length; f++) {
      let s = 0, n = 0;
      for (let y = from + f; y < to; y += pitch) { const a = Math.max(from, Math.round(y - win)), b = Math.min(to, Math.round(y + win)); if (b > a) { s += (P[b] - P[a]) / (b - a); n++; } }
      cost[f] = s / Math.max(1, n); if (cost[f] < bestV) bestV = cost[f];
    }
    // prostředek nejlepšího úseku (kruhově)
    const N = cost.length, ok = i => cost[(i + N) % N] <= bestV + .35; let bi = 0, bl = 0;
    for (let i = 0; i < N; i++) if (ok(i) && !ok(i - 1)) { let l = 1; while (l < N && ok(i + l)) l++; if (l > bl) { bl = l; bi = i; } }
    if (!bl) bi = cost.indexOf(bestV);
    return { phase: (bi + (bl - 1) / 2) % N, cost: bestV, len: bl };
  }
  /* Výška řádku: kromě očekávané zkusíme i okolní měřítka (jiný displej, zvětšené zobrazení). */
  function findPitch(P, from, to) {
    let best = null;
    for (let s = guess * (w >= 1000 ? .76 : .86); s <= guess * 1.24; s += guess * .004) {
      const g = grid(P, from, to, s * ROW_PT); const v = g.cost - g.len / (s * ROW_PT) * 2 + Math.abs(s / guess - 1) * .6;
      if (!best || v < best.v) best = { v, s, g };
    }
    return best;
  }
  /* Podtržítko aktivní záložky: říká, kde seznam začíná a který z obou seznamů vidíme. */
  function tabs(img) {
    const need = Math.round(guess * 44), a = Math.round(guess * 90), b = Math.round(guess * 230);
    for (let y = a; y < b; y++) {
      let run = 0, x0 = 0, best = 0, bx = 0; const p = y * img.stride;
      for (let x = 0; x < w; x++) { const c = (img.y[p + x] - st.bg) / (st.fg - st.bg); if (c > .8) { if (!run) x0 = x; run++; if (run > best) { best = run; bx = x0; } } else run = 0; }
      if (best < need || best > w * .62) continue;
      let t = y; while (t < y + guess * 5 && strong(img, bx + (best >> 1), t)) t++;
      if (t - y > guess * 3.4) { y = t; continue; }
      return { y, end: t, x: bx, w: best };
    }
    return null;
  }
  const strong = (img, x, y) => (img.y[y * img.stride + x] - st.bg) / (st.fg - st.bg) > .7;

  function labels(img, tab) {
    // popisky záložek: skupiny textu oddělené širokou mezerou
    const y0 = Math.round(tab.y - 30 * guess), y1 = Math.round(tab.y - 9 * guess), on = [];
    for (let x = 0; x < w; x++) { let m = 0; for (let y = y0; y < y1; y++) { const c = (img.y[y * img.stride + x] - st.bg) / (st.fg - st.bg); if (c > m) m = c; } on.push(m > .3); }
    const g = []; let s = -1, last = -99;
    for (let x = 0; x < w; x++) if (on[x]) { if (s < 0) s = x; else if (x - last > 13 * guess) { g.push([s, last]); s = x; } last = x; }
    if (s >= 0) g.push([s, last]);
    return g;
  }
  function lineAt(img, x0, y0, y1, width, scale, minC) {
    // horní a dolní okraj textu v okně
    let top = -1, bot = -1, peak = 0; const x1 = Math.min(w, x0 + width);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const c = (img.y[y * img.stride + x] - st.bg) / (st.fg - st.bg); if (c > peak) peak = c; }
    if (peak < minC) return null;
    const lim = peak * .55;
    for (let y = y0; y < y1; y++) { let hit = false; for (let x = x0; x < x1; x++) if ((img.y[y * img.stride + x] - st.bg) / (st.fg - st.bg) > lim) { hit = true; break; } if (hit) { if (top < 0) top = y; bot = y; } }
    return { top, bot, peak };
  }
  /* Číslo na začátku popisku záložky, např. „818 sledující“. */
  function readNumber(img, x, tab) {
    const y0 = Math.round(tab.y - 30 * guess), y1 = Math.round(tab.y - 9 * guess), L = lineAt(img, x, y0, y1, Math.round(26 * guess), guess, .3); if (!L) return null;
    const fg = st.bg + (st.fg - st.bg) * L.peak; let best = null;
    for (const f of [1, 15 / 14, 16 / 14, 13 / 14]) {
      const sc = st.scale * f, font = f === 1 ? st.font : fontFor(sc), capTop = L.top;
      for (let d = 27; d <= 33; d++) {
        const yb = Math.round(capTop + d * sc / PT), cols = Math.round(70 * PT / f), I = strip(img, Math.round(x - 3 * guess), yb, cols, sc, st.bg, fg);
        const r = decode(I, cols, { ...font }, 3 * PT / f - 2, { digits: true, tol: .22 });
        if (r && (!best || r.worst < best.worst)) best = { ...r, sc, yb, fg, x };
      }
      if (best && best.worst < .06) break;
    }
    return best && best.worst < .2 ? +best.text : null;
  }
  /* Číslo na začátku řádku malého písma, např. „16 nových příspěvků“. */
  function number(img, x, y0, y1) {
    const L = lineAt(img, Math.round(x), Math.round(y0), Math.round(y1), Math.round(8 * guess), guess, .25); if (!L) return null;
    const fg = st.bg + (st.fg - st.bg) * L.peak, hgt = (L.bot - L.top + 1) / guess; let best = null;
    for (const f of [12 / 14, 12.5 / 14, 13 / 14, 11.5 / 14]) {
      const sc = st.scale * f, font = fontFor(sc), cols = Math.round(40 * PT / f);
      for (let d = 27; d <= 32; d++) { const yb = L.top + d * sc / PT, I = strip(img, Math.round(x - 2 * guess), yb, cols, sc, st.bg, fg), r = decode(I, cols, font, 2 * PT / f - 1, { digits: true, tol: .55 });
        if (r && (!best || r.cost / r.n < best.cost / best.n)) best = r; }
    }
    return best ? +best.text : null;
  }
  const fonts = new Map();
  function fontFor(s) { const k = Math.round(s * 25) / 25, id = st.face + '/' + k; if (!fonts.has(id)) fonts.set(id, makeFont(k, NZ.reader.faces[st.face])); return fonts.get(id); }

  /* Horní okraj první výrazné textové linky v řádku. */
  function findTop(img, yc) {
    const s = st.scale, x0 = Math.round(NAME_X * s), half = ROW_PT * s / 2, ya = Math.max(st.top, Math.round(yc - half + 3 * s)), yb = Math.min(h - 1, Math.round(yc + half - 3 * s));
    if (yb - ya < 40 * s) return null;
    const x1 = Math.min(w, Math.round(x0 + 62 * s)), lim = st.bg + (st.fg - st.bg) * .78;
    for (let y = ya; y < yb; y++) {
      let n = 0; for (let x = x0, p = y * img.stride + x0; x < x1; x++, p++) if (st.dark ? img.y[p] > lim : img.y[p] < lim) n++;
      if (n > 1) return { top: y, ya, yb, x0, cut: ya === st.top && y - ya < 1.4 * s };
    }
    return null;
  }
  /* Účaří: místo, kde ubude nejvíc inkoustu, protože tam končí většina písmen. V px výřezu od horního okraje. */
  function baselines(patch, width) {
    const n = Math.min(width, 222), P = [];
    for (let d = 16; d <= 40; d++) { let v = 0; for (let x = 0, q = PATCH_UP + d; x < n; x++, q += PATCH_H) { const c = patch[q]; if (c > .3) v += c; } P.push(v); }
    const D = []; for (let i = 3; i + 3 < P.length; i++) D.push(P[i - 1] + P[i - 2] - P[i] - P[i + 1]);
    // vrcholy úbytku: účaří, případně spodek podtržítek
    const peaks = []; for (let i = 0; i < D.length; i++) if (D[i] > 0 && D[i] >= (D[i - 1] ?? -1) && D[i] > (D[i + 1] ?? -1)) peaks.push([D[i], 19 + i]);
    peaks.sort((a, b) => b[0] - a[0]);
    const out = []; for (const [v, y] of peaks.slice(0, 4)) if (v > peaks[0][0] * .15) for (const k of [y, y + 1, y - 1]) if (!out.includes(k)) out.push(k);
    return out;
  }
  function readRow(img, yc, t = findTop(img, yc)) {
    if (!t) return null; if (t.cut) return { cut: true };
    // Robotu přečnívá „j“ vlevo a „rn“ je k nerozeznání od „m“, proto začínáme o kousek dřív a každý znak navíc něco stojí
    const s = st.scale, lead = st.face ? 2 : 0, x0 = t.x0 - Math.round(lead * s), width = Math.round((st.right || Math.min(w - 8 * s, t.x0 + 226 * s)) / s * PT - (NAME_X - lead) * PT), pen = st.face ? NZ.reader.pen : 0;
    const patch = makePatch(img, x0, t.top, width, s, st.bg, st.fg), probes = [], fine = s > 2.8;
    for (const d of baselines(patch, width)) {
      if (t.top + (d + 12) * s / PT > h) continue;
      const I = patchStrip(patch, 40, d); let c = 1e9;
      for (const g of st.font.list) for (let k = -1; k <= 1; k++) { const x = Math.round(g.lsb + lead * PT) + k; if (x < 0) continue; const v = glyphCost(I, 40, x, g, Math.min(60, c * (g.energy + 12))) / (g.energy + 12); if (v < c) c = v; }
      if (c < .35) probes.push({ d, c });
    }
    if (!probes.length) return { bad: true, top: t.top };
    probes.sort((a, b) => a.c - b.c);
    let out = null, raw = '';
    for (const tol of [fine ? .12 : .16, .32]) {
      for (const b of probes.slice(0, 7)) {
        const I = b.I || (b.I = patchStrip(patch, width, b.d)), r = decode(I, width, st.font, lead * PT, { tol, pen });
        if (r && !clean(r.text)) { raw = r.text; continue; }
        if (r && (!out || r.worst < out.worst)) out = { ...r, d: b.d, I };
        if (out && out.worst < (fine ? .055 : .075)) break;
      }
      if (out) break;
    }
    if (!out) return { bad: true, top: t.top, raw };
    return { text: clean(out.text), err: out.worst, yBase: t.top + out.d * s / PT, end: x0 + out.end * s / PT, dot: findDot(out.I, width, out.end), top: t.top };
  }
  /* Tečka za jménem v seznamu sledujících: tak Instagram značí účet, který nesleduješ zpět. */
  function findDot(I, cols, end) {
    let s = -1;
    for (let x = end + 10; x < Math.min(cols, end + 150); x++) {
      let lo = 99, hi = -1, m = 0; for (let j = 0; j < HALF; j++) { const v = I[x * HALF + j]; if (v > .42) { if (lo > j) lo = j; hi = j; } if (v > m) m = v; }
      const on = hi >= 0;
      if (on && s < 0) s = x;
      if (on && (hi - lo > 5 || lo < 8 || hi > 19)) { if (x - s > 0 || hi - lo > 5) { // něco většího, třeba odznak: přeskočíme ho
        while (x < cols) { let any = false; for (let j = 0; j < HALF; j++) if (I[x * HALF + j] > .25) { any = true; break; } if (!any) break; x++; } s = -1; continue; } }
      if (!on && s >= 0) { const wd = x - s; if (wd >= 5 && wd <= 11) return true; s = -1; }
    }
    return false;
  }

  /* Změří pozadí, měřítko a okraje. Měřítek zkusí víc a rozhodne kvalita přečtených jmen. */
  function setup(img) {
    ground(img);
    const tab = tabs(img), P0 = tab ? tab.end + 1 : Math.round(150 * guess);
    st.top = P0; st.tab = tab;
    const P = profile(img, P0, h), f = findPitch(P, P0, h), tries = [guess]; if (Math.abs(f.s / guess - 1) > .006) tries.push(f.s);
    let best = null;
    // písmo iPhonu, a když nesedí, zkusíme i ostatní
    all: for (let face = 0; face < NZ.reader.faces.length; face++) for (const s of tries) {
      st.face = face; st.scale = s; st.font = fontFor(s);
      const errs = rows(img).centers.map(c => { const q = readRow(img, c); return q && q.text ? Math.min(.3, q.err) : q && q.cut ? null : .3; }).filter(v => v !== null).sort((a, b) => a - b);
      const mid = errs.length ? errs[errs.length >> 1] : 1; const n = errs.filter(v => v < .3).length;
      if (!best || mid < best.mid - (face ? 0 : .01)) best = { s, face, mid, n, rows: errs.length };
      if (mid < .05 && !face) break all;
    }
    st.face = best.face; st.scale = best.s; st.font = fontFor(best.s); st.fit = best.mid;
    return best;
  }
  function header(img) {
    const tab = st.tab; if (!tab) return;
    const g = labels(img, tab), mid = tab.x + tab.w / 2, idx = g.reduce((b, l, i) => Math.abs((l[0] + l[1]) / 2 - mid) < Math.abs((g[b][0] + g[b][1]) / 2 - mid) ? i : b, 0);
    st.head.tab = idx; if (g.length && idx < 2) st.kind = idx ? 'following' : 'followers';
    if (g[0]) st.head.followers = readNumber(img, g[0][0], tab);
    if (g[1]) st.head.following = readNumber(img, g[1][0], tab);
  }
  function rows(img) {
    const P = profile(img, st.top, h), pitch = st.scale * ROW_PT, g = grid(P, st.top, h, pitch), out = [];
    for (let y = st.top + g.phase - pitch; y < h; y += pitch) { const c = y + pitch / 2; if (c - pitch * .34 > st.top && c + pitch * .3 < h) out.push(c); }
    return { centers: out, cost: g.cost };
  }
  return { st, setup, header, rows, readRow, findTop, baselines, fontFor, number, guess };
}
/* Odhad měřítka podle šířky snímku. Přesnou hodnotu pak změříme z výšky řádku. */
function guessScale(w) {
  const known = { 1320: 3, 1290: 3, 1284: 3, 1260: 3, 1242: 3, 1206: 3, 1179: 3, 1170: 3, 1125: 3, 1080: 2.88, 828: 2, 750: 2, 640: 2 };
  return known[w] || (w >= 1000 ? w / 402 : w / 390);
}

/* ---------- celé video ---------- */
/* img: {y, stride, w, h, chroma(x, y) -> [u, v]}. Snímky musí jít popořadě.
   onCrop(track, img, yc, scale) se zavolá jednou pro každý nový řádek, jakmile je celý vidět. */
function createSession(w, h, opts = {}) {
  const R = createReader(w, h), st = R.st, tracks = [], gaps = [], S = { frames: 0, used: 0, rowsRead: 0 };
  let prev = null, ready = false, lastT = 0, headerTries = 0, tried = 0; const heads = [];
  const SW = 150, SH = 8;

  function signature(img, t) {
    const s = st.scale, v = new Float32Array(SW * SH), x1 = st.right ? (st.right / s - NAME_X) : 226; let m = 0, e = 0;
    for (let j = 0; j < SH; j++) { const y = Math.min(h - 1, Math.round(t.top + (j * 1.45 + .4) * s)); for (let i = 0; i < SW && i < x1; i++) {
      const p = y * img.stride + Math.min(w - 1, Math.round(t.x0 + (i + .3) * s)); let c = (img.y[p] - st.bg) / (st.fg - st.bg); c = c < .1 ? 0 : c > 1 ? 1 : c; v[j * SW + i] = c; m += c; } }
    m /= v.length; for (let i = 0; i < v.length; i++) { v[i] -= m; e += v[i] * v[i]; } e = Math.sqrt(e) || 1; for (let i = 0; i < v.length; i++) v[i] /= e;
    return v;
  }
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

  let bestStart = null;
  function start(img) {
    const f = R.setup(img), good = f.n >= Math.max(2, f.rows * .4);
    if (good && f.mid < (f.face ? .075 : .1)) return ready = true;
    if (good && (!bestStart || f.mid < bestStart.mid)) bestStart = { ...f, st: { face: st.face, fit: st.fit, scale: st.scale, font: st.font, bg: st.bg, fg: st.fg, dark: st.dark, top: st.top, tab: st.tab } };
    if (!bestStart || ++tried < 13) return false;
    // iPhone v horší kvalitě ještě přečteme, nejistá jména pak uživatel ověří. Cizí písmo by se četlo se skrytými chybami.
    if (!bestStart.face && bestStart.mid < .14) { Object.assign(st, bestStart.st); return ready = true; }
    if (tried > 24) throw Object.assign(new Error(/Android/.test((root.navigator || {}).userAgent) ? 'Písmo v téhle nahrávce čtečka nezná. Jestli máš v telefonu vlastní nebo hodně zvětšené písmo, přepni na chvíli na výchozí a nahraj seznam znovu.' : 'Písmo v téhle nahrávce čtečka nezná. Jestli je z Androidu, otevři tuhle stránku přímo v tom telefonu a nahrávku vyber tam.'), { code: 'font' });
    return false;
  }
  function track(i) { const t = { i, seen: 0, reads: new Map(), tries: 0, dots: 0, dotN: 0, first: 0, ok: false, crop: null, flags: null }; tracks[i] = t; return t; }

  /* O kolik řádků se seznam posunul proti minulému snímku. */
  function shift(rows) {
    if (!prev || !prev.length) return null;
    let best = null; const n = prev.length, m = rows.length;
    const M = rows.map(r => prev.map(q => r.sig && q.sig ? dot(r.sig, q.sig) : -1));
    for (let k = -(m - 1); k < n; k++) { // rows[0] odpovídá prev[k]
      let s = 0, c = 0, lo = 1; for (let i = 0; i < m; i++) { const v = i + k >= 0 && i + k < n ? M[i][i + k] : null; if (v === null || v < 0) continue; s += v; c++; if (v < lo) lo = v; }
      if (!c) continue; const avg = s / c, sc = avg + Math.min(c, 4) * .01;
      if (avg > .86 && (c > 1 || avg > .93) && (!best || sc > best.sc)) best = { k, sc, avg, c };
    }
    return best;
  }

  function push(img, t) {
    S.frames++;
    if (!ready) { if (S.frames > 1 && t - lastT < .12) return null; lastT = t; if (!start(img)) return null; }
    if (headerTries < 6 && S.used % 5 === 0) { headerTries++; st.head = {}; R.header(img); heads.push(st.head); }
    lastT = t;
    const g = R.rows(img); let rows = [];
    for (const yc of g.centers) { const q = R.findTop(img, yc); if (!q || q.cut) { if (rows.length && !q) rows.push({ yc, sig: null, q: null }); continue; } rows.push({ yc, q, sig: signature(img, q) }); }
    while (rows.length && !rows[rows.length - 1].sig) rows.pop();
    if (!rows.length) return null;
    S.used++;
    let from = 0; const sh = shift(rows);
    if (sh) from = prev[0].i + sh.k;
    else if (prev) {
      // žádný společný řádek: nejdřív zkusíme jména, která už známe (návrat zpět v seznamu)
      const names = rows.map(r => { const q = R.readRow(img, r.yc, r.q); S.rowsRead++; r.read = q; return q && q.text; }), at = new Map();
      for (const tr of tracks) if (tr && tr.name) at.set(tr.name, tr.i);
      const votes = new Map(); names.forEach((n, i) => { if (n && at.has(n)) { const v = at.get(n) - i; votes.set(v, (votes.get(v) || 0) + 1); } });
      let bv = 0; for (const [v, c] of votes) if (c > bv) { bv = c; from = v; }
      if (!bv && opts.retryGap && opts.retryGap(t)) return { gap: true };
      if (!bv) { from = tracks.length + 1; gaps.push({ t, after: tracks.length }); track(tracks.length).gap = true; }
    }
    if (from < 0) { // seznam se posunul nad první známý řádek
      const add = -from; for (const tr of tracks) if (tr) tr.i += add; tracks.unshift(...Array.from({ length: add }, () => undefined)); from = 0;
    }
    rows.forEach((r, k) => {
      const i = from + k, tr = tracks[i] || track(i); r.i = i; if (!r.sig) return;
      if (!tr.seen) tr.first = t; tr.seen++;
      const full = r.yc - 31 * st.scale > st.top && r.yc + 31 * st.scale < h;
      if (!tr.ok && tr.tries < 9) {
        const q = r.read || R.readRow(img, r.yc, r.q); if (!r.read) S.rowsRead++; tr.tries++;
        if (q && q.text) {
          const v = tr.reads.get(q.text) || { n: 0, err: 9 }; v.n++; if (q.err < v.err) { v.err = q.err; } tr.reads.set(q.text, v);
          tr.dotN++; if (q.dot) tr.dots++; tr.end = q.end; tr.yb = q.yBase - r.yc;
          if ((v.n >= 2 && v.err < .07) || v.n >= 3) { tr.ok = true; tr.name = q.text; }
        }
      }
      // fotka i štítek se někdy dokreslí až po chvíli, proto se díváme třikrát
      if (full && tr.reads.size) {
        if (tr.f0 === undefined) { tr.f0 = t; tr.fn = 0; } const age = Math.abs(t - tr.f0);
        if (!tr.fn || (tr.fn === 1 && age >= .19) || (tr.fn === 2 && age >= .52)) {
          tr.fn++;
          const ya = avatarCenter(img, r.yc); tr.base = tr.yb + r.yc - ya;
          if (opts.onCrop) tr.crop = opts.onCrop(tr, img, ya, st) || true;
          if (img.chroma) { const f = colors(img, ya, tr), o = tr.flags; tr.flags = o ? { ring: o.ring || f.ring, verified: o.verified || f.verified, suggested: o.suggested || f.suggested, plain: f.plain, posts: f.posts > 0 ? f.posts : o.posts || f.posts } : f; }
        }
      }
    });
    prev = rows; let last = null; for (let k = rows.length - 1; k >= 0 && !last; k--) { const tr = tracks[rows[k].i]; if (tr && tr.name) last = tr.name; }
    return { count: tracks.length, last };
  }

  /* Přesný střed fotky: souvislý popsaný úsek ve sloupci s avatarem. Fotka má 56 bodů, s kroužkem 64.
     U tmavých fotek úsek nesedí a platí střed řádku, ten je přesný na pár desetin bodu. */
  function avatarCenter(img, yc) {
    const s = st.scale, x0 = Math.round(36 * s), x1 = Math.round(52 * s), on = y => { if (y < 0 || y >= h) return false; for (let x = x0, p = y * img.stride + x0; x < x1; x += 2, p += 2) { const d = img.y[p] - st.bg; if (d > 12 || d < -12) return true; } return false; };
    const m = Math.round(yc), lim = Math.round(42 * s); let a = m, b = m; if (!on(m)) return yc;
    for (let y = m, gap = 0; y > m - lim && gap < 3 * s; y--) if (on(y)) { a = y; gap = 0; } else gap++;
    for (let y = m, gap = 0; y < m + lim && gap < 3 * s; y++) if (on(y)) { b = y; gap = 0; } else gap++;
    const H = (b - a + 1) / s, c = (a + b) / 2; return (Math.abs(H - 56) < 1.6 || Math.abs(H - 64) < 1.6) && Math.abs(c - yc) < 2 * s && a > st.top + 1 ? c : yc;
  }
  /* Barevné značky: modrý odznak, kroužek příběhu, výchozí obrázek, štítek nových příspěvků, modré tlačítko u návrhů. */
  function colors(img, yc, tr) {
    const s = st.scale, cx = 44 * s, U = 0, V = 1, F = {};
    for (const dy of [0, -.8, .8, -1.6, 1.6]) { let n = 0, r = 0; for (let a = 0; a < 72; a++) { const x = cx + Math.cos(a * Math.PI / 36) * 30.6 * s, y = yc + dy * s + Math.sin(a * Math.PI / 36) * 30.6 * s; if (y <= st.top || y >= h - 1) continue; const c = img.chroma(x, y), q = Math.hypot(c[U] - 128, c[V] - 128); n++; if (q > 30) r++; } if (n > 40 && r / n > .7) { F.ring = true; break; } }
    F.ring = !!F.ring;
    const by = yc + tr.base; let blue = 0; for (let x = tr.end + 2 * s; x < tr.end + 22 * s && x < w; x += s / 2) for (let y = by - 12 * s; y < by + 2 * s; y += s / 2) { const c = img.chroma(x, y); if (c[U] > 158 && c[V] < 118) blue++; }
    F.verified = blue > 160;
    let bt = 0, bn = 0; for (let x = w - 92 * s; x < w - 24 * s; x += 3 * s) for (let y = yc - 9 * s; y <= yc + 9 * s; y += 3 * s) { const c = img.chroma(x, y); bn++; if (c[U] > 165) bt++; }
    F.suggested = bt / bn > .55;
    // výchozí obrázek: světlé pozadí, šedá hlava a ramena, žádná barva
    const L = (dx, dy) => img.y[Math.round(yc + dy * s) * img.stride + Math.round(cx + dx * s)];
    const lightP = [L(-20, -4), L(20, -4), L(0, -24), L(-15, -14), L(15, -14)], grayP = [L(0, -10), L(-5, -10), L(5, -10), L(0, 18), L(-10, 20), L(10, 20)];
    const ml = Math.min(...lightP), Ml = Math.max(...lightP), mg = Math.min(...grayP), Mg = Math.max(...grayP);
    let col = 0; for (const [dx, dy] of [[0, -10], [0, 18], [-20, -4], [20, -4], [0, 4]]) { const c = img.chroma(cx + dx * s, yc + dy * s); col = Math.max(col, Math.hypot(c[U] - 128, c[V] - 128)); }
    F.plain = Ml - ml < 10 && Mg - mg < 10 && Math.abs(ml - mg) > 60 && col < 16;
    F.posts = posts(img, yc, by);
    return F;
  }
  function posts(img, yc, by) {
    const s = st.scale; let hit = null;
    for (let y = by + 9 * s; y < yc + 32 * s && !hit; y += s) for (let x = NAME_X * s + 20 * s; x < w * .62; x += s) { const c = img.chroma(x, y); if (c[0] > 165 && c[1] < 125) { let m = 0, k = 0; for (let dx = 0; dx < 7; dx++) for (let dy = 0; dy < 5; dy++) { const q = img.chroma(x + dx * s, y + dy * s); k++; if (q[0] > 160) m++; } if (m / k > .7) { hit = { x, y }; break; } } }
    if (!hit) return 0;
    // střed kolečka = střed řádku s číslem
    let y0 = hit.y, y1 = hit.y; const blue = y => { const c = img.chroma(hit.x + 3 * s, y); return c[0] > 155 && c[1] < 128; };
    while (y0 > hit.y - 8 * s && blue(y0 - 1)) y0--; while (y1 < hit.y + 14 * s && y1 < h - 2 && blue(y1 + 1)) y1++;
    const mid = (y0 + y1) / 2, n = R.number(img, NAME_X * s, mid - 6.5 * s, mid + 6.5 * s); return n || (hit.y > by + 24 * s ? -1 : 0);   // blíž u jména to může být i modré emoji
  }

  function finish() {
    const items = [], unread = [], seen = new Map(); let k = 0;
    for (const tr of tracks) {
      if (!tr || tr.gap || !tr.seen) continue;
      const c = [...tr.reads.entries()].sort((a, b) => b[1].n - a[1].n || a[1].err - b[1].err);
      if (!c.length) { if (tr.seen > 2) unread.push({ i: k, t: tr.first, crop: tr.crop }); continue; }
      if (tr.flags && tr.flags.suggested) { S.suggested = (S.suggested || 0) + 1; continue; }
      const [name, v] = c[0], sure = tr.ok || (v.n > 1 && v.err < .09) || v.err < .03;
      if (seen.has(name)) { const o = seen.get(name); o.hits += tr.seen; continue; }
      const it = { u: name, t: tr.first, hits: tr.seen, err: +v.err.toFixed(3), dot: tr.dotN ? tr.dots * 2 > tr.dotN : undefined, crop: tr.crop, flags: tr.flags || {} };
      if (!sure || (c[1] && c[1][1].n >= v.n * .5)) { it.low = true; it.alt = c.slice(1, 3).map(x => x[0]); }
      seen.set(name, it); items.push(it); k++;
    }
    const vote = f => { const m = new Map(); for (const h of heads) if (h[f]) m.set(h[f], (m.get(h[f]) || 0) + 1); let b = null, c = 0; for (const [v, n] of m) if (n > c) { b = v; c = n; } return b; };
    const lastItem = k; return { kind: st.kind, items, unread: unread.filter(q => q.i > 0 && q.i < lastItem), gaps, head: { followers: vote('followers'), following: vote('following') }, scale: st.scale, face: st.face, fit: st.fit, dark: st.dark, stats: S, ready };
  }
  /* Zmizelo podtržítko aktivní záložky? Uživatel přepnul na druhý seznam. */
  function tabLost(img) { const t = st.tab; return !!t && ready && (img.y[(t.y + 1) * img.stride + Math.round(t.x + t.w * .5)] - st.bg) / (st.fg - st.bg) < .5; }
  function pause() { prev = null; }
  return { push, finish, tabLost, pause, st, tracks, stats: S, get ready() { return ready; } };
}

/* Jedna nahrávka může obsahovat oba seznamy za sebou. Každý čte vlastní sezení, přepínáme podle záložky. */
function createRecording(w, h, opts = {}) {
  const all = []; let cur = null, lost = 0, fresh = null;
  const make = () => { const s = createSession(w, h, { ...opts, onCrop: opts.onCrop && ((tr, img, y, st) => opts.onCrop(s, tr, img, y, st)) }); return s; };
  return {
    push(img, t) {
      if (cur && cur.tabLost(img)) { if (++lost > 2) { cur.pause(); cur = null; lost = 0; } return null; }
      lost = 0;
      if (!cur) {
        fresh = fresh || make(); const r = fresh.push(img, t); if (!fresh.ready) return r;
        // vrátil se k seznamu, který už čteme? pokračujeme v něm
        const old = all.find(s => s.st.kind && s.st.kind === fresh.st.kind); if (old) { cur = old; fresh = null; return cur.push(img, t); }
        cur = fresh; all.push(cur); fresh = null; return r;
      }
      return cur.push(img, t);
    },
    get kind() { return cur ? cur.st.kind : null; }, get ready() { return all.length > 0; },
    count() { return all.reduce((s, x) => s + x.tracks.length, 0); },
    finish() { return all.map(s => ({ s, r: s.finish() })).filter(x => x.r.items.length); }
  };
}

NZ.reader = { faces: [null], pen: 1, createReader, createSession, createRecording, makeFont, strip, decode, clean, guessScale, HALF, PT, ROW_PT, NAME_X };
});
