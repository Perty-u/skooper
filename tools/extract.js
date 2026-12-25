// Reads every starter loop out of the engine and saves it as plain note events.
process.env.W = 'docs/engine.wasm';
const { boot } = require('./lib');
const fs = require('fs'), vm = require('vm');
const T = [303056, 305200, 307344, 309488];
const c = { window: {} };
vm.runInNewContext(fs.readFileSync('/tmp/ref/skoop.js', 'utf8'), c);
const S = c.window.SKOOP;
const m0 = Buffer.from(boot().memory.buffer);
const str = p => { const z = m0.indexOf(0, p); return p > 1000 && z - p < 24 ? m0.toString('latin1', p, z) : ''; };
let tab = -1;
for (let p = 1024; p < 310000; p += 4)
  if (str(m0.readUInt32LE(p)) === 'ACOUSTIC' && str(m0.readUInt32LE(p + 4)) === 'DEEP') { tab = p; break; }
const kits = [];
for (let i = 0; i < 60; i++) { const s = str(m0.readUInt32LE(tab + 4 * i)); if (s.length < 2) break; kits.push(s); }
const LANE = [36, 35, 38, 39, 42, 46, 44, 37, 40, 43, 48, 49, 51, 70, 63, 56];
const DIVS = [4, 2, 1, 0.5, 4 / 3, 2 / 3, 8, 16, 32];
const vlv = (l, v) => [v, 42, 72, 127][l & 3];
const st = { lock: 0, fill: 0, rat: 0, cont: 0, tie: 0, micro: 0, slide: 0, len: new Set(), div: new Set(), g: {} };
let gdef = null;
const out = S.loops.map((L, li) => {
  const e = boot();
  const run = n => { for (let i = 0; i < n; i++) { e.audio(1024); e.frame(); } };
  const globals = m => [...Array(50)].map((_, i) => m.readInt16LE(302928 + i * 2));
  run(3);
  gdef = gdef || globals(Buffer.from(e.memory.buffer));
  e.loop(li);
  run(20);
  const m = Buffer.from(e.memory.buffer), g = globals(m);
  g.forEach((v, i) => { if (v !== gdef[i]) (st.g[i] = st.g[i] || new Set()).add(v); });
  const tr = T.map((t, k) => {
    const p = [...Array(71)].map((_, i) => m.readInt16LE(t + i * 2));
    new Uint8Array(e.memory.buffer)[303033] = k;
    const pos = k < 3 ? e.soundpos() : p[63], len = p[29], D = DIVS[p[30]], sw = (p[31] + g[1]) / 100;
    st.len.add(len); st.div.add(p[30]);
    for (let i = 0; i < 24; i++) if (m[t + 1584 + 4 * i] !== 255) st.lock++;
    const at = i => { const n = m.readInt8(t + 1520 + i); if (n) st.micro++; return (i + (i & 1 ? sw * 0.5 : 0) + n / 64) * D; };
    const ev = [];
    let open = [];
    for (let i = 0; i < len; i++) {
      const s = m.subarray(t + 880 + 10 * i, t + 890 + 10 * i);
      const fc = (m[t + 1680 + (i >> 2)] >> (2 * (i & 3))) & 3;
      if (fc) { st.fill++; if (fc === 1) continue; }
      if (k === 3) {
        for (let l = 0; l < 16; l++) if ((s[l >> 3] >> (l & 7)) & 1) {
          const lv = (s[2 + (l >> 2)] >> (2 * (l & 3))) & 3, r = (s[6 + (l >> 2)] >> (2 * (l & 3))) & 3;
          if (r) st.rat++;
          for (let h = 0; h <= r; h++) ev.push([at(i) + h * D / (r + 1), LANE[l], vlv(lv, 100), 0.5]);
        }
        continue;
      }
      const gate = D * p[32] / 128;
      const close = o => { o[3] = Math.min(o[3], Math.max(0.1, at(i) - o[0])); };
      if (s[5] === 1) { st.tie++; for (const o of open) o[3] = at(i) + gate + D / 2 - o[0]; continue; }
      if (s[5] === 2 || !s[4]) { open.forEach(close); open = []; continue; }
      const fl = s[6], now = [], notes = [...s.subarray(0, s[4])];
      if (fl & 120) st.cont++;
      if (fl & 2) st.slide++;
      for (const o of open) if (!notes.some((n, q) => n === o[1] && (fl >> (3 + q)) & 1)) close(o);
      notes.forEach((n, q) => {
        const o = (fl >> (3 + q)) & 1 && open.find(x => x[1] === n);
        if (o) { o[3] = at(i) + gate + D / 2 - o[0]; now.push(o); return; }
        const v = vlv(s[8] >> (2 * q), fl & 1 ? 127 : s[7] || 96), r = (s[9] >> (2 * q)) & 3;
        if (r) st.rat++;
        for (let h = 0; h <= r; h++) {
          const E = [at(i) + h * D / (r + 1), n, v, fl & 2 ? D * 1.05 : gate / (r + 1)];
          ev.push(E);
          if (h === r) now.push(E);
        }
      });
      open = now;
    }
    return { pos, p, ev: ev.map(x => x.map(v => +v.toFixed(3))) };
  });
  return { n: L[0], bpm: L[1], g, tr };
});
console.log(tab, kits.length, kits.join('|'));
console.log(st);
for (const l of out) console.log(l.n, l.bpm, l.tr.map(t => t.pos + '/' + t.ev.length + '/' + t.p[29]).join(' '));
fs.writeFileSync('loops.json', JSON.stringify({ kits, sounds: S.sounds, loops: out, gdef }));
console.log(fs.statSync('loops.json').size);
