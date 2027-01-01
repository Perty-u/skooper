/* Skooper: turns something recorded with the microphone into a voice. GPL-3.0.
 * Nothing leaves the browser. Sounds are mono, 44100 samples a second. */
const MicSound = (() => {
  const SR = 44100, W = 220; // levels are measured in steps of 5 ms
  const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
  const levels = x => Array.from({ length: Math.floor(x.length / W) }, (_, i) => rms(x, i * W, i * W + W));

  /* takes out the rumble below what anyone hears */
  const clean = x => { const y = new Float32Array(x.length); let a = 0, b = 0; const k = 1 - 2 * Math.PI * 25 / SR; for (let i = 0; i < x.length; i++) { b = x[i] - a + k * b; a = x[i]; y[i] = b; } return y; };

  /* where the sound starts and ends, without the quiet before and after it. Null if there is nothing but quiet */
  const edges = x => {
    const l = levels(x), top = Math.max(0, ...l); if (top < .002) return null;
    const floor = [...l].sort((a, b) => a - b)[l.length / 10 | 0], th = Math.min(top * .4, Math.max(top * .03, floor * 3)); // the quietest tenth is the room
    let s = l.findIndex(v => v > th), e = l.length - 1; while (l[e] <= th) e--;
    return [Math.max(0, s - 2) * W, Math.min(x.length, (e + 6) * W)];
  };

  /* the note it is, as a MIDI number with cents, or null if it has no clear one. At five places it compares the sound with itself a little later */
  const pitch = (x, s, e) => {
    const N = 2048, M = 1100, l = levels(x.subarray(s, e)), top = Math.max(...l), got = [];
    for (let j = 0; j < 12; j++) {
      const at = Math.round(s + Math.min(2200, (e - s) * .1) + j / 12 * (e - s)); if (at + N + M + 1 > e || (l[(at - s) / W | 0] || 0) < top * .15) continue;
      const q = new Float32Array(M + 1); let e0 = 0, e1 = 0; for (let i = 0; i < N; i++) { e0 += x[at + i] ** 2; e1 += x[at + i] ** 2; }
      for (let t = 1; t <= M; t++) { e1 += x[at + t + N - 1] ** 2 - x[at + t - 1] ** 2; if (t < 8) continue; let c = 0; for (let i = 0; i < N; i++) c += x[at + i] * x[at + i + t]; q[t] = 2 * c / (e0 + e1 + 1e-12); }
      const tops = []; let t = 8; while (t < M && q[t] > 0) t++; // past the first stretch, where anything is like itself
      for (let best = 0; t < M; t++) { if (q[t] > 0) { if (!best || q[t] > q[best]) best = t; } else if (best) { tops.push(best); best = 0; } }
      const max = Math.max(0, ...tops.map(t => q[t])), first = tops.find(t => q[t] > max * .9); if (!first || max < .8) continue;
      const fine = t => { const a = q[t - 1], b = q[t], c = q[t + 1], d = a - 2 * b + c; return t + (d ? .5 * (a - c) / d : 0); };
      let p = fine(first); for (let n = 2; p * n < M - 3; n++) { const near = Math.round(p * n); let b = near; for (let k = near - 2; k <= near + 2; k++) if (q[k] > q[b]) b = k; if (q[b] < max * .85) break; p = fine(b) / n; } // later repeats tell it more exactly
      got.push(69 + 12 * Math.log2(SR / p / 440));
    }
    if (!got.length) return null;
    got.sort((a, b) => a - b); const mid = got[got.length >> 1], near = got.filter(p => Math.abs(p - mid) < .6);
    return near.length * 2 > got.length ? near.reduce((a, b) => a + b) / near.length : null;
  };

  /* does it go on sounding, like a voice or a flute, or die away, like a plucked string? */
  const steady = (x, s, e) => { const n = e - s; return n > .5 * SR && rms(x, s + n * .6 | 0, s + n * .85 | 0) > .5 * rms(x, s + n * .15 | 0, s + n * .5 | 0); };

  /* a loop nobody hears: finds two places that sound alike, evens out the level between them, and fades the end into the start */
  const loop = x => {
    const N = 1024, v = levels(x), mid = [...v].sort((a, b) => a - b)[v.length >> 1]; let last = v.length - 1; while (last > 0 && v[last] < mid * .6) last--; // not in the part where it dies away
    const E = Math.min(x.length - 64, last * W), lo = Math.max(N + 64, Math.round(E * .2)), hi = E - Math.round(Math.max(.12 * SR, Math.min(E * .35, SR))); if (hi <= lo) return null;
    const like = (S, step) => { let c = 0, a = 0, b = 0; for (let i = 1; i <= N; i += step) { const u = x[S - i], v = x[E - i]; c += u * v; a += u * u; b += v * v; } return c / Math.sqrt(a * b + 1e-12); };
    let S = lo, r = -2; for (let i = lo; i < hi; i += 3) { const c = like(i, 4); if (c > r) { r = c; S = i; } }
    r = -2; for (let i = Math.max(lo, S - 4), to = Math.min(hi, S + 4), c; i <= to; i++) if ((c = like(i, 1)) > r) { r = c; S = i; }
    const y = new Float32Array(E + 2210), g = Math.min(3, Math.max(.33, rms(x, S - N, S) / (rms(x, E - N, E) + 1e-9))), F = Math.min(r > .9 ? 2048 : 6000, S - 64, (E - S) >> 1), k = Math.max(0, r); y.set(x.subarray(0, E));
    for (let i = S; i < E; i++) y[i] *= g ** ((i - S) / (E - S));
    for (let i = 0; i < F; i++) { const u = Math.cos(i / F * Math.PI / 2) ** 2, v = 1 - u; y[E - F + i] = (y[E - F + i] * u + y[S - F + i] * v) / Math.sqrt(u * u + v * v + 2 * u * v * k); }
    for (let i = 0; i < 2210; i++) y[E + i] = y[S + i % (E - S)];
    return { y, a: S, e: E };
  };

  /* the part from s to e as the sample player takes it. k: the note it was recorded at, hold: goes on for as long as a key is down */
  const make = (x, s, e, k, hold) => {
    let y = x.slice(s, e), a = 0, end = 0; const l = hold && loop(y); if (l) ({ y, a, e: end } = l);
    for (let i = 0; i < 90 && i < y.length; i++) y[i] *= i / 90;
    if (!end) for (let i = 0, n = Math.min(900, y.length); i < n; i++) y[y.length - 1 - i] *= i / n;
    let pk = 1e-6, loud = 1e-6; for (const v of y) pk = Math.max(pk, Math.abs(v)); const n = Math.min(y.length, 8820); for (let i = 0; i + n <= y.length; i += 2205) loud = Math.max(loud, rms(y, i, i + n));
    return { k, l: 0, g: +Math.min(.62 / .95, .17 / (loud / pk * .95)).toFixed(4), a, e: end, L: Int16Array.from(y, v => v / pk * .95 * 32767), R: null }; // as loud as the other voices
  };
  return { clean, edges, pitch, steady, make };
})();
if (typeof module !== 'undefined') module.exports = MicSound;
