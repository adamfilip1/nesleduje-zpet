// Spuštění: node --test tests/app.test.cjs
// Všechna jména jsou vymyšlená. Skutečná data do testů nepatří.
const test = require('node:test'), assert = require('node:assert/strict');
const NZ = require('./load.cjs')('names', 'zip', 'parse', 'model', 'demo', 'promo', 'count'), us = L => L.map(r => r.u);

test('text zkopírovaný ze Safari: jména, tečky, emoji a popisky fotek', () => {
  const r = NZ.parse.text(['tereza_vydra', '🙂', 'jezek_jakub', 'Kubíí', 'lucie.sova120', '·', 'lucie sova120', 'martin_bobr', '·', 'Martin Bobr', 'losos.0', 'Losí 🤍', 'Profilový obrázek tukan_petr', 'tukan_petr', 'Petr Tukan', 'misa1239', 'míša123', 'e.plchova', '·', 'eliska'].join('\n'));
  assert.deepEqual(us(r.rows), ['tereza_vydra', 'jezek_jakub', 'lucie.sova120', 'martin_bobr', 'losos.0', 'tukan_petr', 'misa1239', 'e.plchova']);
  assert.deepEqual(r.rows.filter(x => x.dot).map(x => x.u), ['lucie.sova120', 'martin_bobr', 'e.plchova']);
  assert.equal(r.rows.find(x => x.u === 'martin_bobr').n, 'Martin Bobr'); assert.equal(r.rows.find(x => x.u === 'e.plchova').n, 'eliska');
});

test('čisté seznamy v různých zápisech', () => {
  assert.deepEqual(us(NZ.parse.text('tereza.vydra\njezek_jakub\nlosos99').rows), ['tereza.vydra', 'jezek_jakub', 'losos99']);
  assert.deepEqual(us(NZ.parse.text('@tereza.vydra\n@jezek_jakub').rows), ['tereza.vydra', 'jezek_jakub']);
  assert.deepEqual(us(NZ.parse.text('https://www.instagram.com/tereza.vydra/\nhttps://instagram.com/jezek_jakub?igsh=abc').rows), ['tereza.vydra', 'jezek_jakub']);
});

test('vkládání po částech nepřidá účet dvakrát', () => {
  const rows = []; NZ.parse.addPart(rows, NZ.parse.text('a.vydra\nb.sova\nc.rys').rows); NZ.parse.addPart(rows, NZ.parse.text('b.sova\nc.rys\nd.lama').rows);
  assert.deepEqual(us(rows), ['a.vydra', 'b.sova', 'c.rys', 'd.lama']);
});

test('oficiální export: starší i novější zápis v JSON', () => {
  const B = 'https://www.instagram.com/', a = NZ.parse.exportRows([{ title: '', string_list_data: [{ href: B + 'a.vydra', value: 'a.vydra', timestamp: 1700000000 }] }]), b = NZ.parse.exportRows({ relationships_following: [{ title: 'b.sova', string_list_data: [{ href: B + '_u/b.sova', timestamp: 1710000000 }] }] });
  assert.equal(a[0].u, 'a.vydra'); assert.equal(a[0].ts, 1700000000); assert.equal(b[0].u, 'b.sova'); assert.equal(b[0].ts, 1710000000);
});

const m = (at, a, b, o = {}) => ({ id: at, pid: 'p', at, a: a.map(x => typeof x === 'string' ? { u: x } : x), b: b.map(x => typeof x === 'string' ? { u: x } : x), exp: {}, src: {}, q: {}, extra: {}, ...o });

test('rozdělení do skupin a zkrácená jména', () => {
  const R = NZ.model.analyze(m('2026-01-01', ['a.vydra', 'b.sova', 'dlouhe.jmeno.jez…'], ['a.vydra', 'c.rys', 'dlouhe.jmeno.jezevce']));
  assert.deepEqual([R.M, R.N, R.F], [2, 1, 1]); assert.deepEqual(us(R.by.n), ['c.rys']); assert.deepEqual(us(R.by.f), ['b.sova']); assert.equal(R.by.m.filter(p => p.part).length, 1);
});

test('nejednoznačné zkrácené jméno se nespáruje', () => {
  const R = NZ.model.analyze(m('2026-01-01', ['dlouhe.jmeno.jez…'], ['dlouhe.jmeno.jezevce', 'dlouhe.jmeno.jezka'])); assert.equal(R.M, 0);
});

test('kvalita dat: chybějící účty a tečky od Instagramu', () => {
  const R = NZ.model.analyze(m('2026-01-01', [{ u: 'a.vydra', dot: false }, { u: 'b.sova', dot: true }], ['a.vydra', 'c.rys', 'd.lama'], { exp: { a: 3, b: 3 } }));
  assert.equal(R.q.maybe, 1); assert.deepEqual([R.q.dots.ok, R.q.dots.n], [2, 2]); assert.equal(R.q.a.diff, -1);
});

test('porovnání dvou měření', () => {
  const H = NZ.model.history([m('2026-01-01', ['a', 'b', 'c'].map(x => x + '.vydra'), ['a', 'b', 'd'].map(x => x + '.vydra')), m('2026-01-08', ['a', 'd', 'e'].map(x => x + '.vydra'), ['a', 'b', 'd'].map(x => x + '.vydra'))]), s = H.steps[0];
  assert.deepEqual(us(s.a.added).sort(), ['d.vydra', 'e.vydra']); assert.deepEqual(us(s.a.lost).sort(), ['b.vydra', 'c.vydra']); assert.deepEqual(us(s.nowBack), ['d.vydra']); assert.deepEqual(us(s.stopped), ['b.vydra']); assert.equal(s.days, 7);
});

test('odchod a návrat přes více měření', () => {
  const H = NZ.model.history([m('2026-01-01', ['a.vydra', 'b.sova'], ['x.rys']), m('2026-01-02', ['a.vydra'], ['x.rys']), m('2026-01-03', ['a.vydra', 'b.sova'], ['x.rys'])]);
  assert.equal(H.returns, 1); assert.equal(H.people.get('a.vydra').streak, 3); assert.equal(H.people.get('b.sova').streak, 1); assert.equal(H.always, 1);
});

test('české tvary a slovní podíly', () => {
  assert.equal(NZ.model.plural(1, 'účet', 'účty', 'účtů'), 'účet'); assert.equal(NZ.model.plural(3, 'účet', 'účty', 'účtů'), 'účty'); assert.equal(NZ.model.plural(12, 'účet', 'účty', 'účtů'), 'účtů');
  assert.equal(NZ.model.share(.25).lead, 'Každý čtvrtý'); assert.equal(NZ.model.share(.228).lead, 'Skoro každý čtvrtý'); assert.equal(NZ.model.share(0), null);
});

test('ukázka je vymyšlená a dává smysl', () => {
  const L = NZ.demo.make(new Date('2026-12-21T12:00:00Z')), H = NZ.model.history(L); assert.equal(L.length, 6); const R = H.R[5]; assert.equal(R.M + R.N, R.B); assert.equal(R.M + R.F, R.A); assert.equal(R.q.dots.ok, R.q.dots.n);
});

test('další appky: slepá mapa měří správně', () => {
  const P = NZ.promo, at = k => P.xy(P.PLACES[k].at), river = P.VLTAVA.map(P.xy);
  assert.ok(Math.abs(P.dist(at('hrad'), at('vysehrad')) - 3.14) < .05); assert.equal(P.away(.638), '640\u00a0m'); assert.equal(P.away(1.94), '1,9\u00a0km'); assert.equal(P.walk(.64), '8\u00a0minut'); assert.equal(P.walk(.08), '1\u00a0minutu');
  for (const [k, p] of Object.entries(P.PLACES)) { const [x, y] = P.xy(p.at); assert.ok(p.name && p.hint && Math.abs(x) < 3.2 && Math.abs(y) < 3.5, k); }
  for (const k of ['hrad', 'petrin', 'andel']) { const [x, y] = at(k), r = river.reduce((a, b) => Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a); assert.ok(x < r[0], k + ' je na levém břehu'); }
  for (const k of ['vysehrad', 'vaclavak', 'nadrazi', 'vitkov']) { const [x, y] = at(k), r = river.filter(p => p[1] > 0 || y < 0).reduce((a, b) => Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a); assert.ok(x > r[0], k + ' je na pravém břehu'); }
});

test('další appky: tři různá místa a platné odkazy', () => {
  for (let i = 0; i < 300; i++) { const d = NZ.promo.deal(i % 2 ? 'vysehrad' : undefined); assert.equal(new Set(d).size, 3); if (i % 2) assert.equal(d[0], 'vysehrad'); }
  for (const a of Object.values(NZ.promo.APPS)) { assert.ok(a.id > 1e9 && a.name && a.price && a.text); assert.equal(a.qr.length, Math.ceil(29 * 29 / 4)); assert.ok(require('fs').existsSync(require('path').join(__dirname, '..', a.icon))); }
});

test('počítadlo: z adresy jdou jen značky kampaní a mimo web neposílá nic', () => {
  assert.equal(NZ.count.camp('?utm_campaign=video1&jmeno=nekdo'), '?utm_campaign=video1'); assert.equal(NZ.count.camp('?x=1'), '');
  assert.equal(NZ.count.url({ p: '/', r: '', b: 0 }), 'https://nesledujezpet.goatcounter.com/count?p=%2F&b=0'); assert.equal(NZ.count.event('krok-5-vysledek'), undefined);
});

test('počítadlo: každý krok v kódu má popis a filtry vyberou jen to své', () => {
  const src = ['view-import', 'view-share', 'app'].map(f => require('fs').readFileSync(require('path').join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n'), E = NZ.count.EVENTS, names = Object.keys(E);
  const used = new Set([...src.matchAll(/(?:hit|count\.event)\('([a-z0-9-]+)'\)/g)].map(m => m[1])), map = n => Object.values(Function(`return ${src.match(new RegExp(` ${n} = (\\{[^}]+\\})`))[1]}`)());
  for (const w of map('WAY')) used.add('krok-2-' + w).add('hotovo-' + w); for (const w of [...map('WHY'), 'zrusena', 'jina']) used.add('chyba-nahravka-' + w); for (const w of ['bez-seznamu', 'poskozeny', 'bez-uctu', 'jina']) used.add('chyba-export-' + w); for (const k of Object.keys(NZ.promo.APPS)) used.add('appstore-' + k);
  assert.deepEqual([...used].sort(), [...names].sort());
  const find = q => names.filter(n => (n + ' ' + E[n]).toLowerCase().includes(q)); for (const n of names) assert.match(n, /^[a-z0-9-]+$/);
  assert.equal(find('krok').length, 8); assert.ok(find('krok').every(n => n.startsWith('krok-'))); assert.ok(find('chyba').every(n => n.startsWith('chyba-'))); assert.deepEqual(find('návštěva webu'), []);
});
