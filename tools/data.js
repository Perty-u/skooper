const fs = require('fs');
const D = JSON.parse(fs.readFileSync('loops.json'));
const N = 'Techno|Acid|Dub techno|Detroit|Minimal|Deep house|Piano house|French house|Disco|Nu disco|Synth pop|Indie electro|Hush pop|Dream pop|Quirk pop|Synthwave|Bedroom|Rock|Indie rock|Art rock|60s pop|60s ballad|Garage|Funk|Talk funk|Jazz funk|Clav funk|Bossa|Xmas waltz|Jazz trio|Chip quest|Chip cave|Chip race|Hero field|Temple|Lofi hop|Boom bap|Trap|Reggae|Afrobeat|Amapiano|Jungle|Dubstep'.split('|');
const G = [['House and techno', 0], ['Pop', 10], ['Rock', 17], ['Funk and garage', 22], ['Jazz and bossa', 27], ['Games', 30], ['Beats', 35]];
if (N.length !== D.loops.length) throw 1;
fs.writeFileSync('docs/data.json', JSON.stringify({
  kits: D.kits.slice(0, 37), sounds: D.sounds.map(s => [s[0], s[1]]), groups: G,
  loops: D.loops.map((l, i) => ({ n: N[i], bpm: l.bpm, spb: l.tr[0].p[29] / 4, sw: l.g[1], tr: l.tr.map((t, k) => ({ v: k === 3 ? 1000 + t.pos : t.pos, P: t.p, ev: t.ev })) }))
}));
console.log(fs.statSync('docs/data.json').size, D.sounds.findIndex(s => s[1] === 'KALIMBA'));
