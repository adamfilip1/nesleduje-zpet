/* Výpočty nad měřením. Žádné DOM, všechno jde otestovat v Node.
   Skupiny: m = sledujete se navzájem, n = nesleduje tě zpět, f = sleduje tě a ty jeho ne */
NZ.def('model', function (NZ) {
'use strict';
const { compat, firstName, similar } = NZ.names;
const DAY = 86400;

/* ---------- párování ---------- */
/* Celá jména se párují přesně. Zkrácené jméno jen tehdy, když jeho začátek odpovídá jedinému zbývajícímu účtu a naopak. */
function pair(a, b) {
  const B = new Map(b.map((r, i) => [r.u, i])), usedB = new Set(), res = [], restA = [];
  a.forEach((r, i) => { const j = B.get(r.u); if (j !== undefined) { usedB.add(j); res.push([i, j, r.u.endsWith('…') ? 'part' : 'full']); } else restA.push(i); });
  const restB = b.map((_, j) => j).filter(j => !usedB.has(j)), cut = i => a[i].u.endsWith('…'), cutB = j => b[j].u.endsWith('…');
  for (const j of restB.filter(cutB)) { const c = restA.filter(i => compat(a[i].u, b[j].u)); if (c.length === 1 && restB.filter(k => compat(a[c[0]].u, b[k].u)).length === 1) { res.push([c[0], j, 'part']); usedB.add(j); restA.splice(restA.indexOf(c[0]), 1); } }
  for (const i of restA.filter(cut)) { const c = restB.filter(j => !usedB.has(j) && compat(a[i].u, b[j].u)); if (c.length === 1 && restA.filter(k => compat(a[k].u, b[c[0]].u)).length === 1) { res.push([i, c[0], 'part']); usedB.add(c[0]); restA.splice(restA.indexOf(i), 1); } }
  return { pairs: res, onlyA: restA, onlyB: b.map((_, j) => j).filter(j => !usedB.has(j)) };
}
/* Sestaví seznam lidí s příslušností ke skupině. */
function build(m) {
  const a = m.a || [], b = m.b || [], P = pair(a, b), people = [];
  const make = (g, i, j, how) => { const x = i === null ? null : a[i], y = j === null ? null : b[j], u = x && y ? (x.u.length >= y.u.length && !x.u.endsWith('…') ? x.u : y.u.endsWith('…') ? x.u : y.u) : (x || y).u, w = k => (x && x[k]) || (y && y[k]) || undefined;
    return { u, g, n: w('n'), a: x, b: y, ai: i === null ? null : i + 1, bi: j === null ? null : j + 1, part: how === 'part', cut: u.endsWith('…'), v: !!w('v'), d: !!w('d'), r: !!w('r'), p: (y && y.p) || (x && x.p) || 0, x: !!w('x'), low: !!w('low'), dot: x ? x.dot : undefined, ta: x && x.ts, tb: y && y.ts, name: undefined }; };
  for (const [i, j, how] of P.pairs) people.push(make('m', i, j, how));
  for (const j of P.onlyB) people.push(make('n', null, j)); for (const i of P.onlyA) people.push(make('f', i, null));
  const ord = { m: 0, n: 1, f: 2 }; people.sort((p, q) => ord[p.g] - ord[q.g] || (p.g === 'n' ? p.bi - q.bi : p.ai - q.ai));
  for (const p of people) p.name = firstName(p.u, p.n);
  return people;
}
function analyze(m) {
  const people = build(m), by = { m: [], n: [], f: [] }; for (const p of people) by[p.g].push(p);
  const A = (m.a || []).length, B = (m.b || []).length, M = by.m.length, exp = m.exp || {};
  const R = { m, people, by, A, B, M, N: by.n.length, F: by.f.length, total: people.length, back: B ? M / B : 0, fair: A ? M / A : 0, ratio: B ? A / B : 0, index: new Map(people.map(p => [p.u, p])) };
  R.q = quality(R, exp); return R;
}

/* ---------- kvalita dat ---------- */
function quality(R, exp) {
  const m = R.m, q = { a: { found: R.A, exp: exp.a || null }, b: { found: R.B, exp: exp.b || null } };
  for (const k of ['a', 'b']) { const x = q[k]; x.diff = x.exp ? x.found - x.exp : null; x.cover = x.exp ? Math.min(1, x.found / x.exp) : null; }
  // lidé, kteří v seznamu sledujících chybějí, by mohli být mezi těmi, co „nesledují zpět“
  q.maybe = q.a.exp ? Math.min(R.N, Math.max(0, q.a.exp - q.a.found)) : null;
  q.parts = R.by.m.filter(p => p.part).length; q.full = R.M - q.parts; q.cut = R.people.filter(p => p.cut).length; q.low = R.people.filter(p => p.low).length;
  // tečka u sledujících je nezávislá kontrola přímo od Instagramu
  const d = R.people.filter(p => p.a && p.dot !== undefined && p.dot !== null), dots = d.filter(p => p.dot).length;
  if (dots) { q.dots = { n: d.length, dots, ok: d.filter(p => p.dot === (p.g === 'f')).length, missing: d.filter(p => !p.dot && p.g === 'f'), extra: d.filter(p => p.dot && p.g === 'm') }; }
  const gaps = ((m.q && m.q.a && m.q.a.gaps) || 0) + ((m.q && m.q.b && m.q.b.gaps) || 0), unread = ((m.q && m.q.a && m.q.a.unread) || 0) + ((m.q && m.q.b && m.q.b.unread) || 0);
  q.gaps = gaps; q.unread = unread;
  const c = [q.a.cover, q.b.cover].filter(v => v !== null), low = c.length ? Math.min(...c) : null, dotOk = q.dots ? q.dots.ok / q.dots.n : null;
  q.grade = low === null && dotOk === null ? 'unknown' : (low === null || low >= .985) && (dotOk === null || dotOk >= .985) && !gaps ? 'high' : (low === null || low >= .95) && (dotOk === null || dotOk >= .95) ? 'good' : 'low';
  return q;
}

/* ---------- porovnání dvou měření ---------- */
function listDiff(before, now) {
  const old = new Set(before.map(r => r.u)), cur = new Set(now.map(r => r.u)), add = now.filter(r => !old.has(r.u)), gone = before.filter(r => !cur.has(r.u)), cuts = add.some(r => r.u.endsWith('…')) || gone.some(r => r.u.endsWith('…'));
  // totéž jméno jednou celé a jednou zkrácené není změna
  const matchA = new Set(), matchG = new Set();
  if (cuts || before.some(r => r.u.endsWith('…')) || now.some(r => r.u.endsWith('…'))) for (const g of gone) for (const x of add) if (!matchA.has(x) && compat(g.u, x.u)) { matchA.add(x); matchG.add(g); break; }
  const added = add.filter(r => !matchA.has(r)), lost = gone.filter(r => !matchG.has(r));
  // stejné zobrazované jméno nebo velmi podobné uživatelské jméno: možná jen přejmenovaný účet
  const renames = [], ua = new Set();
  for (const g of lost) { let best = null; for (const x of added) { if (ua.has(x)) continue; const s = g.n && x.n && g.n === x.n && g.n.length > 4 ? 1 : similar(g.u, x.u); if (s >= .74 && (!best || s > best.s)) best = { x, s }; } if (best) { ua.add(best.x); renames.push({ from: g, to: best.x }); } }
  return { added, lost, renames, kept: before.length - lost.length };
}
function compare(r1, r2) {
  const a = listDiff(r1.m.a, r2.m.a), b = listDiff(r1.m.b, r2.m.b), G1 = r1.index, G2 = r2.index, out = { a, b, from: r1.m.at, to: r2.m.at, days: Math.max(0, (new Date(r2.m.at) - new Date(r1.m.at)) / 864e5) };
  const get = (I, u) => I.get(u) || null;
  out.nowBack = a.added.map(r => get(G2, r.u)).filter(p => p && p.g === 'm' && G1.has(p.u) && G1.get(p.u).g === 'n');
  out.stopped = a.lost.map(r => { const p = get(G2, r.u); return p && p.g === 'n' ? p : null; }).filter(Boolean);
  out.gone = a.lost.filter(r => { const p = get(G2, r.u); return !p; });
  out.youNew = b.added; out.youLeft = b.lost; out.reuse = { a: r2.m.src && r2.m.src.a === 'reuse', b: r2.m.src && r2.m.src.b === 'reuse' };
  // kolik „odchodů“ může být jen neúplným načtením
  const miss = r2.q.a.exp ? Math.max(0, r2.q.a.exp - r2.q.a.found) : null; out.maybe = miss === null ? null : Math.min(a.lost.length, miss);
  out.keep = r1.A ? a.kept / r1.A : 1;
  return out;
}
/* Celá historie jednoho profilu: řada čísel, změny mezi měřeními a docházka každého účtu. */
function history(list) {
  const R = list.slice().sort((x, y) => x.at < y.at ? -1 : 1).map(analyze), steps = []; for (let i = 1; i < R.length; i++) steps.push(compare(R[i - 1], R[i]));
  const people = new Map(); R.forEach((r, i) => { for (const k of ['a', 'b']) for (const x of r.m[k]) { let p = people.get(x.u); if (!p) people.set(x.u, p = { u: x.u, a: Array(R.length).fill(false), b: Array(R.length).fill(false) }); p[k][i] = true; } });
  let returns = 0; const back = []; for (const p of people.values()) { let seen = false, off = false, n = 0; for (const v of p.a) { if (v && off) { n++; off = false; } if (v) seen = true; else if (seen) off = true; } p.returns = n; if (n) { returns++; back.push(p); } let s = 0; for (let i = p.a.length - 1; i >= 0 && p.a[i]; i--) s++; p.streak = s; }
  return { R, steps, people, returns, back: back.sort((x, y) => y.returns - x.returns), always: [...people.values()].filter(p => p.a.every(Boolean)).length };
}

/* ---------- čeština ---------- */
const plural = (n, one, few, many) => { const k = Math.abs(n); return k === 1 ? one : Number.isInteger(k) && k >= 2 && k <= 4 ? few : many; };
const ORD = ['', '', 'druhý', 'třetí', 'čtvrtý', 'pátý', 'šestý', 'sedmý', 'osmý', 'devátý', 'desátý'];
const PARTS = [[2, 3, 'Dva ze tří'], [3, 4, 'Tři ze čtyř'], [4, 5, 'Čtyři z pěti'], [9, 10, 'Devět z deseti'], [3, 5, 'Tři z pěti'], [1, 2, 'Každý druhý'], [7, 10, 'Sedm z deseti'], [8, 10, 'Osm z deseti']];
/* Podíl slovy: 0,228 → {lead: 'Skoro každý čtvrtý'} */
function share(p) {
  if (!(p > 0)) return null; if (p >= .985) return { lead: p === 1 ? 'Úplně každý' : 'Skoro každý', of: 10, k: 10 };
  if (p < .56) { const k = Math.round(1 / p); if (k > 10) return { lead: `Jeden z ${Math.round(1 / p)}`, of: Math.round(1 / p), k: 1 }; const d = 1 / p - k; return { lead: (Math.abs(d) < .09 * k * .5 ? 'Každý ' : d > 0 ? 'Skoro každý ' : 'Víc než každý ') + ORD[Math.max(2, k)], of: Math.max(2, k), k: 1 }; }
  let b = PARTS[0], e = 9; for (const q of PARTS) { const d = Math.abs(q[0] / q[1] - p); if (d < e) { e = d; b = q; } } return { lead: b[2], of: b[1], k: b[0] };
}
const num = n => Math.round(n).toLocaleString('cs-CZ').replace(/\s/g, '\u00a0');
const pct = (p, d = 0) => (p * 100).toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d }) + '\u00a0%';
function span(sec) { // délka česky ve dvou jednotkách
  const d = sec / DAY; if (d >= 365) { const y = Math.floor(d / 365.25), m = Math.round((d - y * 365.25) / 30.44); return `${y}\u00a0${plural(y, 'rok', 'roky', 'let')}` + (m > 0 && m < 12 ? ` a ${m}\u00a0${plural(m, 'měsíc', 'měsíce', 'měsíců')}` : ''); }
  if (d >= 60) { const m = Math.round(d / 30.44); return `${m}\u00a0${plural(m, 'měsíc', 'měsíce', 'měsíců')}`; } if (d >= 1.5) { const n = Math.round(d); return `${n}\u00a0${plural(n, 'den', 'dny', 'dní')}`; }
  if (sec >= 5400) { const h = Math.round(sec / 3600); return `${h}\u00a0${plural(h, 'hodina', 'hodiny', 'hodin')}`; } const n = Math.max(1, Math.round(sec / 60)); return `${n}\u00a0${plural(n, 'minuta', 'minuty', 'minut')}`;
}

/* ---------- typ profilu ---------- */
/* Hravé pojmenování podle dvou čísel: poměr sledujících ke sledovaným a podíl těch, kdo sledují zpět. */
const TYPES = {
  star: ['Hvězda ulice', 'Sleduje tě aspoň dvakrát víc lidí, než kolik sleduješ ty.'],
  liked: ['Oblíbenec', 'Máš víc sledujících než sledovaných a většina sledování je vzájemná.'],
  fair: ['Férový hráč', 'Kdo sleduje tebe, toho sleduješ i ty. Účty máš skoro vyrovnané.'],
  curious: ['Zvědavec', 'Čísla máš vyrovnaná, ale sleduješ dost účtů, které tě nesledují zpět.'],
  social: ['Společenský typ', 'Sleduješ víc lidí než oni tebe, ale většina ti to vrací.'],
  fan: ['Věrný fanoušek', 'Sleduješ hodně účtů, které o tom možná ani nevědí.'],
  ghost: ['Tichý pozorovatel', 'Sleduješ víc než dvakrát tolik účtů, než kolik jich sleduje tebe.']
};
function type(R) { const r = R.ratio, b = R.back; const k = r >= 2 ? 'star' : r < .5 ? 'ghost' : r >= 1.12 && b >= .7 ? 'liked' : r >= .88 ? (b >= .75 ? 'fair' : 'curious') : b >= .7 ? 'social' : 'fan'; return { key: k, title: TYPES[k][0], text: TYPES[k][1] }; }

/* ---------- podklady pro grafy ---------- */
const parts = (list, k, of) => Array.from({ length: k }, (_, i) => { const a = Math.round(list.length * i / k), b = Math.round(list.length * (i + 1) / k), s = list.slice(a, b); return { from: a + 1, to: b, n: s.length, hit: s.filter(of).length }; });
function positions(R) { const a = R.people.filter(p => p.ai).sort((x, y) => x.ai - y.ai), b = R.people.filter(p => p.bi).sort((x, y) => x.bi - y.bi), k = Math.min(5, Math.max(2, Math.floor(Math.min(a.length, b.length) / 12))); return { a: parts(a, k, p => p.g === 'm'), b: parts(b, k, p => p.g === 'm') }; }
function topNames(R) { const m = new Map(); for (const p of R.people) if (p.name) { const x = m.get(p.name) || { name: p.name, m: 0, n: 0, f: 0, all: 0 }; x[p.g]++; x.all++; m.set(p.name, x); } return [...m.values()].sort((x, y) => y.all - x.all || y.m - x.m || x.name.localeCompare(y.name, 'cs')); }
function handles(R) {
  const L = R.people.filter(p => !p.cut).map(p => p.u), len = new Map(); for (const u of L) len.set(u.length, (len.get(u.length) || 0) + 1);
  const letters = new Map(); for (const u of L) { const c = u.replace(/^[^a-z]+/, '')[0]; if (c) letters.set(c, (letters.get(c) || 0) + 1); }
  const srt = L.slice().sort((x, y) => x.length - y.length || (x < y ? -1 : 1));
  return { n: L.length, len: [...len.entries()].sort((x, y) => x[0] - y[0]), avg: L.reduce((s, u) => s + u.length, 0) / (L.length || 1), letters: [...letters.entries()].sort((x, y) => y[1] - x[1]), short: srt[0], long: srt[srt.length - 1], under: L.filter(u => u.includes('_')).length, digit: L.filter(u => /\d/.test(u)).length, dot: L.filter(u => u.includes('.')).length, clean: L.filter(u => /^[a-z]+$/.test(u)).length, most: L.slice().sort((x, y) => (y.split('_').length - x.split('_').length))[0] };
}
/* Časová osa z oficiálního exportu: kdy začalo sledování u lidí, kteří v seznamu jsou dodnes. */
function timeline(R) {
  const a = R.people.filter(p => p.ta), b = R.people.filter(p => p.tb); if (a.length < Math.max(5, R.A * .5) && b.length < Math.max(5, R.B * .5)) return null;
  const key = t => { const d = new Date(t * 1000); return d.getFullYear() * 12 + d.getMonth(); }, all = [...a.map(p => p.ta), ...b.map(p => p.tb)].sort((x, y) => x - y), lo = key(all[0]), hi = key(all[all.length - 1]), n = hi - lo + 1;
  const mon = Array.from({ length: n }, (_, i) => ({ y: Math.floor((lo + i) / 12), m: (lo + i) % 12, a: 0, b: 0 })); for (const p of a) mon[key(p.ta) - lo].a++; for (const p of b) mon[key(p.tb) - lo].b++;
  let ca = 0, cb = 0; for (const x of mon) { x.ca = ca += x.a; x.cb = cb += x.b; }
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0)); for (const p of a) { const d = new Date(p.ta * 1000); heat[(d.getDay() + 6) % 7][d.getHours()]++; }
  const both = R.by.m.filter(p => p.ta && p.tb), wait = both.map(p => p.ta - p.tb), first = { you: wait.filter(w => w > 60).length, they: wait.filter(w => w < -60).length, same: wait.filter(w => Math.abs(w) <= 60).length }, pos = wait.filter(w => w > 0).sort((x, y) => x - y);
  const s = a.slice().sort((x, y) => x.ta - y.ta), years = new Map(); for (const p of a) { const y = new Date(p.ta * 1000).getFullYear(); years.set(y, (years.get(y) || 0) + 1); }
  const now = new Date(R.m.at) / 1000, waiting = R.by.n.filter(p => p.tb).map(p => ({ p, w: now - p.tb })).sort((x, y) => y.w - x.w), edges = [3600, DAY, 7 * DAY, 30 * DAY, 365 * DAY, Infinity], back = edges.map((e, i) => pos.filter(w => w <= e && w > (i ? edges[i - 1] : -1)).length);
  const best = mon.reduce((x, y) => y.a > x.a ? y : x, mon[0]);
  return { months: mon, heat, first, med: pos.length ? pos[pos.length >> 1] : null, back, pos: pos.length, oldest: s[0], newest: s[s.length - 1], years: [...years.entries()].sort((x, y) => x[0] - y[0]), waiting, best, nA: a.length, nB: b.length };
}
/* Co se stane s čísly, když přestaneš sledovat vybrané účty. */
function simulate(R, drop) { const s = new Set(drop); let n = 0, m = 0; for (const p of R.people) if (p.b && s.has(p.u)) { n++; if (p.g === 'm') m++; } const B = R.B - n, M = R.M - m; return { B, M, N: R.N - (n - m), dropped: n, mutual: m, ratio: B ? R.A / B : 0, back: B ? M / B : 0, fair: R.A ? M / R.A : 0 }; }

/* ---------- zajímavosti ---------- */
/* Každá věta vychází jen z čísel v měření. private: obsahuje konkrétní jméno, takže nepatří na sdílenou kartu. */
function facts(R, H) {
  const out = [], add = (id, w, title, text, o = {}) => out.push({ id, w, title, text, ...o }), acc = n => plural(n, 'účet', 'účty', 'účtů');
  if (R.B && R.N) { const s = share(R.N / R.B); if (s) add('nback', 100, `${s.lead} účet, který sleduješ, tě nesleduje zpět.`.replace(/^(Dva|Tři|Čtyři|Devět|Sedm|Osm)(.*?) účet, který sleduješ, tě nesleduje zpět\.$/, '$1$2 účtů, které sleduješ, tě nesledují zpět.').replace(/^(Jeden z \d+) účet, který sleduješ, tě/, '$1 účtů, které sleduješ, tě'), `${num(R.N)} z ${num(R.B)}, tedy ${pct(R.N / R.B, 1)}.`, { g: 'n', dots: s }); }
  if (R.A && R.F) { const s = share(R.F / R.A); add('fback', 82, `Zpět nesleduješ ${num(R.F)} ${plural(R.F, 'účet', 'účty', 'účtů')}, ${R.F === 1 ? 'který tě sleduje' : 'které tě sledují'}.`, s ? `To je ${pct(R.F / R.A, 1)} tvých sledujících.` : '', { g: 'f' }); }
  if (R.N && R.B) { const S = simulate(R, R.by.n.map(p => p.u)); add('sim', 70, `Bez účtů, které tě nesledují zpět, bys měl poměr ${S.ratio.toLocaleString('cs-CZ', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} místo ${R.ratio.toLocaleString('cs-CZ', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}.`.replace('bys měl poměr', 'by byl tvůj poměr'), `Poměr říká, kolik sledujících připadá na jeden účet, který sleduješ.`, { g: 'n' }); }
  const P = positions(R), a0 = P.a[0], a1 = P.a[P.a.length - 1]; if (a0 && a0.n > 9) { const x = a0.hit / a0.n, y = a1.hit / a1.n; if (Math.abs(x - y) > .12) add('order', 60 + Math.abs(x - y) * 30, x > y ? 'Na začátku seznamu sledujících máš vzájemných účtů víc než na konci.' : 'Na konci seznamu sledujících máš vzájemných účtů víc než na začátku.', `V první části je to ${pct(x)}, v poslední ${pct(y)}. Pořadí určuje Instagram a neříká, kdo si prohlíží tvůj profil.`, { g: 'm' }); }
  const V = R.people.filter(p => p.v), Vb = V.filter(p => p.b); if (Vb.length > 2) { const k = Vb.filter(p => p.g === 'm').length; add('ver', 64, k ? `Z ${num(Vb.length)} ověřených účtů, které sleduješ, tě ${plural(k, 'sleduje', 'sledují', 'sleduje')} zpět ${num(k)}.` : `Ani jeden z ${num(Vb.length)} ověřených účtů, které sleduješ, tě nesleduje zpět.`, 'Počítají se účty s modrým odznakem viditelným v seznamu.', { g: 'n' }); }
  const po = R.people.filter(p => p.p > 0), ps = po.reduce((s, p) => s + p.p, 0); if (ps > 4) { const top = po.slice().sort((x, y) => y.p - x.p)[0], nb = po.filter(p => p.g === 'n').reduce((s, p) => s + p.p, 0); add('posts', 58, `@${top.u} má v seznamu nejvíc nových příspěvků: ${num(top.p)} z ${num(ps)}.`, `Instagram ukázal počet nových příspěvků u ${num(po.length)} ${acc(po.length)}.`, { g: top.g, private: true }); if (nb / ps > .6) add('posts2', 57, `${pct(nb / ps)} nových příspěvků přidaly účty, které tě nesledují zpět.`, `Podle štítku u ${num(po.length)} účtů v seznamu Sleduji.`, { g: 'n' }); }
  const T = topNames(R); if (T.length && T[0].all > 2) add('names', 66, `Nejčastější jméno mezi tvými účty je ${T[0].name}.`, `Našli jsme ho ${num(T[0].all)}×${T[1] ? `, za ním ${T[1].name} (${num(T[1].all)}×)` : ''}${T[2] ? ` a ${T[2].name} (${num(T[2].all)}×)` : ''}.`, { g: 'm' });
  const h = handles(R); if (h.n > 20) { add('under', 40, `${pct(h.under / h.n)} jmen má v sobě podtržítko.`, `Číslici má ${pct(h.digit / h.n)} a tečku ${pct(h.dot / h.n)} jmen.${h.clean / h.n >= .01 ? ` Jen písmena používá ${pct(h.clean / h.n)}.` : ''}`, { g: 'm' }); add('long', 34, `Nejdelší jméno má @${h.long}.`, `Má ${h.long.length} znaků. Průměrné jméno jich má ${h.avg.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })}, nejkratší je @${h.short}.`, { private: true }); }
  const dd = R.people.filter(p => p.d); if (dd.length > 4) add('noimg', 36, `${num(dd.length)} účtů nemá vlastní fotku.`, `${num(dd.filter(p => p.a).length)} z nich je mezi tvými sledujícími.`, { g: 'f' });
  const tl = timeline(R); if (tl) {
    if (tl.waiting.length) { const w = tl.waiting[0]; add('wait', 90, `Na zpětné sledování od @${w.p.u} čekáš ${span(w.w)}.`, 'Nejdelší čekání v celém seznamu.', { g: 'n', private: true }); }
    if (tl.med !== null && tl.pos > 4) add('med', 78, `Když někdo sledování vrátí, trvá mu to obvykle ${span(tl.med)}.`, `Medián u ${num(tl.pos)} účtů, které začaly sledovat až po tobě.`, { g: 'm' });
    if (tl.oldest) add('old', 72, `Nejdéle tě sleduje @${tl.oldest.u}.`, `Od ${new Date(tl.oldest.ta * 1000).toLocaleDateString('cs-CZ')}. Počítáme jen lidi, kteří tě sledují dodnes.`, { g: 'm', private: true });
    const f = tl.first, s = f.you + f.they; if (s > 9) add('first', 74, f.you > f.they ? `U ${pct(f.you / s)} vzájemných účtů byl první krok na tobě.` : `U ${pct(f.they / s)} vzájemných účtů začal sledovat ten druhý.`, `${num(f.you)}× první krok ode mě, ${num(f.they)}× od nich.`.replace('ode mě', 'od tebe'), { g: 'm' });
  }
  if (H && H.steps.length) { const s = H.steps[H.steps.length - 1]; if (s.stopped.length) add('stop', 120, `Od minula tě ${plural(s.stopped.length, 'přestal sledovat', 'přestaly sledovat', 'přestalo sledovat')} ${num(s.stopped.length)} ${acc(s.stopped.length)}, ${s.stopped.length === 1 ? 'který' : 'které'} sleduješ dál.`, s.maybe ? `Až ${num(Math.min(s.maybe, s.stopped.length))} z nich ${plural(Math.min(s.maybe, s.stopped.length), 'může', 'můžou', 'může')} jen chybět v načteném seznamu.` : '', { g: 'n' }); if (s.a.added.length) add('new', 95, `Přibylo ${num(s.a.added.length)} nových sledujících.`.replace(/^Přibylo 1 nových sledujících/, 'Přibyl 1 nový sledující').replace(/^Přibylo (2|3|4) nových/, 'Přibyli $1 noví'), '', { g: 'f' }); }
  return out.sort((x, y) => y.w - x.w);
}

NZ.model = { pair, build, analyze, compare, listDiff, history, share, plural, num, pct, span, type, TYPES, positions, topNames, handles, timeline, simulate, facts, DAY };
});
