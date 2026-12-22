/* Úvodní stránka */
NZ.def('view-home', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, ic, big, mobile } = NZ.ui;
NZ.views = NZ.views || {};
const WAYS = [
  ['paste', 'copy', 'Zkopírovat na počítači', 'Na instagram.com otevřeš seznam, označíš ho a vložíš sem. Nejrychlejší cesta, zabere pár minut.'],
  ['video', 'video', 'Nahrát obrazovku telefonu', 'Seznamem projedeš prstem a appka jména z nahrávky přečte. Přidá i fotky, odznaky a nové příspěvky.'],
  ['export', 'zip', 'Použít export z Instagramu', 'Instagram ti pošle soubor, obvykle za pár minut až hodin. Jako jediný ví, kdy kdo začal sledovat.']
];
NZ.views.home = {
  html(S) {
    const has = S.list.length && !S.demo;
    return `<section class="hero"><div class="hero-t"><h1>Kdo tě nesleduje zpět?</h1><p class="lead">Vlož svoje seznamy z Instagramu a hned to víš. Bez přihlášení a bez hesla. Všechno spočítá tvoje zařízení a seznamy nikam neposílá.</p>
      <div class="row"><button class="btn main big" data-go="${has ? 'prehled' : 'pridat'}">${has ? 'Otevřít moje výsledky' : 'Začít'}</button><button class="btn big" data-act="demo">Zkusit na ukázce</button></div>
      <p class="small mute">Modré a žluté tečky tě sledují. Červené ne.</p></div><div class="hero-f"><canvas id="hero" aria-hidden="true"></canvas></div></section>
    <section class="band"><div class="wrap"><h2>Vyber si, jak seznamy dostaneš dovnitř</h2><div class="ways">${(mobile() ? [WAYS[1], WAYS[2], WAYS[0]] : WAYS).map(([k, i, t, p]) => `<button class="way" data-way="${k}">${ic(i)}<h3>${t}</h3><p class="mute">${p}</p><span class="go">${ic('next')}</span></button>`).join('')}</div></div></section>
    <section class="band y"><div class="wrap two"><div><h2>Tvoje data zůstanou u tebe</h2><div class="duo">${big('m', 168, { eyes: 'shut' })}${big('n', 104, { eyes: 'shut' })}</div></div><ul class="plain"><li><b>Žádné přihlašování</b>Appka se k Instagramu nepřipojuje. Heslo nechce a účet ti tím nikdo nezablokuje.</li><li><b>Seznamy se neodesílají</b>Seznamy i nahrávky čte jen tvůj prohlížeč. Až se stránka načte, klidně vypni internet, všechno pojede dál.</li><li><b>Smazat jde všechno</b>Výsledky jsou uložené jen v tomhle prohlížeči. Zmizí jedním tlačítkem.</li></ul></div></section>
    <section class="band" style="padding-inline:0"><div class="wrap"><h2>Výsledek si dáš do Stories</h2><p class="lead mute" style="margin-top:12px">Karty ukazují jen čísla. Konkrétní jména na ně nepíšeme.</p></div><div class="reel" id="reel" tabindex="0" aria-label="Ukázkové karty"></div><p class="wrap small mute">Na kartách jsou vymyšlená čísla z ukázky.</p></section>
    <section class="band b"><div class="wrap two"><div><h2>Tohle ti žádná appka neřekne</h2><div class="duo">${big('f', 168, { gx: .8, gy: -.6, zip: true })}</div></div><div><ul class="plain"><li><b>Kdo ti chodí na profil</b></li><li><b>Kdo tě nejčastěji vyhledává</b></li><li><b>Kdo tě sleduje tajně</b></li><li><b>Proč tě někdo přestal sledovat</b></li></ul><p style="margin-top:20px">Instagram tyhle údaje neposkytuje. Kdo je slibuje, vymýšlí si je, nebo mu jde o tvoje heslo.</p></div></div></section>
    <section class="band"><div class="wrap two"><h2>Na co se lidé ptají</h2><div>
      <details class="q"><summary>Proč nesedí počet s číslem na profilu?</summary><p>Instagram do počtu zahrnuje i účty, které v seznamu neukáže. Často jde o deaktivované profily, úplnou jistotu ale nemáme. Appka ti rozdíl vždycky ukáže a řekne, kolika výsledků se může týkat.</p></details>
      <details class="q"><summary>Jak zjistím, kdo mě přestal sledovat?</summary><p>Přidej další měření třeba za týden. Appka obě porovná a ukáže, kdo přibyl a kdo zmizel. Zpětně to bez staršího seznamu nejde.</p></details>
      <details class="q"><summary>Funguje to i v mobilu?</summary><p>Ano. V telefonu nahraješ obrazovku a nahrávku vybereš přímo tady. Kopírování celého seznamu jde jen na počítači.</p></details>
      <details class="q"><summary>Odebere appka někoho za mě?</summary><p>Ne. Otevře ti profil v Instagramu a rozhodnutí nechá na tobě.</p></details>
      <details class="q"><summary>Kolik to stojí?</summary><p>Nic. Nepotřebujeme servery na zpracování, protože všechno počítá tvoje zařízení. Cizí reklamy tu nejsou, jen dvě naše vlastní appky. Kolik lidí přijde a kam dojdou, počítáme bez cookies a bez jmen.</p></details>
    </div></div></section>${NZ.promo.duo()}`;
  },
  mount(S, box) {
    const f = NZ.field.hero($('#hero', box), { look: (W, H) => innerWidth > 820 ? [-W * .35, H * .42] : [W * .3, -H * .4] });
    let stop = () => { }; const promo = NZ.promo.mount(box);
    if (NZ.cards) stop = NZ.cards.reel($('#reel', box));
    return () => { f.stop(); stop(); promo(); };
  }
};
NZ.WAYS = WAYS;
});
