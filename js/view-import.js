/* Nové měření: kopírování, nahrávka, export */
NZ.def('view-import', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, dot, toast, dialog, closeDialog, mobile, mac, isoDay, date } = NZ.ui, { num, plural } = NZ.model;
const NAME = { a: 'Sledující', b: 'Sleduji' }, WHO = { a: 'kdo sleduje tebe', b: 'koho sleduješ ty' }, KIND = { followers: 'a', following: 'b' }, V = mac ? '⌘V' : 'Ctrl+V', K = mac ? '⌘' : 'Ctrl+';
const acc = n => plural(n, 'účet', 'účty', 'účtů');
/* Rozpracovaný import. Přežije přepnutí obrazovky. */
let I = null; const blank = () => ({ rows: null, exp: null, auto: null, src: null, raw: [], fix: new Map(), sheets: null, q: {}, list: null });
const reset = () => { I = { way: null, a: blank(), b: blank(), at: null, owner: null, extra: {}, jobs: [], reuse: { a: false, b: false }, name: null, pid: undefined }; };
reset();
const KEYS = { paste: 'Kopírování', video: 'Nahrávka', export: 'Export' };
const has = s => !!(I[s].rows && I[s].rows.length) || I.reuse[s], twins = () => !!(I.a.rows && I.b.rows) && I.a.rows.length > 0 && I.a.rows.length === I.b.rows.length && I.a.rows.every((r, i) => r.u === I.b.rows[i].u);

/* ---------- kroky pro počítadlo (js/count.js) ---------- */
/* Odchází jen to, že krok nebo chyba nastaly. Nikdy obsah seznamů ani název souboru. */
const hit = n => NZ.count.event(n), WAY = { paste: 'kopirovani', video: 'nahravka', export: 'export', text: 'export' }, picked = w => hit('krok-2-' + WAY[w]);
const WHY = { shape: 'na-sirku', small: 'male-rozliseni', unreadable: 'bez-seznamu', codec: 'format', format: 'format', fragment: 'format', decode: 'format', stalled: 'zastavila-se', play: 'zastavila-se' };
function tally() { const n = has('a') + has('b'); if (n) hit('krok-3-prvni-seznam'); if (n < 2) return; if (!twins()) hit('krok-4-druhy-seznam'); else if (I.b.src === 'paste') hit('chyba-kopirovani-stejny-seznam'); }

/* ---------- vložený text ---------- */
/* Seznamy čteme znovu při každé změně: jména z jednoho pomáhají rozhodnout nejasnosti ve druhém. */
function known(S, side) { const o = side === 'a' ? 'b' : 'a', s = new Set(); if (I[o].rows) for (const r of I[o].rows) s.add(r.u); const last = !S.demo && S.list[S.list.length - 1]; if (last) for (const k of ['a', 'b']) for (const r of last[k]) s.add(r.u); return s; }
function reread(S, side) {
  const p = I[side]; if (!p.raw.length) { if (p.src === 'paste') { I[side] = blank(); } return; }
  const rows = []; let exp = null, own = null, list = null, cut = false, html = false; const kn = known(S, side);
  for (const r of p.raw) { const x = NZ.parse.clipboard(r, { known: kn }); NZ.parse.addPart(rows, x.rows); exp = { ...exp, ...x.counts }; own = own || x.owner; list = list || x.list; cut = cut || x.cut; html = html || x.html; }
  // ruční opravy: „je to účet“ a „není to účet“
  for (const [u, what] of p.fix) { const i = rows.findIndex(r => r.u === u); if (what === 'no' && i >= 0) { if (i && !rows[i - 1].n) rows[i - 1].n = u; rows.splice(i, 1); } if (what === 'yes') { const j = rows.findIndex(r => r.n === u); if (j >= 0) { delete rows[j].n; delete rows[j].namb; if (i < 0) rows.splice(j + 1, 0, { u }); } else if (i >= 0) delete rows[i].amb; } }
  if (own) { I.owner = own; const i = rows.findIndex(r => r.u === own); if (i >= 0) rows.splice(i, 1); }
  p.rows = rows; p.src = 'paste'; p.list = list; p.cut = cut; p.html = html; if (exp) { for (const [k, s] of [['followers', 'a'], ['following', 'b']]) if (exp[k] && !I[s].exp) { I[s].auto = exp[k]; } }
}
function paste(S, side, raw) {
  picked('paste'); const p = I[side], before = p.rows ? p.rows.length : 0; if (p.src && p.src !== 'paste') I[side] = blank(); I[side].raw.push(raw); reread(S, 'a'); reread(S, 'b'); const n = I[side].rows ? I[side].rows.length : 0;
  if (n === before) { if (!before) hit('chyba-kopirovani-bez-jmen'); I[side].raw.pop(); reread(S, 'a'); reread(S, 'b'); toast(before ? 'Všechny tyhle účty už v seznamu jsou.' : 'V tomhle textu jsem nenašel žádná uživatelská jména.'); return false; }
  if (before) toast(`Přidáno ${num(n - before)} ${acc(n - before)}.`); return true;
}
const unsure = p => (p.rows || []).filter(r => r.amb || r.namb || r.low).length;

/* ---------- vzhled ---------- */
const steps = list => `<ol class="steps">${list.map((t, i) => `<li><b class="num">${i + 1}</b><p>${t}</p></li>`).join('')}</ol>`;
function pad(S, side) {
  const p = I[side], n = p.rows ? p.rows.length : 0, exp = p.exp || p.auto, prev = !S.demo && S.list[S.list.length - 1], warn = [];
  if (!n && I.reuse[side]) return `<div class="pad on" data-side="${side}"><h2>${NAME[side]}</h2><p class="mute">Použije se seznam z ${date(prev.at)}, celkem ${num(prev[side].length)} ${acc(prev[side].length)}.</p><div class="row"><button class="link" data-do="noreuse">Vložit nový</button></div></div>`;
  if (n) {
    if (p.list && KIND[p.list] && KIND[p.list] !== side && p.src === 'paste') warn.push(`Tohle vypadá jako seznam ${side === 'a' ? 'Sleduji' : 'Sledující'}. <button class="link" data-do="swap">Prohodit pole</button>`);
    if (exp && n < exp * .93) warn.push(`Chybí ${num(exp - n)} ${acc(exp - n)}. Sjeď v Instagramu až na konec seznamu a vlož ho sem ještě jednou, nové účty se přidají.`);
    if (exp && n > exp * 1.05 + 3) warn.push(`Je tu víc účtů, než hlásí Instagram. Možná se vložilo i něco navíc.`);
    if (p.q.gaps) warn.push(`Na ${p.q.gaps} ${plural(p.q.gaps, 'místě', 'místech', 'místech')} bylo projíždění moc rychlé a pár účtů mohlo vypadnout.`);
  }
  const u = unsure(p), bar = exp && n ? `<div class="meter" style="--v:${Math.min(100, n / exp * 100)}%;--c:var(--${side === 'a' ? 'f' : 'm'})"><i></i></div>` : '';
  return `<div class="pad${n ? ' on' : ''}" data-side="${side}"><div class="between"><h2>${NAME[side]}</h2>${n ? `<button class="icon" data-do="clear" aria-label="Vymazat seznam ${NAME[side]}">${ic('trash')}</button>` : `<span class="mute small">${WHO[side]}</span>`}</div>
    ${n ? `<div class="count"><span class="num">${num(n)}</span><label>z <input type="number" inputmode="numeric" min="0" id="exp-${side}" data-exp value="${exp || ''}" placeholder="?" aria-label="Kolik účtů hlásí Instagram u seznamu ${NAME[side]}"> podle Instagramu</label></div>${bar}` : ''}
    ${warn.map(w => `<p class="warn">${ic('info')}<span>${w}</span></p>`).join('')}
    ${u ? `<button class="btn tiny line" data-do="check">${num(u)} ${plural(u, 'jméno', 'jména', 'jmen')} k ověření</button>` : ''}
    ${I.way === 'paste' ? `<textarea id="in-${side}" data-in rows="${n ? 1 : 4}" placeholder="${n ? 'Vložit další část' : `Klikni sem a vlož (${V})`}" aria-label="Vložit seznam ${NAME[side]}" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>` : ''}
    ${p.raw.length > 1 ? `<button class="link small" data-do="undo">Vrátit poslední vložení</button>` : ''}
    ${!n && prev && I.way === 'paste' && !I.reuse[side === 'a' ? 'b' : 'a'] ? `<button class="link small" data-do="reuse">Nezměnil se? Použít seznam z ${date(prev.at)}</button>` : ''}</div>`;
}
function body(S) {
  const got = I.a.rows || I.b.rows, pads = `<div class="pads">${pad(S, 'a')}${pad(S, 'b')}</div>`, hint = mobile() ? '' : '<span class="mute small">nebo je sem přetáhni</span>';
  if (I.way === 'paste') return `${mobile() ? `<p class="warn big">${ic('info')}<span>V telefonu celý seznam zkopírovat nejde. Otevři tuhle stránku na počítači, nebo <button class="link" data-tab="video">použij nahrávku obrazovky</button>.</span></p>` : ''}
    ${steps(['Na počítači otevři <a class="link" href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">instagram.com</a>, jdi na svůj profil a klikni na <b>sledující</b>.', 'Sjeď seznamem až dolů, dokud se nepřestane načítat.', `Klikni do seznamu, označ všechno (${K}A) a zkopíruj (${K}C).`, `Vlož to do prvního pole. Totéž udělej se seznamem <b>Sleduji</b>.`])}${pads}`;
  if (I.way === 'video') return `${got ? pads : ''}${steps(['Zapni nahrávání obrazovky. V iPhonu je v Ovládacím centru, v Androidu v rychlém nastavení.', 'V Instagramu otevři svůj profil, klepni na <b>sledující</b> a plynule projeď seznam až dolů.', 'Přepni nahoře na <b>sleduji</b> a projeď i ten. Může to být jedna nahrávka nebo dvě.', 'Nahrávky vyber tady. Pořadí je jedno, seznamy poznáme.'])}
    <label class="drop" id="drop"><input type="file" id="vid" accept="video/*,.mov,.mp4" multiple>${ic('video')}<b>${got ? 'Přidat další nahrávku' : 'Vybrat nahrávky'}</b>${got ? '' : hint}</label><div id="jobs">${jobs()}</div>
    <p class="mute small">Video se čte ve tvém zařízení a nikam se neposílá. Na nahrávkách z iPhonu je to odzkoušené. Android je zatím pokus, u něj si výsledek zkontroluj.</p>`;
  return `${got ? pads : ''}${steps(['V Instagramu otevři <b>Nastavení</b> a <b>Centrum účtů</b>. Tam zvol <b>Vaše informace a oprávnění</b> a <b>Exportovat vaše informace</b>.', 'Vytvoř export do zařízení a z obsahu nech zaškrtnuté jen <b>Sledující a sledované</b>.', 'Rozsah dat přepni na <b>Veškerý čas</b>. Výchozí je poslední rok a starší sledující by chyběli. Formát zvol <b>JSON</b>.', 'Až ti Instagram napíše, že je hotovo, stáhni ZIP a vyber ho tady. Rozbalovat ho nemusíš.'])}
    <label class="drop" id="drop"><input type="file" id="zip" accept=".zip,.json,.html,application/zip,application/json" multiple>${ic('zip')}<b>Vybrat soubor z Instagramu</b><span class="mute small">ZIP, nebo soubory followers_1.json a following.json</span></label>`;
}
function jobs() {
  return I.jobs.map((j, i) => `<div class="job ${j.state}"><div class="between"><b>${esc(j.file.name)}</b>${j.state === 'run' || j.state === 'wait' ? `<button class="link small" data-do="stop" data-i="${i}">Zastavit</button>` : ''}</div>${j.state === 'run' ? `<div class="meter" style="--v:${Math.round((j.at || 0) * 100)}%;--c:var(--m)"><i></i></div><p class="mute small">${j.count ? `<span class="num">${num(j.count)}</span> ${acc(j.count)}${j.last ? `, teď čtu @${esc(j.last)}` : ''}${j.again ? '. Někde to jelo moc rychle, čtu nahrávku znovu a podrobněji.' : ''}` : 'Otevírám nahrávku…'}</p>` : j.state === 'wait' ? '<p class="mute small">Čeká, až se dočte předchozí nahrávka.</p>' : j.state === 'done' ? `<p class="mute small">${j.lists.map(l => `${NAME[KIND[l.kind] || 'a']}: ${num(l.items.length)} ${acc(l.items.length)}`).join(', ')}. Přečteno za ${Math.max(1, Math.round(j.ms / 1000))} s.</p>` : `<p class="warn">${ic('info')}<span>${esc(j.err)}</span></p>`}</div>`).join('');
}
function summary(S) {
  const a = has('a'), b = has('b'), ready = a && b, busy = I.jobs.some(j => j.state === 'run' || j.state === 'wait'); if (!a && !b) return '';
  const day = I.at || new Date(), pro = S.demo ? [] : S.profiles, pid = I.pid !== undefined ? I.pid : (I.owner && pro.length && !pro.some(p => p.name === I.owner) ? '' : S.demo ? '' : S.pid || '');
  const same = ready && twins();
  return `<div class="sum-in"><div class="sum-f">${pro.length ? `<label>Profil<select id="pid">${pro.map(p => `<option value="${p.id}"${p.id === pid ? ' selected' : ''}>${esc(p.name || 'Můj profil')}</option>`).join('')}<option value=""${pid === '' ? ' selected' : ''}>Nový profil</option></select></label>` : ''}${!pro.length || pid === '' ? `<label>Jméno profilu<input id="pname" value="${esc(I.name ?? I.owner ?? '')}" placeholder="nepovinné" autocapitalize="off" spellcheck="false" maxlength="30"></label>` : ''}<label>Datum měření<input type="date" id="pdate" value="${isoDay(day)}" max="${isoDay()}"></label></div>
    <div class="sum-b">${same ? `<p class="warn">${ic('info')}<span>V obou polích je stejný seznam. Vlož do druhého ten druhý.</span></p>` : !ready ? `<p>Ještě chybí ${a ? 'seznam <b>Sleduji</b>' : 'seznam <b>Sledující</b>'}.</p>` : ''}<button class="btn main big" data-do="go"${ready && !same && !busy ? '' : ' disabled'}>Vyhodnotit</button></div></div>`;
}
function redraw(S, box, what = 'all') { if (what === 'all') $('#imp', box).innerHTML = body(S); if (what === 'jobs') { const j = $('#jobs', box); if (j) j.innerHTML = jobs(); } const s = $('#sum', box); s.innerHTML = summary(S); s.classList.toggle('on', !!s.innerHTML); for (const b of $$('[data-tab]', $('.seg', box))) b.setAttribute('aria-selected', b.dataset.tab === I.way); tally(); }

/* ---------- ověření nejasných jmen ---------- */
function check(S, side, box) {
  const p = I[side], L = p.rows.filter(r => r.amb || r.namb || r.low);
  dialog(`<h2 id="dlg-t">Tahle jména prosím ověř</h2><p class="mute">${p.src === 'video' ? 'Tady si čtečka nebyla jistá. Oprav jméno, jestli nesedí.' : 'Může to být účet, nebo jen jméno, které si člověk napsal na profil.'}</p><ul class="chk">${L.map(r => r.low && p.src === 'video' ? `<li><input value="${esc(r.u)}" data-old="${esc(r.u)}" aria-label="Uživatelské jméno" autocapitalize="off" spellcheck="false"></li>` : r.amb ? `<li><span><b>${esc(r.u)}</b>${r.n ? `<small class="mute">pod ním ${esc(r.n)}</small>` : ''}</span><span class="tog" data-u="${esc(r.u)}"><button aria-pressed="true" data-v="yes">Účet</button><button aria-pressed="false" data-v="no">Jen jméno</button></span></li>` : `<li><span><b>${esc(r.n)}</b><small class="mute">pod účtem ${esc(r.u)}</small></span><span class="tog" data-u="${esc(r.n)}"><button aria-pressed="false" data-v="yes">Účet</button><button aria-pressed="true" data-v="no">Jen jméno</button></span></li>`).join('')}</ul><div class="row end"><button class="btn main" data-save>Hotovo</button></div>`);
  const d = $('#dlg'); d.onclick = e => { const b = e.target.closest('.tog button'); if (b) { for (const x of $$('button', b.parentNode)) x.setAttribute('aria-pressed', x === b); return; }
    if (e.target.closest('[data-save]')) {
      if (p.src === 'video') { for (const i of $$('input[data-old]', d)) { const r = p.rows.find(x => x.u === i.dataset.old), v = i.value.trim().replace(/^@/, '').toLowerCase(); if (r && NZ.names.isUser(v)) { r.u = v; delete r.low; } } }
      else { for (const t of $$('.tog', d)) p.fix.set(t.dataset.u, $('[aria-pressed=true]', t).dataset.v); reread(S, 'a'); reread(S, 'b'); for (const r of I[side].rows || []) { delete r.amb; delete r.namb; } }
      d.onclick = null; closeDialog(); redraw(S, box);
    } };
}

/* ---------- nahrávky ---------- */
const rowOf = x => { const f = x.flags || {}, r = { u: x.u, t: Math.round(x.t * 10) / 10 }; if (x.dot !== undefined) r.dot = !!x.dot; if (f.verified) r.v = true; if (f.ring) r.r = true; if (f.plain) r.d = true; if (f.posts > 0) r.p = f.posts; if (x.crop && x.crop.k !== undefined) r.c = x.crop.k; if (x.low) { r.low = true; if (x.alt) r.alt = x.alt; } return r; };
function takeVideo(res, file) {
  if (!I.at && file.lastModified) I.at = new Date(Math.min(Date.now(), file.lastModified));
  for (const l of res.lists) {
    const side = KIND[l.kind] || (I.a.rows ? 'b' : 'a'), rows = l.items.map(rowOf), hasDots = rows.some(r => r.dot); if (side === 'b' || !hasDots) for (const r of rows) delete r.dot;
    const p = blank(); p.rows = rows; p.src = 'video'; p.exp = side === 'a' ? l.head.followers : l.head.following; p.sheets = l.sheets; p.q = { gaps: l.gaps.length, unread: l.unread.length, ms: res.ms, frames: res.frames, dur: res.duration, w: res.width, h: res.height, way: res.way }; I[side] = p;
    const o = side === 'a' ? 'b' : 'a', e = o === 'a' ? l.head.followers : l.head.following; if (e && !I[o].exp) I[o].auto = e;
  }
}
/* Čtení nahrávky chvíli trvá. Kdo čeká déle než pár vteřin, dostane slepou mapu z naší další appky. Když ji nezačne hrát, po dočtení zmizí. */
let unwait = null; const reading = () => I.jobs.some(j => j.state === 'run' || j.state === 'wait');
function waitOn(box) { const w = $('#wait', box); if (!w || w.firstChild || NZ.promo.off || !reading()) return; w.innerHTML = NZ.promo.box('praha'); unwait = NZ.promo.mount(w); }
function waitOff(box) { const w = $('#wait', box), p = w && $('.pr', w); if (!p || p._used) return; if (unwait) unwait(); unwait = null; w.innerHTML = ''; }
let running = false;
async function runJobs(S, box) {
  if (running) return; running = true; setTimeout(() => waitOn(box), 2500); let wake = null; try { wake = await navigator.wakeLock.request('screen'); } catch (e) { }
  for (;;) {
    const j = I.jobs.find(x => x.state === 'wait'); if (!j) break; j.state = 'run'; j.ctl = new AbortController(); hit('nahravka-cte-se'); redraw(S, box, 'jobs'); let last = 0;
    try { const r = await NZ.readVideo(j.file, { signal: j.ctl.signal, progress: p => { Object.assign(j, p); const t = performance.now(); if (t - last > 120) { last = t; redraw(S, box, 'jobs'); } } }); j.state = 'done'; j.lists = r.lists; j.ms = r.ms; takeVideo(r, j.file); }
    catch (e) { hit('chyba-nahravka-' + (e.name === 'AbortError' ? 'zrusena' : WHY[e.code] || 'jina')); if (e.name === 'AbortError') I.jobs.splice(I.jobs.indexOf(j), 1); else { j.state = 'err'; j.err = e.message || 'Nahrávku se nepodařilo přečíst.'; console.error(e); } }
    if (document.contains(box) && NZ.state.page === 'pridat') redraw(S, box);
  }
  running = false; waitOff(box); if (wake) wake.release().catch(() => { });
}

/* ---------- soubory ---------- */
async function takeFiles(S, box, files) {
  const vids = files.filter(f => /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm)$/i.test(f.name)), rest = files.filter(f => !vids.includes(f));
  if (vids.length) { picked('video'); I.way = 'video'; for (const f of vids) I.jobs.push({ file: f, state: 'wait' }); redraw(S, box); runJobs(S, box); }
  if (!rest.length) return;
  let own = false;
  try {
    const r = await NZ.parse.files(rest);
    if (r.kind === 'backup') { own = true; await NZ.restore(r.backup); return; }
    picked('export'); const L = r.lists; let got = false; for (const [k, side] of [['followers', 'a'], ['following', 'b']]) if (L[k] && L[k].length) { const p = blank(); p.rows = L[k].sort((x, y) => (y.ts || 0) - (x.ts || 0)); p.src = 'export'; I[side] = p; got = true; }
    for (const k of ['pending', 'unfollowed', 'close']) if (L[k]) I.extra[k] = L[k]; if (r.owner) I.owner = r.owner; if (got && !I.at) I.at = new Date(Math.max(...rest.map(f => f.lastModified || 0)) || Date.now());
    for (const o of r.other) if (o.rows) { const side = KIND[o.list] || (I.a.rows ? 'b' : 'a'), p = blank(); p.rows = o.rows; p.src = 'text'; I[side] = p; got = true; }
    if (got && L.followers && !L.following) toast('V souboru je jen seznam sledujících. Vyber i following.json.'); else if (!got) toast(r.other.some(o => o.zip) ? 'V tomhle ZIPu nejsou seznamy sledujících. Zkontroluj, že máš v exportu zaškrtnuté Sledující a sledované.' : r.other.some(o => o.bad) ? 'Soubor je poškozený nebo nedotažený. Stáhni ho znovu.' : 'V souboru jsem nenašel žádné účty.');
    if (got) redraw(S, box); else hit('chyba-export-' + (r.other.some(o => o.zip) ? 'bez-seznamu' : r.other.some(o => o.bad) ? 'poskozeny' : 'bez-uctu'));
  } catch (e) { if (!own) { picked('export'); hit('chyba-export-' + (e.code === 'broken' ? 'poskozeny' : 'jina')); } console.error(e); toast(e.message || 'Soubor se nepodařilo přečíst.'); }
}

/* ---------- uložení ---------- */
async function finish(S, box) {
  const prev = !S.demo && S.list[S.list.length - 1], pd = $('#pdate', box).value, base = I.at || new Date(), at = pd && pd !== isoDay(base) ? new Date(pd + 'T12:00:00') : base, id = 'm' + Date.now().toString(36);
  const nm = ($('#pname', box) ? $('#pname', box).value : '').trim().replace(/^@/, '').toLowerCase().slice(0, 30); let pid = $('#pid', box) ? $('#pid', box).value : ''; if (S.demo) await S.load();
  if (!pid) { pid = 'p' + Date.now().toString(36); S.profiles.push({ id: pid, name: nm }); await NZ.store.set('profiles', S.profiles); }
  const m = { id, pid, at: at.toISOString(), exp: {}, src: {}, q: {}, img: {}, extra: I.extra }; let quota = false;
  for (const s of ['a', 'b']) { const p = I[s]; if (p.rows) { m[s] = p.rows.map(({ amb, namb, alt, ...r }) => r); m.exp[s] = p.exp || p.auto || null; m.src[s] = p.src; m.q[s] = p.q; if (p.sheets) { const { files, ...g } = p.sheets; try { for (let n = 0; n < files.length; n++) if (files[n]) await NZ.store.putImg(`${id}/${s}/${n}`, files[n]); m.img[s] = g; } catch (e) { quota = true; for (const r of m[s]) delete r.c; } } } else { m[s] = prev[s].map(({ c, ...r }) => r); m.exp[s] = prev.exp[s]; m.src[s] = 'reuse'; m.q[s] = {}; } }
  try { await NZ.store.putM(m); } catch (e) { toast('Prohlížeč nemá místo na uložení. Uvolni ho v sekci Data.'); hit('chyba-ulozeni'); return; }
  hit('krok-5-vysledek'); for (const s of ['a', 'b']) if (I[s].rows) hit('hotovo-' + WAY[I[s].src]);
  await NZ.store.set('pid', pid); NZ.store.keep(); await S.load(pid); const k = S.list.findIndex(x => x.id === id); S.use(S.list, k < 0 ? undefined : k); reset(); NZ.go('prehled', { intro: true }); if (quota) toast('Výsledky jsou uložené, na fotky ale nezbylo místo.');
}

NZ.views.import = {
  html(S) {
    if (S.arg && S.arg.way) I.way = S.arg.way; if (!I.way) I.way = mobile() ? 'video' : 'paste';
    return `<div class="wrap imp"><h1>${S.list.length && !S.demo ? 'Nové měření' : 'Přidej dva seznamy'}</h1><p class="lead">Potřebujeme vědět, kdo sleduje tebe a koho sleduješ ty. Zbytek dopočítáme.</p><div class="seg" role="tablist">${Object.entries(KEYS).map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${k === I.way}">${t}</button>`).join('')}</div><div id="imp">${body(S)}</div><div id="wait"></div><p class="mute small other">Máš zálohu nebo seznam v souboru? <label class="link">Vybrat soubor<input type="file" id="any" class="vh" multiple accept=".json,.txt,.csv,.zip,.html"></label></p></div><div id="sum"></div>`;
  },
  mount(S, box) {
    hit('krok-1-zacit'); if (S.arg && S.arg.way) picked(S.arg.way); redraw(S, box, 'sum'); waitOn(box);
    const sideOf = e => { const p = e.target.closest('[data-side]'); return p && p.dataset.side; };
    const onPaste = e => { let side = sideOf(e); const c = e.clipboardData; if (!c || I.way !== 'paste' || (e.target.closest('input') && !side) || $('#dlg').open) return; if (e.target.matches && e.target.matches('input')) return; if (!side) side = I.a.rows && I.a.rows.length ? 'b' : 'a'; const raw = { html: c.getData('text/html'), text: c.getData('text/plain') }; if (!raw.html && !raw.text) return; e.preventDefault(); if (paste(S, side, raw)) { redraw(S, box); const o = side === 'a' ? 'b' : 'a'; if (!I[o].rows) { const t = $('#in-' + o, box); if (t) t.focus({ preventScroll: true }); } } };
    const onInput = e => { if (e.target.matches('[data-exp]')) { const v = +e.target.value; I[sideOf(e)].exp = v > 0 ? v : null; } if (e.target.id === 'pname') I.name = e.target.value; };
    const onChange = e => { const t = e.target; if (t.matches('[data-in]') && t.value.trim()) { const side = sideOf(e), v = t.value; t.value = ''; if (paste(S, side, { text: v })) redraw(S, box); } else if (t.type === 'file' && t.files.length) { takeFiles(S, box, [...t.files]); t.value = ''; } else if (t.matches('[data-exp]')) redraw(S, box); else if (t.id === 'pid') { I.pid = t.value; redraw(S, box, 'sum'); } else if (t.id === 'pdate') I.at = t.value ? new Date(t.value + 'T12:00:00') : null; };
    const onClick = e => {
      const t = e.target.closest('[data-tab]'); if (t) { I.way = t.dataset.tab; picked(I.way); redraw(S, box); return; } if (e.target.closest('.steps a')) picked('paste'); const b = e.target.closest('[data-do]'); if (!b) return; const side = sideOf(e), d = b.dataset.do;
      if (d === 'clear') { const old = I[side]; I[side] = blank(); I[side].auto = old.auto || old.exp; reread(S, side === 'a' ? 'b' : 'a'); redraw(S, box); toast('Seznam je vymazaný.', { label: 'Vrátit', run() { I[side] = old; redraw(S, box); } }); }
      else if (d === 'undo') { I[side].raw.pop(); reread(S, 'a'); reread(S, 'b'); redraw(S, box); } else if (d === 'swap') { [I.a, I.b] = [I.b, I.a]; for (const p of [I.a, I.b]) p.list = null; redraw(S, box); } else if (d === 'check') check(S, side, box);
      else if (d === 'reuse' || d === 'noreuse') { I.reuse[side] = d === 'reuse'; redraw(S, box); } else if (d === 'stop') { const j = I.jobs[+b.dataset.i]; if (j) { if (j.ctl && j.state === 'run') j.ctl.abort(); else { I.jobs.splice(+b.dataset.i, 1); redraw(S, box, 'jobs'); } } } else if (d === 'go') { b.disabled = true; finish(S, box).catch(x => { console.error(x); toast('Uložení se nepovedlo. Zkus to prosím znovu.'); hit('chyba-ulozeni'); b.disabled = false; }); }
    };
    const over = e => { e.preventDefault(); const d = $('#drop', box); if (d) d.classList.toggle('over', e.type === 'dragover'); }, drop = e => { over(e); const f = [...(e.dataTransfer.files || [])]; if (f.length) takeFiles(S, box, f); else if (I.way === 'paste') { const raw = { html: e.dataTransfer.getData('text/html'), text: e.dataTransfer.getData('text/plain') }, side = sideOf(e) || (I.a.rows ? 'b' : 'a'); if ((raw.html || raw.text) && paste(S, side, raw)) redraw(S, box); } };
    document.addEventListener('paste', onPaste); box.addEventListener('input', onInput); box.addEventListener('change', onChange); box.addEventListener('click', onClick); for (const k of ['dragover', 'dragleave']) box.addEventListener(k, over); box.addEventListener('drop', drop);
    return () => { if (unwait) unwait(); unwait = null; document.removeEventListener('paste', onPaste); box.removeEventListener('input', onInput); box.removeEventListener('change', onChange); box.removeEventListener('click', onClick); for (const k of ['dragover', 'dragleave']) box.removeEventListener(k, over); box.removeEventListener('drop', drop); };
  }
};
NZ.importState = () => I; NZ.importReset = reset;
/* Rozpracované vložení přežije i novou verzi stránky v Claude. Nahrávky ne, ty se dají přečíst znovu. */
NZ.importDump = () => { const f = p => p.raw.length ? { raw: p.raw, exp: p.exp, fix: [...p.fix] } : null, d = { way: I.way, name: I.name, a: f(I.a), b: f(I.b) }; return (d.a || d.b) && JSON.stringify(d).length < 3e6 ? d : null; };
NZ.importLoad = (S, d) => { if (!d) return; I.way = d.way; I.name = d.name; for (const k of ['a', 'b']) if (d[k]) { I[k].raw = d[k].raw; I[k].exp = d[k].exp; I[k].fix = new Map(d[k].fix); } reread(S, 'a'); reread(S, 'b'); };
});
