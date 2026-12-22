/* Spuštění, stav a přepínání obrazovek */
NZ.def('app', function (NZ, root) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, logo, toast } = NZ.ui, V = NZ.views = NZ.views || {};
/* S.list: měření zobrazeného profilu podle data, S.cur: index zobrazeného měření */
const S = NZ.state = { profiles: [], pid: null, list: [], cur: 0, R: null, H: null, marks: {}, demo: false, page: 'uvod', arg: null };
const PAGES = { uvod: 'home', pridat: 'import', prehled: 'overview', lide: 'people', vyvoj: 'history', statistiky: 'stats', sdilet: 'share', data: 'data' };
const MENU = [['prehled', 'home', 'Přehled'], ['lide', 'people', 'Lidé'], ['vyvoj', 'trend', 'Vývoj'], ['statistiky', 'bars', 'Statistiky'], ['sdilet', 'share', 'Sdílet']];
let leave = null;

/* ---------- data ---------- */
S.use = function (list, cur) { S.list = list; S.cur = cur === undefined ? list.length - 1 : cur; S.R = list.length ? NZ.model.analyze(list[S.cur]) : null; S.H = list.length ? NZ.model.history(list.slice(0, S.cur + 1)) : null; };
S.load = async function (pid) {
  S.demo = false; S.profiles = (await NZ.store.get('profiles')) || []; S.pid = pid || (await NZ.store.get('pid')) || (S.profiles[0] && S.profiles[0].id) || null; if (!S.profiles.some(p => p.id === S.pid)) S.pid = S.profiles[0] ? S.profiles[0].id : null;
  S.marks = S.pid ? (await NZ.store.get('marks:' + S.pid)) || {} : {}; S.use(S.pid ? (await NZ.store.all()).filter(m => m.pid === S.pid) : []);
};
S.openDemo = function () { NZ.count.event('ukazka'); S.demo = true; S.pid = 'demo'; S.marks = {}; S.use(NZ.demo.make()); go('prehled'); };
S.mark = async function (u, k, v) { const x = S.marks[u] = { ...S.marks[u], [k]: v || undefined }; if (!Object.values(x).some(Boolean)) delete S.marks[u]; if (!S.demo && S.pid) await NZ.store.set('marks:' + S.pid, S.marks); };
S.profile = () => S.demo ? NZ.demo.profile : S.profiles.find(p => p.id === S.pid) || { id: null, name: '' };

/* ---------- kreslení ---------- */
function shell() {
  const app = S.page !== 'uvod' && S.R; document.body.classList.toggle('app', !!app); const cur = S.page;
  $('#top').innerHTML = `${S.demo && S.page !== 'uvod' ? `<div class="demo-bar"><div class="wrap"><span>Ukázka s vymyšlenými účty</span><button class="btn tiny" data-act="undemo">Zkusit svůj profil</button></div></div>` : ''}${NZ.store.mode === 'mem' && !S.demo && S.list.length ? `<div class="mem-bar"><div class="wrap"><span>Prohlížeč nedovolil ukládání. Až stránku zavřeš, výsledky zmizí.</span><button class="btn tiny" data-act="backup">Stáhnout zálohu</button></div></div>` : ''}<div class="wrap"><button class="brand" data-go="uvod" aria-label="Nesleduje zpět, úvodní stránka">${logo()}<span>Nesleduje zpět</span></button>${app ? `<nav class="menu" aria-label="Menu">${MENU.map(([p, , t]) => `<button data-go="${p}"${p === cur ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav><button class="icon" data-go="data" aria-label="Data a nastavení">${ic('gear')}</button>${S.page === 'pridat' ? '' : `<button class="btn main tiny" data-go="pridat">Přidat měření</button>`}` : S.page === 'uvod' ? `${S.list.length && !S.demo ? `<button class="btn tiny" data-go="prehled">Moje výsledky</button>` : `<button class="btn tiny" data-go="pridat">Začít</button>`}` : ''}</div>`;
  const t = $('#tabs'); t.classList.toggle('on', !!app); t.innerHTML = app ? MENU.map(([p, i, n]) => `<button data-go="${p}"${p === cur ? ' aria-current="page"' : ''}>${ic(i)}${n}</button>`).join('') : '';
  $('#foot').innerHTML = `<div class="wrap"><span><b>Nesleduje zpět</b> dělá Zítra Studio.</span><span>Další appky: ${NZ.promo.go('praha', '', 'Praha')}, ${NZ.promo.go('vyplata', '', 'Po Výplatě')}</span><span>Není spojeno s Instagramem ani se společností Meta.</span><a href="#data" data-go="data">Soukromí a data</a></div>`;
}
function render(keep) {
  if (leave) { try { leave(); } catch (e) { console.error(e); } leave = null; } NZ.ui.tip();
  const need = !['uvod', 'pridat', 'data'].includes(S.page); if (need && !S.R) S.page = 'pridat'; const v = V[PAGES[S.page]], box = $('#obsah'); shell();
  box.innerHTML = v ? v.html(S) : ''; leave = v && v.mount ? v.mount(S, box) || null : null; document.title = (S.page === 'uvod' ? '' : (MENU.find(m => m[0] === S.page) || [0, 0, S.page === 'pridat' ? 'Nové měření' : 'Data'])[2] + ' – ') + 'Nesleduje zpět'; if (!keep) root.scrollTo(0, 0);
}
function go(page, arg) { S.arg = arg || null; if (page === S.page && !arg) { render(); return; } S.page = page; if (location.hash.slice(1) !== page) { try { history.pushState(null, '', '#' + page); } catch (e) { location.hash = page; } } render(); }
NZ.go = go; NZ.render = render; NZ.shell = shell;
root.addEventListener('popstate', () => { const p = location.hash.slice(1); if (PAGES[p] || !p) { S.page = PAGES[p] ? p : 'uvod'; S.arg = null; NZ.ui.closeDialog(); render(); } });
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); NZ.ui.closeDialog(); go(g.dataset.go, g.dataset.arg ? JSON.parse(g.dataset.arg) : null); return; }
  const w = e.target.closest('[data-way]'); if (w) { go('pridat', { way: w.dataset.way }); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'demo') S.openDemo(); else if (a.dataset.act === 'backup') NZ.backup(true).then(f => NZ.ui.save(`nesleduje-zpet-zaloha-${NZ.ui.isoDay()}.json`, f)); else if (a.dataset.act === 'undemo') S.load().then(() => go(S.list.length ? 'prehled' : 'pridat'));
});
(async () => {
  await NZ.store.open(); await NZ.theme(); await NZ.promo.load(); await S.load(); let p = location.hash.slice(1);
  const hot = root.claude && root.claude.hot; if (hot) { const d = await Promise.race([new Promise(r => hot.ready ? hot.ready(r) : r(hot.data)), new Promise(r => setTimeout(r, 400))]).catch(() => null); if (d && d.page) { p = d.page; if (d.demo) { S.demo = true; S.pid = 'demo'; S.marks = {}; S.use(NZ.demo.make()); } NZ.importLoad(S, d.imp); } if (hot.snapshot) hot.snapshot(() => ({ page: S.page, demo: S.demo, imp: NZ.importDump() })); } S.page = PAGES[p] ? p : S.list.length ? 'prehled' : 'uvod'; if (!S.R && !['uvod', 'pridat', 'data'].includes(S.page)) S.page = 'uvod'; render(); document.fonts && document.fonts.ready.then(() => dispatchEvent(new Event('nz-fonts')));
  if (/^https?:$/.test(location.protocol) && root.isSecureContext && 'serviceWorker' in navigator && !NZ.ui.framed() && !root.claude) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
});
