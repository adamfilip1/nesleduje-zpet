/* Nesleduje zpět – společný základ.
   Každý soubor se zaregistruje přes NZ.def(). Díky tomu jde kód čtečky poslat do workeru
   i při otevření z disku (file://), kde se samostatný soubor workeru načíst nedá. */
var NZ = globalThis.NZ || (globalThis.NZ = {});
NZ.mods = NZ.mods || {};
NZ.def = function (name, factory) { NZ.mods[name] = factory; factory(NZ, globalThis); };

/* Worker složený ze zaregistrovaných souborů. */
NZ.spawn = function (names, main) {
  const src = 'var NZ=globalThis.NZ={mods:{}};' + names.map(n => '(' + NZ.mods[n].toString() + ')(NZ,globalThis);').join('\n') + '(' + main.toString() + ')();';
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return w;
};
