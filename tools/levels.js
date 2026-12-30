// Measures how loud each track of each loop is without and with its genre settings, and writes the difference to tools/levels.json.
// Also prints what the settings do to the brightness (the middle of the spectrum, in Hz) and to the whole loop's peak.
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), fs = require('fs'), vm = require('vm');
if (isMainThread) {
  const D = JSON.parse(fs.readFileSync('docs/data.json')), all = {}; let left = 4;
  for (let w = 0; w < 4; w++) new Worker(__filename, { workerData: w }).on('message', m => Object.assign(all, m)).on('exit', () => {
    if (--left) return;
    const out = {}; for (const l of D.loops) { out[l.n] = all[l.n].lv; console.log(l.n.padEnd(14), all[l.n].t.join(' | '), '| peak', all[l.n].peak); }
    fs.writeFileSync('tools/levels.json', JSON.stringify(out).replace(/\],/g, '],\n') + '\n');
  });
} else {
  const { genre, shape } = require('./genre'), D = JSON.parse(fs.readFileSync('loops.json')), names = JSON.parse(fs.readFileSync('docs/data.json')).loops.map(l => l.n);
  const ctx = { WebAssembly }; vm.createContext(ctx); vm.runInContext(fs.readFileSync('docs/worklet.js', 'utf8') + ';this.Core=Core', ctx);
  const bytes = fs.readFileSync('docs/engine.wasm'), L = new Float32Array(128), R = new Float32Array(128);
  const play = (l, tr) => {
    const c = new ctx.Core(bytes, () => {}), spb = l.tr[0].p[29] / 4; c.msg({ t: 'load', song: { bpm: l.bpm, bars: 4, spb, sw: l.g[1], tr: [...tr, null] }, play: true });
    const e = [0, 0, 0, 0], d = [0, 0, 0, 0], last = [0, 0, 0, 0]; let peak = 0;
    c.t.slice(0, 4).forEach((t, i) => { const run = t.stut.run.bind(t.stut); t.stut.run = (b, ...a) => { run(b, ...a); for (let k = 0; k < 64; k += 2) { const y = b[k]; e[i] += y * y; d[i] += (y - last[i]) ** 2; last[i] = y; } }; });
    for (let i = 0, n = 4 * spb * 15 / l.bpm * 44100 / 128; i < n; i++) { c.render(L, R); for (const x of L) peak = Math.max(peak, Math.abs(x)); }
    return { e, hz: e.map((x, i) => Math.round(44100 / Math.PI * Math.asin(Math.min(1, Math.sqrt(d[i] / x) / 2)))), peak };
  };
  const out = {};
  D.loops.forEach((l, i) => {
    if (i % 4 !== workerData) return;
    const g = genre[names[i]], mk = lv => l.tr.map((t, k) => ({ v: k === 3 ? 1000 + t.pos : t.pos, ev: t.ev, P: t.p, ...(lv && shape(g[k], t.p, lv[k])) }));
    const a = play(l, mk()), db = (x, y) => 10 * Math.log10(x / y); let lv = [0, 0, 0, 0], b;
    for (let n = 0; n < 3; n++) { b = play(l, mk(lv)); lv = lv.map((v, k) => Math.max(-30, Math.min(127 - l.tr[k].p[0] - (k < 3 ? l.tr[k].p[8] : 0), v + (Math.round(2 * db(a.e[k], b.e[k])) || 0)))); }
    b = play(l, mk(lv));
    out[names[i]] = { lv, t: lv.map((v, k) => `${v} ${db(b.e[k], a.e[k]).toFixed(1)}dB ${a.hz[k]}>${b.hz[k]}`), peak: `${a.peak.toFixed(2)}>${b.peak.toFixed(2)}` };
  });
  parentPort.postMessage(out);
}
