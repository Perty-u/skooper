/* Skooper: the looper and the sound. GPL-3.0.
 * Five copies of the Skoop engine (one per track) and one clock that drives them all.
 * Positions are in 16th-note steps. `pos` counts from PLAY and is negative during the count-in. */
const SYN = 303056, DRUM = 309488, BPM = 302928, SEL = 303033, NP = 71, KIT = 63, BEND = 1824;
/* The sliders, 0 to 100 and 0 for off: they add to what the sound has by itself.
 * Glide, drive, chorus, delay and reverb are the engine's own; filter (-100 to 100), resonance and stutter are done here. */
const FX = { glide: 0, filter: 1, reso: 2, drive: 3, chorus: 4, delay: 5, reverb: 6, stutter: 7 }, NOFX = [0, 0, 0, 0, 0, 0, 0, 0];
const SENDS = [['drive', 33], ['chorus', 34], ['delay', 35], ['reverb', 36]], GLIDE = 38, TIMED = 41, DRUM_DELAY = BPM + 64, DRUM_REVERB = BPM + 52;
/* Attack and release, 0 to 127 as in the engine: 1 ms to 10 s. Most sounds keep them with their other values. The 15 FM sounds
 * have a rate for each of six operators instead (0 to 99, in the patch), so there the operators you hear are sped up or slowed down together */
const ATK = 1, REL = 4, ENGINE = 144, CHIP = 3, STEP = 4, FM = 9, FMPATCH = 780736, FMOK = 780207, ms = p => 10000 ** (p / 127), OWNENV = [null, null];
const HEARD = [40, 40, 36, 36, 42, 42, 40, 40, 40, 36, 36, 40, 40, 40, 40, 32, 32, 32, 38, 52, 54, 46, 54, 62, 62, 52, 52, 41, 58, 57, 62, 63]; // by algorithm, a bit for each operator
const fmTime = (rate, up) => { const q = rate * 41 >> 6; return (up ? 1.43 : 6.64) * 2 ** 24 / ((4 + (q & 3)) * 2 ** (7 + (q >> 2))) * 32 / 44.1; };
const VOICES = 8, V0 = 148, VSIZE = 84, V_ACTIVE = 3, V_PITCH = 24, V_AGE = 80; // the engine's voices, within a track
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const CHORDS = { M: [0, 4, 7], m: [0, 3, 7], M6: [0, 4, 7, 9], M7: [0, 4, 7, 11], M9: [0, 4, 7, 11, 14], m6: [0, 3, 7, 9], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], s2: [0, 2, 7], s4: [0, 5, 7] };
const mod = (a, n) => ((a % n) + n) % n;

class Engine {
  constructor(module) {
    const im = {};
    for (const i of WebAssembly.Module.imports(module)) (im[i.module] = im[i.module] || {})[i.name] = () => 0;
    this.x = new WebAssembly.Instance(module, im).exports;
    this.x.init();
    this.dv = new DataView(this.x.memory.buffer);
    this.dv.setUint8(SEL, 0);
    this.drum = false; this.quiet = 9999; this.settle = 0; this.fx = NOFX; this.pb = this.vib = this.lfo = 0; this.env0 = OWNENV; this.own();
  }
  voice(id, P, env = OWNENV) {
    this.off(); if (id >= 1500) id = 1000; // a chopped beat that was deleted
    this.drum = id >= 1000;
    if (this.drum) this.dv.setInt16(DRUM + KIT * 2, id - 1000, true);
    else { this.dv.setUint8(SEL, 0); this.x.sound(id); }
    if (P) for (let i = 0; i < NP; i++) this.dv.setInt16((this.drum ? DRUM : SYN) + i * 2, P[i], true);
    if (!this.drum) this.own();
    this.setFx(this.fx);
    this.quiet = 0; this.settle = 80; this.x.frame(); this.ownEnv(); this.setEnv(env); this.x.audio(32); // once right now, or a note that starts with the loop is silent
  }
  get scale() { return 1 / 32768; }
  block() { return new Int32Array(this.x.memory.buffer, this.run(), 64); }
  /* the engine finishes some voice changes (FM patches) in its screen loop: run that a few times after a change */
  run() { if (this.settle && this.settle-- % 20 === 1) this.x.frame(); if (this.vib) this.wave(); return this.x.audio(32); }
  bpm(b) { this.dv.setInt16(BPM, b, true); }
  own() { this.base = [33, 34, 35, 36, GLIDE, TIMED].map(k => this.dv.getInt16(SYN + k * 2, true)); } // what the sound has by itself
  /* the attack and release the sound came with */
  ownEnv() {
    this.fm = null;
    if (this.drum) { this.env0 = OWNENV; return; }
    const en = this.dv.getUint8(SYN + ENGINE), e0 = this.dv.getInt16(SYN + 63 * 2, true);
    if (en !== FM) { this.env0 = [ATK, REL].map(k => this.dv.getInt16(SYN + k * 2, true)); if (en === CHIP && e0 === STEP) this.env0[0] = null; return; } // that chip makes its own attack
    const at = k => this.dv.getUint8(FMPATCH + k), alg = e0 >= 1 && e0 <= 32 ? e0 - 1 : at(134) & 31;
    this.fm = [0, 1, 2, 3, 4, 5].filter(k => HEARD[alg] >> k & 1).map(k => ({ o: FMPATCH + k * 21, r: [at(k * 21), at(k * 21 + 3)], l: at(k * 21 + 16) }));
    const top = this.fm.reduce((a, b) => b.l > a.l ? b : a);
    this.env0 = top.r.map((r, k) => Math.round(Math.min(127, Math.max(0, 127 * Math.log10(fmTime(r, !k)) / 4))));
  }
  setEnv(env) { // null: as the sound came
    if (this.drum) return;
    if (!this.fm) { [ATK, REL].forEach((k, i) => this.dv.setInt16(SYN + k * 2, env[i] ?? this.env0[i], true)); return; }
    const by = env.map((v, i) => v === null ? 0 : 6.244 * Math.log2(ms(v) / ms(this.env0[i]))); // the rate that doubles the time
    for (const { o, r } of this.fm) r.forEach((x, i) => this.dv.setUint8(o + i * 3, Math.min(99, Math.max(0, Math.round(x - by[i])))));
    this.dv.setUint8(FMOK, 0); // makes the engine read the patch again
  }
  setFx(fx) {
    this.fx = fx;
    const set = (o, v) => this.dv.setInt16(o, v, true), add = (from, v) => Math.round(from + (127 - from) * v / 100);
    if (this.drum) { set(DRUM_DELAY, add(0, fx[FX.delay])); set(DRUM_REVERB, add(16, fx[FX.reverb])); return; }
    SENDS.forEach(([n, k], i) => set(SYN + k * 2, add(this.base[i], fx[FX[n]])));
    const g = fx[FX.glide];
    set(SYN + GLIDE * 2, g ? Math.max(this.base[4], Math.round(36 + g * 0.6)) : this.base[4]);
    set(SYN + TIMED * 2, g ? 1 : this.base[5]); // the slide takes the same time for any distance
  }
  /* the engine glides each of its voices from that voice's own last note. Start them all from the note played last */
  slide() {
    let age = -1, from = 0;
    for (let i = 0; i < VOICES; i++) { const o = SYN + V0 + i * VSIZE, a = this.dv.getUint32(o + V_AGE, true); if (a > age && this.dv.getInt32(o + V_PITCH, true)) { age = a; from = this.dv.getInt32(o + V_PITCH, true); } }
    if (from) for (let i = 0; i < VOICES; i++) { const o = SYN + V0 + i * VSIZE; if (!this.dv.getUint8(o + V_ACTIVE)) this.dv.setInt32(o + V_PITCH, from, true); }
  }
  bend(v) { this.pb = v; if (!this.vib) this.dv.setInt16(SYN + BEND, v, true); }
  /* the mod wheel: vibrato, up to about half a semitone each way. The engine's bend is 2 semitones at 8192 */
  mod(v) { this.vib = v; if (!v) { this.lfo = 0; this.bend(this.pb); } }
  wave() { this.lfo = (this.lfo + 5.6 * 32 / 44100) % 1; this.dv.setInt16(SYN + BEND, Math.max(-8192, Math.min(8191, Math.round(this.pb + Math.sin(this.lfo * 2 * Math.PI) * this.vib * 19))), true); }
  on(n, v) { this.quiet = 0; if (!this.drum && this.fx[FX.glide]) this.slide(); this.x.trk_note_on(this.drum ? DRUM : SYN, n, v); }
  noff(n) { if (!this.drum) this.x.trk_note_off(SYN, n); }
  off() { for (let n = 0; n < 128; n++) this.x.trk_note_off(SYN, n); }
}

/* A sampled voice: recordings of a real instrument, played at the pitch of each note. It takes the same calls as an Engine.
 * The recordings come from the page once they are downloaded; until then it is silent. Each has its root note (k), layer (l: 0 is
 * soft), level (g), loop (a to e, or none) and the sound itself (L and R, 16 bit, R only in stereo) */
const POLY = 24, CHOKE = { 42: 46, 44: 46 }; // a closed hat stops the open one
class Bank {
  constructor(z, drum) {
    this.z = z; this.layers = z.reduce((m, r) => Math.max(m, r.l), 0) + 1; this.drum = drum; this.map = [];
    for (let l = 0; l < this.layers; l++) this.map.push([...Array(128)].map((_, n) => this.near(l, n)));
    this.turn = new Map();
  }
  /* the recordings closest to a note, all of the same pitch: they take turns, so a repeated note never sounds the same twice in a row */
  near(l, n) {
    let best = 1e9, at = null; const cost = r => Math.abs(r.k - n) + (r.l === l ? 0 : this.drum ? .5 : 4);
    for (const r of this.z) if (cost(r) < best) { best = cost(r); at = r; }
    return this.drum && at.k !== n ? [] : this.z.filter(r => r.l === at.l && Math.round(r.k) === Math.round(at.k));
  }
  pick(n, v) {
    const l = Math.min(this.layers - 1, this.layers === 1 ? 0 : v < 78 ? 0 : 1), a = this.map[l][n]; if (a.length < 2) return a[0];
    const k = l * 128 + n, i = ((this.turn.get(k) ?? -1) + 1) % a.length; this.turn.set(k, i); return a[i];
  }
}
class Sampler {
  constructor(banks, meta) {
    this.banks = banks; this.meta = meta; this.vs = []; this.fx = NOFX; this.drum = false; this.quiet = 9999; this.pb = this.vib = this.lfo = 0; this.env0 = OWNENV; this.last = 0; this.age = 0; this.tempo = 120;
    this.y = new Float32Array(64); this.out = new Effects();
  }
  get scale() { return 1; }
  voice(id, P, env = OWNENV) { this.vs.length = 0; this.id = id; this.drum = id >= 1000; this.env0 = this.drum ? OWNENV : [0, this.meta[id].r]; this.last = 0; this.setEnv(env); this.setFx(this.fx); this.quiet = 0; }
  setEnv(env) { const [a, r] = env.map((v, i) => v ?? this.env0[i] ?? 0); this.up = a ? 32 / (ms(a) * 44.1) : 1; this.down = 1 - Math.exp(-32 / (ms(r) * 44.1 / 3)); }
  setFx(fx) { this.fx = fx; }
  bpm(b) { this.tempo = b; }
  bend(v) { this.pb = v; }
  mod(v) { this.vib = v; }
  on(n, v) {
    const b = this.banks.get(this.id), z = b && b.pick(n, v); if (!z) return;
    this.quiet = 0;
    for (const o of this.vs) if (o.n === n || this.drum && !this.meta[this.id].chop && CHOKE[n] === o.n) o.cut = true; // the same string or drum again: the last one stops, without a click
    if (this.vs.length >= POLY) { let w = 0; this.vs.forEach((o, i) => { const q = this.vs[w]; if (o.cut !== q.cut ? o.cut : o.held !== q.held ? !o.held : o.age < q.age) w = i; }); this.vs.splice(w, 1); }
    const g = this.fx[FX.glide], from = g && !this.drum && this.last ? this.last : n; this.last = n;
    this.vs.push({ n, z, p: 0, e: this.up >= 1 ? 1 : 0, at: from, go: g ? (n - from) / (ms(36 + g * .6) * 44.1 / 32) : 0, held: true, cut: false, age: this.age++, g: z.g * (v / 100) ** 1.3, a: b.layers > 1 || v >= 90 ? 1 : .2 + .8 * (v / 90) ** 2, l: 0, r: 0 });
  }
  noff(n) { if (!this.drum) for (const o of this.vs) if (o.n === n) o.held = false; }
  off() { for (const o of this.vs) o.held = false; if (this.drum) this.vs.forEach(o => { o.cut = true; }); }
  block() {
    const y = this.y; y.fill(0); let wob = 0;
    if (this.vib) { this.lfo = (this.lfo + 5.6 * 32 / 44100) % 1; wob = Math.sin(this.lfo * 2 * Math.PI) * this.vib * 19; } else this.lfo = 0;
    const bend = this.drum ? 0 : Math.max(-8192, Math.min(8191, this.pb + wob)) / 4096;
    for (let i = this.vs.length - 1; i >= 0; i--) if (!this.play(this.vs[i], y, bend)) this.vs.splice(i, 1);
    this.out.run(y, this.fx, this.tempo, this.drum); return y;
  }
  /* 32 samples of one note. Reads between the recorded samples with a curve through four of them */
  play(o, y, bend) {
    const { L, R, a, e: end, k } = o.z, loop = end > 0, stop = loop ? end : L.length - 3;
    if (o.go) { o.at += o.go; if ((o.n - o.at) * o.go <= 0) { o.at = o.n; o.go = 0; } }
    const st = this.drum ? 1 : 2 ** ((o.at + bend - k) / 12), e0 = o.e; let e1 = o.cut ? e0 - .2 : o.held ? Math.min(1, e0 + this.up) : e0 * (1 - this.down); if (e1 < .0004 && (o.cut || !o.held)) e1 = 0;
    o.e = e1; const g = o.g / 32768, d = (e1 - e0) / 32; let p = o.p;
    for (let i = 0; i < 32; i++) {
      if (p >= stop) { if (!loop) { o.e = 0; break; } p -= end - a; }
      const q = p | 0, f = p - q, m = (e0 + d * i) * g, x0 = q ? L[q - 1] : 0, x1 = L[q], x2 = L[q + 1], x3 = L[q + 2], c1 = .5 * (x2 - x0), c2 = x0 - 2.5 * x1 + 2 * x2 - .5 * x3, c3 = .5 * (x3 - x0) + 1.5 * (x1 - x2);
      o.l += o.a * ((((c3 * f + c2) * f + c1) * f + x1) * m - o.l); y[2 * i] += o.l;
      if (R) { const r0 = q ? R[q - 1] : 0, r1 = R[q], r2 = R[q + 1], r3 = R[q + 2], k1 = .5 * (r2 - r0), k2 = r0 - 2.5 * r1 + 2 * r2 - .5 * r3, k3 = .5 * (r3 - r0) + 1.5 * (r1 - r2); o.r += o.a * ((((k3 * f + k2) * f + k1) * f + r1) * m - o.r); y[2 * i + 1] += o.r; } else y[2 * i + 1] += o.l;
      p += st;
    }
    o.p = p; return o.e > 0;
  }
}
/* drive, chorus, delay and reverb for sampled voices, which don't pass through the engine that has its own. Each costs nothing while its slider is off */
const COMB = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116], ALL = [225, 556];
class Effects {
  constructor() { this.v = [0, 0, 0, 0]; this.ph = 0; }
  run(y, fx, bpm, drum) {
    const to = [drum ? 0 : fx[FX.drive], drum ? 0 : fx[FX.chorus], fx[FX.delay], fx[FX.reverb]], v = this.v;
    for (let i = 0; i < 4; i++) v[i] = to[i] || v[i] > .3 ? v[i] + (to[i] - v[i]) * .03 : 0;
    if (v[0]) { const g = 1 + (v[0] / 100) ** 1.5 * 14, c = .3 / Math.tanh(.3 * g); for (let i = 0; i < 64; i++) y[i] = Math.tanh(y[i] * g) * c; }
    if (v[1]) this.chorus(y, v[1] / 100);
    if (v[2] || this.ring > 0) this.delay(y, v[2] / 100, bpm);
    if (v[3] || this.tail > 0) this.reverb(y, v[3] / 100);
  }
  chorus(y, w) {
    const b = this.cb ||= new Float32Array(4096), N = 2048; let i = this.ci | 0;
    for (let n = 0; n < 32; n++, i = (i + 1) % N) {
      b[2 * i] = y[2 * n]; b[2 * i + 1] = y[2 * n + 1]; this.ph = (this.ph + .7 / 44100) % 1;
      for (let c = 0; c < 2; c++) { const t = 560 + 190 * Math.sin(2 * Math.PI * (this.ph + c * .25)), p = i - t + N, q = p | 0, f = p - q, x = b[2 * (q % N) + c], z = b[2 * ((q + 1) % N) + c]; y[2 * n + c] = y[2 * n + c] * (1 - .3 * w) + (x + (z - x) * f) * .7 * w; }
    }
    this.ci = i;
  }
  /* three 16th notes, from side to side */
  delay(y, w, bpm) {
    const N = 49800, b = this.db ||= new Float32Array(2 * N), len = Math.min(N - 2, 3 * 15 / bpm * 44100); let i = this.di | 0, mx = 0; this.dt ??= len; this.lo ??= [0, 0];
    for (let n = 0; n < 32; n++, i = (i + 1) % N) {
      this.dt += (len - this.dt) * .0004; const p = i - this.dt + N, q = p | 0, f = p - q, A = 2 * (q % N), B = 2 * ((q + 1) % N), l = b[A] + (b[B] - b[A]) * f, r = b[A + 1] + (b[B + 1] - b[A + 1]) * f;
      this.lo[0] += .45 * (l - this.lo[0]); this.lo[1] += .45 * (r - this.lo[1]);
      b[2 * i] = (y[2 * n] + y[2 * n + 1]) * .5 * w + this.lo[1] * (.3 + .3 * w); b[2 * i + 1] = this.lo[0] * .9; y[2 * n] += l * .8; y[2 * n + 1] += r * .8; mx = Math.max(mx, Math.abs(l), Math.abs(r), Math.abs(b[2 * i]));
    }
    this.di = i; this.ring = w || mx > 1e-5 ? 3000 : (this.ring | 0) - 1;
  }
  reverb(y, w) {
    const c = this.rv ||= { b: COMB.map(n => new Float32Array(n)), i: COMB.map(() => 0), d: COMB.map(() => 0), a: [...ALL, ...ALL.map(n => n + 23)].map(n => new Float32Array(n)), j: [0, 0, 0, 0], pre: new Float32Array(900), k: 0 }; let mx = 0;
    for (let n = 0; n < 32; n++) {
      const x = c.pre[c.k]; c.pre[c.k] = (y[2 * n] + y[2 * n + 1]) * .5 * w; c.k = (c.k + 1) % 900; const o = [0, 0];
      for (let m = 0; m < 8; m++) { const b = c.b[m], i = c.i[m], z = b[i]; c.d[m] += .7 * (z - c.d[m]); b[i] = x + c.d[m] * .86; c.i[m] = i + 1 === b.length ? 0 : i + 1; o[m & 1] += z; }
      for (let s = 0; s < 2; s++) { let z = o[s] * .2; for (let m = 0; m < 2; m++) { const q = s * 2 + m, b = c.a[q], i = c.j[q], h = b[i]; b[i] = z + h * .5; z = h - z * .5; c.j[q] = i + 1 === b.length ? 0 : i + 1; } y[2 * n + s] += z; mx = Math.max(mx, Math.abs(z)); }
    }
    this.tail = w || mx > 1e-5 ? 200 : (this.tail | 0) - 1;
  }
}

/* what a track plays: one sound, or two stacked ones with a blend between them. The second engine exists only while it is in use */
const isSampled = (meta, id) => !!meta[id];
class Stack {
  constructor(make) { this.make = make; this.a = make(false); this.spare = {}; this.b = null; this.mix = 50; this.ga = 1; this.gb = 0; this.tempo = 120; }
  /* the kind of player the sound needs, a sampled one or the engine. The other kind waits, in case it is needed again */
  put(slot, sampled) {
    const was = this[slot]; if (was && was instanceof Sampler === sampled) return was;
    const e = this.spare[slot] || this.make(sampled), from = was || this.a; if (was) was.off(); this.spare[slot] = was || undefined;
    e.fx = from.fx; e.pb = from.pb; e.vib = from.vib; return this[slot] = e;
  }
  get x() { return this.a.x; }
  get drum() { return this.a.drum; }
  get fx() { return this.a.fx; }
  set fx(v) { this.both(e => { e.fx = v; }); }
  get quiet() { return this.a.quiet; }
  set quiet(v) { this.a.quiet = v; }
  both(f) { f(this.a); if (this.b) f(this.b); }
  get own() { return [this.a.env0, this.b ? this.b.env0 : OWNENV]; }
  setEnv(slot, env) { (slot ? this.b : this.a)?.setEnv(env); }
  voice(id, P, env) { const e = this.put('a', isSampled(this.meta, id)); e.voice(id, P, env); e.bpm(this.tempo); e.bend(e.pb); }
  second(id, held = [], env) { // null takes it away. Notes that are sounding get the new sound too
    if (id === null) { this.b = null; this.spare.b = undefined; return; }
    if (!this.b) this.gb = 0;
    this.put('b', isSampled(this.meta, id));
    this.b.voice(id, null, env); this.b.bpm(this.tempo); this.b.bend(this.b.pb);
    for (const n of held) if (!this.b.drum) this.b.on(n, 100);
    this.quiet = 0;
  }
  bpm(v) { this.tempo = v; this.both(e => e.bpm(v)); }
  setFx(v) { this.both(e => e.setFx(v)); }
  bend(v) { this.both(e => e.bend(v)); }
  mod(v) { this.both(e => e.mod(v)); }
  on(n, v) { this.both(e => e.on(n, v)); }
  noff(n) { this.both(e => e.noff(n)); }
  off() { this.both(e => e.off()); }
  /* the blend keeps the loudness even all the way: each side follows a quarter of a circle */
  render(y) {
    const th = this.mix / 100 * Math.PI / 2, a0 = this.ga, b0 = this.gb, ta = this.b ? Math.cos(th) : 1, tb = Math.sin(th);
    let a1 = a0 + (ta - a0) * 0.12, b1 = b0 + (tb - b0) * 0.12;
    if (Math.abs(a1 - ta) < 1e-4) a1 = ta;
    const add = (e, g0, g1, first) => {
      const s = e.block(), k = e.scale, d = (g1 - g0) / 32;
      for (let i = 0; i < 64; i++) { const z = s[i] * k * (g0 + d * ((i >> 1) + 1)); y[i] = first ? z : y[i] + z; }
    };
    add(this.a, a0, a1, true); if (this.b) add(this.b, b0, b1, false);
    this.ga = a1; this.gb = b1;
  }
}

/* a track's filter, with resonance: left of the middle takes the top off, right takes the bottom off */
class Filter {
  constructor() { this.s = [0, 0, 0, 0]; this.v = 0; this.r = 0; }
  run(b, v, r) { // b: left and right samples in turn
    this.v += (v - this.v) * 0.06; this.r += (r - this.r) * 0.06;
    if (!v && Math.abs(this.v) < 0.5) { this.v = 0; this.s.fill(0); return; }
    const x = this.v / 100, lp = x < 0, fc = lp ? 18000 * (100 / 18000) ** -x : 20 * 300 ** x, q = this.r / 100;
    const g = Math.tan(Math.PI * Math.min(fc, 18000) / 44100), k = 1.4 / (1 + q * 11), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, out = 1 / (1 + q * 0.6), s = this.s;
    for (let i = 0; i < b.length; i++) {
      const c = (i & 1) * 2, y = b[i], v3 = y - s[c + 1], v1 = a1 * s[c] + a2 * v3, v2 = s[c + 1] + a2 * s[c] + a3 * v3;
      s[c] = 2 * v1 - s[c]; s[c + 1] = 2 * v2 - s[c + 1];
      b[i] = (lp ? v2 : y - k * v1 - v2) * out;
    }
  }
}
/* stutter: catches the start of each beat and repeats it until the next one */
const CUT = [0, 2, 1, 0.5, 0.25]; // the length of the repeat, in steps
class Stutter {
  constructor() { this.b = new Float32Array(2 * 40000); this.have = 0; this.len = 0; }
  run(b, cut, pos, dt) { // pos: in steps, dt: steps per 32 samples
    if (!cut) { this.have = this.len = 0; return; }
    const at = Math.round(mod(pos, 4) / dt * 32), len = Math.min(39000, Math.round(CUT[cut] / dt * 32));
    if (at < 32 || len !== this.len) { this.have = at < 32 ? at : -1; this.len = len; if (at < 32) this.b.fill(0, 0, 2 * at); }
    if (this.have < 0) return; // switched on in the middle of a beat: wait for the next
    for (let i = 0; i < 32; i++) {
      const n = at + i;
      if (n < len) { this.b[2 * n] = b[2 * i]; this.b[2 * n + 1] = b[2 * i + 1]; }
      else { const m = n % len, f = Math.min(1, m / 60, (len - m) / 60); b[2 * i] = this.b[2 * m] * f; b[2 * i + 1] = this.b[2 * m + 1] * f; }
    }
  }
}

class Core {
  constructor(bytes, post, meta = {}) { // meta: the sampled voices, by number. r: how long they ring after the key, 0 to 127
    this.post = post; this.meta = meta; this.banks = new Map();
    const m = new WebAssembly.Module(bytes);
    this.t = [];
    for (let i = 0; i < 5; i++) this.t.push({ e: new Stack(s => s ? new Sampler(this.banks, meta) : new Engine(m)), v: 0, lv: 0, P: null, w: null, b: 50, en: OWNENV, wn: OWNENV, ev: [], vol: 80, mute: false, arp: { mode: 'off', rate: 2, oct: 1, hold: false }, g: 0, pk: 0, cnt: new Map(), offs: [], keys: new Map(), held: [], down: 0, ai: 0, rec: null, fx: NOFX, filter: new Filter(), stut: new Stutter(), buf: new Float32Array(64) });
    for (const t of this.t) t.e.meta = meta;
    this.s = { bpm: 120, bars: 4, spb: 16, sw: 0, key: 0, minor: false, nokey: false, chord: 'off' };
    this.play = false; this.pos = 0; this.free = 0; this.rec = -1; this.sel = 0; this.snap = 1; this.click = false;
    this.lat = 0; this.sus = false; this.susKeys = []; this.undo = []; this.clk = null; this.n = 0; this.seed = 1;
  }
  get len() { return this.s.bars * this.s.spb; }

  /* ---- song state ---- */
  song() {
    return { ...this.s, tr: this.t.map(t => ({ v: t.v, lv: t.lv, P: t.P, w: t.w, b: t.b, en: t.en, wn: t.wn, ev: t.ev.map(e => [e.p, e.n, e.v, e.d]), vol: t.vol, mute: t.mute, arp: { ...t.arp }, fx: t.fx })) };
  }
  send() { this.post({ t: 'song', song: this.song(), undo: this.undo.length, own: this.t.map(t => t.e.own) }); }
  mark() { this.undo.push(this.song()); if (this.undo.length > 20) this.undo.shift(); }
  apply(o) {
    const spb = this.s.spb;
    for (const k of ['bpm', 'bars', 'spb', 'sw', 'key', 'minor', 'nokey', 'chord', 'steps']) if (o[k] !== undefined) this.s[k] = o[k];
    if (spb !== this.s.spb && this.play) this.pos = Math.max(0, mod(Math.floor(this.pos / spb), this.s.bars) * this.s.spb);
    o.tr.forEach((q, i) => {
      if (!q) return;
      const t = this.t[i];
      this.quiet(t); t.fx = NOFX.map((d, k) => q.fx?.[k] ?? d); t.e.fx = t.fx; t.en = q.en || OWNENV;
      if (q.v !== t.v || q.P || t.P) { t.v = q.v; t.P = q.P || null; t.e.voice(t.v, t.P, t.en); } else { t.e.setFx(t.fx); t.e.setEnv(0, t.en); }
      t.lv = q.lv || 0; // decibels: a loop's own balance, under the volume slider
      t.b = t.e.mix = q.b ?? 50; this.second(t, q.w ?? null, q.wn);
      t.ev = q.ev.map(e => ({ p: e[0], n: e[1], v: e[2], d: e[3] }));
      this.sort(t);
      if (q.vol !== undefined) t.vol = q.vol;
      if (q.mute !== undefined) t.mute = q.mute;
      if (q.arp) t.arp = { ...t.arp, ...q.arp };
    });
    this.tempo(this.s.bpm);
  }
  /* the track's second sound, or null. A drum kit only goes with a drum kit */
  second(t, w, env) {
    if (w !== null && w >= 1000 !== t.v >= 1000) w = null;
    t.wn = w === null ? OWNENV : env || OWNENV;
    if (w !== t.w) { t.w = w; t.e.second(w, [...t.cnt.keys()], t.wn); } else t.e.setEnv(1, t.wn);
  }
  tempo(b) { this.s.bpm = Math.min(220, Math.max(40, Math.round(b))); this.t.forEach(t => t.e.bpm(this.s.bpm)); }
  sort(t) { t.ev.sort((a, b) => a.p - b.p); }
  setBars(b) {
    const old = this.len;
    this.s.bars = b;
    const L = this.len;
    if (L > old) for (const t of this.t) this.tile(t, old);
  }
  /* repeats a part that was made for a shorter loop, so it fills this one */
  tile(t, old) {
    if (t.ev.some(e => e.p >= old)) return;
    const src = t.ev.slice(), L = this.len;
    for (let o = old; o < L; o += old) for (const e of src) if (e.p + o < L) t.ev.push({ p: e.p + o, n: e.n, v: e.v, d: e.d });
    this.sort(t);
  }
  /* a loop you pick while another one plays comes in on the same beat, in its first four bars: a long one should not start in the middle */
  home() {
    const d = this.pos - mod(this.pos, Math.min(4, this.s.bars) * this.s.spb); if (this.pos < 0 || !d) return;
    this.pos -= d; this.nextClick = Math.ceil(this.pos / 4 - 1e-6) * 4;
    for (const t of this.t) { for (const o of t.offs) if (!o.free) o.a -= d; for (const e of t.ev) { if (e.s !== undefined) e.s -= d; if (e.at !== undefined) e.at -= d; } if (t.at !== undefined && !t.atFree) t.at -= d; }
  }

  /* ---- sounding notes ---- */
  start(t, n, v) { t.cnt.set(n, (t.cnt.get(n) || 0) + 1); t.e.on(n, v); }
  end(t, n) {
    const c = (t.cnt.get(n) || 0) - 1;
    if (c > 0) return t.cnt.set(n, c);
    t.cnt.delete(n); t.e.noff(n);
  }
  quiet(t) {
    t.offs = []; t.cnt.clear(); t.keys.clear(); t.held = []; t.down = 0; t.rec = null;
    t.ev.forEach(e => { if (e.open) { e.open = false; } });
    t.e.off();
  }
  stop() {
    this.play = false; this.rec = -1;
    for (const t of this.t) { t.ev.forEach(e => { if (e.open) this.close(t, e, this.pos); e.s = undefined; }); for (const o of t.offs) this.end(t, o.n); t.offs = []; }
    this.pos = 0;
    this.send();
  }
  go(countIn) {
    this.play = true; this.pos = countIn ? -this.s.spb : 0; this.nextClick = this.pos;
    for (const t of this.t) { for (const o of t.offs) this.end(t, o.n); t.offs = []; t.at = undefined; }
  }

  /* ---- recording ---- */
  swing(q) { return Number.isInteger(q) && q & 1 ? this.s.sw * 0.005 : 0; }
  take(t, n, v, exact, d) {
    if (!this.play || this.rec < 0 || this.t[this.rec] !== t) return null;
    let q = this.pos - (exact ? 0 : this.lat * this.s.bpm / 15);
    if (!exact && this.snap) q = Math.round(q / this.snap) * this.snap;
    else if (q < 0 && q > -1) q = 0;
    if (q < 0) return null;
    if (!exact && this.snap) q += this.swing(q);
    const L = this.len, p = +mod(q, L).toFixed(3);
    t.ev = t.ev.filter(e => !(e.n === n && Math.abs(e.p - p) < 0.2 && !e.open));
    const e = { p, n, v, d: d || 0.5, at: q, open: !d, s: q };
    t.ev.push(e); this.sort(t); this.dirty = true;
    return e;
  }
  close(t, e, pos) { e.d = +Math.min(this.len - 0.05, Math.max(0.25, pos - e.at)).toFixed(3); e.open = false; this.dirty = true; }

  /* ---- live playing ---- */
  chord(n) {
    const c = this.s.chord;
    if (c === 'off') return [n];
    if (c !== 'key' && c !== 'key7') return CHORDS[c].map(i => n + i);
    const sc = this.s.minor ? MINOR : MAJOR, d = mod(n - this.s.key, 12);
    let i = 6;
    while (sc[i] > d) i--;
    const root = n - d;
    return (c === 'key7' ? [0, 2, 4, 6] : [0, 2, 4]).map(k => root + sc[(i + k) % 7] + 12 * Math.floor((i + k) / 7));
  }
  keyOn(ti, id, n, v) {
    const t = this.t[ti];
    if (t.keys.has(id)) this.keyOff(ti, id, true);
    const notes = t.e.drum ? [n] : this.chord(n).filter(x => x > 0 && x < 127);
    if (t.arp.mode !== 'off' && !t.e.drum) {
      if (!t.down) { if (t.arp.hold) t.held = []; if (!t.held.length) { t.ai = 0; t.at = undefined; } }
      t.down++;
      t.keys.set(id, { arp: notes, v });
      for (const x of notes) if (!t.held.some(h => h.n === x)) t.held.push({ n: x, v });
      return;
    }
    const rec = [];
    for (const x of notes) { this.start(t, x, v); rec.push(this.take(t, x, v)); }
    t.keys.set(id, { notes, rec });
    if (t.e.drum) rec.forEach(e => { if (e) { e.open = false; e.d = 0.5; } });
  }
  // held keys change pitch (another octave, chord or key) without letting go; a running arpeggio carries on in time
  swap(ti, list) {
    const t = this.t[ti];
    if (t.arp.mode === 'off' || t.e.drum) { for (const k of list) this.keyOn(ti, k.id, k.n, k.v); return; }
    for (const k of list) t.keys.set(k.id, { arp: this.chord(k.n).filter(x => x > 0 && x < 127), v: k.v });
    const old = new Map(t.held.map(h => [h.n, h.v])), held = new Map();
    for (const o of t.keys.values()) for (const n of o.arp || []) if (!held.has(n)) held.set(n, { n, v: o.v ?? old.get(n) ?? 100 });
    t.held = [...held.values()]; t.down = [...t.keys.values()].filter(o => o.arp).length;
  }
  keyOff(ti, id, force) {
    const t = this.t[ti], k = t.keys.get(id);
    if (!k) return;
    if (this.sus && !force) { this.susKeys.push([ti, id]); return; }
    t.keys.delete(id);
    if (k.arp) {
      t.down = Math.max(0, t.down - 1);
      if (!t.arp.hold) { const keep = new Set(); for (const o of t.keys.values()) (o.arp || []).forEach(x => keep.add(x)); t.held = t.held.filter(h => keep.has(h.n)); }
      return;
    }
    k.notes.forEach((n, i) => { this.end(t, n); const e = k.rec[i]; if (e && e.open) this.close(t, e, this.pos - this.lat * this.s.bpm / 15); });
  }
  arpList(t) {
    const m = t.arp.mode;
    let a = t.held.map(h => h.n);
    if (m !== 'order') a = a.slice().sort((x, y) => x - y);
    if (m === 'steps') {
      const lo = a[0], hi = a.length > 1 ? a[a.length - 1] : lo + 12, sc = this.s.minor ? MINOR : MAJOR, w = [];
      for (let n = lo; n <= hi; n++) if (n === lo || n === hi || this.s.nokey || sc.includes(mod(n - this.s.key, 12))) w.push(n);
      a = w;
    }
    const o = [];
    for (let k = 0; k < t.arp.oct; k++) for (const n of a) if (n + 12 * k < 127 && !o.includes(n + 12 * k)) o.push(n + 12 * k);
    if (m === 'down') o.reverse();
    if (m === 'updown' || m === 'steps') for (let i = o.length - 2; i > 0; i--) o.push(o[i]);
    return o;
  }
  arpTick(t) {
    const m = t.arp.mode, v = t.held[t.held.length - 1].v, d = t.arp.rate * 0.6, pos = this.play ? this.pos : this.free;
    let ns;
    if (m === 'chord') ns = t.held.map(h => h.n);
    else {
      const l = this.arpList(t);
      let i = t.ai++ % l.length;
      if (m === 'random') { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; i = (this.seed >> 12) % l.length; if (l.length > 1 && l[i] === t.last) i = (i + 1) % l.length; t.last = l[i]; }
      ns = [l[i]];
    }
    for (const n of ns) { this.start(t, n, v); t.offs.push({ a: pos + d, n, free: !this.play }); this.take(t, n, v, true, d); }
  }

  /* ---- one 32-sample block ---- */
  block(outL, outR, o) {
    const dt = 32 / 44100 * this.s.bpm / 15, L = this.len, playing = this.play, a = this.pos, b = a + dt, f = this.free, sil = this.t;
    if (playing && b >= this.nextClick) {
      if (this.click || a < 0) this.clk = { n: 0, hi: mod(Math.round(this.nextClick), this.s.spb) === 0 };
      this.nextClick += 4;
    }
    for (const t of sil) {
      for (let i = t.offs.length - 1; i >= 0; i--) { const x = t.offs[i]; if (x.free ? f >= x.a : a >= x.a) { this.end(t, x.n); t.offs.splice(i, 1); } }
      if (playing && b > 0) {
        const pa = mod(Math.max(0, a), L), pb = pa + (b - Math.max(0, a));
        for (let w = 0; w < (pb > L ? 2 : 1); w++) {
          const x0 = w ? 0 : pa, x1 = w ? pb - L : Math.min(pb, L);
          let lo = 0, hi = t.ev.length;
          while (lo < hi) { const m = (lo + hi) >> 1; if (t.ev[m].p < x0) lo = m + 1; else hi = m; }
          for (; lo < t.ev.length && t.ev[lo].p < x1; lo++) {
            const e = t.ev[lo], abs = a + (e.p - pa) + (w ? L : 0);
            if (e.open || (e.s !== undefined && abs < e.s + 0.5)) continue;
            this.start(t, e.n, e.v); t.offs.push({ a: abs + e.d, n: e.n });
          }
        }
      }
      if (t.arp.mode !== 'off' && t.held.length) {
        const r = t.arp.rate, now = playing ? a : f;
        if (playing) {
          if (t.at === undefined || t.atFree) { t.at = Math.ceil(a / r - 1e-6) * r; t.atFree = false; }
        } else if (t.at === undefined || !t.atFree) { t.at = f; t.atFree = true; }
        const due = t.at + (r <= 1 && playing ? this.swing(Math.round(t.at * 1000) / 1000) : 0);
        if (now + dt > due) { if (!(playing && a < 0)) this.arpTick(t); t.at += r; }
      }
      const e = t.e, g = t.mute ? 0 : (t.vol / 80) ** 2 * 10 ** (t.lv / 20);
      if (e.quiet < 1500) {
        const y = t.buf; e.render(y);
        t.filter.run(y, t.fx[FX.filter], t.fx[FX.reso]); t.stut.run(y, t.fx[FX.stutter], playing ? a : f, dt);
        let mx = 0;
        for (let i = 0; i < 32; i++) {
          t.g += (g - t.g) * 0.004;
          const l = y[2 * i], r = y[2 * i + 1], m = Math.abs(l) + Math.abs(r);
          if (m > mx) mx = m;
          outL[o + i] += l * t.g; outR[o + i] += r * t.g;
        }
        if (mx > 0.0002 || t.cnt.size) e.quiet = 0; else e.quiet++;
        if (mx * t.g > t.pk) t.pk = mx * t.g;
      } else t.g = g;
    }
    if (this.clk) {
      const c = this.clk, w = (c.hi ? 1760 : 1174) * 2 * Math.PI / 44100;
      for (let i = 0; i < 32; i++, c.n++) { const y = Math.sin(c.n * w) * Math.exp(-c.n / 500) * 0.35; outL[o + i] += y; outR[o + i] += y; }
      if (c.n > 4000) this.clk = null;
    }
    this.free += dt;
    if (playing) this.pos = b;
  }
  render(L, R) {
    L.fill(0); R.fill(0);
    for (let o = 0; o < L.length; o += 32) this.block(L, R, o);
    if (++this.n % 8 === 0) {
      if (this.dirty && this.n % (this.s.bars > 8 ? 400 : 40) === 0) { this.dirty = false; this.send(); }
      this.post({ t: 'st', pos: this.pos, play: this.play, rec: this.rec, pk: this.t.map(t => { const p = t.pk; t.pk *= 0.8; return p; }), on: [...this.t[this.sel].cnt.keys()] });
    }
  }

  /* ---- messages from the page ---- */
  msg(m) {
    const t = this.t[m.i];
    switch (m.t) {
      case 'on': this.keyOn(m.i, m.id, m.n, m.v); break;
      case 'swap': this.swap(m.i, m.list); break;
      case 'shift': if (!t.down) t.held = t.held.map(h => ({ n: Math.min(126, Math.max(1, h.n + m.d)), v: h.v })); break;
      case 'off': this.keyOff(m.i, m.id); break;
      case 'sus': this.sus = m.on; if (!m.on) { const k = this.susKeys; this.susKeys = []; k.forEach(([i, id]) => this.keyOff(i, id)); } break;
      case 'bend': t.e.bend(m.v); break;
      case 'mod': t.e.mod(m.v); break;
      case 'lat': this.lat = m.v; break;
      case 'sel': this.sel = m.i; if (this.rec >= 0 && this.rec !== m.i) this.rec = -1; break;
      case 'play': if (this.play) this.stop(); else this.go(false); break;
      case 'rec':
        if (this.rec === m.i) { this.rec = -1; if (this.pos < 0) this.stop(); else t.ev.forEach(e => { if (e.open) this.close(t, e, this.pos); }); this.send(); break; }
        this.mark(); this.rec = m.i; this.sel = m.i;
        if (!this.play) this.go(true);
        this.send(); break;
      case 'clear': this.mark(); for (const o of t.offs) this.end(t, o.n); t.offs = []; t.ev = []; this.send(); break;
      case 'clearall': this.mark(); for (const x of this.t) { for (const o of x.offs) this.end(x, o.n); x.offs = []; x.ev = []; } this.send(); break;
      case 'undo': if (this.undo.length) { this.rec = -1; this.apply(this.undo.pop()); this.send(); } break;
      case 'load': if (m.mark) this.mark(); this.rec = -1; if (m.stop && this.play) this.stop();
        { const old = this.len, spb = this.s.spb; this.apply(m.song); if (spb === this.s.spb && this.len > old) m.song.tr.forEach((q, i) => { if (!q) this.tile(this.t[i], old); }); } // your own track carries on through a longer loop
        if (m.play) { if (this.play) this.home(); else this.go(false); } this.send(); break;
      case 'voice': this.quiet(t); t.v = m.v; t.P = null; t.lv = 0; t.en = m.en || OWNENV; t.e.voice(m.v, null, t.en); this.second(t, t.w, t.wn); this.send(); break;
      case 'stack': if (m.v === null && t.w !== null) this.mark(); this.second(t, m.v, m.en); this.send(); break;
      case 'env': { const k = m.slot ? 'wn' : 'en'; t[k] = m.v; t.e.setEnv(m.slot, m.v); break; } // attack and release of one of the track's voices
      case 'mix': t.b = t.e.mix = m.v; break;
      case 'hear': // a short note to compare sounds by, unless the track is already sounding or the loop plays it. It never records
        if (t.cnt.size || this.play && t.ev.length) break;
        this.start(t, m.n, 96); t.offs.push({ a: this.free + m.d * this.s.bpm / 15, n: m.n, free: true }); break;
      case 'vol': t.vol = m.v; break;
      case 'fx': t.fx = t.fx.map((v, k) => k === m.k ? m.v : v); t.e.setFx(t.fx); break;
      case 'fxoff': this.mark(); t.fx = NOFX; t.e.setFx(t.fx); this.send(); break;
      case 'sync': this.send(); break;
      case 'mute': t.mute = m.v; break;
      case 'arp': {
        const was = t.arp.mode;
        t.arp = { ...t.arp, ...m.v };
        if ((was === 'off') !== (t.arp.mode === 'off')) { for (const id of [...t.keys.keys()]) this.keyOff(m.i, id, true); t.held = []; t.down = 0; }
        if (!t.arp.hold && !t.down) t.held = [];
        t.at = undefined; break;
      }
      case 'bank': // the recordings of a sampled voice have arrived. Keys already held start to sound
        this.banks.set(m.id, new Bank(m.z, m.id >= 1000));
        for (const t of this.t) for (const e of [t.e.a, t.e.b]) if (e && e.id === m.id && !e.drum) for (const n of t.cnt.keys()) e.on(n, 100);
        break;
      case 'meta': this.meta[m.id] = { r: m.r, chop: m.chop }; break; // a new voice, made with the microphone
      case 'drop': this.banks.delete(m.id); break;
      case 'bpm': this.tempo(m.v); break;
      case 'bars': this.setBars(m.v); this.send(); break;
      case 'set': Object.assign(this.s, m.v); break;
      case 'click': this.click = m.v; break;
      case 'snap': this.snap = m.v; break;
      case 'panic': this.t.forEach(x => this.quiet(x)); this.sus = false; this.susKeys = []; break;
    }
  }
}

if (typeof registerProcessor === 'function') registerProcessor('skoop', class extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.r = new Float32Array(128);
    this.c = new Core(o.processorOptions.bytes, m => this.port.postMessage(m), o.processorOptions.meta);
    this.port.onmessage = e => this.c.msg(e.data);
    this.port.postMessage({ t: 'ready' });
  }
  process(_, out) { const a = out[0]; this.c.render(a[0], a[1] || this.r); return true; }
});
/* what the microphone hears, sent to the page in pieces of 1024 samples */
if (typeof registerProcessor === 'function') registerProcessor('skoop-mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; this.on = true; this.port.onmessage = () => { this.on = false; }; }
  process([a]) { if (a[0]) { this.b.set(a[0], this.n); this.n += a[0].length; if (this.n >= 1024) { this.port.postMessage(this.b); this.n = 0; } } return this.on; }
});
