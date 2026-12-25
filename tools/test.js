const fs = require('fs'), vm = require('vm');
const ctx = { WebAssembly, console, Map, Set }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('docs/worklet.js', 'utf8') + ';this.Core=Core', ctx);
const D = JSON.parse(fs.readFileSync('loops.json'));
let last = null; const log = [];
const mk = () => { const c = new ctx.Core(fs.readFileSync('docs/engine.wasm'), m => { if (m.t === 'song') last = m; }); return c; };
const L = new Float32Array(128), R = new Float32Array(128);
const run = (c, sec) => { let mx = 0, e = 0, n = 0; for (let i = 0; i < sec * 44100 / 128; i++) { c.render(L, R); for (const x of L) { mx = Math.max(mx, Math.abs(x)); e += x * x; n++; } } return { peak: +mx.toFixed(3), rms: +Math.sqrt(e / n).toFixed(4) }; };
const ok = (n, x, extra = '') => console.log(x ? 'ok  ' : 'FAIL', n, extra);
const song = i => { const l = D.loops[i]; return { bpm: l.bpm, bars: 4, spb: l.tr[0].p[29] / 4, sw: l.g[1], tr: l.tr.map((t, k) => ({ v: k === 3 ? 1000 + t.pos : t.pos, P: t.p, ev: t.ev })) }; };

let c = mk();
ok('silent at rest', run(c, 0.2).peak === 0);
let bad = [];
for (let v = 0; v < 176; v++) { c.msg({ t: 'voice', i: 0, v }); run(c, 0.1); c.msg({ t: 'on', i: 0, id: 1, n: 60, v: 100 }); const r = run(c, 0.6); c.msg({ t: 'off', i: 0, id: 1 }); run(c, 0.1); if (r.peak < 0.01) bad.push(v + D.sounds[v][1] + r.peak); }
ok('176 voices sound', !bad.length, bad.join());
bad = [];
for (let k = 0; k < 37; k++) { c.msg({ t: 'voice', i: 0, v: 1000 + k }); for (const n of [36, 35, 38, 39, 42, 46, 44, 37, 40, 43, 48, 49, 51, 70, 63, 56]) { run(c, 0.35); c.msg({ t: 'on', i: 0, id: 1, n, v: 100 }); const r = run(c, 0.05); c.msg({ t: 'off', i: 0, id: 1 }); if (r.peak < 0.004) bad.push(D.kits[k] + n); } }
ok('37 kits x 16 sounds', !bad.length, bad.join());

const lv = [];
for (let i = 0; i < 43; i++) { c = mk(); c.msg({ t: 'load', song: song(i), play: true }); lv.push([D.loops[i].n, ...Object.values(run(c, 3))]); }
ok('43 loops play', lv.every(x => x[1] > 0.05)); console.log(lv.map(x => x.join(' ')).join(' | '));

// record: count-in, quantise, playback, sync
c = mk(); const evs = () => last.song.tr;
c.msg({ t: 'voice', i: 1, v: 29 }); c.msg({ t: 'bpm', v: 120 }); c.msg({ t: 'rec', i: 1 });
run(c, 2 + 0.52); // one bar count-in, then a beat (0.5 s) + 20 ms late
c.msg({ t: 'on', i: 1, id: 9, n: 64, v: 90 }); run(c, 0.25); c.msg({ t: 'off', i: 1, id: 9 }); run(c, 0.3);
ok('recorded on the beat', evs()[1].ev.length === 1 && evs()[1].ev[0][0] === 4, JSON.stringify(evs()[1].ev));
c.msg({ t: 'rec', i: 1 });
const hits = []; const e1 = c.t[1].e, on0 = e1.on.bind(e1); e1.on = (n, v) => { hits.push(+c.pos.toFixed(2)); on0(n, v); };
run(c, 16); ok('repeats every 4 bars', hits.length === 2 && Math.abs(hits[1] - hits[0] - 64) < 0.05, hits.join());
c.msg({ t: 'clear', i: 1 }); ok('clear', !evs()[1].ev.length); c.msg({ t: 'undo' }); ok('undo', evs()[1].ev.length === 1);
c.msg({ t: 'bars', v: 8 }); ok('8 bars repeats the take', evs()[1].ev.length === 2 && evs()[1].ev[1][0] === 68);
c.msg({ t: 'play' }); run(c, 6); ok('silent after stop', run(c, 1).peak < 0.001);

// arpeggios and chords
for (const mode of ['up', 'down', 'updown', 'random', 'steps', 'order', 'chord']) {
  c = mk(); c.msg({ t: 'arp', i: 0, v: { mode, rate: 1, oct: 1 } }); const got = [], e = c.t[0].e, o = e.on.bind(e); e.on = (n, v) => { got.push(n); o(n, v); };
  [67, 60, 64].forEach((n, i) => c.msg({ t: 'on', i: 0, id: i, n, v: 100 })); run(c, 1); [0, 1, 2].forEach(i => c.msg({ t: 'off', i: 0, id: i })); const k = got.length; run(c, 0.5);
  ok('arp ' + mode, got.length === k && (mode === 'chord' ? k === 27 : k === 9), got.join(' '));
}
c = mk(); c.msg({ t: 'arp', i: 0, v: { mode: 'up', rate: 2, hold: true } }); c.msg({ t: 'load', song: { ...song(0), tr: [null, null, null, null, null] }, play: true }); c.msg({ t: 'rec', i: 0 }); c.msg({ t: 'on', i: 0, id: 1, n: 60, v: 99 }); run(c, 1); c.msg({ t: 'off', i: 0, id: 1 }); run(c, 1);
ok('held arp records on the grid', evs()[0].ev.length > 5 && evs()[0].ev.every(e => Math.abs(e[0] / 2 - Math.round(e[0] / 2)) < 0.02), evs()[0].ev.map(e => e[0]).join(' '));
c = mk(); c.msg({ t: 'set', v: { chord: 'key', key: 0, minor: false } }); ok('in-key chords', c.chord(62).join() === '62,65,69' && c.chord(71).join() === '71,74,77'); c.msg({ t: 'set', v: { chord: 'key7' } }); ok('V7', c.chord(67).join() === '67,71,74,77');
c.msg({ t: 'on', i: 0, id: 1, n: 60, v: 100 }); run(c, 0.2); c.msg({ t: 'off', i: 0, id: 1 }); ok('no stuck notes', c.t[0].cnt.size === 0);
c = mk(); c.msg({ t: 'load', song: song(28), play: true }); c.msg({ t: 'load', song: song(41), play: true }); run(c, 1); const fr = performance.now(); for (let i = 0; i < 100; i++) c.t[0].e.x.frame(); console.log('ms per settle frame', (performance.now() - fr) / 100); const t0 = performance.now(); run(c, 10); console.log('CPU % of real time', ((performance.now() - t0) / 100).toFixed(1));
