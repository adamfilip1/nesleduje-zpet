/* Data: jak přesné je měření, seznam měření, zálohy, exporty a mazání */
NZ.def('view-data', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, ask, toast, save, date, dateLong, isoDay, safari, framed, forgetImages } = NZ.ui, { num, pct, plural } = NZ.model;
const acc = n => plural(n, 'účet', 'účty', 'účtů'), SRC = { paste: 'zkopírovaný seznam', video: 'nahrávka obrazovky', export: 'export z Instagramu', text: 'textový soubor', reuse: 'převzato z předchozího měření', demo: 'ukázka' }, NAME = { a: 'Sledující', b: 'Sleduji' };
const STATE = {
  full: ['Data vypadají v pořádku', 'Seznamy jsou kompletní a kontroly sedí. Stoprocentní jistotu má ale jenom Instagram.'],
  high: ['Data vypadají v pořádku', 'Chybí nanejvýš pár účtů. Níž je vidět, kolika výsledků se to může týkat.'],
  good: ['Skoro všechno sedí', 'Pár účtů může chybět. Níž je vidět, kolika výsledků se to týká.'],
  low: ['V seznamech něco chybí', 'Výsledky ber s rezervou. Nejjistější je načíst seznamy znovu a sjet v nich až na konec.'],
  unknown: ['Přesnost zatím nejde ověřit', 'Doplň počty ze svého profilu na Instagramu a hned uvidíš, jestli něco nechybí.']
};
const link = (p, t) => `<button class="link" data-go="lide" data-arg='{"p":"${p}"}'>${t}</button>`;

/* ---------- kontroly ---------- */
function checks(R) {
  const q = R.q, m = R.m, o = [], add = (ok, t, d) => o.push(`<li class="${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'info')}<div><b>${t}</b>${d ? `<p class="mute">${d}</p>` : ''}</div></li>`);
  if (q.maybe) add(false, `${num(q.maybe)} ${plural(q.maybe, 'výsledek může', 'výsledky můžou', 'výsledků může')} být omyl`, `V seznamu sledujících chybí ${num(-q.a.diff)} ${acc(-q.a.diff)}. Často jde o deaktivované profily, které Instagram počítá, ale neukáže. Pokud některý z nich sleduješ, appka ho vede mezi těmi, kdo tě nesledují zpět.`);
  else if (q.a.diff === 0) add(true, 'Seznam sledujících je kompletní', 'Kdo v něm není, ten tě v den měření nesledoval.');
  if (q.b.diff < 0) add(false, `V seznamu Sleduji chybí ${num(-q.b.diff)} ${acc(-q.b.diff)}`, 'Kdo v něm chybí, může být omylem mezi těmi, které nesleduješ zpět.'); else if (q.b.diff === 0) add(true, 'Seznam Sleduji je kompletní');
  for (const k of ['a', 'b']) if (q[k].diff > 0) add(false, `V seznamu ${NAME[k]} je o ${num(q[k].diff)} ${acc(q[k].diff)} víc, než hlásí Instagram`, 'Mohlo se vložit něco navíc, nebo se počet během načítání změnil.');
  if (q.dots) { const bad = q.dots.n - q.dots.ok; add(bad / q.dots.n < .015, `Značky od Instagramu sedí u ${num(q.dots.ok)} z ${num(q.dots.n)} sledujících`, `Instagram v seznamu sám označuje tečkou lidi, které nesleduješ. Je to nezávislá kontrola našeho porovnání. ${bad ? link('odd', plural(bad, 'Zobrazit ten jeden, který nesedí', 'Zobrazit ty, které nesedí', 'Zobrazit ty, které nesedí')) : ''}`); }
  if (q.cut || q.parts) add(false, q.parts ? `${num(q.parts)} ${plural(q.parts, 'účet je spárovaný', 'účty jsou spárované', 'účtů je spárovaných')} podle začátku jména` : `${num(q.cut)} ${plural(q.cut, 'jméno je', 'jména jsou', 'jmen je')} zkrácené`.replace('jmen je zkrácené', 'jmen je zkrácených').replace('jména jsou zkrácené', 'jména jsou zkrácená'), `Instagram dlouhá jména v telefonu zkracuje. Spojujeme je jen tehdy, když připadá v úvahu jediný účet. ${q.parts ? link('part', 'Zobrazit') : link('cut', 'Zobrazit')}`);
  if (q.low) add(false, `${num(q.low)} ${plural(q.low, 'jméno čtečka přečetla', 'jména čtečka přečetla', 'jmen čtečka přečetla')} nejistě`, link('low', 'Zkontrolovat'));
  if (q.gaps) add(false, `Na ${num(q.gaps)} ${plural(q.gaps, 'místě', 'místech', 'místech')} jela nahrávka moc rychle`, 'Pár účtů tam mohlo vypadnout. Příště seznamem projeď pomaleji.');
  if (q.unread) add(false, `${num(q.unread)} ${plural(q.unread, 'řádek se nepodařilo', 'řádky se nepodařilo', 'řádků se nepodařilo')} přečíst`);
  for (const k of ['a', 'b']) if (m.src && m.src[k] === 'reuse') add(false, `Seznam ${NAME[k]} je z předchozího měření`, 'Změny v něm se proto tentokrát neukážou.');
  return o.join('');
}
function quality(S) {
  const R = S.R, q = R.q, m = R.m, T = STATE[q.grade === 'high' && q.a.diff === 0 && q.b.diff === 0 ? 'full' : q.grade], box = k => { const x = q[k]; return `<div class="qa"><h3>${NAME[k]}</h3><div class="count"><span class="num">${num(x.found)}</span><label>z <input type="number" inputmode="numeric" min="0" data-exp="${k}" value="${x.exp || ''}" placeholder="?" aria-label="Kolik účtů hlásí Instagram u seznamu ${NAME[k]}"> podle Instagramu</label></div>${x.exp ? `<div class="meter" style="--v:${(x.cover * 100).toFixed(1)}%;--c:var(--${k === 'a' ? 'f' : 'm'})"><i></i></div>` : ''}<p class="mute small">Zdroj: ${SRC[(m.src || {})[k]] || 'neznámý'}${m.q && m.q[k] && m.q[k].ms ? `, přečteno za ${num(m.q[k].ms / 1000)}\u00a0s z ${num(m.q[k].frames || 0)} snímků` : ''}</p></div>`; };
  return `${NZ.picker(S)}<h1>${T[0]}</h1><p class="lead">${T[1]}</p><div class="g2">${box('a')}${box('b')}</div><ul class="checks">${checks(R)}</ul><p class="mute small">Kdo si prohlíží tvůj profil, kdo tě sleduje tajně nebo proč někdo odešel, to Instagram nikomu neříká. Proto to tu nenajdeš.</p>`;
}

/* ---------- záloha a obnovení ---------- */
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
const unb64 = async s => { const [h, d] = s.split(','), t = (h.match(/data:(image\/(?:jpeg|png|webp))/) || [])[1]; if (!t) return null; const b = atob(d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: t }); };
NZ.backup = async function (photos) {
  const list = await NZ.store.all(), profiles = (await NZ.store.get('profiles')) || [], marks = {}, img = {}; for (const p of profiles) { const x = await NZ.store.get('marks:' + p.id); if (x && Object.keys(x).length) marks[p.id] = x; }
  if (photos) for (const m of list) for (const k of ['a', 'b']) { const g = m.img && m.img[k]; if (!g) continue; const n = Math.ceil((m[k].reduce((s, r) => Math.max(s, r.c === undefined ? -1 : r.c), -1) + 1) / g.per); for (let i = 0; i < n; i++) { const b = await NZ.store.getImg(`${m.id}/${k}/${i}`); if (b) img[`${m.id}/${k}/${i}`] = await b64(b); } }
  return new Blob([JSON.stringify({ app: 'nesleduje-zpet', v: 1, at: new Date().toISOString(), profiles, marks, list, img })], { type: 'application/json' });
};
/* Záloha je cizí soubor. Do úložiště z ní pustíme jen známá pole ve správném tvaru. */
const ID = /^[\w-]{1,40}$/, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined, int = v => Number.isFinite(v) ? v : undefined, NAMEOK = /^[a-z0-9._]{1,30}…?$/;
const row = r => { if (!r || typeof r.u !== 'string' || !NAMEOK.test(r.u)) return null; const o = { u: r.u }; if (str(r.n, 120)) o.n = str(r.n, 120); for (const k of ['v', 'd', 'x', 'r', 'low']) if (r[k] === true) o[k] = true; if (typeof r.dot === 'boolean') o.dot = r.dot; for (const k of ['ts', 't', 'p', 'c']) if (int(r[k]) !== undefined && r[k] >= 0) o[k] = r[k]; return o; };
const rows = L => Array.isArray(L) ? L.map(row).filter(Boolean) : [];
function clean(m) {
  if (!m || !ID.test(m.id) || !ID.test(m.pid) || isNaN(new Date(m.at))) return null; const o = { id: m.id, pid: m.pid, at: new Date(m.at).toISOString(), a: rows(m.a), b: rows(m.b), exp: {}, src: {}, q: {}, img: {}, extra: {} }; if (!o.a.length && !o.b.length) return null;
  for (const k of ['a', 'b']) { o.exp[k] = int((m.exp || {})[k]) || null; const s = (m.src || {})[k]; o.src[k] = Object.hasOwn(SRC, s) ? s : 'text'; const q = (m.q || {})[k] || {}; o.q[k] = {}; for (const x of ['gaps', 'unread', 'ms', 'frames', 'dur', 'w', 'h']) if (int(q[x]) !== undefined) o.q[k][x] = q[x]; const g = (m.img || {})[k]; if (g && ['per', 'w', 'h', 'ax', 'ay', 'ad'].every(x => int(g[x]) !== undefined) && g.per > 0) o.img[k] = { per: g.per, w: g.w, h: g.h, ax: g.ax, ay: g.ay, ad: g.ad }; else for (const r of o[k]) delete r.c; }
  for (const k of ['pending', 'unfollowed', 'close']) if (m.extra && Array.isArray(m.extra[k])) o.extra[k] = rows(m.extra[k]); return o;
}
NZ.restore = async function (b) {
  const S = NZ.state, L = (Array.isArray(b.list) ? b.list : []).map(clean).filter(Boolean); if (!L.length) { toast('V záloze není žádné měření.'); return false; }
  const have = new Set((await NZ.store.all()).map(m => m.id)), profiles = (await NZ.store.get('profiles')) || [], fresh = L.filter(m => !have.has(m.id)); let photos = true;
  for (const pid of new Set(L.map(m => m.pid))) if (!profiles.some(p => p.id === pid)) { const x = (Array.isArray(b.profiles) ? b.profiles : []).find(p => p && p.id === pid); profiles.push({ id: pid, name: x && typeof x.name === 'string' && /^[\w.]{0,30}$/.test(x.name) ? x.name : '' }); }
  try { for (const m of fresh) { await NZ.store.putM(m); for (const k of ['a', 'b']) if (m.img[k]) for (const [key, v] of Object.entries(b.img || {})) if (key.startsWith(`${m.id}/${k}/`) && /^\d+$/.test(key.split('/')[2]) && typeof v === 'string') { try { const x = await unb64(v); if (x) await NZ.store.putImg(key, x); } catch (e) { photos = false; } } } }
  catch (e) { console.error(e); toast('Prohlížeč nemá dost místa na celou zálohu.'); return false; }
  await NZ.store.set('profiles', profiles); for (const p of profiles) { const x = b.marks && b.marks[p.id]; if (!x || typeof x !== 'object') continue; const old = (await NZ.store.get('marks:' + p.id)) || {}, out = { ...old }; for (const [u, v] of Object.entries(x)) if (NAMEOK.test(u) && v && typeof v === 'object') { out[u] = {}; for (const k of ['fav', 'ign', 'out', 'keep', 'done']) if (v[k]) out[u][k] = true; Object.assign(out[u], old[u]); } await NZ.store.set('marks:' + p.id, out); }
  forgetImages(); const last = L.sort((x, y) => x.at < y.at ? 1 : -1)[0]; await NZ.store.set('pid', last.pid); NZ.store.keep(); await S.load(last.pid); NZ.go('prehled'); toast(!fresh.length ? 'Všechna měření ze zálohy už tu jsou.' : `Obnoveno: ${num(fresh.length)} ${plural(fresh.length, 'měření', 'měření', 'měření')}.${photos ? '' : ' Některé fotky chybí.'}`); return true;
};
const lists = S => { const m = S.R.m, f = k => m[k].map(r => r.u).join('\n'); return `Sledující (${m.a.length})\n${f('a')}\n\nSleduji (${m.b.length})\n${f('b')}\n\nNesledují zpět (${S.R.N})\n${S.R.by.n.map(p => p.u).join('\n')}\n`; };

/* ---------- obrazovka ---------- */
const THEME = { '': 'Podle systému', light: 'Světlý', dark: 'Tmavý' }, given = document.documentElement.dataset.theme || '';
NZ.theme = async v => { if (v === undefined) v = (await NZ.store.get('theme')) || ''; else await NZ.store.set('theme', v); const t = v || given; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; NZ.themeNow = v; };
NZ.views.data = {
  html(S) {
    const mine = !S.demo && S.list.length, pro = S.profile(), alone = matchMedia('(display-mode: standalone)').matches;
    return `<div class="wrap data">${S.R ? `<section>${quality(S)}</section>` : '<h1>Data a soukromí</h1>'}
      ${mine ? `<section><h2>Uložená měření</h2><ul class="ms">${S.list.map((m, i) => [m, i]).reverse().map(([m, i]) => `<li><button class="ms-b" data-cur="${i}"${i === S.cur ? ' aria-current="true"' : ''}><b>${dateLong(m.at)}</b><span class="mute">${num(m.a.length)} ${plural(m.a.length, 'sledující', 'sledující', 'sledujících')}, ${num(m.b.length)} ${plural(m.b.length, 'sledovaný', 'sledovaní', 'sledovaných')}</span></button><button class="icon" data-del="${m.id}" aria-label="Smazat měření z ${date(m.at)}">${ic('trash')}</button></li>`).join('')}</ul>
        <div class="row prof"><label>Jméno profilu<input id="d-name" value="${esc(pro.name)}" placeholder="bez jména" maxlength="30" autocapitalize="off" spellcheck="false"></label><button class="btn" data-do="delp">Smazat celý profil</button></div></section>` : ''}
      <section><h2>${mine ? 'Záloha a export' : S.demo ? 'Export' : 'Máš zálohu?'}</h2><p class="lead">${mine ? `Měření jsou jen v tomhle prohlížeči. Když ho přeinstaluješ nebo vymažeš data stránek, zmizí.${safari && !alone ? ' Safari je navíc může smazat, když stránku týden neotevřeš. Pomůže přidat si ji na plochu.' : ''}` : S.demo ? 'Takhle dostaneš výsledky do tabulky. Vlastní měření sem můžeš vrátit i ze zálohy.' : 'Vyber soubor zálohy, který pochází z téhle stránky, a měření se vrátí.'}</p>
        ${mine ? `<div class="row"><button class="btn main" data-do="backup">${ic('save')}Stáhnout zálohu</button>${S.list.some(m => m.img && (m.img.a || m.img.b)) ? `<label class="chkb"><input type="checkbox" id="d-ph" checked><span>I s profilovými fotkami</span></label>` : ''}</div>` : ''}
        <div class="row"><label class="btn">Obnovit ze zálohy<input type="file" id="d-re" class="vh" accept=".json,application/json"></label>${S.R ? `<button class="btn" data-do="csv">Tabulka pro Excel (CSV)</button><button class="btn" data-do="txt">Jen jména (TXT)</button>` : ''}</div></section>
      <section><h2>Kde data jsou</h2><ul class="plain"><li><b>Ve tvém prohlížeči</b>Seznamy, výsledky a výřezy z nahrávek se ukládají jen sem. Samotné video appka přečte a nikam ho neuloží.</li><li><b>Nikde jinde</b>Nemáme server, na který by se posílala. Appka nepoužívá cookies a neví, kdo jsi.</li><li><b>Kdo je může vidět</b>Každý, kdo používá stejný profil v tomhle prohlížeči. Na cizím počítači po sobě data smaž.</li><li><b>Co počítáme</b>Kolik lidí přišlo, odkud, z jaké země a zařízení, ke kterému kroku došli, co se nepovedlo načíst a jestli uložili kartu nebo klikli do App Storu. Vidíme jen součty, ne jednotlivé lidi. Počítá je služba GoatCounter. Tvoje seznamy, jména ani čísla z výsledků nedostane. IP adresu neukládá, jen si ji 8 hodin drží v paměti, aby tě nepočítala dvakrát.</li></ul>
        <div class="row"><label class="sel" style="max-width:240px">Vzhled<select id="d-th">${Object.entries(THEME).map(([k, t]) => `<option value="${k}"${k === (NZ.themeNow || '') ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
        ${S.profiles.length ? `<div class="row"><button class="btn danger" data-do="wipe">${ic('trash')}Smazat úplně všechno</button><span class="mute small" id="d-size"></span></div>` : ''}</section></div>`;
  },
  mount(S, box) {
    const sz = $('#d-size', box); if (sz) NZ.store.size().then(n => { if (n > 2e5) sz.textContent = `Appka teď v prohlížeči zabírá ${(n / 1048576).toLocaleString('cs-CZ', { maximumFractionDigits: 1 })} MB.`; });
    const chg = async e => {
      const t = e.target; if (t.dataset.exp) { const m = S.R.m, v = +t.value; m.exp = { ...m.exp, [t.dataset.exp]: v > 0 ? Math.round(v) : null }; if (!S.demo) await NZ.store.putM(m); S.use(S.list, S.cur); const y = scrollY; NZ.render(true); scrollTo(0, y); }
      if (t.id === 'd-name') { const p = S.profiles.find(x => x.id === S.pid), v = t.value.trim().replace(/^@/, '').toLowerCase(); if (p) { p.name = v; await NZ.store.set('profiles', S.profiles); toast('Jméno je uložené.'); const y = scrollY; NZ.render(true); scrollTo(0, y); } }
      if (t.id === 'd-th') { await NZ.theme(t.value); NZ.render(true); $('#d-th').scrollIntoView({ block: 'center' }); }
      if (t.id === 'd-re' && t.files.length) { const f = [...t.files]; t.value = ''; try { const r = await NZ.parse.files(f); if (r.kind === 'backup') await NZ.restore(r.backup); else toast('Tohle není záloha z téhle appky.'); } catch (x) { toast('Soubor se nepodařilo přečíst.'); } }
    };
    const clk = async e => {
      const c = e.target.closest('[data-cur]'); if (c) { S.use(S.list, +c.dataset.cur); NZ.go('prehled'); return; }
      const d = e.target.closest('[data-del]'); if (d) { const m = S.list.find(x => x.id === d.dataset.del); if (await ask(`Smazat měření z ${date(m.at)}?`, 'Zmizí i z grafů vývoje. Vrátit to jde jen ze zálohy.', 'Smazat měření', true)) { await NZ.store.delM(m.id); forgetImages(m.id); await S.load(S.pid); if (S.list.length) NZ.render(true); else { S.profiles = S.profiles.filter(p => p.id !== S.pid); await NZ.store.set('profiles', S.profiles); await S.load(); NZ.go(S.list.length ? 'prehled' : 'uvod'); } toast('Měření je smazané.'); } return; }
      const b = e.target.closest('[data-do]'); if (!b) return; const k = b.dataset.do;
      if (k === 'backup') { b.disabled = true; const ph = $('#d-ph', box); try { const f = await NZ.backup(ph && ph.checked); if (await save(`nesleduje-zpet-zaloha-${isoDay()}.json`, f)) toast('Záloha je stažená.'); } catch (x) { console.error(x); toast('Zálohu se nepodařilo vytvořit.'); } b.disabled = false; }
      if (k === 'csv') NZ.csv(S, S.R.people, 'nesleduje-zpet'); if (k === 'txt') save(`nesleduje-zpet-${isoDay(S.R.m.at)}.txt`, lists(S));
      if (k === 'delp') { const n = S.profile().name; if (await ask(`Smazat ${n ? 'profil @' + n : 'tenhle profil'}?`, `Zmizí ${num(S.list.length)} ${plural(S.list.length, 'měření', 'měření', 'měření')} i s označenými lidmi.`, 'Smazat profil', true)) { for (const m of S.list) await NZ.store.delM(m.id); await NZ.store.set('marks:' + S.pid, {}); await NZ.store.set('profiles', S.profiles.filter(p => p.id !== S.pid)); await NZ.store.set('pid', null); forgetImages(); await S.load(); NZ.go(S.list.length ? 'prehled' : 'uvod'); toast('Profil je smazaný.'); } }
      if (k === 'wipe' && await ask('Smazat úplně všechno?', 'Z tohohle prohlížeče zmizí všechny profily, měření i fotky. Vrátit to jde jen ze zálohy.', 'Smazat všechno', true)) { await NZ.store.wipe(); forgetImages(); await S.load(); NZ.importReset(); NZ.go('uvod'); toast('Všechno je smazané.'); }
    };
    box.addEventListener('change', chg); box.addEventListener('click', clk); return () => { box.removeEventListener('change', chg); box.removeEventListener('click', clk); };
  }
};
});
