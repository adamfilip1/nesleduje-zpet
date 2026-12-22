/* Sdílení: výběr karty, uložení obrázku, přehrání a uložení Wrapped */
NZ.def('view-share', function (NZ) {
'use strict';
if (typeof document === 'undefined') return;
const { $, $$, esc, ic, toast, shareFile, canShare, save, dialog, closeDialog, reduced, isoDay, mobile } = NZ.ui, C = NZ.cards, { facts } = NZ.model;
const O = { id: 'nback', size: 'story', handle: false, fact: null }; const SZ = { story: 'Stories', square: 'Čtverec', post: 'Příspěvek' };
const D = S => C.data(S.R, S.H, { handle: O.handle ? S.profile().name : '', fact: O.fact ? facts(S.R, S.H).find(f => f.id === O.fact && !f.private) : null });
/* Pro počítadlo: kartu má venku. Ukázka se nepočítá. */
const out = (S, ok) => { if (ok && !S.demo) NZ.count.event('krok-6-karta'); return ok; };
const file = S => `nesleduje-zpet-${O.id === 'fact' ? O.fact : O.id}-${isoDay(S.R.m.at)}`;

NZ.views.share = {
  html(S) {
    const a = S.arg || {}; if (a.fact) { O.fact = a.fact; O.id = 'fact'; } else if (a.card) { O.id = a.card; } else if (!a.keep) O.fact = O.id === 'fact' ? O.fact : null; const d = D(S), L = C.list(d); if (!L.includes(O.id)) O.id = L[0]; const name = S.profile().name, F = facts(S.R, S.H).filter(f => !f.private);
    return `<div class="wrap share">${NZ.picker(S)}<h1>Karty do Stories</h1><div class="sh"><div class="sh-c"><canvas id="sh-cv" role="img"></canvas></div>
      <div class="sh-o"><div class="seg" role="group" aria-label="Formát">${Object.entries(SZ).map(([k, t]) => `<button data-size="${k}" aria-pressed="${k === O.size}">${t}</button>`).join('')}</div>
      <div class="thumbs" role="group" aria-label="Karta">${L.map(k => `<button data-card="${k}" aria-pressed="${k === O.id}"><canvas width="162" height="288" data-t="${k}" aria-hidden="true"></canvas><span>${C.CARDS[k].name}</span></button>`).join('')}</div>
      <label class="sel">Udělat kartu ze zajímavosti<select id="sh-f"><option value="">Vyber zajímavost</option>${F.map(f => `<option value="${f.id}"${f.id === O.fact ? ' selected' : ''}>${esc(f.title)}</option>`).join('')}</select></label>
      ${name ? `<label class="chkb"><input type="checkbox" id="sh-h"${O.handle ? ' checked' : ''}><span>Přidat na kartu @${esc(name)}</span></label>` : ''}
      <div class="row"><button class="btn main big" id="sh-go">${ic(mobile() ? 'share' : 'save')}${mobile() ? 'Sdílet' : 'Uložit obrázek'}</button></div><p class="mute small">Na kartách nejsou jména žádných konkrétních účtů${name ? ', jen to tvoje, pokud ho přidáš' : ''}.</p></div></div></div>
      <section class="band b"><div class="wrap two" style="align-items:center"><div><h2 class="huge" style="font-size:clamp(40px,6vw,76px)">Přehraj si to celé</h2></div><div><p class="lead" style="margin-bottom:20px">Všechno důležité jako krátký animovaný příběh. Můžeš si ho pustit, nebo uložit jako video na výšku.</p><div class="row"><button class="btn big" id="wr-play" style="background:#fff;color:#0c1038">${ic('play')}Přehrát</button><button class="btn big" id="wr-save" style="background:#0c1038;color:#fff">${ic('film')}Uložit video</button></div></div></div></section>`;
  },
  mount(S, box) {
    let live = true, raf = 0, t0 = performance.now(); const cv = $('#sh-cv', box), d = D(S);
    const size = () => { const [w, h] = C.SIZE[O.size]; cv.width = w * .75; cv.height = h * .75; cv.style.aspectRatio = `${w}/${h}`; cv.setAttribute('aria-label', C.CARDS[O.id].name); };
    const loop = () => { raf = 0; if (!live) return; const t = reduced() ? 6 : (performance.now() - t0) / 1000; C.render(cv, O.id, d, { size: O.size, t }); if (!reduced() && t < 9) raf = requestAnimationFrame(loop); }, play = () => { t0 = performance.now(); if (!raf) raf = requestAnimationFrame(loop); };
    C.fonts().then(() => { if (!live) return; size(); play(); for (const x of $$('canvas[data-t]', box)) C.render(x, x.dataset.t, d, {}); });
    const again = () => { S.arg = { keep: true }; const y = scrollY; NZ.render(true); scrollTo(0, y); };
    const clk = async e => {
      const z = e.target.closest('[data-size]'), c = e.target.closest('[data-card]'); if (z) { O.size = z.dataset.size; for (const b of $$('[data-size]', box)) b.setAttribute('aria-pressed', b === z); size(); play(); return; } if (c) { O.id = c.dataset.card; for (const b of $$('[data-card]', box)) b.setAttribute('aria-pressed', b === c); size(); play(); if (innerWidth < 900) cv.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); return; }
      if (e.target.closest('#sh-go')) { const b = $('#sh-go', box); b.disabled = true; try { const f = await C.png(O.id, d, O.size); if (mobile()) out(S, await shareFile(f, file(S) + '.png')); else if (out(S, await save(file(S) + '.png', f))) toast('Obrázek je uložený.'); } catch (x) { NZ.count.event('chyba-karta'); console.error(x); toast('Obrázek se nepodařilo vytvořit.'); } b.disabled = false; }
      if (e.target.closest('#wr-play')) wrapped(S, d); if (e.target.closest('#wr-save')) saveVideo(S, d);
    }, chg = e => { if (e.target.id === 'sh-h') { O.handle = e.target.checked; again(); } if (e.target.id === 'sh-f') { O.fact = e.target.value || null; O.id = O.fact ? 'fact' : 'nback'; again(); } };
    box.addEventListener('click', clk); box.addEventListener('change', chg); return () => { live = false; cancelAnimationFrame(raf); box.removeEventListener('click', clk); box.removeEventListener('change', chg); };
  }
};

/* Přehrávač: klepnutí vpravo další, vlevo předchozí, podržení zastaví */
function wrapped(S, d) {
  const L = C.story(d), el = document.createElement('dialog'); el.className = 'wrp'; el.setAttribute('aria-label', 'Přehrávání'); el.innerHTML = `<div class="wrp-b">${L.map(() => '<i><b></b></i>').join('')}</div><canvas width="1080" height="1920"></canvas><div class="wrp-t"><button class="icon" data-a="save" aria-label="Uložit tuhle kartu">${ic('save')}</button><button class="icon" data-a="close" aria-label="Zavřít">${ic('close')}</button></div><button class="wrp-p" data-a="prev" aria-label="Předchozí"></button><button class="wrp-n" data-a="next" aria-label="Další"></button>`; document.body.append(el); el.showModal(); const cv = $('canvas', el), bars = $$('.wrp-b b', el); let i = 0, t = 0, last = performance.now(), hold = false, live = true, downAt = 0;
  const loop = n => { if (!live) return; const dt = Math.min(.1, (n - last) / 1000); last = n; if (!hold) t += dt; if (t > C.LEN) { if (i < L.length - 1) { i++; t = 0; } else { t = C.LEN; hold = true; } } C.render(cv, L[i], d, { t: reduced() ? 6 : t }); bars.forEach((b, k) => { b.style.width = k < i ? '100%' : k > i ? '0' : cl(t / C.LEN) * 100 + '%'; }); requestAnimationFrame(loop); }, cl = v => Math.max(0, Math.min(1, v)), step = k => { hold = false; const n = i + k; if (n >= L.length) { el.close(); return; } i = Math.max(0, n); t = 0; };
  el.addEventListener('pointerdown', () => { hold = true; downAt = performance.now(); }); el.addEventListener('pointerup', () => { hold = false; }); el.addEventListener('pointercancel', () => { hold = false; }); el.addEventListener('close', () => { live = false; el.remove(); });
  el.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'close') el.close(); else if (a === 'save') { hold = true; const f = await C.png(L[i], d, 'story'); out(S, await shareFile(f, `nesleduje-zpet-${L[i]}.png`)); hold = false; } else if (performance.now() - downAt < 350) step(a === 'next' ? 1 : -1); }); el.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === ' ') { e.preventDefault(); hold = !hold; } }); C.fonts().then(() => requestAnimationFrame(n => { last = n; loop(n); }));
}
async function saveVideo(S, d) {
  const ctl = new AbortController(), total = C.story(d).length * C.LEN; const dl = dialog(`<h2 id="dlg-t">Připravuju video</h2><p class="mute">Trvá to ${Math.round(total)} sekund, přesně jako video samotné. Nech stránku otevřenou.</p><div class="meter" style="--v:0%;--c:var(--m)"><i></i></div><div class="row end"><button class="btn" data-x>Zrušit</button></div>`, { cls: 'small', close: () => ctl.abort() }), m = $('.meter', dl);
  try { const r = await C.video(d, { signal: ctl.signal, progress: p => m.style.setProperty('--v', p * 100 + '%') }), name = `nesleduje-zpet-wrapped.${r.ext}`; const u = URL.createObjectURL(r.blob); dialog(`<h2 id="dlg-t">Video je hotové</h2><video src="${u}" controls playsinline loop muted autoplay class="bigimg"></video>${r.ext === 'webm' ? '<p class="mute small">Prohlížeč video uložil ve formátu WebM. Instagram chce MP4, to umí Safari a novější Chrome.</p>' : ''}<div class="row end"><button class="btn" data-x>Zavřít</button><button class="btn main" data-sv>${mobile() ? 'Sdílet' : 'Uložit video'}</button></div>`, { close: () => URL.revokeObjectURL(u) }); $('[data-sv]').onclick = async () => out(S, await (mobile() ? shareFile(r.blob, name) : save(name, r.blob))); }
  catch (e) { if (e.name !== 'AbortError') { NZ.count.event('chyba-video'); closeDialog(); toast(e.message); } }
}
NZ.wrapped = wrapped;
});
