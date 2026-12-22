// Načte moduly aplikace do Node pro testy
const path = require('path'), js = f => path.join(__dirname, '..', 'js', f);
globalThis.self = globalThis;
require(js('base.js'));
module.exports = (...m) => { for (const f of m) require(js(f + '.js')); return globalThis.NZ; };
