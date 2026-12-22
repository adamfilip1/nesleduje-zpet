/* Grafy. Každý má i tabulku, bublinu po najetí a kreslí se podle skutečné šířky.
   Barvy patří skupinám (m, n, f), text nosí vždycky barvu textu. */
NZ.def('charts', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, tip, css, G } = NZ.ui, { num, pct, plural } = NZ.model;
const specs = new Map(); let seq = 0;
const acc = n => plural(n, 'účet', 'účty', 'účtů');

/* Rámeček grafu: nadpis, popis, plocha a přepínač na tabulku */
function fig(o) {
  const id = 'c' + (++seq); specs.set(id, o);
  const legend = o.legend ? `<ul class="legend">${o.legend.map(([g, t]) => `<li><i style="background:var(--${g})"></i>${esc(t)}</li>`).join('')}</ul>` : '';
  return `<figure class="fig${o.cls ? ' ' + o.cls : ''}"><figcaption>${o.title ? `<h3>${esc(o.title)}</h3>` : ''}${o.sub ? `<p class="mute small">${esc(o.sub)}</p>` : ''}</figcaption>${legend}<div class="plot" data-plot="${id}"></div>${o.table ? `<div class="scroll" data-tab-of="${id}" hidden><table><thead><tr>${o.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${o.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><button class="link small tbl" data-table="${id}" aria-expanded="false">Zobrazit tabulku</button>` : ''}${o.note ? `<p class="mute small">${esc(o.note)}</p>` : ''}</figure>`;
}
function mount(box) {
  const list = []; for (const el of $$('[data-plot]', box)) { const o = specs.get(el.dataset.plot); if (!o) continue; let w = 0; const f = () => { const k = el.clientWidth; if (!k || Math.abs(k - w) < 2) return; w = k; TYPES[o.type](el, o, k); }; const ro = new ResizeObserver(f); ro.observe(el); f(); list.push(ro); }
  const click = e => { const b = e.target.closest('[data-table]'); if (!b) return; const t = $(`[data-tab-of="${b.dataset.table}"]`, box), p = $(`[data-plot="${b.dataset.table}"]`, box), open = t.hidden; t.hidden = !open; p.hidden = open; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Zobrazit graf' : 'Zobrazit tabulku'; };
  box.addEventListener('click', click); return () => { for (const r of list) r.disconnect(); box.removeEventListener('click', click); specs.clear(); };
}
/* Bublina pro prvky s data-t; funguje myší, dotykem i klávesnicí */
function hover(el) { const show = e => { const t = e.target.closest('[data-t]'); if (!t) { tip(); return; } const b = t.getBoundingClientRect(); tip(t.dataset.t, e.clientX || b.left + b.width / 2, e.clientY ? Math.min(e.clientY, b.top + b.height) : b.top); }; el.onpointermove = el.onpointerdown = show; el.onpointerleave = () => tip(); el.onfocusin = show; el.onfocusout = () => tip(); }
const T = (v, l) => esc(`<b>${esc(v)}</b>${esc(l)}`);
function ticks(max, n = 4) { if (max <= 0) return [0, 1]; const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw && (k >= 1 || p < 1)) || 1, out = []; const st = Math.max(1, s); for (let v = 0; v <= max + st * .001; v += st) out.push(v); if (out[out.length - 1] < max) out.push(out[out.length - 1] + st); return out; }

const TYPES = {
  /* Celek rozdělený na části */
  split(el, o, w) {
    const all = o.parts.reduce((s, p) => s + p.n, 0) || 1, gap = 3 * (o.parts.filter(p => p.n).length - 1);
    el.innerHTML = `<div class="split">${o.parts.filter(p => p.n).map(p => { const k = p.n / all * (w - gap), t = pct(p.n / all); return `<${p.go ? 'button' : 'div'} class="g-${p.g}" style="flex:${p.n} 1 0" data-t="${T(num(p.n), p.name)}" ${p.go ? `data-go="lide" data-arg='${esc(JSON.stringify(p.go))}' aria-label="${esc(p.name)}: ${num(p.n)}"` : ''}>${k > 62 ? `<span>${o.show === 'n' ? num(p.n) : t}</span>` : ''}</${p.go ? 'button' : 'div'}>`; }).join('')}</div>`; hover(el);
  },
  /* Vodorovné pruhy: {name, v, g, hit?, tail?}. hit = podíl vyplněný barvou skupiny */
  rows(el, o) {
    const max = o.max || Math.max(...o.rows.map(r => r.v), 1);
    el.innerHTML = `<div class="hbars" style="--lab:${o.lab || '88px'}">${o.rows.map(r => `<${r.go ? 'button' : 'div'} class="hbar" data-t="${T(r.tip || num(r.v), r.tipl || r.name)}" ${r.go ? `data-go="lide" data-arg='${esc(JSON.stringify(r.go))}'` : ''}><span class="hl">${esc(r.name)}</span><span class="ht">${r.parts ? r.parts.filter(p => p.n).map(p => `<i class="g-${p.g}" style="width:${p.n / max * 100}%"></i>`).join('') : `<i class="g-${r.g || 'm'}" style="width:${Math.max(r.v ? .8 : 0, r.v / max * 100)}%"></i>`}</span><b>${esc(r.out ?? num(r.v))}</b></${r.go ? 'button' : 'div'}>`).join('')}</div>`; hover(el);
  },
  /* Sloupce: {x: popisek, v, t: text bubliny} */
  cols(el, o, w) {
    const D = o.data, n = D.length, h = o.h || 220, L = 38, B = 26, top = 12, tk = ticks(Math.max(...D.map(d => d.v)), 3), max = tk[tk.length - 1], iw = w - L - 4, ih = h - B - top, bw = iw / n, cw = Math.max(1.5, Math.min(24, bw - (bw > 8 ? 3 : bw > 4 ? 1.5 : .6))), y = v => top + ih * (1 - v / max), every = Math.ceil((o.lw || 34) / bw), best = o.mark !== false ? D.reduce((a, b, i) => b.v > D[a].v ? i : a, 0) : -1;
    const lab = i => o.ticks ? o.ticks(D[i], i) : i % every === 0 ? D[i].x : null;
    el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="${esc(o.title || '')}">${tk.map(v => `<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" class="gr"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}${D.map((d, i) => { const x = L + bw * i + (bw - cw) / 2, H = d.v / max * ih, r = Math.min(4, cw / 2, H); return `${d.v ? `<path d="M${x} ${top + ih}v${-(H - r)}q0 ${-r} ${r} ${-r}h${cw - 2 * r}q${r} 0 ${r} ${r}v${H - r}z" fill="var(--${d.g || o.g || 'm'})"/>` : ''}<rect x="${L + bw * i}" y="${top}" width="${bw}" height="${ih}" fill="transparent" data-t="${T(num(d.v), d.t || d.x)}"/>`; }).join('')}${best >= 0 && D[best].v && bw * n > 120 ? `<text class="hi" x="${Math.min(w - 14, Math.max(L + 10, L + bw * (best + .5)))}" y="${y(D[best].v) - 5}" text-anchor="middle">${num(D[best].v)}</text>` : ''}${D.map((d, i) => { const t = lab(i); return t === null || t === undefined ? '' : `<text x="${L + bw * (i + .5)}" y="${h - 6}" text-anchor="middle">${esc(t)}</text>`; }).join('')}</svg>`; hover(el);
  },
  /* Čáry v čase: series [{g, name, v: []}], xs: časy v ms */
  line(el, o, w) {
    const h = o.h || 260, xs = o.xs, n = xs.length, all = o.series.flatMap(s => s.v), lo0 = Math.min(...all), hi0 = Math.max(...all), zero = o.zero || lo0 < hi0 * .35, pad = Math.max(1, (hi0 - lo0) * .18), lo = zero ? 0 : Math.max(0, lo0 - pad), span0 = hi0 - lo || 1, st = (() => { const raw = span0 / 3, p = Math.pow(10, Math.floor(Math.log10(raw))); return Math.max(1, [1, 2, 5, 10].map(k => k * p).find(k => k >= raw)); })(), a = Math.floor(lo / st) * st, b = Math.ceil((hi0 + (zero ? 0 : pad * .3)) / st) * st, tk = []; for (let v = a; v <= b + .01; v += st) tk.push(v);
    const L = 46, R = 58, top = 14, B = 28, iw = w - L - R, ih = h - top - B, x = t => L + (xs[n - 1] === xs[0] ? iw / 2 : iw * (t - xs[0]) / (xs[n - 1] - xs[0])), y = v => top + ih * (1 - (v - a) / (b - a || 1)), ends = o.series.map(s => ({ s, y: y(s.v[n - 1]) })).sort((p, q) => p.y - q.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 17) ends[i].y = ends[i - 1].y + 17;
    const fx = o.fx || (t => new Date(t).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })), lx = [], mw = o.long ? 46 : 70; let last = -999, lt = ''; for (let i = 0; i < n; i++) { const p = x(xs[i]), t = fx(xs[i]); if (o.long && t === lt) continue; lt = t; if (p - last >= mw || i === 0) { lx.push(i); last = p; } } if (n > 1 && lx[lx.length - 1] !== n - 1 && !o.long) { if (x(xs[n - 1]) - x(xs[lx[lx.length - 1]]) < mw && lx.length > 1) lx.pop(); lx.push(n - 1); }
    el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="${esc(o.title || '')}">${tk.map(v => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" class="gr"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')}${lx.map(i => `<text x="${x(xs[i])}" y="${h - 7}" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(fx(xs[i]))}</text>`).join('')}<line class="cross" y1="${top}" y2="${top + ih}" visibility="hidden"/>${o.series.map(s => `${o.area ? `<path d="M${s.v.map((v, i) => `${x(xs[i])} ${y(v)}`).join('L')}L${x(xs[n - 1])} ${top + ih}L${x(xs[0])} ${top + ih}z" fill="var(--${s.g})" opacity=".1"/>` : ''}<path d="M${s.v.map((v, i) => `${x(xs[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}" fill="none" stroke="var(--${s.g})" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>${n <= 40 ? s.v.map((v, i) => `<circle cx="${x(xs[i])}" cy="${y(v)}" r="4.500" fill="var(--${s.g})" stroke="var(--paper)" stroke-width="2"/>`).join('') : `<circle cx="${x(xs[n - 1])}" cy="${y(s.v[n - 1])}" r="4.500" fill="var(--${s.g})" stroke="var(--paper)" stroke-width="2"/>`}`).join('')}${ends.map(e => `<text class="hi" x="${w - R + 10}" y="${e.y + 5}">${o.unit === '%' ? pct(e.s.v[n - 1] / 100) : num(e.s.v[n - 1])}</text>`).join('')}<rect x="${L - 10}" y="0" width="${iw + 20}" height="${h}" fill="transparent" class="hit"/></svg>`;
    const sv = $('svg', el), cr = $('.cross', el), move = e => { const bx = sv.getBoundingClientRect(), px = e.clientX - bx.left; let i = 0, d = 1e9; for (let k = 0; k < n; k++) { const q = Math.abs(x(xs[k]) - px); if (q < d) { d = q; i = k; } } cr.setAttribute('x1', x(xs[i])); cr.setAttribute('x2', x(xs[i])); cr.setAttribute('visibility', 'visible'); tip(`${o.series.map(s => `<b><i class="key" style="background:var(--${s.g})"></i>${o.unit === '%' ? pct(s.v[i] / 100, 1) : num(s.v[i])} <span>${esc(s.name)}</span></b>`).join('')}${esc((o.ft || (t => new Date(t).toLocaleDateString('cs-CZ')))(xs[i]))}`, bx.left + x(xs[i]), bx.top + Math.min(...o.series.map(s => y(s.v[i])))); }, out = () => { cr.setAttribute('visibility', 'hidden'); tip(); };
    $('.hit', el).onpointermove = $('.hit', el).onpointerdown = move; el.onpointerleave = out;
  },
  /* Bodový graf dvou pořadí, nejbližší bod reaguje i zdálky */
  dots(el, o, w) {
    const h = Math.min(420, Math.max(240, w * .62)), L = 44, B = 40, top = 10, iw = w - L - 8, ih = h - B - top, X = v => L + iw * v / o.mx, Y = v => top + ih * v / o.my, D = Math.min(2, devicePixelRatio || 1);
    el.innerHTML = `<div style="position:relative;height:${h}px"><canvas width="${w * D}" height="${h * D}" style="width:${w}px;height:${h}px" role="img" aria-label="${esc(o.title)}"></canvas></div>`; const cv = $('canvas', el), c = cv.getContext('2d'); let hot = -1;
    const paint = () => { c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, w, h); c.font = `13px ${css('--text')}`; c.strokeStyle = css('--line'); c.fillStyle = css('--mute'); c.lineWidth = 1; for (const v of ticks(o.mx, 4).filter(v => v <= o.mx)) { c.beginPath(); c.moveTo(X(v), top); c.lineTo(X(v), top + ih); c.stroke(); c.textAlign = 'center'; c.fillText(num(Math.max(1, v)), X(v), h - 22); } for (const v of ticks(o.my, 4).filter(v => v <= o.my)) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(L + iw, Y(v)); c.stroke(); c.textAlign = 'right'; c.fillText(num(Math.max(1, v)), L - 8, Y(v) + 4); } c.textAlign = 'center'; c.fillText(o.lx, L + iw / 2, h - 4); c.fillStyle = css('--m'); c.globalAlpha = .55; for (const p of o.pts) { c.beginPath(); c.arc(X(p.x), Y(p.y), 3.4, 0, 7); c.fill(); } c.globalAlpha = 1; if (hot >= 0) { const p = o.pts[hot]; c.beginPath(); c.arc(X(p.x), Y(p.y), 7, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = css('--ink'); c.stroke(); } }; paint();
    const near = e => { const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let i = -1, d = 26 * 26; o.pts.forEach((p, k) => { const q = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2; if (q < d) { d = q; i = k; } }); return i; };
    cv.onpointermove = cv.onpointerdown = e => { const i = near(e); if (i !== hot) { hot = i; paint(); } if (i < 0) { tip(); return; } const b = cv.getBoundingClientRect(), p = o.pts[i]; tip(`<b>@${esc(p.u)}</b>${num(p.x)}. mezi sledujícími, ${num(p.y)}. mezi sledovanými`, b.left + X(p.x), b.top + Y(p.y)); }; cv.onpointerleave = () => { hot = -1; paint(); tip(); }; cv.onclick = e => { const i = near(e); if (i >= 0 && o.pick) o.pick(o.pts[i].u); }; cv.style.cursor = 'pointer';
  },
  /* Den v týdnu × hodina */
  heat(el, o, w) {
    const days = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'], full = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'], L = 30, gap = 2, cw = (w - L) / 24, ch = Math.max(20, Math.min(30, cw * 1.1)), max = Math.max(...o.m.flat(), 1), h = ch * 7 + 24;
    el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="${esc(o.title)}">${days.map((d, i) => `<text x="0" y="${ch * i + ch / 2 + 4}">${d}</text>`).join('')}${o.m.map((r, i) => r.map((v, k) => `<rect x="${L + cw * k}" y="${ch * i}" width="${cw - gap}" height="${ch - gap}" rx="4" fill="${v ? 'var(--m)' : 'var(--wash)'}" opacity="${v ? .18 + .82 * v / max : 1}" data-t="${T(`${num(v)} ${acc(v)}`, `${full[i]} ${k}–${k + 1} h`)}"/>`).join('')).join('')}${[0, 6, 12, 18, 23].map(k => `<text x="${L + cw * (k + .5)}" y="${h - 5}" text-anchor="middle">${k} h</text>`).join('')}</svg>`; hover(el);
  },
  html(el, o) { el.innerHTML = o.html; hover(el); if (o.after) o.after(el); }
};
NZ.charts = { fig, mount, hover, ticks };
});
