/* Počítadlo návštěv (GoatCounter). Odchází jen: návštěva, spuštěná ukázka, hotový výsledek a klik do App Storu.
   Nikdy jména, seznamy ani čísla z výsledků. Bez cookies a bez cizího skriptu, je to jeden obrázek.
   Adresa s #ja označí tenhle prohlížeč jako tvůj, #cizi značku zruší. Značka je jen v tomhle prohlížeči. */
NZ.def('count', function (NZ, root) {
'use strict';
const TO = 'https://nesledujezpet.goatcounter.com/count', HOST = 'nesledujezpet.cz', KEY = 'nz-ja', EVENTS = ['ukazka', 'vysledek', 'appstore-praha', 'appstore-vyplata'];
/* Z adresy bereme jen značky kampaní, nic jiného */
const camp = s => { const q = new URLSearchParams(s), o = new URLSearchParams(); for (const k of ['utm_campaign', 'utm_source', 'utm_medium']) if (q.get(k)) o.set(k, q.get(k).slice(0, 60)); return String(o) && '?' + o; };
const url = o => `${TO}?${new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null))}`;
const C = NZ.count = { EVENTS, camp, url, event() { } };
if (typeof document === 'undefined' || root.location.hostname !== HOST || root.top !== root) return;
let mine = false; try { mine = localStorage.getItem(KEY) === '1'; } catch (e) { }
const send = o => { const i = new Image(); i.src = url({ ...o, s: root.screen.width, b: navigator.webdriver ? 153 : 0, rnd: Math.random().toString(36).slice(2, 8) }); };
const flag = () => {
  const h = location.hash.slice(1); if (h !== 'ja' && h !== 'cizi') return; mine = h === 'ja'; let ok = true;
  try { mine ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { ok = false; }
  setTimeout(() => NZ.ui.toast(!ok ? 'Prohlížeč značku nedovolil uložit.' : mine ? 'Tenhle prohlížeč se teď počítá jako tvůj.' : 'Tenhle prohlížeč se teď počítá jako cizí.'), 600);
};
flag(); root.addEventListener('hashchange', flag);
send(mine ? { p: 'moje-navsteva', t: 'Moje návštěva' } : { p: '/', t: 'Návštěva webu', r: document.referrer, q: camp(location.search) });
C.event = n => { if (!mine && EVENTS.includes(n)) send({ p: n, t: { ukazka: 'Spustil ukázku', vysledek: 'Došel k výsledku', 'appstore-praha': 'Klik do App Storu: Praha', 'appstore-vyplata': 'Klik do App Storu: Po Výplatě' }[n], e: 'true' }); };
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href*="apps.apple.com"]'); if (a) for (const k of Object.keys(NZ.promo.APPS)) if (a.href.includes('id' + NZ.promo.APPS[k].id)) C.event('appstore-' + k); }, true);
});
