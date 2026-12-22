/* Drobnosti rozhraní: vypisování textu, ikony, dialog, uložení souboru, sdílení. */
NZ.def('ui', function (NZ, root) {
'use strict';
if (typeof document === 'undefined') return;
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
/* Jména z Instagramu jsou cizí text. Do HTML smějí jen přes esc(). */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

const P = {
  home: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z', people: 'M9 11a3.7 3.7 0 1 0 0-7.4A3.7 3.7 0 0 0 9 11zM2.5 20c.4-3.6 3-5.6 6.5-5.6s6.100 2 6.500 5.600M16 4.200a3.500 3.500 0 0 1 0 6.600M18.200 14.900c1.900.8 3 2.500 3.300 5.100',
  trend: 'M3 17.500 9 11l4 4 8-9M15.500 6H21v5.500', bars: 'M5 20v-7M12 20V4M19 20v-11', share: 'M12 15V3.500M7.500 8 12 3.500 16.500 8M5 12v7.500h14V12', plus: 'M12 5v14M5 12h14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800v4.400M9 14.800v4.400',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 20.500 20.500', star: 'm12 3.600 2.600 5.300 5.900.8-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800L3.500 9.700l5.900-.8z', off: 'M4 4l16 16M9.900 5.700A10 10 0 0 1 12 5.500c5 0 8.300 4 9.500 6.500a14 14 0 0 1-2.800 3.700M6.200 7.700A14 14 0 0 0 2.500 12c1.200 2.500 4.500 6.500 9.500 6.500 1.500 0 2.800-.4 4-.9',
  close: 'M6 6l12 12M18 6 6 18', next: 'm9.500 5.500 6.500 6.500-6.500 6.500', prev: 'M14.500 5.500 8 12l6.500 6.500', down: 'm5.500 9.500 6.500 6.500 6.500-6.500', save: 'M12 4v11.500M7.500 11l4.500 4.500 4.500-4.500M5 20h14', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', open: 'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5', cal: 'M4 6h16v14H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3', check: 'm5 12.500 4.700 4.700L19 7.500', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.500M12 7.500v.2', play: 'M8 5.500v13l10.500-6.500z', lock: 'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11', video: 'M3.500 6.500h12v11h-12zM15.500 11l5-3v8l-5-3', zip: 'M6 3.500h9l4 4v13H6zM11 3.500v2M11 8v2M11 12.500v3', film: 'M4 5h16v14H4zM8.500 5v14M15.500 5v14', verified: ''
};
const ic = (k, c = '') => k === 'verified' ? `<svg class="ic ver ${c}" viewBox="0 0 24 24" role="img" aria-label="Ověřený účet"><path fill="currentColor" d="m12 1.500 2.900 2.300 3.700-.3 1 3.600 3.200 1.900-1.400 3.500 1.400 3.500-3.200 1.900-1 3.600-3.700-.3-2.900 2.300-2.900-2.300-3.700.3-1-3.600-3.200-1.900 1.400-3.500-1.400-3.500 3.200-1.900 1-3.600 3.700.3z"/><path d="m7.800 12.200 2.900 2.800 5.600-5.700" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>` : `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]}"/></svg>`;

/* Tečka s očima. gaze: kam se dívá, -1 až 1. Barva říká skupinu, pohled říká, jestli tě sleduje. */
function dot(g, size = 22, gx = 0, gy = 0) {
  const x = 12 + gx * 3.6, y = 11 + gy * 3.4, lid = g === 'n' ? 1 : 0;
  return `<svg class="dot g-${g}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="var(--${g})"/>${lid ? `<path d="M${x - 5.9} ${y}a2.700 3.300 0 0 0 5.200 0zM${x + .7} ${y}a2.700 3.300 0 0 0 5.200 0z" fill="var(--eye-${g})"/>` : `<ellipse cx="${x - 3.300}" cy="${y}" rx="2.300" ry="3.200" fill="var(--eye-${g})"/><ellipse cx="${x + 3.300}" cy="${y}" rx="2.300" ry="3.200" fill="var(--eye-${g})"/>`}</svg>`;
}
const logo = () => `<svg class="mark" viewBox="0 0 46 26" aria-hidden="true"><circle cx="13" cy="13" r="13" fill="var(--m)"/><ellipse cx="13.500" cy="11.500" rx="2.500" ry="3.600" fill="var(--eye-m)"/><ellipse cx="20.200" cy="11.500" rx="2.100" ry="3.600" fill="var(--eye-m)"/><circle cx="35.500" cy="15.500" r="10.500" fill="var(--n)"/><path d="M35.600 13.600a2.200 2.900 0 0 0 4.200 0zM40.700 13.600a1.800 2.900 0 0 0 3.400 0z" fill="var(--eye-n)"/></svg>`;

/* Velká postavička do prázdných ploch. eyes: open, shut, side; zip: pusa na zip */
function big(g, size, o = {}) {
  const w = g === 'w', x = 50 + (o.gx || 0) * 13, y = 43 + (o.gy || 0) * 8, ink = '#0c1038', e = [-1, 1].map(s => { const c = x + s * 14.5; if (o.eyes === 'shut') return `<path d="M${c - 8.5} ${y - 1}q8.500 9 17 0" fill="none" stroke="${w ? ink : '#fff'}" stroke-width="4" stroke-linecap="round"/>`; if (w) return `<ellipse cx="${c}" cy="${y}" rx="6.800" ry="10.500" fill="${ink}"/><circle cx="${c + (o.gx || 0) * 2.5}" cy="${y - 4.500 + (o.gy || 0) * 2}" r="2.400" fill="#fff"/>`; return `<ellipse cx="${c}" cy="${y}" rx="10.500" ry="13.500" fill="#fff"/><circle cx="${c + (o.gx || 0) * 4.5}" cy="${y + (o.gy || 0) * 5}" r="6" fill="${ink}"/>`; }).join('');
  return `<svg class="big" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="${w ? '#fff' : `var(--${g === 'f' ? 'f-hi' : g})`}"/>${e}${o.zip ? `<path d="M34 72h32M39 68v8M46 68v8M53 68v8M60 68v8" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>` : ''}</svg>`;
}
const G = { m: 'Sledujete se navzájem', n: 'Nesledují tě zpět', f: 'Nesleduješ je zpět' }, G1 = { m: 'Sledujete se navzájem', n: 'Nesleduje tě zpět', f: 'Nesleduješ zpět' };

/* ---------- toast, tip, dialog ---------- */
let tt = 0; function toast(msg, act) { const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button data-toast>${esc(act.label)}</button>` : ''}`; t.classList.add('on'); if (act) $('[data-toast]', t).onclick = () => { t.classList.remove('on'); act.run(); }; clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), act ? 7000 : 3200); }
function tip(html, x, y) { const t = $('#tip'); if (!html) { t.hidden = true; return; } t.innerHTML = html; t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; t.style.top = (y - h - 14 < 6 ? y + 18 : y - h - 14) + 'px'; }
let onClose = null;
function dialog(html, o = {}) { const d = $('#dlg'); tip(); d.onclick = null; d.className = o.cls || ''; d.innerHTML = `<div class="dlg-in">${html}</div>`; onClose = o.close || null; if (!d.open) d.showModal(); const h = $('#dlg-t', d); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } d.scrollTop = 0; return d; }
function closeDialog() { const d = $('#dlg'); if (d.open) d.close(); }
/* Náhrada za confirm(), který v některých prostředích nefunguje */
function ask(title, text, yes, danger) { return new Promise(r => { let ok = false; const d = dialog(`<h2 id="dlg-t">${esc(title)}</h2><p>${esc(text)}</p><div class="row end"><button class="btn" data-x>Zrušit</button><button class="btn ${danger ? 'danger' : 'main'}" data-ok>${esc(yes)}</button></div>`, { cls: 'small', close: () => r(ok) }); $('[data-ok]', d).onclick = () => { ok = true; closeDialog(); }; }); }
document.addEventListener('DOMContentLoaded', () => {
  const d = $('#dlg'); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) closeDialog(); });
  d.addEventListener('close', () => { const f = onClose; onClose = null; d.innerHTML = ''; if (f) f(); });
});

/* ---------- soubory ---------- */
/* Uvnitř Claude běží stránka v rámečku, kde se stahuje přes jeho funkci. Na vlastním webu stačí obyčejný odkaz. */
const claudeDl = root.claude && root.claude.use ? root.claude.use('downloads').catch(() => null) : null;
const framed = () => { try { return root.self !== root.top; } catch (e) { return true; } };
async function save(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
  if (root.claude && root.claude.use) { const d = await Promise.race([claudeDl, new Promise(r => setTimeout(() => r(null), 1500))]); if (d) { try { await d.save({ filename: name, data: blob }); return true; } catch (e) { if (!/image/.test(blob.type)) toast('Uložení se nepovedlo. Zkus to znovu.'); else showImage(blob); return false; } } if (/image/.test(blob.type)) { showImage(blob); return false; } }
  const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return true;
}
function showImage(blob) { const u = URL.createObjectURL(blob); dialog(`<h2 id="dlg-t">Ulož si obrázek</h2><p>Podrž na něm prst a vyber „Přidat do Fotek“, na počítači klikni pravým tlačítkem.</p><img class="bigimg" src="${u}" alt="Karta s výsledkem"><div class="row end"><button class="btn" data-x>Zavřít</button></div>`, { close: () => URL.revokeObjectURL(u) }); }
const canShare = f => { try { return !framed() && !!navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { return false; } };
async function shareFile(blob, name, text) { const f = new File([blob], name, { type: blob.type }); if (canShare(f)) { try { await navigator.share({ files: [f], text }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } return save(name, blob); }
async function copy(text, msg = 'Zkopírováno') { try { await navigator.clipboard.writeText(text); toast(msg); } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; (document.querySelector('dialog[open]') || document.body).append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { } t.remove(); toast(ok ? msg : 'Kopírování prohlížeč nepovolil.'); } }

/* ---------- obrázky z nahrávek ---------- */
const urls = new Map();
function sheetUrl(mid, side, n) { const k = `${mid}/${side}/${n}`; if (!urls.has(k)) urls.set(k, NZ.store.getImg(k).then(b => b ? URL.createObjectURL(b) : null).catch(() => null)); return urls.get(k); }
function forgetImages(mid) { for (const k of [...urls.keys()]) if (!mid || k.startsWith(mid + '/')) { urls.get(k).then(u => u && URL.revokeObjectURL(u)); urls.delete(k); } }
/* Avatar: výřez z nahrávky, jinak tečka skupiny s prvním písmenem */
function avatar(m, p, size) {
  const s = p.b && p.b.c !== undefined && m.img && m.img.b ? 'b' : p.a && p.a.c !== undefined && m.img && m.img.a ? 'a' : null, l = (p.u.replace(/[^a-z0-9]/g, '')[0] || '•');
  return `<span class="av g-${p.g}${p.r ? ' ring' : ''}" style="--s:${size}px"${s ? ` data-img="${m.id}|${s}|${p[s].c}"` : ''}><i>${esc(l)}</i></span>`;
}
async function hydrate(box, M) {
  for (const el of $$('[data-img]', box)) { const [mid, side, c] = el.dataset.img.split('|'); el.removeAttribute('data-img'); const m = M && M.id === mid ? M : null, g = m && m.img && m.img[side]; if (!g) continue; const n = Math.floor(c / g.per), r = c % g.per;
    sheetUrl(mid, side, n).then(u => { if (!u || !el.isConnected) return; const row = el.classList.contains('clip'); if (row) { el.style.aspectRatio = `${g.w}/${g.h}`; el.style.backgroundSize = '100% auto'; el.style.backgroundPosition = `0 ${(r / (g.per - 1)) * 100}%`; } else { const k = parseFloat(el.style.getPropertyValue('--s')) / g.ad; el.style.backgroundSize = `${g.w * k}px auto`; el.style.backgroundPosition = `${-g.ax * k}px ${-(r * g.h + g.ay) * k}px`; } el.style.backgroundImage = `url(${u})`; el.classList.add('has'); }); }
}
/* Jednopísmenné předložky a spojky nesmí zůstat na konci řádku. Hlídáme to v celé stránce najednou. */
const ONE = /(^|[\s(„])([ksvzouaiKSVZOUAI]) (?=\S)/g, fixText = t => { const v = t.nodeValue; if (v && v.length > 2 && v.includes(' ')) { const w = v.replace(ONE, '$1$2\u00a0').replace(ONE, '$1$2\u00a0'); if (w !== v) t.nodeValue = w; } };
const glue = n => { if (n.nodeType === 3) { fixText(n); return; } if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|SELECT)$/.test(n.tagName)) return; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!/^(OPTION|STYLE|SCRIPT|TEXTAREA)$/.test(w.currentNode.parentNode.tagName)) fixText(w.currentNode); };
new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) glue(n); }).observe(document.documentElement, { childList: true, subtree: true });

const date = (d, o) => new Date(d).toLocaleDateString('cs-CZ', o || { day: 'numeric', month: 'numeric', year: 'numeric' });
const dateLong = d => date(d, { day: 'numeric', month: 'long', year: 'numeric' });
const isoDay = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

NZ.ui = { $, $$, esc, ic, dot, big, logo, G, G1, toast, tip, dialog, closeDialog, ask, save, shareFile, canShare, copy, avatar, hydrate, sheetUrl, forgetImages, date, dateLong, isoDay, reduced, mobile, mac, ios, safari, css, framed };
});
