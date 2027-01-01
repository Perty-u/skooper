// Balances the 16-bar loops (arrange.js): measures each sampled track against the track it replaces, without its level, and writes
// the decibels to tools/levels16.json. Run data.js, this, and data.js again. Needs ffmpeg. With a folder as argument it also
// saves every loop there as it was and as it is, as 32-bit float stereo at 44.1 kHz.
const fs = require('fs'), { spawnSync } = require('child_process'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const { redo } = require('./arrange'), { shape, genre } = require('./genre'), names = Object.keys(redo), W = 4, dir = process.argv[2];
const D = JSON.parse(fs.readFileSync('docs/data.json')), OLD = JSON.parse(fs.readFileSync('loops.json')), LV = JSON.parse(fs.readFileSync('tools/levels.json')), Z = JSON.parse(fs.readFileSync('docs/samples.json'));
if (isMainThread) {
  const all = {}; let left = W;
  for (let w = 0; w < W; w++) new Worker(__filename, { workerData: w, argv: process.argv.slice(2) }).on('message', m => Object.assign(all, m)).on('exit', () => {
    if (--left) return;
    for (const n of names) console.log(n.padEnd(12), all[n].text); fs.writeFileSync('tools/levels16.json', '{' + names.map(n => `${JSON.stringify(n)}:${JSON.stringify(all[n].lv)}`).join(',\n') + '}\n');
  });
} else {
  const Core = new Function(fs.readFileSync('docs/worklet.js', 'utf8') + ';return Core')(), wasm = fs.readFileSync('docs/engine.wasm'), L = new Float32Array(128), R = new Float32Array(128), kept = {};
  const file = Object.fromEntries([...Z.voices.map((v, i) => [D.sounds.length + i, v]), ...Z.kits.map((v, i) => [1000 + D.kits.length + i, v])]), meta = Object.fromEntries(Object.entries(file).map(([i, v]) => [i, { r: v.r }]));
  const bank = id => kept[id] ??= (() => {
    const b = fs.readFileSync(`docs/samples/${file[id].f}.bin`), n = b.readUInt32LE(0);
    return JSON.parse(b.subarray(4, 4 + n)).map(r => { const p = spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 's16le', '-ac', '2', '-'], { input: b.subarray(4 + n + r.o, 4 + n + r.o + r.s), maxBuffer: 1e9 }).stdout, a = new Int16Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.length)), len = Math.min(r.n, a.length >> 1); return { ...r, a: r.a || 0, e: r.e || 0, L: new Int16Array(len).map((_, i) => a[2 * i]), R: new Int16Array(len).map((_, i) => a[2 * i + 1]) }; });
  })();
  const play = (l, tr, bars, out) => {
    const c = new Core(wasm, () => {}, meta); for (const t of tr) for (const v of [t.v, t.w]) if (meta[v]) c.msg({ t: 'bank', id: v, z: bank(v) });
    c.msg({ t: 'load', song: { bpm: l.bpm, bars, spb: l.spb, sw: l.sw, tr: [...tr, null] }, play: true });
    const e = [0, 0, 0, 0]; c.t.slice(0, 4).forEach((t, i) => { const run = t.stut.run.bind(t.stut); t.stut.run = (b, ...a) => { run(b, ...a); for (const y of b) e[i] += y * y; }; });
    const n = Math.round(bars * l.spb * 15 / l.bpm * 44100 / 128), pcm = new Float32Array(n * 256); let peak = 0;
    for (let i = 0; i < n; i++) { c.render(L, R); for (let k = 0; k < 128; k++) { pcm[i * 256 + 2 * k] = L[k]; pcm[i * 256 + 2 * k + 1] = R[k]; peak = Math.max(peak, Math.abs(L[k])); } }
    if (out) fs.writeFileSync(out, Buffer.from(pcm.buffer)); return { db: e.map(x => 10 * Math.log10(x / n / 256)), peak };
  };
  const res = {};
  names.forEach((name, i) => {
    if (i % W !== workerData) return; const l = D.loops.find(l => l.n === name), o = OLD.loops[D.loops.indexOf(l)];
    const a = play(l, o.tr.map((t, k) => ({ v: k === 3 ? 1000 + t.pos : t.pos, ev: t.ev, ...shape(genre[name][k], t.p, LV[name][k]) })), 4, dir && `${dir}/${name}.old.f32`), b = play(l, l.tr, 16, dir && `${dir}/${name}.new.f32`);
    // mostly as loud as before; a track that was very quiet may gain a little
    const diff = b.db.map((x, k) => x - a.db[k]), lv = diff.map((d, k) => !meta[l.tr[k].v] ? 0 : Math.round(2 * Math.max(-1, Math.min(2, d * .3)) - 2 * d) / 2);
    res[name] = { lv, text: `${diff.map(d => d.toFixed(1))} -> ${lv}, peak ${a.peak.toFixed(2)} ${b.peak.toFixed(2)}` };
  });
  parentPort.postMessage(res);
}
