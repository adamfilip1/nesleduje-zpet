# Nesleduje zpět

Webová aplikace od Zítra Studia. Porovná sledující a sledované na Instagramu, ukáže, kdo nesleduje zpět, jak se to mění v čase, a vyrobí z toho karty do Stories. Bez přihlášení, bez serveru, bez sestavování. Všechno počítá prohlížeč.

## Spuštění

Otevři `index.html`. Nic se neinstaluje.

## Nasazení na web

GitHub Pages: **Settings → Pages → Deploy from a branch**, větev `main`, složka `/ (root)`. Každý push do `main` pak web aktualizuje. Funguje i jakýkoli jiný statický hosting, sestavování není potřeba. Soubor `_headers` použije jen Cloudflare Pages a Netlify.

Náhled odkazu (Messenger, Facebook, WhatsApp) míří na `https://nesledujezpet.cz/icons/og.png`. Když bude mít web jinou adresu, změň ji v `index.html` u `og:image`.

Měření se lidem ukládají v prohlížeči k adrese webu. Po přestěhování na jinou doménu je na nové adrese neuvidí, dostanou je tam jen zálohou. Adresu je proto lepší vybrat dřív, než se web začne šířit.

Složka neobsahuje žádná skutečná data. Ukázka používá vymyšlená jména z `js/demo.js`. Zálohy (`nesleduje-zpet-zaloha-….json`) sem nikdy nedávej, jsou v nich jména a fotky skutečných lidí.

## Jak to funguje

| Soubor | Co dělá |
| --- | --- |
| `js/parse.js`, `js/zip.js`, `js/names.js` | Čte zkopírovaný text a HTML ze schránky, čisté seznamy, CSV, oficiální export (ZIP, JSON, HTML). Rozlišuje uživatelská a zobrazovaná jména. |
| `js/reader*.js` | Čte nahrávky obrazovky. Vlastní rozbor MP4, dekódování přes WebCodecs ve workeru, rozpoznání písma podle předloh. Předlohy iPhonu jsou v `reader-glyphs.js`, pro Android si je `reader-fonts.js` vykreslí ze systémového písma telefonu nebo z přibaleného Robota. Když WebCodecs chybí, přehraje video a čte z něj. |
| `js/model.js` | Párování, skupiny, kvalita dat, historie, zajímavosti, české tvary. Bez DOM, jde testovat v Node. |
| `js/store.js` | IndexedDB, případně jen paměť, když ji prohlížeč nedovolí. |
| `js/cards.js`, `js/field.js`, `js/charts.js` | Karty a animovaný příběh na plátně, tečky s očima, grafy. |
| `js/promo.js` | Naše další appky: slepá mapa Prahy a rok v řadě, obojí jde rovnou hrát. |
| `js/view-*.js`, `js/app.js`, `js/ui.js` | Obrazovky a přepínání mezi nimi. |
| `sw.js`, `manifest.webmanifest`, `_headers` | Provoz bez internetu, přidání na plochu, hlavičky pro Cloudflare Pages a Netlify. |

Soubory se načítají obyčejnými značkami `<script>` v pořadí z `index.html`. Nový soubor je potřeba přidat tam a do seznamu v `sw.js`.

Barvy skupin jsou všude stejné: modrá sledujete se navzájem, červená nesleduje tě zpět, žlutá nesleduješ ty. Přihlašovací údaje ani cizí skripty do aplikace nepatří. Pravidla v `index.html` prohlížeči zakazují spojení s kýmkoli kromě počítadla návštěv.

## Návštěvnost

`js/count.js` počítá návštěvy a kroky přes GoatCounter. Odejít můžou jen názvy z tabulky `EVENTS` na začátku toho souboru. Jména, seznamy, názvy souborů ani čísla z výsledků tam nikdy nepatří.

| Název | Co znamená |
|---|---|
| `/` | Návštěva webu |
| `/moje-navsteva` | Návštěva z prohlížeče, který si majitel označil |
| `krok-1-zacit` | Otevřel vkládání seznamů |
| `krok-2-kopirovani`, `krok-2-nahravka`, `krok-2-export` | Vybral způsob, nebo ho rovnou použil |
| `krok-3-prvni-seznam`, `krok-4-druhy-seznam` | Má vložený první a druhý seznam |
| `krok-5-vysledek` | Došel k výsledku |
| `krok-6-karta` | Uložil nebo sdílel kartu či video (ukázka se nepočítá) |
| `nahravka-cte-se` | Vložil nahrávku a appka ji začala číst |
| `hotovo-…` | Kterým způsobem to dokončil |
| `chyba-…` | Co se nepovedlo |
| `ukazka`, `appstore-…` | Zkusil ukázku, klikl na některou z našich appek |

Přehledy se otevírají filtrem v adrese: `?filter=krok` je průchod, `?filter=nahravka` všechno kolem nahrávek, `?filter=chyba` chyby, `?filter=Návštěva webu` jen cizí návštěvy. Bez filtru se kroky míchají i do přehledu zemí a zařízení.

Adresa s `#ja` označí prohlížeč jako majitelův a jeho kroky se nepočítají, `#cizi` značku zruší. Odkaz pro jednotlivá videa: `https://nesledujezpet.cz/?utm_campaign=nazev-videa`.

## Další appky

Ukázky aplikací z App Storu jsou na úvodní stránce, na konci Přehledu a Statistik a při čtení nahrávky, které trvá déle než pár vteřin. U výsledků je jde skrýt.

- **Cena, texty a odkazy** jsou nahoře v `js/promo.js` v `APPS`. Když v App Storu změníš cenu, změň ji i tady.
- **Ikony** jsou v `icons/app-*.webp`, 192 × 192 bodů.
- **QR kód** na počítači je v poli `qr`: adresa `https://apps.apple.com/app/id…`, verze 3, oprava M, řádky za sebou zapsané šestnáctkově.
- Odkaz prozradí Applu jen to, že člověk přišel z tohohle webu. Proto jde v App Store Connect vidět, kolik lidí přivedl. Uvnitř appky se nic neměří.
- Souřadnice míst a řeky i lvíček jsou z aplikace Praha: Nauč se město.

## Na co si dát pozor

- Instagram občas změní vzhled seznamu. Nahrávky pak může být potřeba doladit v `js/reader-core.js`. Kopírování je odolnější, opírá se o odkazy na profily.
- Tečka za jménem v seznamu Sledující znamená účet, který nesleduješ. Dává ji tam sám Instagram a appka ji používá jako nezávislou kontrolu párování.
- Počet na profilu bývá vyšší než počet lidí v seznamu. Rozdíl se ukazuje v sekci Data a u hlavního výsledku. Stoprocentní přesnost nikde neslibujeme.
- Nahrávky z Androidu jsou vyzkoušené jen na uměle vyrobených videích, ne na skutečném telefonu. Neznámé písmo čtečka radši odmítne, než aby četla s chybami.
- Čtečka bere asi osm snímků za sekundu. Když někdo projede seznam tak rychle, že se řádky nepotkají, přečte nahrávku sama znovu snímek po snímku.

## Testy

`node --test tests/app.test.cjs`

Písma Gabarito, Figtree a výřez Robota jsou pod licencí SIL OFL, viz `fonts/LICENCE.txt`.
