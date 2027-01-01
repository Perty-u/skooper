const fs = require('fs');
const D = JSON.parse(fs.readFileSync('loops.json'));
const N = 'Techno|Acid|Dub techno|Detroit|Minimal|Deep house|Piano house|French house|Disco|Nu disco|Synth pop|Indie electro|Hush pop|Dream pop|Quirk pop|Synthwave|Bedroom|Rock|Indie rock|Art rock|60s pop|60s ballad|Garage|Funk|Talk funk|Jazz funk|Clav funk|Bossa|Xmas waltz|Jazz trio|Chip quest|Chip cave|Chip race|Hero field|Temple|Lofi hop|Boom bap|Trap|Reggae|Afrobeat|Amapiano|Jungle|Dubstep'.split('|');
const G = [['House and techno', 0], ['Pop', 10], ['Rock', 17], ['Funk and garage', 22], ['Jazz and bossa', 27], ['Games', 30], ['Beats', 35]];
if (N.length !== D.loops.length) throw 1;
// the key of a loop, from how long each note sounds on the bass, chord and lead tracks (Krumhansl's key profiles).
// Used when it fits well and the bass starts on it, or nothing else comes close. The others are read from their chords, below
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const corr = (a, b) => { const m = x => x.reduce((p, q) => p + q) / 12, u = m(a), v = m(b); let s = 0, p = 0, q = 0; a.forEach((x, i) => { s += (x - u) * (b[i] - v); p += (x - u) ** 2; q += (b[i] - v) ** 2; }); return s / Math.sqrt(p * q); };
const READ = {
  Detroit: [9, 1], 'Deep house': [9, 1], // Am7 F E- D-, and Am7 Dm7
  'Nu disco': [2, 0], // Gmaj7 F♯m7 Em7 A D
  'Quirk pop': [0, 0], '60s ballad': [0, 0], Bedroom: [0, 0], 'Chip quest': [0, 0], // C E7 F Fm; C C/B C/B♭ A7; Fmaj7 Em7 Dm7 Cmaj7; C B♭ F G
  'Jazz funk': [0, 0], Bossa: [0, 0], 'Lofi hop': [0, 0], // Dm7 G7 Cmaj7, then A7 or Am7
  Synthwave: [9, 1], Reggae: [9, 1], // Am F C G, and Am G
  Funk: [4, 0], 'Clav funk': [7, 1], // stays on E7, and Gm7 C7
  'Xmas waltz': [5, 0], 'Jazz trio': [7, 0], Temple: [4, 1] // Fmaj7 E♭maj7; Am7 D7 Gmaj7 E7; Em Fmaj7
};
const keyOf = tr => {
  const h = Array(12).fill(0); for (const t of tr.slice(0, 3)) for (const [, n, , d] of t.ev) h[(n + t.p[28] + 120) % 12] += Math.min(d, 8);
  const r = [...Array(24)].map((_, i) => [i >> 1, i & 1, corr(h, h.map((_, j) => (i & 1 ? MIN : MAJ)[(j - (i >> 1) + 12) % 12]))]).sort((a, b) => b[2] - a[2]);
  const b = tr[0].ev.reduce((a, e) => e[0] < a[0] ? e : a); // the first bass note
  return r[0][2] >= .78 && ((b[1] + tr[0].p[28] + 120) % 12 === r[0][0] || r[0][2] - r[1][2] >= .2) ? r[0].slice(0, 2) : undefined;
};
const { genre, shape } = require('./genre'), LV = JSON.parse(fs.readFileSync('tools/levels.json')); // effects to suit the genre
const { arrange } = require('./arrange'), Z = JSON.parse(fs.readFileSync('docs/samples.json')); // the loops with sampled voices, 16 bars long
const ids = Object.fromEntries([...Z.voices.map((v, i) => [v.n, D.sounds.length + i]), ...Z.kits.map((v, i) => [v.n, 1037 + i])]), LV16 = JSON.parse(fs.readFileSync('tools/levels16.json')), fxOf = text => shape(text, [0]).fx;
fs.writeFileSync('docs/data.json', JSON.stringify({
  kits: D.kits.slice(0, 37), sounds: D.sounds.map(s => [s[0], s[1]]), groups: G,
  loops: D.loops.map((l, i) => arrange(N[i], l, { n: N[i], k: keyOf(l.tr) || READ[N[i]], bpm: l.bpm, spb: l.tr[0].p[29] / 4, sw: l.g[1], tr: l.tr.map((t, k) => ({ v: k === 3 ? 1000 + t.pos : t.pos, ev: t.ev, ...shape(genre[N[i]][k], t.p, LV[N[i]][k]) })) }, ids, fxOf, LV16[N[i]]))
}));
console.log(fs.statSync('docs/data.json').size, D.sounds.findIndex(s => s[1] === 'KALIMBA'));
