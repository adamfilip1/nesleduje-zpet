/* Čtení ZIP bez knihoven. Načte jen obsah archivu a vybrané soubory, takže zvládne i několikagigabajtový export. */
NZ.def('zip', function (NZ) {
'use strict';
const view = async (f, a, b) => new DataView(await f.slice(a, b).arrayBuffer());
async function open(file) {
  const tail = Math.min(file.size, 65557), d = await view(file, file.size - tail, file.size); let p = -1;
  for (let i = d.byteLength - 22; i >= 0; i--) if (d.getUint32(i, true) === 0x06054b50) { p = i; break; }
  if (p < 0) throw Object.assign(new Error('ZIP je poškozený nebo se nestáhl celý. Stáhni ho z Instagramu znovu.'), { code: 'broken' });
  let n = d.getUint16(p + 10, true), size = d.getUint32(p + 12, true), off = d.getUint32(p + 16, true);
  if (n === 0xffff || size === 0xffffffff || off === 0xffffffff) { // ZIP64
    const L = p - 20; if (L >= 0 && d.getUint32(L, true) === 0x07064b50) { const at = Number(d.getBigUint64(L + 8, true)), e = await view(file, at, at + 56); n = Number(e.getBigUint64(32, true)); size = Number(e.getBigUint64(40, true)); off = Number(e.getBigUint64(48, true)); }
  }
  const c = await view(file, off, off + size), entries = [], dec = new TextDecoder(); let q = 0;
  while (q + 46 <= c.byteLength && c.getUint32(q, true) === 0x02014b50) {
    const nl = c.getUint16(q + 28, true), xl = c.getUint16(q + 30, true), cl = c.getUint16(q + 32, true), e = { name: dec.decode(new Uint8Array(c.buffer, q + 46, nl)), method: c.getUint16(q + 10, true), csize: c.getUint32(q + 20, true), size: c.getUint32(q + 24, true), at: c.getUint32(q + 42, true) };
    let x = q + 46 + nl; const end = x + xl;
    while (x + 4 <= end) { const id = c.getUint16(x, true), l = c.getUint16(x + 2, true); if (id === 1) { let y = x + 4; if (e.size === 0xffffffff) { e.size = Number(c.getBigUint64(y, true)); y += 8; } if (e.csize === 0xffffffff) { e.csize = Number(c.getBigUint64(y, true)); y += 8; } if (e.at === 0xffffffff) e.at = Number(c.getBigUint64(y, true)); } x += 4 + l; }
    entries.push(e); q += 46 + nl + xl + cl;
  }
  async function text(e) {
    const h = await view(file, e.at, e.at + 30), a = e.at + 30 + h.getUint16(26, true) + h.getUint16(28, true), blob = file.slice(a, a + e.csize);
    if (e.method === 0) return blob.text();
    if (e.method !== 8) throw new Error('Tenhle druh komprese v ZIPu neumím přečíst.');
    if (typeof DecompressionStream === 'undefined') throw new Error('Tenhle prohlížeč neumí rozbalit ZIP. Rozbal ho a vlož soubory followers_1.json a following.json.');
    return new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return { entries, text };
}
NZ.zip = { open };
});
