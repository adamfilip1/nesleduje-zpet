/* Uživatelská jména a křestní jména. */
NZ.def('names', function (NZ) {
'use strict';
const VALID = /^[a-z0-9_][a-z0-9_.]{0,29}…?$/;
/* Platné uživatelské jméno Instagramu, případně zkrácené výpustkou. */
const isUser = s => VALID.test(s) && !s.includes('..') && !s.endsWith('.');
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss');

/* Česká a slovenská křestní jména s běžnými podobami. Základní tvar : varianty bez diakritiky */
const RAW = `Adam:adam,adamek,ada|Adéla:adela,adelka,adel,adelaa,adelaaa|Alena:alena,alca,alenka|Aleš:ales|Alexandr:alexandr,alex,sasa|Alexandra:alexandra|Alžběta:alzbeta,bety,betka,alzbetka|Amálie:amalie,amalka,maly|Andrea:andrea,andrejka,ada|Andrej:andrej|Aneta:aneta,anet,anetka,anett|Anežka:anezka,anezkaa|Anna:anna,anicka,anca,ani,anna,annie,anicka|Antonín:antonin,tonda,toni,tonik|Barbora:barbora,bara,barca,barunka,barush,barus,barca|Blanka:blanka|Bohumil:bohumil,bohous|Dalibor:dalibor|Daniel:daniel,dan,danek,danny,dany|Daniela:daniela,danca,danielka,danka|David:david,davidek,dejv,dave|Denis:denis|Denisa:denisa,deniska,denca,denis|Dominik:dominik,dominicek,domca|Dominika:dominika,domca,dominicka|Dušan:dusan|Eliška:eliska,eli,elis,eliskaa,elinka|Ema:ema,emma,emicka|Erik:erik|Eva:eva,evca,evicka,evka|Filip:filip,fila,filipek,fifa|František:frantisek,franta,fanda|Gabriela:gabriela,gabca,gabi,gabina|Hana:hana,hanka,hanicka,hani|Helena:helena,helca,helenka|Honza:|Ivan:ivan|Ivana:ivana,iva,ivanka,ivca|Iveta:iveta,ivet|Jakub:jakub,kuba,kubik,kubis,jakubek,jake|Jan:jan,honza,honzik,jenda,johny|Jana:jana,janca,janicka,janinka|Jaromír:jaromir,jara|Jaroslav:jaroslav,jarda|Jindřich:jindrich,jindra|Jiří:jiri,jirka,jiricek,jura|Jitka:jitka,jituska|Johana:johana,johanka|Josef:josef,pepa,pepik,joska|Julie:julie,julca,julinka,julie|Kamila:kamila,kamca,kamilka|Karel:karel,kaja,karlik|Karolína:karolina,kaja,karca,karolinka,kajka,karol|Kateřina:katerina,katka,kaca,kacka,kacenka,katy,kate,kata|Klára:klara,klarka,klari,klarinka|Kristián:kristian|Kristýna:kristyna,kristynka,tyna,tynka,kika,kikina,kris,krista|Kryštof:krystof,krysa|Ladislav:ladislav,lada|Laura:laura,laurinka|Lenka:lenka,lenca,leni|Leona:leona|Libor:libor|Linda:linda,lindus|Lucie:lucie,lucka,luci,lucinka,lucy|Lukáš:lukas,luky,lukasek,luke|Magdaléna:magdalena,magda,majda,madla|Marcela:marcela|Marek:marek,mara,marecek|Marie:marie,maruska,majka,maja|Marian:marian|Markéta:marketa,maky,market,marketka,makyna|Martin:martin,marty,martinek,mates|Martina:martina,marta,martinka,marti|Matěj:matej,mates,matejka,maty|Matyáš:matyas,maty,matyasek|Michael:michael|Michaela:michaela,misa,miska,michalka,misule|Michal:michal,misa,majkl,michalek|Milan:milan|Miloslav:miloslav|Miroslav:miroslav,mirek,mira|Miroslava:miroslava,mirka|Monika:monika,monca,moni,monicka|Natálie:natalie,naty,natalka,nata,natali|Nela:nela,nelinka,nelca|Nikola:nikola,nikolka,niky,nikca,nikol,niki|Oldřich:oldrich,olda|Oliver:oliver|Ondřej:ondrej,ondra,ondrasek|Oskar:oskar|Patricie:patricie,patri|Patrik:patrik,paty|Pavel:pavel,paja,pavlik|Pavla:pavla,pavlina,pavlinka|Petr:petr,peta,petas,petricek|Petra:petra,peta,petruska,petule|Radek:radek,radecek|Radim:radim|Radka:radka|Renata:renata,rena|René:rene|Richard:richard,risa,ricky|Robert:robert,robin,rob,bob|Roman:roman|Romana:romana|Rostislav:rostislav,rosta|Sabina:sabina,sabca,sabinka|Samuel:samuel,sam,samik|Sára:sara,sarka,sarinka,sarule|Šárka:sarka|Sebastian:sebastian,sebik|Silvie:silvie,silva|Simona:simona,sima,simonka|Šimon:simon,simi|Sofie:sofie,sofi,sofinka,zofie|Soňa:sona|Stanislav:stanislav,standa,stana|Štěpán:stepan,stepus|Tadeáš:tadeas,ted|Tereza:tereza,terka,terezka,terinka,terez,teri,teruska|Tomáš:tomas,tom,tomik,tomasek,tomi|Václav:vaclav,vasek,vena,vasik|Vanda:vanda|Vanesa:vanesa,vanessa|Vendula:vendula,vendy,vendulka|Veronika:veronika,verca,verunka,nika,vercaa,veru|Viktor:viktor,vikky|Viktorie:viktorie,viki,viktorka|Vít:vit,vitek|Vladimír:vladimir,vlada|Vladislav:vladislav|Vojtěch:vojtech,vojta,vojtisek|Zbyněk:zbynek|Zdeněk:zdenek,zdena|Zuzana:zuzana,zuzka,zuzanka,zuzu,zuza|Žaneta:zaneta`;
const MAP = new Map(), LONG = [];
for (const part of RAW.split('|')) { const [base, v] = part.split(':'); for (const x of v.split(',')) if (x && !MAP.has(x)) { MAP.set(x, base); if (x.length >= 5) LONG.push(x); } }
LONG.sort((a, b) => b.length - a.length);

/* Křestní jméno účtu: nejdřív ze zobrazovaného jména, pak z uživatelského. */
function firstName(u, n) {
  if (n) for (const w of plain(n).split(/[^a-z]+/)) if (w.length > 2 && MAP.has(w)) return MAP.get(w);
  const bits = u.replace('…', '').split(/[^a-z]+/).filter(Boolean);
  for (const w of bits) if (w.length > 2 && MAP.has(w)) return MAP.get(w);
  for (const w of bits) for (const x of LONG) if (w.startsWith(x)) return MAP.get(x);
  return null;
}
const isFirstName = s => MAP.has(plain(s));

/* Podobnost dvou řetězců 0–1 (Levenshtein) */
function similar(a, b) {
  if (a === b) return 1; const n = a.length, m = b.length; if (!n || !m) return 0; let p = Array.from({ length: m + 1 }, (_, i) => i);
  for (let i = 1; i <= n; i++) { const q = [i]; for (let j = 1; j <= m; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; }
  return 1 - p[m] / Math.max(n, m);
}
/* Zkrácené jméno „abc…“ může být totéž co „abcdef“. */
const compat = (a, b) => a === b || (a.endsWith('…') && b.startsWith(a.slice(0, -1))) || (b.endsWith('…') && a.startsWith(b.slice(0, -1)));

NZ.names = { isUser, plain, firstName, isFirstName, similar, compat };
});
