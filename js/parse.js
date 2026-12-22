/* Rozpoznání seznamů: schránka z webového Instagramu, čistý text, CSV a oficiální export.
   Výsledkem je vždy pole řádků {u, n?, dot?, v?, d?, x?, ts?, amb?}
     u   uživatelské jméno          n   zobrazované jméno
     dot tečka za jménem = účet, který nesleduješ zpět (Instagram ji ukazuje v seznamu sledujících)
     v   ověřený účet               d   výchozí profilový obrázek
     x   obrázek se nenačetl        ts  kdy sledování začalo (jen z oficiálního exportu)
     amb nejasné, jestli jde o účet, nebo o zobrazované jméno */
NZ.def('parse', function (NZ) {
'use strict';
const { isUser, plain, isFirstName, similar } = NZ.names;

/* ---------- slovník rozhraní Instagramu ---------- */
const UI = new Set(`sledovat|sledovat zpet|sleduji|sleduju|odebrat|pozadovano|zazadano|zprava|poslat zpravu|overeno|zavrit|hledat|vyhledat|vybrat vse|zobrazit vse|zobrazit vsechny|dalsi|nacitani|nacita se
follow|follow back|following|remove|requested|message|verified|close|search|see all|loading|more|clear search
sledovat späť|sledovat spat|sledujem|odstranit|overene|vyziadane|sprava|hladat|zavriet
folgen|zuruckfolgen|gefolgt|abonniert|entfernen|angefragt|nachricht|verifiziert|suchen|schliessen
obserwuj|obserwujesz|obserwowanie|usun|wyslano prosbe|wiadomosc|zweryfikowany|szukaj|zamknij|obserwuj tez|obserwuj rowniez
seguir|siguiendo|eliminar|solicitado|mensaje|verificado|buscar|cerrar|seguir tambien|seguindo|remover|mensagem|pesquisar|fechar|seguir de volta
suivre|suivi(e)|abonne(e)|supprimer|demande envoyee|message prive|verifie|rechercher|fermer|suivre en retour
segui|segui gia|rimuovi|richiesta inviata|messaggio|verificato|cerca|chiudi|segui anche tu`.split(/[|\n]/).map(plain));
const TITLES = { followers: 'sledujici|sledovatelia|sledujuci|followers|abonnenten|follower|obserwujacy|seguidores|followers|abonnes|follower', following: 'sleduji|sledovani|sledovane|sledujem|following|abonniert|gefolgt|obserwowani|siguiendo|seguindo|abonnements|suivi(e)s|seguiti|profili seguiti' };
const TITLE = new Map(); for (const k in TITLES) for (const w of TITLES[k].split('|')) TITLE.set(w, k);
/* Za těmito nadpisy už nejsou lidé ze seznamu, ale návrhy. */
const SUGGEST = /^(navrh(y|ovan[eay]).*(pro (tebe|vas)|pre (teba|vas))?|navrhy|doporuc(ene|ujeme).*|objevujte dalsi lidi|objevuj dalsi lidi|suggest(ed|ions)( for you)?|discover (more )?people|vorschlage.*|propozycje.*|sugerencias.*|sugestoes.*|suggestions.*|suggeriti.*|consigliati.*)$/;
const SEP = /^[·•∙⋅‧・]$/;   // obyčejná tečka sem nepatří, lidé ji mívají jako zobrazované jméno
const ALT = /(profil|avatar|photo|foto|fotka|zdjecie|obraz)/;
const RESERVED = new Set('explore,reels,reel,p,tv,stories,direct,accounts,about,legal,privacy,terms,developer,directory,web,api,challenge,emails,session,graphql,your_activity,notifications,s,help,press,jobs,blog,create,download,locations,language,lite,threads,settings,search,invites,ar,_u,n,share,popular,topics,hashtag'.split(','));

const strip = s => s.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\u00a0\u2007\u202f]/g, ' ').trim();

/* Uživatelské jméno z odkazu na profil */
function userFromHref(h) {
  if (!h) return null; let p = h.trim();
  const m = p.match(/^(?:https?:)?\/\/(?:[\w-]+\.)?instagram\.com\/(.*)$/i); if (m) p = '/' + m[1]; else if (/^[a-z]+:/i.test(p) || p.startsWith('//')) return null;
  if (!p.startsWith('/')) return null;
  const seg = p.split(/[?#]/)[0].split('/').filter(Boolean); let u = seg[0] === '_u' ? seg[1] : seg[0];
  if (!u || (seg.length > (seg[0] === '_u' ? 2 : 1))) return null;
  u = decodeURIComponent(u).toLowerCase(); return isUser(u) && !RESERVED.has(u) ? u : null;
}
function number(s) {
  const t = plain(s).replace(/\s+/g, ' '), m = t.match(/(\d[\d .,]*)\s*(tis|k|mil|m)?/); if (!m) return null;
  let v = m[1].trim(); if (m[2]) { v = parseFloat(v.replace(/ /g, '').replace(',', '.')) * (/^(tis|k)$/.test(m[2]) ? 1e3 : 1e6); return { v: Math.round(v), rough: true }; }
  v = parseInt(v.replace(/[ .,]/g, ''), 10); return isFinite(v) ? { v } : null;
}
/* „818 sledujících“, „Sleduje 687 uživatelů“… z hlavičky profilu, když ji člověk zkopíruje s sebou */
function countLine(s) {
  const t = plain(s); if (!/\d/.test(t) || t.length > 60) return null;
  const c = number(s); if (!c || c.rough) return null;
  if (/(sledujici|sledovatel|follower|abonnent|obserwujac|seguidor|abonne)/.test(t)) return { followers: c.v };
  if (/(sleduj|sledovan|following|gefolgt|abonniert|obserwowan|obserwuje|siguiendo|seguindo|seguiti|suivi)/.test(t)) return { following: c.v };
  return null;
}
const isUI = s => UI.has(plain(s));

/* ---------- text ---------- */
/* Popisek fotky („Profilový obrázek jan.novak“) obsahuje uživatelské jméno, takže řádek pod ním je účet. */
function altUser(s) {
  const t = plain(s); if (!ALT.test(t) || !/\s/.test(t)) return null;
  const w = s.split(/\s+/).map(x => x.replace(/['’]s$/, '').replace(/[,:]$/, '')); for (const x of [w[w.length - 1], w[0]]) if (isUser(x) && !ALT.test(x)) return x;
  return null;
}
/* known: jména, která už odjinud známe (druhý seznam, minulé měření) */
function parseText(text, opts = {}) {
  const known = opts.known || new Set(), counts = {}, out = { rows: [], counts, list: null, ambiguous: 0, noise: 0, cut: false, owner: null };
  const lines = String(text || '').split(/\r\n|\r|\n|\u2028|\u2029/).map(strip);
  const tok = []; let gap = 0, alt = null;
  for (let i = 0; i < lines.length; i++) {
    let s = lines[i]; if (!s) { gap++; continue; }
    const p = plain(s);
    if (SUGGEST.test(p) && tok.length > 3) { out.cut = true; break; }
    const cl = countLine(s); if (cl) { Object.assign(counts, cl); if (tok.length && tok.length < 5 && tok[0].can && !out.owner) out.owner = tok[0].s; if (out.owner) tok.length = 0; gap++; continue; }
    if (SEP.test(s)) { if (tok.length && tok[tok.length - 1].dot !== true) tok[tok.length - 1].dot = true; continue; }
    if (TITLE.has(p) && tok.length < 3 && !out.list) { out.list = TITLE.get(p); continue; }
    if (isUI(s)) { if (/^(sledovat|follow|folgen|obserwuj|seguir|suivre|segui)$/.test(p) && tok.length) tok[tok.length - 1].dot = true; if (/^(overeno|verified|overene|verifiziert|zweryfikowany|verificado|verifie|verificato)$/.test(p) && tok.length) tok[tok.length - 1].v = true; continue; }
    const au = altUser(s); if (au) { alt = au; gap++; continue; }
    const url = s.match(/instagram\.com\/[^\s"'<>]+/i); if (url) { const u = userFromHref('https://' + url[0]); if (u) { tok.push({ s: u, can: true, sure: true, gap }); gap = 0; alt = null; } continue; }
    const at = s.match(/^@([A-Za-z0-9_.]{1,30})$/); if (at && isUser(at[1].toLowerCase())) { tok.push({ s: at[1].toLowerCase(), can: true, sure: true, gap }); gap = 0; alt = null; continue; }
    // „jméno · Zobrazované jméno“ nebo „jméno ·“ na jednom řádku
    const one = s.match(/^([a-z0-9_.…]{2,31})\s+[·•]\s*(.*)$/); if (one && isUser(one[1])) { tok.push({ s: one[1], can: true, sure: true, dot: true, gap }); gap = 0; if (one[2] && !isUI(one[2])) tok.push({ s: one[2], can: false, gap: 0 }); alt = null; continue; }
    s = s.replace(/\.\.\.$/, '…'); const t = { s, can: isUser(s), gap };
    if (alt) { if (s === alt) { t.sure = true; t.x = true; } alt = null; }
    tok.push(t); gap = 0;
  }
  if (!tok.length) return out;
  const cand = tok.filter(t => t.can).length;
  // čistý seznam jmen: téměř nic jiného v něm není
  const other = tok.length - cand;
  if (other <= tok.length * .03 && !tok.some(t => t.dot || t.x)) { for (const t of tok) if (t.can) out.rows.push({ u: t.s }); else out.noise++; out.plain = true; return finish(out); }
  // CSV nebo tabulka: jméno v prvním platném sloupci
  if (cand < tok.length * .2) { const cells = lines.map(l => l.split(/[;\t,]/).map(x => strip(x.replace(/^"|"$/g, '')))).filter(c => c.length > 1); if (cells.length > lines.length * .6) { for (const c of cells) { const u = c.map(x => x.replace(/^@/, '').toLowerCase()).find(x => isUser(x) && !/^\d+$/.test(x) && !/^(username|user|jmeno|name)$/.test(x)); if (u) out.rows.push({ u }); else out.noise++; } out.plain = true; return finish(out); } }
  label(tok, known);
  let row = null;
  for (const t of tok) {
    if (t.k === 'U') { row = { u: t.s }; if (t.dot) row.dot = true; if (t.v) row.v = true; if (t.x) row.x = true; if (t.amb) row.amb = t.amb; out.rows.push(row); }
    else if (t.k === 'D' && row && !row.n) { row.n = t.s; if (t.dot) row.dot = true; if (t.v) row.v = true; if (t.amb) { row.namb = t.amb; } }
    else out.noise++;
  }
  return finish(out);
}
/* Rozdělí řádky na účty (U) a zobrazovaná jména (D). Každý účet má nejvýš jedno zobrazované jméno hned pod sebou.
   Spočítáme pravděpodobnost obou možností dopředným a zpětným průchodem a nejisté řádky označíme. */
function label(tok, known) {
  const n = tok.length, L = Math.log, NOD = L(.08), HAS = L(.92);
  // mezery mezi řádky: prohlížeče někdy oddělují účty prázdným řádkem, naučíme se to z jistých míst
  let inside = 1, insideGap = .5, between = 1, betweenGap = .5;
  for (let i = 1; i < n; i++) { const a = tok[i - 1], b = tok[i]; if (a.can && !b.can) { inside++; if (b.gap) insideGap++; } if (!a.can && b.can) { between++; if (b.gap) betweenGap++; } }
  const pin = insideGap / inside, pbt = betweenGap / between, g = (p, gap) => L(gap ? Math.max(.01, p) : Math.max(.01, 1 - p));
  const emit = tok.map((t, i) => {
    if (t.sure) return [0, -40]; if (!t.can) return [-40, 0]; if (t.dot) return [0, -8];
    const prev = tok[i - 1]; let u = 0, d = 0; const s = t.s.replace('…', '');
    if (/[_\d.]/.test(s)) u += L(.62), d += L(.08); else u += L(.38), d += L(.92);
    if (known.has(t.s)) u += L(.7), d += L(.012); else if (known.size > 30) u += L(.3), d += L(.98);
    if (isFirstName(s)) u += L(.01), d += L(.3); else u += L(.99), d += L(.7);
    if (s.length > 16) u += L(.1), d += L(.02); else if (s.length < 5) u += L(.03), d += L(.2);
    if (prev && prev.can) { const a = prev.s.replace(/[^a-z]/g, ''), b = s.replace(/[^a-z]/g, ''), near = b.length > 2 && a.length > 2 && (a.includes(b) || b.includes(a) || a.slice(0, 4) === b.slice(0, 4) || similar(a, b) > .6); if (near) u += L(.02), d += L(.5); else u += L(.98), d += L(.5); }
    d += L(.16);       // kolik zobrazovaných jmen vypadá jako uživatelské jméno
    return [u, d];
  });
  /* stavy: 0 = účet, 1 = zobrazované jméno (jen po účtu), 2 = šum (nezařaditelný text) */
  const T = (a, b, gap) => b === 0 ? (a === 0 ? NOD : 0) + g(pbt, gap) : b === 1 ? (a === 0 ? HAS + g(pin, gap) : -99) : -7;
  const E = (i, b) => b === 0 ? emit[i][0] : b === 1 ? emit[i][1] : (tok[i].can ? -9 : -1);
  const lse = (...v) => { const m = Math.max(...v); return m === -Infinity ? m : m + L(v.reduce((s, x) => s + Math.exp(x - m), 0)); };
  const F = [], B = [];
  for (let i = 0; i < n; i++) F.push([0, 1, 2].map(b => E(i, b) + (i ? lse(...[0, 1, 2].map(a => F[i - 1][a] + T(a, b, tok[i].gap))) : b === 0 ? 0 : b === 1 ? -99 : -3)));
  for (let i = n - 1; i >= 0; i--) B[i] = i === n - 1 ? [NOD * .3, 0, 0] : [0, 1, 2].map(a => lse(...[0, 1, 2].map(b => T(a, b, tok[i + 1].gap) + E(i + 1, b) + B[i + 1][b])));
  // nejlepší posloupnost
  const V = [], bk = [];
  for (let i = 0; i < n; i++) { V.push([]); bk.push([]); for (const b of [0, 1, 2]) { let m = -Infinity, w = 0; if (!i) m = b === 0 ? 0 : b === 1 ? -99 : -3; else for (const a of [0, 1, 2]) { const v = V[i - 1][a] + T(a, b, tok[i].gap); if (v > m) { m = v; w = a; } } V[i][b] = m + E(i, b); bk[i][b] = w; } }
  let s = [0, 1, 2].reduce((a, b) => V[n - 1][b] + B[n - 1][b] > V[n - 1][a] + B[n - 1][a] ? b : a, 0);
  for (let i = n - 1; i >= 0; i--) {
    const t = tok[i]; t.k = 'UDX'[s]; const z = lse(...[0, 1, 2].map(b => F[i][b] + B[i][b])), pu = Math.exp(F[i][0] + B[i][0] - z);
    if (t.can && !t.sure && (s === 0 ? pu < .9 : pu > .1)) t.amb = Math.round(pu * 100) / 100;
    s = bk[i][s];
  }
}
function finish(out) {
  const seen = new Map(), rows = []; out.dups = 0;
  for (const r of out.rows) { const o = seen.get(r.u); if (o) { out.dups++; merge(o, r); continue; } seen.set(r.u, r); rows.push(r); }
  out.rows = rows; out.ambiguous = rows.filter(r => r.amb || r.namb).length;
  const dots = rows.filter(r => r.dot).length; if (dots) { for (const r of rows) if (r.dot === undefined) r.dot = false; if (dots > 2 && !out.list) out.list = 'followers'; }
  return out;
}
function merge(o, r) { if (!o.n && r.n) { o.n = r.n; if (r.namb) o.namb = r.namb; } for (const k of ['dot', 'v', 'd', 'x', 'ts']) if (r[k] !== undefined && (o[k] === undefined || r[k] === true)) o[k] = r[k]; if (!r.amb) delete o.amb; return o; }

/* ---------- HTML ze schránky ---------- */
/* Zkopírovaný seznam obsahuje odkazy na profily, takže jména známe jistě. */
function parseHTML(html, opts = {}) {
  const doc = typeof html === 'string' ? new DOMParser().parseFromString(html, 'text/html') : html, out = { rows: [], counts: {}, list: null, noise: 0, cut: false, owner: null, html: true };
  // vlastní jméno a počty z hlavičky profilu
  for (const a of doc.querySelectorAll('a[href]')) {
    const m = a.getAttribute('href').match(/(?:instagram\.com)?\/([\w.]+)\/(followers|following)\/?(?:[?#].*)?$/i); if (!m || RESERVED.has(m[1])) continue;
    out.owner = m[1].toLowerCase(); const t = a.querySelector('[title]'), c = number((t && t.getAttribute('title')) || a.textContent); if (c && !c.rough) out.counts[m[2].toLowerCase()] = c.v;
  }
  const w = doc.createTreeWalker(doc.body || doc, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let row = null, node, pendingImg = null;
  const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  while ((node = w.nextNode())) {
    if (node.nodeType === 1) {
      if (skip.has(node.tagName)) continue;
      if (node.tagName === 'A') {
        const u = userFromHref(node.getAttribute('href')); if (u && u !== out.owner) { const txt = strip(node.textContent), img = node.querySelector('img'); if (!txt || img || txt.toLowerCase().includes(u)) { if (!row || row.u !== u) { row = { u, _n: 0 }; out.rows.push(row); } } }
      } else if (node.tagName === 'IMG') {
        const src = node.getAttribute('src') || '', alt = altUser(node.getAttribute('alt') || ''); const d = /44884218_345707102882519|anonymousUser|default_profile/i.test(src);
        if (row && (!alt || alt === row.u)) { if (d) row.d = true; } else pendingImg = { alt, d };
      } else if (row && (node.getAttribute('aria-label') || node.getAttribute('title')) && /^(overen|verified|verifi|zweryf)/.test(plain(node.getAttribute('aria-label') || node.getAttribute('title')))) row.v = true;
      continue;
    }
    if (node.parentNode && skip.has(node.parentNode.tagName)) continue;
    const s = strip(node.nodeValue || ''); if (!s) continue; const p = plain(s);
    if (SUGGEST.test(p) && out.rows.length > 2) { out.cut = true; break; }
    const cl = countLine(s); if (cl && !row) { Object.assign(out.counts, cl); continue; }
    if (!row) { if (TITLE.has(p) && !out.list) out.list = TITLE.get(p); continue; }
    if (pendingImg && pendingImg.alt === row.u && pendingImg.d) row.d = true; pendingImg = null;
    if (s.toLowerCase() === row.u) continue; if (SEP.test(s)) { row.dot = true; continue; }
    if (isUI(s)) { if (/^(sledovat|follow|folgen|obserwuj|seguir|suivre|segui)$/.test(p)) row.dot = true; if (/^(overeno|verified|overene)$/.test(p)) row.v = true; continue; }
    if (altUser(s)) { row.x = true; continue; }
    const q = s.replace(/^[·•]\s*/, ''); if (q !== s) row.dot = true; if (q && row._n < 1 && !isUI(q)) { row.n = q.slice(0, 80); row._n++; }
  }
  for (const r of out.rows) delete r._n;
  return finish(out);
}
/* Schránka: přednost má HTML, protože v odkazech jsou jména s jistotou. Text doplní popisky nenačtených fotek. */
function parseClipboard({ html, text }, opts = {}) {
  const t = text ? parseText(text, opts) : null; if (html && /instagram\.com|href="\/[\w.]+\/?"/i.test(html)) {
    const h = parseHTML(html, opts); if (h.rows.length && h.rows.length >= (t ? t.rows.length * .6 : 1)) {
      if (t) { const m = new Map(t.rows.map(r => [r.u, r])); for (const r of h.rows) { const o = m.get(r.u); if (o) { if (o.x) r.x = true; if (o.dot && !r.dot) r.dot = true; } } h.counts = { ...t.counts, ...h.counts }; if (!h.list) h.list = t.list; finish(h); }
      return h;
    }
  }
  return t || finish({ rows: [], counts: {}, list: null, noise: 0, owner: null });
}
/* Přidání další části: zachová pořadí a doplní chybějící údaje. */
function addPart(rows, more) { const m = new Map(rows.map(r => [r.u, r])); let added = 0; for (const r of more) { const o = m.get(r.u); if (o) merge(o, r); else { const c = { ...r }; m.set(r.u, c); rows.push(c); added++; } } if (rows.some(r => r.dot)) for (const r of rows) if (r.dot === undefined) r.dot = false; return added; }

/* ---------- oficiální export ---------- */
const FILES = [
  ['followers', /(^|\/)followers(_\d+)?\.(json|html)$/i], ['following', /(^|\/)following(_\d+)?\.(json|html)$/i], ['pending', /(^|\/)pending_follow_requests\.(json|html)$/i],
  ['unfollowed', /(^|\/)recently_unfollowed_(profiles|accounts)\.(json|html)$/i], ['close', /(^|\/)close_friends\.(json|html)$/i]
];
const exportKind = path => { for (const [k, r] of FILES) if (r.test(path)) return k; return null; };
function exportRows(data) {
  const rows = [], push = (u, ts, n) => { u = String(u || '').trim().replace(/^@/, '').toLowerCase(); if (isUser(u) && !RESERVED.has(u)) { const r = { u }; if (ts > 1e8) r.ts = Math.round(ts > 1e11 ? ts / 1000 : ts); if (n) r.n = n; rows.push(r); } };
  const walk = x => {
    if (Array.isArray(x)) { for (const y of x) walk(y); return; } if (!x || typeof x !== 'object') return;
    if (Array.isArray(x.string_list_data)) { const list = x.string_list_data.length ? x.string_list_data : [{}]; for (const s of list) push(s.value || (isUser(String(x.title || '').toLowerCase()) ? x.title : '') || userFromHref(s.href), s.timestamp); return; }
    if (Array.isArray(x.label_values)) { let u = null, n = null; for (const l of x.label_values) { const h = userFromHref(l.href || l.value), k = plain(l.label || ''); if (h && /instagram\.com/.test(String(l.href || l.value))) u = u || h; else if (/user|uziv/.test(k) && isUser(String(l.value || '').toLowerCase())) u = l.value; else if (/^(name|jmeno)$/.test(k)) n = l.value; } push(u, x.timestamp, n); return; }
    for (const k in x) walk(x[k]);
  };
  walk(data); return rows;
}
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, led: 1, uno: 2, bre: 3, dub: 4, kve: 5, cer: 6, crv: 7, srp: 8, zar: 9, rij: 10, lis: 11, pro: 12 };
function exportDate(s) {
  const t = plain(s); if (!/\d{4}/.test(t)) return undefined; const mo = t.includes('cervenc') ? 7 : MONTHS[(t.match(/[a-z]{3}/) || [])[0]], y = +(t.match(/\b(20\d\d)\b/) || [])[1], d = +(t.replace(/\b20\d\d\b/, '').match(/\b(\d{1,2})\b/) || [])[1], h = t.match(/(\d{1,2}):(\d\d)(?::\d\d)?\s*(am|pm|odp|dop)?/);
  if (!mo || !y || !d) return undefined; let H = h ? +h[1] : 12; if (h && /pm|odp/.test(h[3] || '') && H < 12) H += 12; if (h && /am|dop/.test(h[3] || '') && H === 12) H = 0; return Math.round(new Date(y, mo - 1, d, H, h ? +h[2] : 0) / 1000);
}
function exportHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), rows = [];
  for (const a of doc.querySelectorAll('a[href*="instagram.com"]')) { const u = userFromHref(a.getAttribute('href')); if (!u) continue; let e = a.parentElement, ts; for (let i = 0; i < 3 && e && ts === undefined; i++, e = e.parentElement) { if (e.querySelectorAll('a[href*="instagram.com"]').length > 1) break; ts = exportDate(e.textContent.replace(a.textContent, ' ')); } const r = { u }; if (ts) r.ts = ts; rows.push(r); }
  return rows;
}
/* files: [{name, text()}] nebo soubory z výběru. Umí ZIP, jednotlivé JSON a HTML, naši zálohu i textový seznam. */
async function parseFiles(files) {
  const lists = {}, res = { lists, kind: 'export', other: [], owner: null }, add = (k, rows) => { lists[k] = lists[k] || []; addPart(lists[k], rows); };
  for (const f of files) {
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) {
      const z = await NZ.zip.open(f), hits = z.entries.filter(e => exportKind(e.name)); const o = f.name.match(/instagram-([\w.]+?)-\d{4}-\d\d-\d\d/i); if (o && isUser(o[1].toLowerCase())) res.owner = o[1].toLowerCase();
      if (!hits.length) res.other.push({ name: f.name, zip: true, entries: z.entries.length });
      for (const e of hits) { const t = await z.text(e); add(exportKind(e.name), /\.json$/i.test(e.name) ? exportRows(JSON.parse(t)) : exportHTML(t)); }
      continue;
    }
    const t = await f.text(), s = t.trimStart();
    if (s.startsWith('{') || s.startsWith('[')) {
      let j; try { j = JSON.parse(t); } catch (e) { res.other.push({ name: f.name, bad: true }); continue; }
      if (j && j.app === 'nesleduje-zpet') { res.kind = 'backup'; res.backup = j; continue; }
      const k = exportKind(f.name) || (j.relationships_following ? 'following' : Array.isArray(j) ? 'followers' : null), rows = exportRows(j);
      if (k && rows.length) add(k, rows); else res.other.push({ name: f.name }); continue;
    }
    if (/^<|<html|<a /i.test(s.slice(0, 400))) { const k = exportKind(f.name); if (k) add(k, exportHTML(t)); else { const h = parseHTML(t); if (h.rows.length) res.other.push({ name: f.name, rows: h.rows, list: h.list }); else res.other.push({ name: f.name }); } continue; }
    const p = parseText(t); if (p.rows.length) res.other.push({ name: f.name, rows: p.rows, list: p.list || (/sledujici|follower/i.test(plain(f.name)) ? 'followers' : /sleduji|following/i.test(plain(f.name)) ? 'following' : null) }); else res.other.push({ name: f.name });
  }
  return res;
}
NZ.parse = { text: parseText, html: parseHTML, clipboard: parseClipboard, addPart, files: parseFiles, exportRows, exportHTML, exportDate, userFromHref, countLine, exportKind };
});
