// The effects and envelopes that suit each built-in loop's genre, one entry per track: bass, chords, lead, drums.
// Lower case adds on the page's sliders: g glide, f filter, q resonance, d drive, c chorus, y delay, r reverb.
// Upper case replaces what the sound has by itself: A D S R envelope, DI drive, CH chorus, DL delay, RV reverb.
exports.genre = {
  Techno: ['d12 D56 S85', 'f-14 q20 y20 r15', 'd12 f-20 y18 r20', 'r4'],
  Acid: ['d35 q25 f-22 y10', 'd15 r15 R18', 'f22 r10', 'r2'],
  'Dub techno': ['f-34', 'f-20 q25 y42 r35 R58', 'f-18 r20', 'y6 r14'],
  Detroit: ['d8 c8', 'c25 f-12', 'y22 r18 c15', 'r6'],
  Minimal: ['f-24 d10', 'f12 RV25 CH30 y14', 'y24 r8', ''],
  'Deep house': ['f-26', 'f-16 c15 r12 y12', 'f18 r12', 'r5'],
  'Piano house': ['d12', 'f14 d8 r14 R48', 'y15 r12 c20', 'r6'],
  'French house': ['d15 c8', 'f-26 q35 d12 c20', 'd15 c15 y10', 'f-8'],
  Disco: ['d8', 'c22 r10', 'r14 d8', 'r8'],
  'Nu disco': ['c14 d12', 'c25 f-12 q15', 'y18 r12 g12', 'r6'],
  'Synth pop': ['c22 d8', 'c20 r8', 'y22 r14 c15', 'r12'],
  'Indie electro': ['d26', 'd14 q15 f-12 y12', 'd8 c15 y15 r10', 'r4'],
  'Hush pop': ['f-34', 'f-24 r15 CH35', 'r20 y10', 'f-14 r6'],
  'Dream pop': ['c20', 'c25 r14 y15', 'c25 y25 r35 R50', 'r28 y5'],
  'Quirk pop': ['d10', 'DL15 r6 c10', 'f-10 y12', 'r5'],
  Synthwave: ['c12 d10', 'c15 f-10', 'y22 r20 c10', 'r20'],
  Bedroom: ['c14 f-24', 'c26 f-18 r10', 'c20 y14 r14', 'f-18 r6'],
  Rock: ['d30', 'd10 DL10 RV18', 'd18 r8', 'r10'],
  'Indie rock': ['d20', 'd12 c16 r12', 'y15 r10', 'r8'],
  'Art rock': ['d15', 'f-12 y18 r8', 'd16 y20 r14', 'r14 y8'],
  '60s pop': ['f-26 d8', 'f10 d12 CH0 DL0 r12', 'DL0 r5', 'f-10 r14'],
  '60s ballad': ['f-30', 'DL0 r14', 'f-10 r5', 'f-14 r20'],
  Garage: ['d32', 'd10 DL8 RV18', 'd30 r8', 'f-6 r12'],
  Funk: ['d14 f-16 q20', 'f12 q15 d10 DL8 RV12', 'd12 DL8 RV24', 'r3'],
  'Talk funk': ['c10 d12', 'c22 d10', 'c14 d12 y10', 'r4'],
  'Jazz funk': ['d8', 'c25 d14', 'y14 r12 c10', 'f-8 r8'],
  'Clav funk': ['d10', 'f16 q20 d18 RV15', 'd14 y12', 'r3'],
  Bossa: ['f-26 DI5', 'CH0 DL5 r10', 'DL10 r12', 'f-10 r10'],
  'Xmas waltz': ['f-26 DI5', 'CH5 DL0 r14', 'DL10 r8', 'f-10 r16'],
  'Jazz trio': ['f-22 DI5', 'CH0 DL0 r8', 'CH25 DL5 r5', 'f-6 r12'],
  'Chip quest': ['DL0 RV0', 'DL20 RV0', 'DL34 RV5', ''],
  'Chip cave': ['', 'y28 r22', 'y18 r20', 'r20 y10'],
  'Chip race': ['d8 DL0 RV0', 'DL35 RV10', 'DL25 RV5', ''],
  'Hero field': ['r12', 'r14 c10', 'r8 y6', 'r25'],
  Temple: ['f-14 r15', 'y26 r30', 'r5', 'y12 r35'],
  'Lofi hop': ['f-34', 'f-28 c22 d8', 'f-24 c15 y14 r8', 'f-30 r5'],
  'Boom bap': ['f-30 d15', 'f-26 d18 CH5 DL0 RV22', 'f-22', 'f-16 r5'],
  Trap: ['d30 g18', 'y16 r14', 'f-22', 'r4'],
  Reggae: ['f-28 d8', 'f18 y20 r18 D42 R18', 'f-14 c15 y12', 'y10 r18'],
  Afrobeat: ['d12 f-18', 'd8 c10 DL15 RV20', 'd10 DL8 RV30', 'r8'],
  Amapiano: ['d20 f-20', 'c14 r10 f-10', 'f14 r12', 'r8'],
  Jungle: ['d18 f-26 q10', 'f10 r18 y16', 'f16 r14 y12', 'r8'],
  Dubstep: ['d35 q12 f-20', 'f-16 r8', 'y22 r5', 'r10']
};
const FX = 'gfqdcyrs', P = { A: 1, D: 2, S: 3, R: 4, DI: 33, CH: 34, DL: 35, RV: 36 };
// level: half decibels, so that a track stays as loud as it was (tools/levels.js measures it)
exports.shape = (text, p, level = 0) => {
  const fx = Array(8).fill(0), q = p.slice();
  for (const w of text.split(' ').filter(Boolean)) { const [, k, v] = w.match(/^([A-Za-z]+)(-?\d+)$/); if (P[k]) q[P[k]] = +v; else if (FX.includes(k)) fx[FX.indexOf(k)] = +v; else throw new Error(w); }
  q[0] = Math.min(127, q[0] + level); return { P: q, fx };
};
