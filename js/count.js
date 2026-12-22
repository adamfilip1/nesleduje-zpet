/* Počítadlo návštěv a kroků (GoatCounter). Odchází jen názvy z tabulky EVENTS, tedy to, že krok nastal.
   Nikdy jména, seznamy, názvy souborů ani čísla z výsledků. Bez cookies a bez cizího skriptu, je to jeden obrázek.
   Adresa s #ja označí tenhle prohlížeč jako tvůj a jeho kroky se nepočítají, #cizi značku zruší. */
NZ.def('count', function (NZ, root) {
'use strict';
const TO = 'https://nesledujezpet.goatcounter.com/count', HOST = 'nesledujezpet.cz', KEY = 'nz-ja';
/* název v počítadle: co znamená. Jiný název se nikdy neodešle. */
const EVENTS = {
  'krok-1-zacit': 'Otevřel vkládání seznamů',
  'krok-2-kopirovani': 'Vybral kopírování', 'krok-2-nahravka': 'Vybral nahrávku', 'krok-2-export': 'Vybral soubor z Instagramu',
  'krok-3-prvni-seznam': 'Má vložený první seznam', 'krok-4-druhy-seznam': 'Má vložené oba seznamy',
  'krok-5-vysledek': 'Došel k výsledku', 'krok-6-karta': 'Uložil nebo sdílel kartu či video',
  'nahravka-cte-se': 'Nahrávku vložil a appka ji začala číst',
  'hotovo-kopirovani': 'Dokončil to kopírováním', 'hotovo-nahravka': 'Dokončil to nahrávkou', 'hotovo-export': 'Dokončil to souborem z Instagramu',
  'chyba-kopirovani-bez-jmen': 'Vložil text, ve kterém nejsou jména', 'chyba-kopirovani-stejny-seznam': 'Vložil dvakrát stejný seznam',
  'chyba-nahravka-bez-seznamu': 'V nahrávce není seznam', 'chyba-nahravka-na-sirku': 'Nahrávka je na šířku', 'chyba-nahravka-male-rozliseni': 'Nahrávka má malé rozlišení',
  'chyba-nahravka-format': 'Prohlížeč formát nahrávky nepřehraje', 'chyba-nahravka-zastavila-se': 'Čtení nahrávky se zaseklo', 'chyba-nahravka-zrusena': 'Čtení nahrávky sám zastavil', 'chyba-nahravka-jina': 'Nahrávku se nepodařilo přečíst',
  'chyba-export-bez-seznamu': 'V ZIPu nejsou seznamy', 'chyba-export-poskozeny': 'Soubor je poškozený', 'chyba-export-bez-uctu': 'V souboru nejsou žádné účty', 'chyba-export-jina': 'Soubor se nepodařilo přečíst',
  'chyba-ulozeni': 'Výsledek se nepodařilo uložit', 'chyba-karta': 'Kartu se nepodařilo vytvořit', 'chyba-video': 'Video se nepodařilo vytvořit',
  ukazka: 'Zkusil ukázku', 'appstore-praha': 'Klik do App Storu: Praha', 'appstore-vyplata': 'Klik do App Storu: Po Výplatě'
};
/* Z adresy bereme jen značky kampaní, nic jiného */
const camp = s => { const q = new URLSearchParams(s), o = new URLSearchParams(); for (const k of ['utm_campaign', 'utm_source', 'utm_medium']) if (q.get(k)) o.set(k, q.get(k).slice(0, 60)); return String(o) && '?' + o; };
const url = o => `${TO}?${new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null))}`;
const C = NZ.count = { EVENTS, camp, url, event() { } };
if (typeof document === 'undefined' || root.location.hostname !== HOST || root.top !== root) return;
let mine = false, free = 0; const sent = new Set(); try { mine = localStorage.getItem(KEY) === '1'; } catch (e) { }
const post = o => { const i = new Image(); i.src = url({ ...o, s: root.screen.width, b: navigator.webdriver ? 153 : 0, rnd: Math.random().toString(36).slice(2, 8) }); };
/* GoatCounter bere nejvýš čtyři zprávy za vteřinu, další by zahodil. Proto mezi nimi necháváme mezeru. */
const send = o => { const now = performance.now(), at = Math.max(now, free); free = at + 350; if (at === now) post(o); else setTimeout(post, at - now, o); };
const flag = () => {
  const h = location.hash.slice(1); if (h !== 'ja' && h !== 'cizi') return; mine = h === 'ja'; let ok = true;
  try { mine ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { ok = false; }
  setTimeout(() => NZ.ui.toast(!ok ? 'Prohlížeč značku nedovolil uložit.' : mine ? 'Tenhle prohlížeč se teď počítá jako tvůj.' : 'Tenhle prohlížeč se teď počítá jako cizí.'), 600);
};
flag(); root.addEventListener('hashchange', flag);
send(mine ? { p: 'moje-navsteva', t: 'Moje návštěva' } : { p: '/', t: 'Návštěva webu', r: document.referrer, q: camp(location.search) });
/* Každý krok pošleme z jednoho otevření stránky nejvýš jednou */
C.event = n => { if (mine || !Object.hasOwn(EVENTS, n) || sent.has(n)) return; sent.add(n); send({ p: n, t: EVENTS[n], e: 'true' }); };
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href*="apps.apple.com"]'); if (a) for (const k of Object.keys(NZ.promo.APPS)) if (a.href.includes('id' + NZ.promo.APPS[k].id)) C.event('appstore-' + k); }, true);
});
