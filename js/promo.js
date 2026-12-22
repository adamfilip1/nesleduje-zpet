/* Naše další appky. Místo banneru malá ukázka, kterou jde rovnou hrát.
   Odkazy, cenu a texty měň tady nahoře v APPS. Odkaz otevře App Store, klik se jen započítá (js/count.js). */
NZ.def('promo', function (NZ) {
'use strict';
const APPS = {
  praha: { id: 6788791798, name: 'Praha: Nauč se město', icon: 'icons/app-praha.webp', on: 'iPhone', price: '79 Kč', text: 'Přes 50 lekcí, slepé mapy, kvízy a souboje s kamarády. „Zábavná aplikace nahrazující doomscrolling,“ píše recenze v App Storu.',
    qr: 'feea73fc1625106e8daebb755ba5dba5d52ec12a0d07faaaafe01b0e00b73962596ef0f465c0b1add03a0018fa9c162445b91ecdf248e391271263cb9cd1e50e2baac7d328507cc2457ef7fe005c347ffbeb6b5058e51aba51cfa5d42a666ebbab4b046d5bafe849910' },
  vyplata: { id: 6754047057, name: 'Po Výplatě', icon: 'icons/app-po-vyplate.webp', on: 'iPhone a iPad', price: '79 Kč', text: 'Po každé výplatě přepíšeš pár čísel a vidíš, jestli jsi bohatší než minule. Peníze do ní neposíláš, jen si je zapisuješ.',
    qr: 'fef273fc1755106e854ebb759ba5dba0152ec12f4d07faaaafe0121e00b750625e6e10f45c8511ac2b6d0015211c164c55b91ea83248f1953712d24a9cd3e64e2bac83f328121dc246fce7fe0078347ffa8b6b5057e51aba09cfa5d6ea666eb62b4b042d5bafeda9910' }
};
/* Úvodní věta podle toho, kde ukázka zrovna je */
const LEAD = {
  praha: { uvod: 'Slepá mapa, tři místa, tři klepnutí. Napovíme ti jen Karlův most.', cekani: 'Než nahrávku přečteme, zkus slepou mapu. Tři místa, tři klepnutí.', vysledky: 'Čísla máš za sebou, teď si odpočiň u slepé mapy. Tři místa, tři klepnutí.' },
  vyplata: { uvod: 'Nastav, kolik ti měsíčně zůstává, a uvidíš, co z toho za rok bude.', vysledky: 'Lidi máš spočítané. Zkus to i s penězi a nastav, kolik ti měsíčně zůstává.' }
};

/* ---------- Praha ---------- */
/* Souřadnice (šířka, délka) jsou z aplikace Praha: Nauč se město. Řeka jde od Modřan po Roztoky. */
const VLTAVA = [[50.0135, 14.4045], [50.023, 14.4085], [50.032, 14.411], [50.04, 14.4145], [50.048, 14.418], [50.056, 14.419], [50.063, 14.4165], [50.0655, 14.4148], [50.0706, 14.413], [50.0737, 14.4118], [50.0772, 14.4112], [50.0806, 14.4102], [50.0838, 14.4102], [50.0864, 14.4106], [50.0896, 14.4122], [50.092, 14.4133], [50.094, 14.4158], [50.0952, 14.4205], [50.0948, 14.4262], [50.0942, 14.4305], [50.0956, 14.4356], [50.0968, 14.439], [50.0986, 14.4452], [50.1004, 14.4528], [50.1028, 14.463], [50.1052, 14.4668], [50.1078, 14.466], [50.1096, 14.4605], [50.1106, 14.453], [50.1108, 14.4462], [50.1116, 14.439], [50.113, 14.4295], [50.1142, 14.419], [50.1152, 14.409], [50.1168, 14.399], [50.123, 14.3948], [50.127, 14.3938], [50.14, 14.3945]];
const KARLUV = [[50.0868, 14.4077], [50.0858, 14.4139]];
const PLACES = {
  vysehrad: { name: 'Vyšehrad', at: [50.0642, 14.4184], hint: 'Je to skála na pravém břehu, jižně od centra.' },
  hrad: { name: 'Pražský hrad', at: [50.09, 14.4005], west: true, hint: 'Stojí na levém břehu, nad Malou Stranou.' },
  petrin: { name: 'Petřín', at: [50.0836, 14.3948], west: true, hint: 'Je na levém břehu a poznáš ho podle rozhledny.' },
  letna: { name: 'Letná', at: [50.0958, 14.4185], hint: 'Pláň s metronomem přímo nad ohybem řeky.' },
  vitkov: { name: 'Vítkov', at: [50.088, 14.4495], hint: 'Dlouhý kopec mezi Karlínem a Žižkovem.' },
  vaclavak: { name: 'Václavák', at: [50.081, 14.4275], hint: 'Vede od Můstku nahoru k muzeu.' },
  nadrazi: { name: 'hlavní nádraží', at: [50.083, 14.4355], hint: 'Je kousek od horního konce Václaváku.' },
  andel: { name: 'Anděl', at: [50.0713, 14.4035], west: true, hint: 'Srdce Smíchova, na levém břehu.' },
  vystaviste: { name: 'Výstaviště', at: [50.1063, 14.431], hint: 'V Holešovicích, hned vedle Stromovky.' },
  stromovka: { name: 'Stromovka', at: [50.1075, 14.4155], hint: 'Velký park uvnitř ohybu Vltavy.' },
  zoo: { name: 'pražská zoo', at: [50.1165, 14.406], hint: 'V Troji, na druhém břehu než Stromovka.' }
};
const MID = [50.0894, 14.4267], KM = 111.2, SHRINK = Math.cos(MID[0] * Math.PI / 180), NEED = [6.7, 7.4];
/* Poloha v kilometrech od středu mapy, y roste dolů. Na velikosti Prahy je chyba v řádu metrů. */
const xy = ([la, lo]) => [(lo - MID[1]) * SHRINK * KM, (MID[0] - la) * KM], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const away = d => d < .995 ? `${Math.max(10, Math.round(d * 100) * 10)}\u00a0m` : `${d.toLocaleString('cs-CZ', { maximumFractionDigits: 1 })}\u00a0km`;
const walk = d => { const n = Math.max(1, Math.round(d * 1000 / 80)); return `${n}\u00a0${n === 1 ? 'minutu' : n < 5 ? 'minuty' : 'minut'}`; };
const verdict = d => d < .15 ? `Přesně tam! Jen ${away(d)} vedle.` : d < .4 ? `Trefa, jen ${away(d)} vedle.` : d < 1 ? `Kousek vedle, ${away(d)}. Pěšky asi ${walk(d)}.` : d < 2.5 ? `Vedle o ${away(d)}. Na to už je lepší tramvaj.` : `Vedle o ${away(d)}. To jsi málem v jiném městě.`;
const total = d => `V průměru ${away(d)} vedle. ${d < .3 ? 'Ty snad máš mapu místo hlavy.' : d < .8 ? 'Praha ti pomalu leze pod kůži.' : d < 2 ? 'Ještě pár lekcí a jsi místní.' : 'Nevadí, Praha taky nebyla postavená za den.'}`;
/* Tři místa: poprvé vždycky Vyšehrad, zbytek náhodně. Aspoň kilometr od sebe, ať se na mapě nepřekrývají. */
function deal(first, rnd = Math.random) {
  const L = Object.keys(PLACES).filter(k => k !== first), out = first ? [first] : []; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  for (const k of L) if (out.length < 3 && out.every(o => dist(xy(PLACES[o].at), xy(PLACES[k].at)) > 1.1)) out.push(k); return out;
}
/* Hladká čára přes body */
function smooth(P) { let d = `M${P[0].map(v => v.toFixed(3))}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(3))}`; } return d; }

/* ---------- Po Výplatě ---------- */
const MAX = 20000, czk = n => `${Math.round(n).toLocaleString('cs-CZ')}\u00a0Kč`;

NZ.promo = { APPS, PLACES, VLTAVA, xy, dist, away, walk, verdict, total, deal, smooth, czk, off: false };
if (typeof document === 'undefined') return;

const { $, $$, big, ios, mobile, reduced, toast } = NZ.ui, phone = mobile(), tap = phone ? 'Klepni' : 'Klikni', year = new Date().getMonth() < 2 ? 'loni' : 'letos';
/* Na iPhonu otevře odkaz rovnou App Store v zemi, kterou má člověk nastavenou. Jinde ukáže českou stránku. */
const link = k => ios ? `https://apps.apple.com/app/id${APPS[k].id}` : `https://apps.apple.com/cz/app/id${APPS[k].id}?l=cs`, attrs = ios ? '' : ' target="_blank"';
/* referrerpolicy: Apple se dozví jen adresu tohohle webu, takže v App Store Connect jde poznat, kolik lidí přišlo odsud */
const go = (k, cls, text) => `<a class="${cls}" href="${link(k)}"${attrs} rel="noopener" referrerpolicy="origin">${text}</a>`;

/* QR kód. Kreslí se tady, žádná cizí služba. Vodorovné proužky drží pohromadě, ať ho foťák přečte i z dálky. */
function qr(k) {
  const n = 29, b = [...APPS[k].qr].map(h => parseInt(h, 16).toString(2).padStart(4, '0')).join(''), on = (x, y) => x >= 0 && x < n && b[y * n + x] === '1' && !(y < 7 && (x < 7 || x > 21)) && !(y > 21 && x < 7); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y) && !on(x - 1, y)) { let w = 1; while (on(x + w, y)) w++; d += `M${x + .3} ${y}h${(w - .6).toFixed(1)}a.3.3 0 0 1 .3.3v.4a.3.3 0 0 1-.3.3h-${(w - .6).toFixed(1)}a.3.3 0 0 1-.3-.3v-.4a.3.3 0 0 1 .3-.3z`; }
  const eye = (x, y) => `<path fill-rule="evenodd" d="M${x + 1.5} ${y}h4a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500h-4a1.500 1.500 0 0 1-1.500-1.500v-4a1.500 1.500 0 0 1 1.500-1.500zm.1 1a.6.6 0 0 0-.6.6v3.800a.6.6 0 0 0 .6.6h3.800a.6.6 0 0 0 .6-.6v-3.800a.6.6 0 0 0-.6-.6z"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".5"/>`;
  return `<svg class="pr-qr" viewBox="-4 -4 37 37" role="img" aria-label="QR kód s odkazem do App Storu"><path d="${d}"/>${eye(0, 0)}${eye(22, 0)}${eye(0, 22)}</svg>`;
}
/* Lvíček Pepík, maskot aplikace Praha. Kresba je převedená z jejího kódu. */
const LION = (() => {
  const F = '#f2b84d', M = '#c47b27', L = '#fde0a3', I = '#2a2c35', R = '#c82538', el = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
  const tail = [-1, 1].map(s => `<path d="M${50 + s * 10} 90Q${50 + s * 26} 96 ${50 + s * 34} 86Q${50 + s * 42} 82 ${50 + s * 39} 71" fill="none" stroke="${F}" stroke-width="4.500" stroke-linecap="round"/>${el(50 + s * 39, 68, 4.5, 6, M)}`).join('');
  const mane = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * Math.PI - Math.PI / 2; return `<circle cx="${(50 + 24 * Math.cos(a)).toFixed(1)}" cy="${(44 + 24 * Math.sin(a)).toFixed(1)}" r="9" fill="${M}"/>`; }).join('') + `<circle cx="50" cy="44" r="26" fill="${M}"/>`;
  return `<svg class="lev" viewBox="2 0 96 100" aria-hidden="true">${tail}${el(50, 79, 18, 17, F)}${el(50, 82.5, 9, 10.5, L)}${el(43, 91.5, 6, 4.5, F)}${el(57, 91.5, 6, 4.5, F)}<g class="lev-h">${mane}<circle cx="50" cy="46" r="21" fill="${F}"/><path d="M38 22 36 8l8 7 6-11 6 11 8-7-2 14z" fill="#e9a820"/>${[[36, 8], [50, 4], [64, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${R}"/>`).join('')}
    <g class="lev-e">${[42, 58].map(x => el(x, 40.5, 3.2, 3.8, I) + el(x - .8, 39.1, 1.2, 1.2, '#fff')).join('')}</g><g class="lev-o" fill="none" stroke="${I}" stroke-width="2" stroke-linecap="round"><path d="M39 41q3-3 6 0M55 41q3-3 6 0"/></g>${el(50, 54, 9, 7, L)}<path d="M46.500 49.500h7q-.5 4-3.500 4t-3.500-4z" fill="${I}"/>
    <path class="p-h" d="M45 55.500q2 2 5 1q3 1 5-1" fill="none" stroke="${I}" stroke-width="1.800" stroke-linecap="round"/><g class="p-c">${el(37.5, 50, 3, 2, R + '40')}${el(62.5, 50, 3, 2, R + '40')}<path d="M46 55.800a4 4 0 0 0 8 0z" fill="${I}"/>${el(50, 58, 2.2, 1.3, R)}</g><path class="p-o" d="M46.500 57.500q3.500-2 7 0" fill="none" stroke="${I}" stroke-width="1.800" stroke-linecap="round"/></g></svg>`;
})();

const ART = {
  praha: { title: `Kde je <span data-q>Vyšehrad</span>?`, play: () => `<div class="mapa" tabindex="0" role="application" aria-label="Slepá mapa Prahy. Šipkami posuneš zaměřovač, Enterem místo označíš."><svg aria-hidden="true" preserveAspectRatio="none"><path class="r2" d="${smooth(VLTAVA.map(xy))}"/><path class="r1" d="${smooth(VLTAVA.map(xy))}"/><path class="kb" d="M${xy(KARLUV[0])}L${xy(KARLUV[1])}"/></svg><span class="km" aria-hidden="true">1 km</span><span class="sever" aria-hidden="true"><svg viewBox="0 0 20 24"><path d="M10 1l7 21-7-5-7 5z"/></svg>S</span></div>
      <div class="pr-say">${LION}<div class="bub"><p aria-live="polite"></p><button class="btn main tiny" data-next hidden></button></div></div>` },
  vyplata: { title: `Kolik ti ${year} zbylo?`, play: () => `<div class="rada"><div class="rada-n" aria-hidden="true"><span>Za rok</span><b class="num" data-year></b></div><canvas aria-hidden="true"></canvas><div class="rada-m" aria-hidden="true"><span>leden</span><span>prosinec</span></div></div>
      <div class="pr-set"><label for="pr-kc"><span>Měsíčně mi zůstane</span><b class="num" data-month></b></label><input type="range" id="pr-kc" min="0" max="${MAX}" step="500" value="5000"><p data-ask></p></div>` }
};
/* Jedna ukázka. where: uvod, vysledky, cekani */
function poster(k, where, solo) {
  const a = APPS[k], P = ART[k], can = ios || !phone, meta = can ? `Pro ${a.on}, ${a.price} jednou. Bez předplatného a reklam.` : `Zatím jen pro ${a.on}, ${a.price} jednou.`, H = solo ? 'h2' : 'h3';
  return `<article class="pr c-${k}${solo ? ' solo' : ''}" data-app="${k}"><div class="pr-in"><div class="pr-h"><${H} class="pr-t">${P.title}</${H}><p class="lead">${LEAD[k][where]}</p></div><div class="pr-p">${P.play()}</div>
    <div class="pr-a"><img src="${a.icon}" width="72" height="72" alt="" loading="lazy"><div class="pr-x"><h4>${a.name}</h4><p>${a.text}</p></div>${phone ? '' : qr(k)}<div class="pr-c">${go(k, 'btn main', can ? 'Stáhnout v App Storu' : 'Ukázat v App Storu')}<small>${meta}${phone ? '' : '<span> Do telefonu ji dostaneš přes kód.</span>'}</small></div></div></div></article>`;
}
const duo = () => `<section class="band pr-top"><div class="wrap"><h2>Máme appku i na další otázky</h2><p class="lead mute">Obě dělá Zítra Studio, stejně jako tuhle stránku.</p></div></section><section class="pr-duo" aria-label="Další appky od Zítra Studia">${poster('praha', 'uvod')}${poster('vyplata', 'uvod')}</section>`;
const solo = k => NZ.promo.off ? '' : `<section class="pr-solo c-${k}" aria-label="Další appka od Zítra Studia"><div class="wrap pr-bar"><span>Další appka od Zítra Studia</span><button class="link" data-hide>Skrýt</button></div>${poster(k, 'vysledky', true)}</section>`;
const box = k => `<section class="pr-box c-${k}" aria-label="Další appka od Zítra Studia">${poster(k, 'cekani', true)}</section>`;

/* ---------- slepá mapa ---------- */
function game(el) {
  const map = $('.mapa', el), svg = $('svg', map), say = $('.bub p', el), next = $('[data-next]', el), q = $('.pr-t', el), lev = $('.lev', el), eyes = $('.lev-e', el), km = $('.km', map); let V = null, L = deal('vysehrad'), i = 0, sum = 0, open = true, cross = null, aim = [.5, .5], timers = [];
  const later = (f, ms) => { const t = setTimeout(f, reduced() ? 0 : ms); timers.push(t); }, mood = m => { lev.dataset.mood = m; }, pct = p => [(p[0] - V.x) / V.w * 100, (p[1] - V.y) / V.h * 100];
  const put = e => { const [x, y] = pct(e._p); e.style.left = x + '%'; e.style.top = y + '%'; if (e._to) { const dx = (e._to[0] - e._p[0]) / V.s, dy = (e._to[1] - e._p[1]) / V.s; e.style.setProperty('--l', Math.hypot(dx, dy) + 'px'); e.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); } };
  /* Popisek vedle místa: u levého břehu vlevo, jinak vpravo. Kde se nevejde, jde na druhou stranu nebo pod něj. */
  const side = e => { const W = map.clientWidth, x = parseFloat(e.style.left) / 100 * W, w = $('b', e).offsetWidth + 28, fits = { right: x + w < W, left: x > w, under: true }; e.classList.remove('left', 'under'); e.classList.add((e._west ? ['left', 'under'] : ['right', 'left', 'under']).find(k => fits[k])); };
  const add = (cls, p, html = '', to) => { const e = document.createElement('span'); e.className = 'pin ' + cls; e._p = p; e._to = to; e.innerHTML = html; map.append(e); put(e); return e; };
  const size = () => { const W = map.clientWidth, H = map.clientHeight; if (!W || !H) return; const s = Math.max(NEED[0] / W, NEED[1] / H); V = { x: -W * s / 2, y: -H * s / 2, w: W * s, h: H * s, s }; svg.setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`); km.style.width = 1 / s + 'px'; $$('.pin', map).forEach(put); $$('.pin.it', map).forEach(side); };
  const look = (cx, cy) => { const b = lev.getBoundingClientRect(), dx = cx - (b.left + b.width / 2), dy = cy - (b.top + b.height * .42), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90) / d; eyes.style.transform = `translate(${(dx * k * 2.2).toFixed(2)}px,${(dy * k * 2).toFixed(2)}px)`; };
  const ask = () => { open = true; map.classList.remove('stop'); next.hidden = true; const p = PLACES[L[i]]; q.innerHTML = `Kde je <span data-q>${p.name}</span>?`; say.textContent = i ? `Dobře, a kde je ${p.name}? ${tap} do mapy.` : `Ahoj, já jsem Pepík. ${tap} do mapy tam, kde podle tebe Vyšehrad leží.`; mood('happy'); };
  const start = () => { $$('.pin:not(.stay)', map).forEach(e => e.remove()); L = deal(); i = 0; sum = 0; ask(); say.textContent = `Tak znovu. Kde je ${PLACES[L[0]].name}?`; };
  function guess(p) {
    if (!open || !V) return; open = false; el._used = true; map.classList.add('stop'); if (cross) { cross.remove(); cross = null; } const g = PLACES[L[i]], t = xy(g.at), d = dist(p, t), gx = Math.sign(t[0] - p[0]) * Math.min(1, Math.abs(t[0] - p[0]) * 2), gy = Math.sign(t[1] - p[1]) * Math.min(1, Math.abs(t[1] - p[1]) * 2); sum += d;
    add('me', p, big('f', 34, { gx, gy })); later(() => add('tok', p, '', t), 260);
    later(() => { const e = add('it', t, `${big('n', 34, { gx: -gx, gy: -gy })}<b>${g.name[0].toUpperCase() + g.name.slice(1)}</b>`); e._west = g.west; side(e); const r = map.getBoundingClientRect(), [x, y] = pct(t); look(r.left + r.width * x / 100, r.top + r.height * y / 100); if (d < .4 && !reduced()) { const f = add('boom', t, Array.from({ length: 12 }, (_, n) => `<i style="--r:${n * 30}deg;--c:var(--${'mnf'[n % 3]})"></i>`).join('')); later(() => f.remove(), 900); } mood(d < .4 ? 'cheer' : d < 1.4 ? 'happy' : 'oops'); say.textContent = `${verdict(d)} ${g.hint}`; next.textContent = i === 0 ? 'Další místo' : i === 1 ? 'Poslední místo' : 'Výsledek'; next.hidden = false; }, 620);
  }
  const step = () => {
    if (next.dataset.again) { delete next.dataset.again; el.classList.remove('won'); start(); return; }
    $$('.pin.me,.pin.tok', map).forEach(e => e.remove()); $$('.pin.it', map).forEach(e => e.classList.add('was')); if (++i < 3) { ask(); return; }
    const d = sum / 3; q.textContent = 'Chceš znát i zbytek?'; say.textContent = total(d); mood(d < .8 ? 'cheer' : 'happy'); next.textContent = 'Hrát znovu'; next.dataset.again = 1; el.classList.add('won');
  };
  const at = e => { const b = map.getBoundingClientRect(); return [V.x + (e.clientX - b.left) / b.width * V.w, V.y + (e.clientY - b.top) / b.height * V.h]; };
  const aimAt = () => { const p = [V.x + aim[0] * V.w, V.y + aim[1] * V.h]; if (!cross) cross = add('cross', p); cross._p = p; put(cross); };
  const key = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m && open) { e.preventDefault(); const k = e.shiftKey ? .1 : .03; aim = aim.map((v, n) => Math.max(.02, Math.min(.98, v + m[n] * k))); aimAt(); } else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); if (cross) guess(cross._p); else aimAt(); } };
  const click = e => { if (e.detail !== 0 || e.pointerType) guess(at(e)); }, move = e => look(e.clientX, e.clientY);
  map.addEventListener('click', click); map.addEventListener('keydown', key); map.addEventListener('blur', () => { if (cross) { cross.remove(); cross = null; } }); next.addEventListener('click', step); el.addEventListener('pointermove', move, { passive: true });
  const ro = new ResizeObserver(size); ro.observe(map); size(); if (!V) V = { x: -NEED[0] / 2, y: -NEED[1] / 2, w: NEED[0], h: NEED[1], s: .02 };
  add('stay kb-l', xy(KARLUV[1]), '<b>Karlův most</b>'); add('stay vl-l', xy([50.1155, 14.4585]), '<b>Vltava</b>'); ask();
  return () => { ro.disconnect(); timers.forEach(clearTimeout); };
}

/* ---------- rok v řadě ---------- */
function money(el) {
  const cv = $('canvas', el), r = $('input', el), oy = $('[data-year]', el), om = $('[data-month]', el), ask = $('[data-ask]', el), N = 12, Y = '#ffbe1f', C = { m: Y, n: Y, f: Y, fh: Y, em: '#0c1038', en: '#0c1038', ef: '#0c1038', pupil: '#0c1038' }; let v = +r.value, shown = v * N, used = false;
  const B = Array.from({ length: N }, (_, i) => ({ v: 0, h: 0, s: 0, gx: 0, gy: 0, blink: -999, next: 900 + i * 420 + Math.random() * 2600 })), calm = reduced(); let last = 0;
  const text = () => { om.textContent = czk(v); r.setAttribute('aria-valuetext', `${czk(v)} měsíčně, za rok ${czk(v * N)}`); r.style.setProperty('--v', v / MAX * 100 + '%'); ask.textContent = !used ? 'Posuň tečku a sleduj, jak rosteš.' : v ? 'A máš je opravdu?' : 'Opravdu nic? Možná se budeš divit.'; };
  const f = NZ.field.mount(cv, (c, W, H, S) => {
    const dt = Math.min(.04, last ? (S.t - last) / 1000 : .016); last = S.t; const w = W / N, R = Math.min(w * .43, 32), top = R + 6, t = Math.sqrt(v / MAX); let busy = false;
    for (let i = 0; i < N; i++) {
      const b = B[i], x = w * (i + .5), goal = R * .55 + (H - top - R * .55) * t * (i + 1) / N; b.v += (goal - b.v) * (calm ? 1 : Math.min(1, dt * (15 - i * .7))); if (calm) b.h = goal; else { b.s += ((b.v - b.h) * 210 - b.s * 15) * dt; b.h += b.s * dt; } if (Math.abs(goal - b.h) > .3 || Math.abs(b.s) > 2) busy = true;
      const y = H - b.h, auto = S.px === null, tx = auto ? W * .22 : S.px, ty = auto ? H * .1 : S.py, dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / (R * 3)) / d; b.gx += (dx * k - b.gx) * (calm ? 1 : .16); b.gy += (dy * k - b.gy) * (calm ? 1 : .16); if (Math.abs(dx * k - b.gx) + Math.abs(dy * k - b.gy) > .01) busy = true;
      if (!calm && S.t > b.next) { b.blink = S.t; b.next = S.t + 2600 + Math.random() * 6000; } const p = (S.t - b.blink) / 190, bl = p >= 0 && p < 1 ? Math.sin(p * Math.PI) : 0, lid = v ? Math.max(0, .5 - t * 2) : .95;
      c.fillStyle = Y; c.beginPath(); c.moveTo(x - R, H + 2); c.lineTo(x - R, y); c.arc(x, y, R, Math.PI, 0); c.lineTo(x + R, H + 2); c.fill(); NZ.field.draw(c, x, y, R, 'm', b.gx, b.gy, Math.max(lid, bl), C);
    }
    const yr = v * N; shown = calm || Math.abs(yr - shown) < 60 ? yr : shown + (yr - shown) * .22; const s = czk(Math.round(shown / 100) * 100); if (oy.textContent !== s) oy.textContent = s; return busy || shown !== yr || !calm;
  }, { global: true });
  const input = () => { v = +r.value; used = true; text(); f.kick(); }; r.addEventListener('input', input); text(); oy.textContent = czk(shown);
  return () => f.stop();
}

/* Oživí všechny ukázky uvnitř prvku. Vrací úklid. */
function mount(root) {
  const un = $$('.pr[data-app]', root).filter(e => !e._on).map(e => { e._on = true; return (e.dataset.app === 'praha' ? game : money)(e); }), hide = e => { const b = e.target.closest('[data-hide]'); if (!b) return; const s = b.closest('.pr-solo'); s.hidden = true; NZ.promo.off = true; NZ.store.set('promo', { off: Date.now() }); toast('U výsledků už ji neukážeme.', { label: 'Vrátit', run() { NZ.promo.off = false; NZ.store.set('promo', null); s.hidden = false; } }); };
  root.addEventListener('click', hide); return () => { un.forEach(f => f()); root.removeEventListener('click', hide); };
}
Object.assign(NZ.promo, { duo, solo, box, mount, go, async load() { try { const x = await NZ.store.get('promo'); NZ.promo.off = !!(x && x.off); } catch (e) { } } });
});
