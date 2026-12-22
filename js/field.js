/* Pole teček s očima. Modré a žluté se dívají na tebe (sledují tě), červené koukají jinam. */
NZ.def('field', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { css, reduced } = NZ.ui;
let pal = null;
function colors() { return pal = { m: css('--m'), n: css('--n'), f: css('--f'), fh: css('--f-hi'), em: css('--eye-m'), en: css('--eye-n'), ef: css('--eye-f'), pupil: css('--pupil'), off: css('--line') }; }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { pal = null; });
new MutationObserver(() => { pal = null; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* Jedna tečka. gx, gy: pohled od -1 do 1; lid: přivřená víčka 0–1; C: barvy */
function draw(c, x, y, r, g, gx, gy, lid, C) {
  c.fillStyle = g === 'f' && r > 14 ? C.fh : C[g]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (r < 3.6) return;
  const cx = x + gx * r * .34, cy = y - r * .1 + gy * r * .28, sp = r * .33 * (1 - Math.abs(gx) * .12), small = r < 12;
  const ew = r * (small ? .17 : .25), eh = r * (small ? .25 : .31) * (1 - Math.min(.95, lid)), wl = 1 - Math.max(0, -gx) * .3, wr = 1 - Math.max(0, gx) * .3;
  c.fillStyle = small ? C['e' + g] : '#fff';
  if (small) { c.beginPath(); c.ellipse(cx - sp, cy, ew * wl, Math.max(.5, eh), 0, 0, 7); c.ellipse(cx + sp, cy, ew * wr, Math.max(.5, eh), 0, 0, 7); c.fill(); return; }
  if (lid > .9) { c.strokeStyle = C.pupil; c.lineWidth = Math.max(1.5, r * .06); c.lineCap = 'round'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(cx + s * sp - ew * .8, cy); c.quadraticCurveTo(cx + s * sp, cy + r * .08, cx + s * sp + ew * .8, cy); } c.stroke(); return; }
  // bílé tělo: bělmo by na něm zmizelo, oči jsou proto celé tmavé s odleskem
  if (C[g] === '#fff') { for (const [s, w] of [[-1, wl], [1, wr]]) { const ex = cx + s * sp, full = r * .25, top = cy - full + 2 * full * lid; c.save(); c.beginPath(); c.rect(ex - ew, top, ew * 2, full * 2); c.clip(); c.fillStyle = C.pupil; c.beginPath(); c.ellipse(ex, cy, ew * .68 * w, full, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + gx * ew * .3 * w, cy - full * .42 + gy * full * .3 + lid * full, ew * .24, 0, 7); c.fill(); c.restore(); } return; }
  for (const [s, w] of [[-1, wl], [1, wr]]) {
    const ex = cx + s * sp, full = r * .31; c.save(); c.beginPath(); c.rect(ex - ew - 1, cy - full + 2 * full * lid, ew * 2 + 2, full * 2); c.clip();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, cy, ew * w, full, 0, 0, 7); c.fill();
    c.fillStyle = C.pupil; c.beginPath(); c.arc(ex + gx * ew * .42 * w, cy + gy * full * .4 + full * lid * .25, ew * .56, 0, 7); c.fill(); c.restore();
  }
}
const norm = (x, y, soft) => { const d = Math.hypot(x, y) || 1, k = Math.min(1, d / soft) / d; return [x * k, y * k]; };

function mount(cv, paint, opt = {}) {
  const c = cv.getContext('2d'); let W = 0, H = 0, D = 1, raf = 0, live = true, seen = true; const S = { px: null, py: null, tx: 0, ty: 0, t: 0, dirty: true };
  const size = () => { const b = cv.getBoundingClientRect(); if (!b.width) return; D = Math.min(2.5, devicePixelRatio || 1); W = b.width; H = opt.height ? opt.height(W) : b.height; if (opt.height) cv.style.height = H + 'px'; cv.width = Math.round(W * D); cv.height = Math.round(H * D); S.dirty = true; if (opt.layout) opt.layout(W, H, S); kick(); };
  const frame = t => { raf = 0; if (!live) return; S.t = t; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); S.dirty = false; const more = paint(c, W, H, S, pal || colors()); if (more && seen) kick(); };
  const kick = () => { if (!raf && live) raf = requestAnimationFrame(frame); };
  const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const move = e => { [S.px, S.py] = at(e); kick(); }, all = opt.global ? window : cv;
  all.addEventListener('pointermove', move, { passive: true }); all.addEventListener('pointerdown', move, { passive: true });
  const ro = new ResizeObserver(size); ro.observe(cv.parentElement || cv); const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) kick(); }); io.observe(cv); size();
  return { kick, at, S, get W() { return W; }, stop() { live = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); all.removeEventListener('pointermove', move); all.removeEventListener('pointerdown', move); } };
}

/* Úvodní obrázek: velké tečky, které sledují kurzor nebo prst */
function hero(cv, o = {}) {
  let L = []; const calm = reduced();
  const f = mount(cv, (c, W, H, S, C) => {
    const t = S.t / 1000, auto = S.px === null, tx = auto ? (o.look ? o.look(W, H)[0] : -W * .3) + (calm ? 0 : Math.sin(t * .7) * W * .18) : S.px, ty = auto ? (o.look ? o.look(W, H)[1] : H * .3) + (calm ? 0 : Math.cos(t * .9) * H * .2) : S.py; let busy = !calm;
    for (const d of L) {
      const [vx, vy] = norm(tx - d.x, ty - d.y, d.r * 3), away = d.g === 'n' && !(d.peek > S.t); let gx = away ? d.ax : vx, gy = away ? d.ay : vy;
      if (away && !auto) { const [ux, uy] = norm(d.x - tx, d.y - ty, d.r * 2); gx = ux || d.ax; gy = uy * .8; }
      d.gx += (gx - d.gx) * (calm ? 1 : .14); d.gy += (gy - d.gy) * (calm ? 1 : .14); if (Math.abs(gx - d.gx) + Math.abs(gy - d.gy) > .01) busy = true;
      if (!calm && S.t > d.next) { d.blink = S.t; d.next = S.t + 3200 + Math.random() * 9000; } const b = (S.t - d.blink) / 190, bl = b >= 0 && b < 1 ? Math.sin(b * Math.PI) : 0;
      draw(c, d.x, d.y, d.r, d.g, d.gx, d.gy, Math.max(d.g === 'n' ? .36 : 0, bl), C);
    }
    return busy;
  }, { global: true, layout(W, H) {
    const n = o.cols ? o.cols(W) : W < 520 ? 6 : 8, pitch = W / (n - .5), r = pitch * .43, rows = Math.ceil(H / pitch) + 1, pat = o.pattern || 'mmfmnmfmmmnfmmfmmnmfmmfnmmmfmnmmfmmmfmnfmmmnmfmmfmnmmfmmmnfmmfmn'; L = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const g = pat[(j * (n + 3) + i * 1) % pat.length]; L.push({ x: pitch * (i + .5) + (o.x || 0), y: pitch * (j + .5) + (o.y ? o.y(pitch) : 0), r, g, gx: 0, gy: 0, ax: .85, ay: -.15 + ((i * 7 + j * 3) % 5) * .1, blink: -999, next: performance.now() + Math.random() * 8000, peek: 0 }); }
  } });
  cv.addEventListener('pointerdown', e => { const [x, y] = f.at(e); for (const d of L) if (Math.hypot(d.x - x, d.y - y) < d.r) { d.peek = f.S.t + 1100; d.blink = f.S.t; } f.kick(); });
  return f;
}

/* Mapa lidí: jedna tečka = jeden účet */
function map(cv, people, o = {}) {
  let L = null, hot = -1, group = null, t0 = o.intro && !reduced() ? performance.now() : 0; const n = people.length, F = new Float32Array(n * 2), rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const grid = W => { const max = o.max || 21; let best = 4; for (let p = max; p >= 5; p -= .5) { const k = Math.floor(W / p); if (Math.ceil(n / k) * p <= (o.maxH ? o.maxH(W) : W * .9)) { best = p; break; } } const k = Math.max(1, Math.floor(W / best)); return { p: W / k, k, rows: Math.ceil(n / k) }; };
  const f = mount(cv, (c, W, H, S, C) => {
    if (!L) return false; const { p, k } = L, r = p * .43, q = t0 ? Math.min(1, (S.t - t0) / 1500) : 1, auto = S.px === null; let busy = q < 1;
    const tx = auto ? W * .5 : S.px, ty = auto ? -H * .4 : S.py;
    for (let i = 0; i < n; i++) {
      const d = people[i]; let x = (i % k + .5) * p, y = (Math.floor(i / k) + .5) * p, g = d.g;
      if (q < 1) { const s = rnd(i) * .45, u = Math.max(0, Math.min(1, (q - s) / .55)), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; x += (rnd(i + 9999) * W - x) * (1 - e); y += (rnd(i + 5555) * H - y) * (1 - e); }
      const [vx, vy] = norm(tx - x, ty - y, p * 4), s = g === 'n' ? -1 : 1, gx = vx * s, gy = vy * s * (g === 'n' ? .7 : 1); const a = i * 2; F[a] += (gx - F[a]) * .22; F[a + 1] += (gy - F[a + 1]) * .22; if (Math.abs(gx - F[a]) + Math.abs(gy - F[a + 1]) > .02) busy = true;
      const dim = group && g !== group || (o.dim && o.dim(d)); c.globalAlpha = dim ? .16 : 1; draw(c, x, y, i === hot ? r * 1.25 : r, g, F[a], F[a + 1], g === 'n' ? .3 : 0, C);
    }
    c.globalAlpha = 1; if (hot >= 0) { const x = (hot % k + .5) * p, y = (Math.floor(hot / k) + .5) * p; c.lineWidth = 2; c.strokeStyle = css('--ink'); c.beginPath(); c.arc(x, y, r * 1.25 + 2, 0, 7); c.stroke(); }
    return busy;
  }, { height(W) { L = grid(W); return Math.ceil(L.rows * L.p); } });
  const hit = e => { const [x, y] = f.at(e), i = Math.floor(x / L.p) + Math.floor(y / L.p) * L.k; return x >= 0 && x < f.W && i >= 0 && i < n ? i : -1; };
  cv.addEventListener('pointermove', e => { const i = hit(e); if (i !== hot) { hot = i; f.kick(); } if (o.hover) o.hover(i < 0 ? null : people[i], e); });
  cv.addEventListener('pointerleave', () => { hot = -1; f.S.px = null; f.kick(); if (o.hover) o.hover(null); });
  cv.addEventListener('click', e => { const i = hit(e); if (i >= 0 && o.pick) o.pick(people[i]); });
  return { ...f, stop: f.stop, focus(g) { group = g; f.kick(); }, replay() { t0 = performance.now(); f.kick(); } };
}
NZ.field = { draw, hero, map, colors, mount };
});
