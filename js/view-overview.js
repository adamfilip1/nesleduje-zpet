/* Přehled: hlavní zjištění, mapa všech lidí, vzájemnost, změny a zajímavosti */
NZ.def('view-overview', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, dot, G, G1, tip, date, dateLong, dialog, closeDialog, toast } = NZ.ui, { num, pct, plural, share, facts, type } = NZ.model, { fig } = NZ.charts;
const acc = n => plural(n, 'účet', 'účty', 'účtů'), GAZE = { m: [0, .1], n: [.8, -.1], f: [0, .1] };
const headline = R => R.N === 0 ? (R.B ? 'Všichni, které sleduješ, tě sledují zpět' : 'Zatím nikoho nesleduješ') : `${num(R.N)} ${plural(R.N, 'účet tě nesleduje', 'účty tě nesledují', 'účtů tě nesleduje')} zpět`;
/* Kolik výsledků může být omyl, protože se seznam sledujících nenačetl celý */
const caveat = R => { const q = R.q; if (q.maybe) return `Až ${num(q.maybe)} z těch ${num(R.N)}, kdo tě nesledují zpět, může být omyl. Instagram hlásí ${num(q.a.exp)} sledujících, v seznamu jich ale bylo ${num(q.a.found)}.`; if (q.a.exp && q.b.exp) return 'Seznamy jsou kompletní, takže se na výsledek můžeš spolehnout.'; return 'Jestli je seznam kompletní, poznáš podle počtu na svém profilu.'; };

/* Výběr profilu a měření, společný pro všechny obrazovky s výsledky */
NZ.picker = S => { const p = S.profile(), many = S.profiles.length > 1 && !S.demo; return `<div class="pick">${many ? `<label class="vh" for="s-pro">Profil</label><select id="s-pro">${S.profiles.map(x => `<option value="${x.id}"${x.id === S.pid ? ' selected' : ''}>${esc(x.name ? '@' + x.name : 'Můj profil')}</option>`).join('')}</select>` : `<b>${esc(p.name ? '@' + p.name : 'Můj profil')}</b>`}${S.list.length > 1 ? `<label class="vh" for="s-cur">Měření</label><select id="s-cur">${S.list.map((m, i) => [m, i]).reverse().map(([m, i]) => `<option value="${i}"${i === S.cur ? ' selected' : ''}>${date(m.at)}</option>`).join('')}</select>` : `<span class="mute">${dateLong(S.R.m.at)}</span>`}</div>`; };
document.addEventListener('change', async e => { const S = NZ.state; if (e.target.id === 's-cur') { S.use(S.list, +e.target.value); NZ.render(true); } if (e.target.id === 's-pro') { await NZ.store.set('pid', e.target.value); await S.load(e.target.value); NZ.render(true); } });

NZ.factHTML = f => `<li class="fact"><span class="fd">${dot(f.g || 'm', 34, ...(GAZE[f.g] || [0, 0]))}</span><div><h3>${esc(f.title)}</h3>${f.text ? `<p class="mute">${esc(f.text)}</p>` : ''}</div>${f.private ? '' : `<button class="icon" data-go="sdilet" data-arg='${esc(JSON.stringify({ fact: f.id }))}' aria-label="Udělat z toho kartu">${ic('share')}</button>`}</li>`;

NZ.views.overview = {
  html(S) {
    const R = S.R, s = R.B ? share(R.N / R.B) : null, F = facts(R, S.H), step = S.H.steps[S.H.steps.length - 1], T = type(R);
    const sub = R.N && s ? (s.k === 1 ? `${s.lead}${/^Jeden/.test(s.lead) ? ' účtů, které sleduješ.' : ' účet, který sleduješ.'}` : `${s.lead} účtů, které sleduješ.`) : 'Vzájemnost sto procent se hned tak nevidí.';
    const ch = step ? [[step.a.added.length, 'začalo tě sledovat', 'new', 'f'], [step.a.lost.length, 'přestalo tě sledovat', 'lost', 'n'], [step.nowBack.length, 'sleduje tě nově zpět', 'back', 'm'], [step.stopped.length, 'přestalo, ale ty je sleduješ dál', 'stop', 'n']] : null;
    return `<div class="wrap ov"><div class="ov-t">${NZ.picker(S)}<h1>${headline(R)}</h1><p class="lead">${sub}</p></div>
      <div class="ov-m"><canvas id="map" role="img" aria-label="${num(R.total)} ${acc(R.total)}: ${num(R.M)} se sleduje navzájem, ${num(R.N)} tě nesleduje zpět, ${num(R.F)} nesleduješ zpět ty."></canvas></div>
      <div class="ov-l"><ul class="groups">${['n', 'm', 'f'].map(g => `<li><button data-go="lide" data-arg='${JSON.stringify({ g })}' data-g="${g}">${dot(g, 40, ...GAZE[g])}<span>${G[g]}</span><b class="num">${num(R.by[g].length)}</b>${ic('next')}</button></li>`).join('')}</ul>
      <p class="mute small">${caveat(R)} <button class="link" data-go="data">Jak přesná jsou data</button></p>${R.N ? `<button class="btn main" data-go="lide" data-arg='{"g":"n","sort":true}'>Projít je po jednom</button>` : ''}</div></div>
    ${ch ? `<section class="band wash"><div class="wrap"><div class="between"><h2>Co se změnilo od ${date(step.from, { day: 'numeric', month: 'numeric' })}</h2><button class="link" data-go="vyvoj">Celý vývoj</button></div><ul class="chg">${ch.map(([n, t, k, g]) => `<li><button data-go="vyvoj" data-arg='${JSON.stringify({ k })}'><b class="num">${k === 'new' || k === 'back' ? (n ? '+' : '') : n ? '−' : ''}${num(n)}</b><span>${t}</span></button></li>`).join('')}</ul>${step.maybe ? `<p class="mute small">Až ${num(step.maybe)} z těch, kdo zmizeli, může jen chybět v načteném seznamu.</p>` : ''}</div></section>` : ''}
    <section class="band"><div class="wrap"><h2>Jak moc je to vzájemné</h2><div class="g2">
      ${fig({ type: 'split', title: `${pct(R.back)} účtů, které sleduješ, tě sleduje zpět`, parts: [{ g: 'm', n: R.M, name: G.m, go: { g: 'm' } }, { g: 'n', n: R.N, name: G.n, go: { g: 'n' } }], legend: [['m', G.m], ['n', G.n]], show: 'n', table: { head: ['Skupina', 'Účty', 'Podíl'], rows: [[G.m, num(R.M), pct(R.back, 1)], [G.n, num(R.N), pct(1 - R.back, 1)]] } })}
      ${fig({ type: 'split', title: `${pct(R.fair)} svých sledujících sleduješ i ty`, parts: [{ g: 'm', n: R.M, name: G.m, go: { g: 'm' } }, { g: 'f', n: R.F, name: G.f, go: { g: 'f' } }], legend: [['m', G.m], ['f', G.f]], show: 'n', table: { head: ['Skupina', 'Účty', 'Podíl'], rows: [[G.m, num(R.M), pct(R.fair, 1)], [G.f, num(R.F), pct(1 - R.fair, 1)]] } })}</div></div></section>
    <section class="band y"><div class="wrap two typ"><div><p>Tvůj typ profilu</p><h2 class="huge">${T.title}</h2></div><div><p class="lead">${T.text}</p><p class="mute small" style="margin:12px 0 18px">Na jeden účet, který sleduješ, připadá ${R.ratio.toLocaleString('cs-CZ', { maximumFractionDigits: 2 })} sledujícího. Je to hra s čísly, ne posudek.</p><button class="btn main" data-go="sdilet" data-arg='{"card":"type"}'>Udělat kartu do Stories</button></div></div></section>
    <section class="band"><div class="wrap"><div class="between"><h2>Zajímavosti</h2><button class="link" data-go="statistiky">Všechny statistiky</button></div><ul class="facts">${F.filter(f => f.id !== 'nback' && f.id !== 'stop' && f.id !== 'new').slice(0, 6).map(NZ.factHTML).join('')}</ul></div></section>${NZ.promo.solo('vyplata')}`;
  },
  mount(S, box) {
    const R = S.R, intro = S.arg && S.arg.intro, m = NZ.field.map($('#map', box), R.people, { intro: intro || !S.seen, maxH: W => innerWidth < 900 ? Math.max(W * .86, 260) : Math.max(300, Math.min(innerHeight - 170, 640)), hover: (p, e) => p ? tip(`<b>@${esc(p.u)}</b>${G1[p.g]}`, e.clientX, e.clientY) : tip(), pick: p => NZ.person(p.u) }); S.seen = true;
    const un = NZ.charts.mount(box), promo = NZ.promo.mount(box), f = e => { const b = e.target.closest('[data-g]'); m.focus(b ? b.dataset.g : null); }; box.addEventListener('pointerover', f); box.addEventListener('focusin', f);
    return () => { m.stop(); un(); promo(); box.removeEventListener('pointerover', f); box.removeEventListener('focusin', f); };
  }
};
NZ.headline = headline; NZ.caveat = caveat; NZ.GAZE = GAZE;
});
