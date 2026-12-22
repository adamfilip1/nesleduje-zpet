/* Lidé: seznam s filtry, detail účtu a procházení po jednom */
NZ.def('view-people', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, dot, G, G1, avatar, hydrate, dialog, closeDialog, toast, copy, save, date, dateLong, isoDay } = NZ.ui, { num, pct, plural, simulate, span } = NZ.model;
const acc = n => plural(n, 'účet', 'účty', 'účtů'), r2 = v => v.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const F = { g: 'all', p: 'all', s: 'order', q: '' }; let shown = 0, cur = [];
const mk = (S, u) => S.marks[u] || {};
const PROPS = [['all', 'Bez filtru', () => true], ['v', 'Ověřené', p => p.v], ['p', 'S novými příspěvky', p => p.p > 0], ['r', 'S aktivním příběhem', p => p.r], ['d', 'Bez vlastní fotky', p => p.d], ['x', 'Fotka se nenačetla', p => p.x], ['part', 'Spárované podle začátku jména', p => p.part], ['cut', 'Neúplné jméno', p => p.cut], ['low', 'Nejistě přečtené', p => p.low], ['odd', 'Tečka nesedí', (p, S) => p.a && p.dot !== undefined && p.dot !== null && p.dot !== (p.g === 'f')], ['fav', 'Oblíbené', (p, S) => mk(S, p.u).fav], ['out', 'K odebrání', (p, S) => mk(S, p.u).out], ['ign', 'Skryté', (p, S) => mk(S, p.u).ign]];
const SORT = { order: 'Pořadí na Instagramu', az: 'Podle abecedy', post: 'Nejvíc příspěvků', old: 'Nejdéle sledované', young: 'Nejnovější' };
const since = p => p.g === 'n' ? p.tb : p.ta;
function select(S) {
  const f = PROPS.find(x => x[0] === F.p) || PROPS[0], q = NZ.names.plain(F.q.trim().replace(/^@/, '')), base = S.R.people.filter(p => f[2](p, S) && (F.p === 'ign' || !mk(S, p.u).ign) && (!q || p.u.includes(q) || (p.n && NZ.names.plain(p.n).includes(q))));
  const cnt = { all: base.length, n: 0, m: 0, f: 0 }; for (const p of base) cnt[p.g]++; let L = F.g === 'all' ? base : base.filter(p => p.g === F.g);
  const by = { order: null, az: (a, b) => a.u < b.u ? -1 : 1, post: (a, b) => b.p - a.p, old: (a, b) => (since(a) || 9e12) - (since(b) || 9e12), young: (a, b) => (since(b) || 0) - (since(a) || 0) }[F.s]; if (by) L = L.slice().sort(by); return { L, cnt };
}
function why(p) { const o = []; if (p.v) o.push(ic('verified')); if (p.p) o.push(`<small>${num(p.p)} ${plural(p.p, 'nový příspěvek', 'nové příspěvky', 'nových příspěvků')}</small>`); return o.join(''); }
const line = (S, p) => { const k = mk(S, p.u), t = since(p); return `<li class="${k.done ? 'done' : ''}"><button class="who" data-u="${esc(p.u)}">${avatar(S.R.m, p, 46)}<span class="wt"><b>${esc(p.u)}${p.v ? ic('verified') : ''}</b>${p.n || F.g === 'all' ? `<small>${p.n ? esc(p.n) : G1[p.g]}</small>` : ''}</span><span class="wr">${p.p ? `<small>${num(p.p)} ${plural(p.p, 'nový', 'nové', 'nových')}</small>` : t && (F.s === 'old' || F.s === 'young') ? `<small>${date(t * 1000)}</small>` : ''}${k.out ? '<em>k odebrání</em>' : ''}${F.g === 'all' ? dot(p.g, 20, ...NZ.GAZE[p.g]) : ''}</span></button><button class="icon fav${k.fav ? ' on' : ''}" data-fav="${esc(p.u)}" aria-pressed="${!!k.fav}" aria-label="Oblíbený: ${esc(p.u)}">${ic('star')}</button></li>`; };
function panel(S) {
  const out = S.R.people.filter(p => p.b && mk(S, p.u).out && !mk(S, p.u).done); if (!out.length) return ''; const s = simulate(S.R, out.map(p => p.u));
  return `<div class="sim"><div><h3>K odebrání máš ${num(out.length)} ${acc(out.length)}</h3><p>Poměr by se změnil z ${r2(S.R.ratio)} na <b>${r2(s.ratio)}</b> a zpět by tě sledovalo <b>${pct(s.back)}</b> místo ${pct(S.R.back)}.</p></div><div class="row"><button class="btn" data-p="out">${F.p === 'out' ? 'Zobrazit všechny' : 'Zobrazit je'}</button><button class="btn" data-clear>Zrušit výběr</button></div></div>`;
}
function draw(S, box, more) {
  if (!$('#p-l', box)) return; // dialog se může zavřít až po přechodu jinam
  if (!more) { const r = select(S); cur = r.L; shown = 0; $('#p-g', box).innerHTML = [['all', 'Všichni'], ['n', G.n], ['m', 'Navzájem'], ['f', G.f]].map(([k, t]) => `<button data-g="${k}" aria-pressed="${F.g === k}">${t} <b>${num(r.cnt[k])}</b></button>`).join(''); $('#p-l', box).innerHTML = ''; $('#p-sim', box).innerHTML = panel(S); $('#p-n', box).innerHTML = cur.length ? '' : `<div class="empty">${dot('f', 72, .4, .2)}<h3>Nikoho takového tu nemáš</h3><button class="link" data-reset>Zrušit hledání a filtry</button></div>`; }
  const next = cur.slice(shown, shown + 60); shown += next.length; $('#p-l', box).insertAdjacentHTML('beforeend', next.map(p => line(S, p)).join('')); hydrate($('#p-l', box), S.R.m);
}

NZ.views.people = {
  html(S) {
    const a = S.arg || {}; F.g = a.g || 'all'; F.p = a.p || 'all'; F.q = ''; F.s = a.s || 'order'; const has = S.R.people.some(p => p.ta || p.tb), props = PROPS.filter(([k, , f], i) => !i || ['fav', 'out', 'ign'].includes(k) || S.R.people.some(p => f(p, S)));
    return `<div class="wrap people">${NZ.picker(S)}<div class="between"><h1>Lidé</h1>${S.R.N ? `<button class="btn main" data-sortq>Projít po jednom</button>` : ''}</div>
      <div class="p-bar"><div class="p-q">${ic('search')}<input type="search" id="p-q" placeholder="Hledat jméno" aria-label="Hledat jméno" autocapitalize="off" autocomplete="off" spellcheck="false"></div><select id="p-p" aria-label="Vlastnost">${props.map(([k, t]) => `<option value="${k}"${k === F.p ? ' selected' : ''}>${t}</option>`).join('')}</select><select id="p-s" aria-label="Řazení">${Object.entries(SORT).filter(([k]) => has || (k !== 'old' && k !== 'young')).map(([k, t]) => `<option value="${k}"${k === F.s ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="chips" id="p-g"></div><div id="p-sim"></div><ul class="list" id="p-l"></ul><div id="p-n"></div><div id="p-more" style="height:1px"></div><div class="row" style="margin-top:20px"><button class="btn tiny" data-csv>${ic('save')}Uložit výběr jako CSV</button><button class="btn tiny" data-copyall>${ic('copy')}Kopírovat jména</button></div></div>`;
  },
  mount(S, box) {
    draw(S, box); const io = new IntersectionObserver(e => { if (e[0].isIntersecting && shown < cur.length) draw(S, box, true); }, { rootMargin: '900px' }); io.observe($('#p-more', box)); if (S.arg && S.arg.sort) { S.arg.sort = false; triage(S, box); }
    const inp = e => { if (e.target.id === 'p-q') { F.q = e.target.value; draw(S, box); } }, chg = e => { if (e.target.id === 'p-p') { F.p = e.target.value; draw(S, box); } if (e.target.id === 'p-s') { F.s = e.target.value; draw(S, box); } };
    const clk = async e => {
      const g = e.target.closest('[data-g]'); if (g) { F.g = g.dataset.g; draw(S, box); return; } const st = e.target.closest('[data-fav]'); if (st) { const u = st.dataset.fav, v = !mk(S, u).fav; await S.mark(u, 'fav', v); st.classList.toggle('on', v); st.setAttribute('aria-pressed', v); return; }
      const u = e.target.closest('[data-u]'); if (u) { NZ.person(u.dataset.u, () => draw(S, box)); return; } if (e.target.closest('[data-reset]')) { Object.assign(F, { g: 'all', p: 'all', q: '' }); $('#p-q', box).value = ''; $('#p-p', box).value = 'all'; draw(S, box); } if (e.target.closest('[data-sortq]')) triage(S, box);
      const p = e.target.closest('[data-p]'); if (p) { F.p = F.p === 'out' ? 'all' : 'out'; F.g = 'all'; $('#p-p', box).value = F.p; draw(S, box); } if (e.target.closest('[data-clear]')) { const old = S.R.people.filter(x => mk(S, x.u).out).map(x => x.u); for (const x of old) await S.mark(x, 'out', false); if (F.p === 'out') { F.p = 'all'; $('#p-p', box).value = 'all'; } draw(S, box); toast('Výběr je zrušený.', { label: 'Vrátit', async run() { for (const x of old) await S.mark(x, 'out', true); draw(S, box); } }); }
      if (e.target.closest('[data-csv]')) NZ.csv(S, cur, 'nesleduje-zpet-vyber'); if (e.target.closest('[data-copyall]')) copy(cur.map(x => x.u).join('\n'), `Zkopírováno ${num(cur.length)} ${plural(cur.length, 'jméno', 'jména', 'jmen')}`);
    };
    const all = e => e.detail.setRows('#p-l', S.R.people.map(p => ({ 'Uživatelské jméno': p.u, 'Zobrazované jméno': p.n || '', Vztah: G1[p.g], 'Ověřený': p.v ? 'ano' : '', 'Nové příspěvky': p.p || '', 'Oblíbený': mk(S, p.u).fav ? 'ano' : '', 'K odebrání': mk(S, p.u).out ? 'ano' : '' }))); document.addEventListener('claude:export', all);
    box.addEventListener('input', inp); box.addEventListener('change', chg); box.addEventListener('click', clk); return () => { io.disconnect(); document.removeEventListener('claude:export', all); box.removeEventListener('input', inp); box.removeEventListener('change', chg); box.removeEventListener('click', clk); };
  }
};

/* ---------- detail ---------- */
const TT = { m: 'Sledujete se navzájem.', n: 'Tenhle účet sleduješ, ale zpět tě nesleduje.', f: 'Tenhle účet tě sleduje, ale ty ho zpět ne.' };
const igLink = (S, u, cls, txt) => S.demo || u.endsWith('…') ? '' : `<a class="${cls}" href="https://www.instagram.com/${encodeURIComponent(u)}/" target="_blank" rel="noopener noreferrer">${txt}</a>`;
NZ.person = (u, after) => {
  const S = NZ.state, R = S.R, p = R.index.get(u); let H = S.H.people.get(u); if (!p && !H) return; const k = mk(S, u), chips = p ? [p.v && 'Ověřený účet', p.r && 'Aktivní příběh', p.d && 'Výchozí obrázek', p.x && 'Fotka se nenačetla, účet může být deaktivovaný', p.p > 0 && `${num(p.p)} ${plural(p.p, 'nový příspěvek', 'nové příspěvky', 'nových příspěvků')}`, p.cut && 'Instagram jméno zkrátil', p.part && 'Spárováno podle začátku jména', p.low && 'Čtečka si jménem nebyla jistá'].filter(Boolean) : [];
  const clip = s => p && p[s] && p[s].c !== undefined && R.m.img && R.m.img[s] ? `<div class="clip" data-img="${R.m.id}|${s}|${p[s].c}" role="img" aria-label="Výřez z nahrávky"></div><p class="mute small">Výřez ze seznamu ${s === 'a' ? 'Sledující' : 'Sleduji'}${p[s].t !== undefined ? `, čas ${Math.floor(p[s].t / 60)}:${String(Math.floor(p[s].t % 60)).padStart(2, '0')}` : ''}</p>` : '';
  const when = p ? [p.ta && `Sleduje tě od ${dateLong(p.ta * 1000)}.`, p.tb && `Ty sleduješ od ${dateLong(p.tb * 1000)}.`, p.ta && p.tb && Math.abs(p.ta - p.tb) > 60 && (p.ta > p.tb ? `První krok byl na tobě, odpověď trvala: ${span(p.ta - p.tb)}.` : `První krok přišel z druhé strany, tobě to trvalo: ${span(p.tb - p.ta)}.`)].filter(Boolean) : [];
  const hist = S.H.R.length > 1 && H ? `<div class="pres"><span class="small mute">Sleduje tě</span><span>${H.a.map((v, i) => `<i class="${v ? 'on f' : ''}" title="${date(S.H.R[i].m.at)}: ${v ? 'ano' : 'ne'}"></i>`).join('')}</span><span class="small mute">Sleduješ ty</span><span>${H.b.map((v, i) => `<i class="${v ? 'on m' : ''}" title="${date(S.H.R[i].m.at)}: ${v ? 'ano' : 'ne'}"></i>`).join('')}</span></div><p class="mute small">Každé kolečko je jedno měření, od ${date(S.H.R[0].m.at)} do ${date(S.H.R[S.H.R.length - 1].m.at)}.${H.streak > 1 ? ` Sleduje tě ${num(H.streak)} měření v řadě${H.returns ? `, předtím ${H.returns > 1 ? `${num(H.returns)}× odešel a vrátil se` : 'odešel a vrátil se'}` : ''}.` : ''}</p>` : '';
  const d = dialog(`<div class="between top"><div class="p-id">${p ? avatar(R.m, p, 72) : dot('n', 72, .8, 0)}<div><h2 id="dlg-t">${esc(u)}</h2>${p && p.n ? `<p class="mute">${esc(p.n)}</p>` : ''}</div></div><button class="icon" data-x aria-label="Zavřít">${ic('close')}</button></div><p>${p ? TT[p.g] : 'V tomhle měření už účet není.'} ${when.map(esc).join(' ')}</p>${chips.length ? `<div class="tags">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}${hist}${clip('a')}${clip('b')}
    <div class="acts"><button data-k="fav" aria-pressed="${!!k.fav}">${ic('star')}Oblíbený</button>${p && p.b ? `<button data-k="out" aria-pressed="${!!k.out}">${ic('close')}K odebrání</button>` : ''}<button data-k="ign" aria-pressed="${!!k.ign}">${ic('off')}Skrýt ze seznamu</button><button data-cp>${ic('copy')}Kopírovat jméno</button></div>${igLink(S, u, 'btn main', `Otevřít na Instagramu ${ic('open')}`)}`, { cls: 'person', close: after });
  hydrate(d, R.m); d.onclick = async e => { const b = e.target.closest('[data-k]'); if (b) { const v = b.getAttribute('aria-pressed') !== 'true'; await S.mark(u, b.dataset.k, v); b.setAttribute('aria-pressed', v); } if (e.target.closest('[data-cp]')) copy(u, 'Jméno je zkopírované'); };
};

/* ---------- procházení po jednom ---------- */
function triage(S, box) {
  const Q = S.R.by.n.filter(p => { const k = mk(S, p.u); return !k.keep && !k.out && !k.done && !k.ign && !k.fav; }).sort((a, b) => (a.tb || 0) - (b.tb || 0) || a.bi - b.bi), total = Q.length, log = []; let i = 0;
  const d = dialog('<div id="tri"></div>', { cls: 'tri', close() { d.onclick = null; document.removeEventListener('keydown', key); draw(S, box); } });
  const out = () => S.R.people.filter(p => p.b && mk(S, p.u).out && !mk(S, p.u).done);
  const foot = () => { const o = out(), s = simulate(S.R, o.map(p => p.u)); return o.length ? `K odebrání <b>${num(o.length)}</b>, poměr ${r2(S.R.ratio)} → <b>${r2(s.ratio)}</b>` : 'Appka nikoho neodebere. Jen si tu připravíš seznam.'; };
  function view() {
    const t = $('#tri', d); if (i >= Q.length) { const o = out(); t.innerHTML = `<div class="between"><span></span><button class="icon" data-x aria-label="Zavřít">${ic('close')}</button></div><div class="tri-c">${dot('m', 96, 0, .2)}<h2 id="dlg-t">${total ? 'Hotovo, prošli jsme všechny' : 'Nikdo tu nezbývá'}</h2><p class="mute">${o.length ? `K odebrání máš ${num(o.length)} ${acc(o.length)}. Otevírej je postupně a po odebrání si je odškrtni.` : 'K odebrání není nikdo.'}</p></div>${o.length ? `<ul class="list fin">${o.map(p => `<li><span class="who">${avatar(S.R.m, p, 40)}<span class="wt"><b>${esc(p.u)}</b></span></span>${igLink(S, p.u, 'btn tiny', 'Otevřít')}<button class="btn tiny" data-done="${esc(p.u)}">Odebráno</button></li>`).join('')}</ul>` : ''}`; hydrate(t, S.R.m); return; }
    const p = Q[i], w = p.tb ? `Sleduješ už ${span(new Date(S.R.m.at) / 1000 - p.tb)}.` : `V seznamu Sleduji je ${num(p.bi)}. v pořadí.`;
    t.innerHTML = `<div class="between"><span class="mute">${num(i + 1)} z ${num(total)}</span><span>${log.length ? `<button class="icon" data-t="undo" aria-label="Vrátit krok">${ic('undo')}</button>` : ''}<button class="icon" data-x aria-label="Zavřít">${ic('close')}</button></span></div><div class="tri-c">${avatar(S.R.m, p, 148)}<h2 id="dlg-t">${esc(p.u)}</h2><p>${p.n ? `${esc(p.n)}<br>` : ''}<span class="mute">${w}</span></p><p class="tri-w">${why(p)}</p>${igLink(S, p.u, 'link', 'Podívat se na profil')}</div><div class="tri-b"><button class="btn big" data-t="keep">Nechat</button><button class="btn big danger" data-t="out">K odebrání</button></div><p class="small mute ctr">${foot()}</p>`; hydrate(t, S.R.m);
  }
  const act = async a => { if (a === 'undo') { const l = log.pop(); if (!l) return; await S.mark(l[0], l[1], false); i--; } else { if (i >= Q.length) return; const p = Q[i]; await S.mark(p.u, a, true); log.push([p.u, a]); i++; } view(); };
  const key = e => { if (e.key === 'ArrowLeft') act('keep'); else if (e.key === 'ArrowRight') act('out'); else if (e.key === 'z' || e.key === 'Backspace') act('undo'); }; document.addEventListener('keydown', key);
  d.onclick = async e => { const b = e.target.closest('[data-t]'); if (b) act(b.dataset.t); const x = e.target.closest('[data-done]'); if (x) { await S.mark(x.dataset.done, 'done', true); x.closest('li').remove(); } }; view();
}

/* ---------- export ---------- */
NZ.csv = (S, people, name) => { const q = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, d = t => t ? new Date(t * 1000).toLocaleDateString('cs-CZ') : '', H = ['Uživatelské jméno', 'Zobrazované jméno', 'Vztah', 'Pořadí sledující', 'Pořadí sleduji', 'Sleduje tě od', 'Sleduješ od', 'Ověřený', 'Aktivní příběh', 'Výchozí obrázek', 'Nové příspěvky', 'Oblíbený', 'K odebrání']; const rows = people.map(p => [p.u, p.n, G1[p.g], p.ai, p.bi, d(p.ta), d(p.tb), p.v ? 'ano' : '', p.r ? 'ano' : '', p.d ? 'ano' : '', p.p || '', mk(S, p.u).fav ? 'ano' : '', mk(S, p.u).out ? 'ano' : '']); return save(`${name}-${isoDay(S.R.m.at)}.csv`, '\ufeff' + [H, ...rows].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); };
});
