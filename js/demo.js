/* Ukázková data. Všechna jména jsou vymyšlená: křestní jméno a zvíře, případně smyšlený podnik. */
NZ.def('demo', function (NZ) {
'use strict';
const FIRST = 'tereza:Tereza,terka:Terka,terezka:Terezka,jakub:Jakub,kuba:Kuba,eliska:Eliška,adam:Adam,klara:Klára,vojta:Vojta,anicka:Anička,matej:Matěj,natalie:Natálie,honza:Honza,jan:Jan,lucka:Lucka,lucie:Lucie,ondra:Ondra,veru:Veru,verca:Verča,marek:Marek,kaja:Kája,tomas:Tomáš,misa:Míša,filip:Filip,bara:Bára,petr:Petr,domca:Domča,simon:Šimon,julie:Julie,david:David,nela:Nela,stepan:Štěpán,majda:Majda,radek:Radek,kristyna:Kristýna,martin:Martin'.split(',').map(x => x.split(':'));
const ZOO = 'jezek:Ježek,vydra:Vydra,sova:Sova,bobr:Bobr,tukan:Tukan,plch:Plch,rys:Rys,losos:Losos,kapr:Kapr,krtek:Krtek,datel:Datel,zubr:Zubr,lama:Lama,tucnak:Tučňák,jelen:Jelen,cvrcek:Cvrček,kolibrik:Kolibřík,mravenec:Mravenec,sysel:Sysel,pelikan:Pelikán,klokan:Klokan,rejsek:Rejsek,lenochod:Lenochod,vlastovka:Vlaštovka,okoun:Okoun,jezevec:Jezevec'.split(',').map(x => x.split(':'));
const BRAND = 'kavarna.u.sovy:Kavárna U Sovy,radio_mlha:Rádio Mlha,fk_dolni_lhotka:FK Dolní Lhotka,knedlik.magazin:Knedlík magazín,vlaky.a.dalky:Vlaky a dálky,pekarna_kvasek:Pekárna Kvásek,ctvrtecni.kvizy:Čtvrteční kvízy,hory_doly_boty:Hory doly boty,zprava.dne.lhota:Zpráva dne Lhota,festival_podzemi:Festival Podzemí,polevka.denne:Polévka denně,kolo_a_klid:Kolo a klid,modra.obyvacka:Modrá obývačka,kapela_stodola:Kapela Stodola,recepty.od.babi:Recepty od babi,astro_lhota:Astro Lhota,bezecky.krouzek:Běžecký kroužek,deskovky_u_krbu:Deskovky u krbu,mestske.lampy:Městské lampy,tetovani_jehla:Tetování Jehla,letni_kino_zed:Letní kino Zeď,vinyl.sklep:Vinyl sklep,sauna.pod.lesem:Sauna pod lesem,cestovka_pesky:Cestovka Pěšky,obchod_s_nitemi:Obchod s nitěmi,plakaty.praha.nic:Plakáty,mlha_records:Mlha Records,hokej_rybnik:Hokej na rybníku,ranni.zavod:Ranní závod,keramika_hlina:Keramika Hlína'.split(',').map(x => x.split(':'));
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const D = s => Math.round(new Date(s).getTime() / 1000);
/* dates: dny měření, poslední je „dnes“ */
function make(now = new Date()) {
  const r = rng(20261221), pick = a => a[Math.floor(r() * a.length)], end = Math.round(now.getTime() / 1000), day = 86400, used = new Set(), people = [];
  const skew = () => { let t = end - Math.pow(r(), 1.35) * 7.2 * 365 * day; const d = new Date(t * 1000); const h = [8, 12, 16, 18, 19, 20, 20, 21, 21, 21, 22, 22, 23][Math.floor(r() * 13)]; d.setHours(h, Math.floor(r() * 60), Math.floor(r() * 60)); return Math.min(end - 3600, Math.round(d / 1000)); };
  const uniq = f => { let u; do u = f(); while (used.has(u)); used.add(u); return u; };
  for (let i = 0; i < 520; i++) {
    let F, Z; const u = uniq(() => { F = pick(FIRST); Z = pick(ZOO); const k = r(), n = Math.floor(r() * 90) + 7; return k < .24 ? `${F[0]}.${Z[0]}` : k < .46 ? `${F[0]}_${Z[0]}` : k < .6 ? `${Z[0]}_${F[0]}` : k < .72 ? `${F[0]}${Z[0]}${n}` : k < .84 ? `_${F[0]}.${Z[0]}_` : k < .93 ? `${F[0]}.${Z[0]}${n}` : `${Z[0]}.${F[0]}__`; });
    const g = r() < .56 ? 'm' : r() < .27 ? 'n' : 'f', t = skew(), p = { u, n: r() < .07 ? undefined : r() < .7 ? `${F[1]} ${Z[1]}` : r() < .5 ? F[1] : F[1].toLowerCase(), g, d: r() < .035, r: r() < .06, k: r(), q: r() };
    const lag = () => Math.round(Math.pow(r(), 5) * 320 * day + 60 + r() * 5400);
    if (g === 'm') { if (r() < .54) { p.tb = t; p.ta = Math.min(end - 900, t + lag()); } else { p.ta = t; p.tb = Math.min(end - 900, t + lag()); } } else if (g === 'n') p.tb = t; else p.ta = t;
    // část lidí během posledních měsíců odešla nebo se vrátila
    if (p.ta && r() < .055) p.x = end - Math.floor(r() * 150) * day; if (p.x && r() < .22) p.back = Math.min(end - 2 * day, p.x + (20 + Math.floor(r() * 40)) * day); if (p.tb && r() < .03) p.y = end - Math.floor(r() * 140) * day;
    people.push(p);
  }
  BRAND.forEach(([u, n], i) => people.push({ u, n, g: i % 9 === 4 ? 'm' : 'n', tb: skew(), ta: i % 9 === 4 ? skew() : undefined, v: i % 3 !== 2, r: r() < .3, posts: r() < .62 ? 1 + Math.floor(Math.pow(r(), 3) * 24) : 0, k: r(), q: r() }));
  const list = [154, 119, 84, 49, 21, 0].map((ago, i, all) => {
    const at = end - ago * day, A = [], B = [];
    for (const p of people) {
      const inA = p.ta && p.ta <= at && !(p.x && at >= p.x && !(p.back && at >= p.back)), inB = p.tb && p.tb <= at && !(p.y && at >= p.y);
      if (inA) A.push({ u: p.u, n: p.n, ts: p.back && at >= p.back ? p.back : p.ta, d: p.d || undefined, r: p.r || undefined, dot: !inB, k: (inB ? .14 : 0) + p.k * .86 });
      if (inB) B.push({ u: p.u, n: p.n, ts: p.tb, v: p.v || undefined, d: p.d || undefined, r: p.r || undefined, p: p.posts || undefined, k: p.q });
    }
    const srt = L => L.sort((x, y) => y.k - x.k).map(({ k, ...o }) => o); const a = srt(A), b = srt(B);
    return { id: 'demo' + i, pid: 'demo', at: new Date(at * 1000).toISOString(), a, b, exp: { a: a.length + (i % 2 ? 3 : 4), b: b.length + (i === 5 ? 1 : 0) }, src: { a: 'demo', b: 'demo' }, q: {}, extra: i === all.length - 1 ? { pending: [{ u: 'sova_na_dovolene', ts: end - 320 * day }, { u: 'tajny.tukan', ts: end - 95 * day }] } : {} };
  });
  return list;
}
NZ.demo = { make, profile: { id: 'demo', name: 'ukazkovy.ucet', demo: true } };
});
