// Builds small MIDI files for the tests: a made-up song, so nothing here belongs to anyone.
const vl = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; }, u32 = n => [n >> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255], str = s => [...Buffer.from(s)];
const chunk = (id, b) => [...str(id), ...u32(b.length), ...b], meta = (t, b) => [0xff, t, ...vl(b.length), ...b];
const trk = ev => { ev.sort((a, b) => a[0] - b[0]); let at = 0, run = 0; const o = []; for (const [t, ...m] of ev) { o.push(...vl(t - at)); at = t; if (m[0] < 0x80 || m[0] >= 0xf0) { o.push(...m); run = 0; } else if (m[0] === run) o.push(...m.slice(1)); else { o.push(...m); run = m[0]; } } return chunk('MTrk', [...o, 0, ...meta(0x2f, [])]); };
const notes = (c, list) => list.flatMap(([t, d, n, v = 90]) => [[t, 0x90 | c, n, v], [t + d, 0x90 | c, n, 0]]);
// type 1, 480 ticks: one empty bar, then `bars` bars in A minor (Am F C G), 100 BPM
exports.song = (bars = 24) => {
  const Q = 480, B = 4 * Q, R = [45, 41, 48, 43], C = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]], M = [76, 72, 74, 71], b = [...Array(bars).keys()], at = i => (i + 1) * B;
  const T = [
    trk([[0, ...meta(3, str('Test song'))], [0, ...meta(0x51, [9, 39, 192])], [0, ...meta(0x58, [4, 2, 24, 8])], [at(bars) - 10, ...meta(0x51, [7, 0, 0])]]),
    trk([[0, ...meta(3, str('Rhythm piano'))], [0, 0xc0, 4], ...b.flatMap(i => notes(0, C[i % 4].map(n => [at(i), Q, n]))), ...b.flatMap(i => [[at(i) + 5, 0xb0, 64, 127], [at(i) + B - 30, 0xb0, 64, 0]])]),
    trk([[0, ...meta(3, str('Fingered'))], [0, 0xc1, 33], ...b.flatMap(i => notes(1, [0, 1, 2, 3].map(q => [at(i) + q * Q, Q - 20, R[i % 4] - 12])))]),
    trk([[0, ...meta(3, str('Vocals'))], [0, 0xc2, 73], ...b.flatMap(i => notes(2, [[at(i), 2 * Q, M[i % 4]], [at(i) + 2 * Q, Q, 69]]))]),
    trk([[0, ...meta(3, str('Strings'))], [0, 0xc3, 48], ...b.flatMap(i => notes(3, [[at(i), B, C[i % 4][0] + 12]]))]),
    trk([[0, ...meta(3, str('Kit'))], ...b.flatMap(i => notes(9, [0, 1, 2, 3].flatMap(q => [[at(i) + q * Q, 60, q & 1 ? 38 : 36], [at(i) + q * Q + 240, 60, 42]])))])
  ];
  return Buffer.from([...chunk('MThd', [0, 1, 0, T.length, 1, 224]), ...T.flat()]);
};
// type 0, one waltz piano track, 3/4
exports.waltz = () => Buffer.from([...chunk('MThd', [0, 0, 0, 1, 0, 96]), ...trk([[0, ...meta(0x58, [3, 2, 24, 8])], ...[...Array(8).keys()].flatMap(i => notes(0, [[i * 288, 90, 48], [i * 288 + 96, 90, 64], [i * 288 + 96, 90, 67], [i * 288 + 192, 90, 64]]))])]);
