// The sampled voices: every one in Node (needs ffmpeg), then downloading, playing, stacking and keeping them in Chrome, on a phone and a computer.
const fs = require('fs'), http = require('http'), path = require('path'), { spawnSync } = require('child_process'), { Worker, isMainThread, workerData } = require('worker_threads'), { chromium } = require('playwright-core');
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
const D = JSON.parse(fs.readFileSync('docs/data.json')), Z = JSON.parse(fs.readFileSync('docs/samples.json')), N = D.sounds.length, K = 1000 + D.kits.length, all = [...Z.voices.map((v, i) => [N + i, v]), ...Z.kits.map((v, i) => [K + i, v])];
const Core = new Function(fs.readFileSync('docs/worklet.js', 'utf8') + ';return Core')(), wasm = fs.readFileSync('docs/engine.wasm'), meta = Object.fromEntries(all.map(([i, v]) => [i, { r: v.r }])), L = new Float32Array(128), R = new Float32Array(128);
const bank = f => {
  const b = fs.readFileSync(`docs/samples/${f}.bin`), n = b.readUInt32LE(0);
  return JSON.parse(b.subarray(4, 4 + n)).map(r => { const p = spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 's16le', '-ac', '2', '-'], { input: b.subarray(4 + n + r.o, 4 + n + r.o + r.s), maxBuffer: 1e9 }).stdout, a = new Int16Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.length)), len = Math.min(r.n, a.length >> 1); return { ...r, a: r.a || 0, e: r.e || 0, L: new Int16Array(len).map((_, i) => a[2 * i]), R: new Int16Array(len).map((_, i) => a[2 * i + 1]) }; });
};
const LANES = [36, 35, 38, 39, 42, 46, 44, 37, 40, 43, 48, 49, 51, 70, 63, 56];
if (!isMainThread) {
  for (const [id, v] of all.filter((_, i) => i % 4 === workerData)) {
    let last; const c = new Core(wasm, m => { if (m.t === 'song') last = m; }, meta), run = s => { const o = new Float32Array(Math.round(s * 344.5) * 128); for (let i = 0; i < o.length; i += 128) { c.render(L, R); for (let k = 0; k < 128; k++) o[i + k] = (L[k] + R[k]) / 2; } return o; }, rms = a => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length), peak = a => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0), jump = a => a.reduce((m, x, i) => i ? Math.max(m, Math.abs(x - a[i - 1])) : 0, 0);
    const on = (n, x = 100) => c.msg({ t: 'on', i: 0, id: n, n, v: x }), off = n => c.msg({ t: 'off', i: 0, id: n }), z = bank(v.f), bad = [];
    c.msg({ t: 'voice', i: 0, v: id }); on(60); if (rms(run(.1))) bad.push('not silent before it arrives'); off(60);
    if (!v.r) { c.msg({ t: 'bank', id, z }); for (const n of LANES) { on(n); const a = run(.2); if (peak(a) < .05) bad.push(['quiet', n]); if (peak(a) > .9) bad.push(['loud', n]); run(1); } on(46); run(.1); on(42); run(.15); if (c.t[0].e.a.vs.some(o => o.n === 46)) bad.push('open hat goes on'); }
    else {
      on(64); c.msg({ t: 'bank', id, z }); if (!rms(run(.3))) bad.push('a held key stays silent when it arrives'); off(64); run(1);
      if (JSON.stringify(last.own[0][0]) !== `[0,${v.r}]`) bad.push(last.own[0]);
      const ks = z.map(r => Math.round(r.k)), lo = Math.min(...ks), hi = Math.min(...[Math.max(...ks), 96]);
      for (let n = lo; n <= hi; n += 5) {
        on(n); const o = run(.8), a = o.subarray(4410); if (rms(o) < .03 || rms(o) > .3) bad.push(['level', n, rms(o)]); off(n); run(.5); if (n < 33 || n > 84) continue; // how far from in tune, where it can be told. A section's players spread around the note, a banjo's is over at once, and a bell's overtones aren't those of a string
        let best = [-1]; for (let ct = -50; ct <= 50; ct += 5) { let p = 0; for (let h = 1; h < 4; h++) { const w = 2 * Math.PI * 440 * 2 ** ((n - 69 + ct / 100) / 12) * h / 44100; let re = 0, im = 0; for (let i = 0; i < a.length; i++) { const q = a[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / a.length)); re += q * Math.cos(w * i); im += q * Math.sin(w * i); } p += Math.hypot(re, im); } if (p > best[0]) best = [p, ct]; }
        if (Math.abs(best[1]) > (/SECT|BANJO/.test(v.n) ? 30 : 15) && v.f !== 'tubularbells') bad.push(['tuning', n, best[1]]);
      }
      if (z.some(r => r.e)) { on(60); run(1); let a = 9, b = 0; for (let i = 0; i < 12; i++) { const x = rms(run(.5)); a = Math.min(a, x); b = Math.max(b, x); } if (b > a * 1.7) bad.push(['uneven', a, b]); off(60); }
      run(.1); off(60); run(3); if (rms(run(.1)) > 1e-4) bad.push('rings on'); on(60, 30); const soft = rms(run(.4)); off(60); run(1); on(60, 120); if (rms(run(.4)) < soft * 2) bad.push('no louder when played harder'); off(60); run(1);
      c.msg({ t: 'env', i: 0, slot: 0, v: [90, null] }); on(60); if (rms(run(.1)) > .5 * soft * 4) bad.push('attack does nothing'); off(60);
    }
    ok(`${v.n} plays, in tune and at a fair level`, !bad.length, bad);
  }
  return;
}
{
  const c = new Core(wasm, () => {}, meta), run = s => { const o = []; for (let i = 0; i < s * 344.5; i++) { c.render(L, R); o.push(...L); } return o; }, rms = a => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length), id = N + Z.voices.findIndex(v => v.f === 'flute'), E = D.sounds.findIndex(s => s[1] === 'VOX LEAD');
  c.msg({ t: 'bank', id, z: bank('flute') }); c.msg({ t: 'voice', i: 0, v: id }); const note = () => { c.msg({ t: 'on', i: 0, id: 1, n: 72, v: 100 }); const a = run(.5); c.msg({ t: 'off', i: 0, id: 1 }); return [a, run(1.5)]; }, dry = note();
  ['glide', 'filter', 'reso', 'drive', 'chorus', 'delay', 'reverb'].forEach((n, k) => { if (!k || k === 2) return; c.msg({ t: 'fx', i: 0, k, v: k === 1 ? -80 : 70 }); run(.2); const w = note(); ok(`${n} works on a sampled voice`, n === 'delay' || n === 'reverb' ? rms(w[1]) > 5 * rms(dry[1].slice(20000)) + .002 : rms(w[0].map((x, i) => x - dry[0][i])) > .2 * rms(dry[0]), [rms(w[1]), rms(dry[1])]); c.msg({ t: 'fx', i: 0, k, v: 0 }); run(8); });
  c.msg({ t: 'fx', i: 0, k: 0, v: 50 }); c.msg({ t: 'on', i: 0, id: 1, n: 72, v: 100 }); run(.3); c.msg({ t: 'on', i: 0, id: 2, n: 79, v: 100 }); run(.02); const g = c.t[0].e.a.vs.find(o => o.n === 79); ok('glide slides', g.at > 72 && g.at < 79, g.at); run(1); ok('and arrives', g.at === 79); c.msg({ t: 'panic' }); c.msg({ t: 'fxoff', i: 0 }); run(1);
  c.msg({ t: 'stack', i: 0, v: E }); c.msg({ t: 'on', i: 0, id: 1, n: 60, v: 100 }); ok('stacks with an engine sound', rms(run(.3)) > .03 && c.t[0].e.b.x && !c.t[0].e.a.x); c.msg({ t: 'voice', i: 0, v: E }); c.msg({ t: 'stack', i: 0, v: id }); ok('the other way round too', !!c.t[0].e.a.x && !c.t[0].e.b.x); c.msg({ t: 'stack', i: 0, v: K }); ok('no kit on an instrument', c.t[0].w === null);
  const z = bank('strings'); for (let i = 0; i < 5; i++) { c.msg({ t: 'bank', id: N + 9, z }); c.msg({ t: 'voice', i, v: N + 9 }); for (const k of [3, 4, 5, 6]) c.msg({ t: 'fx', i, k, v: 60 }); for (let n = 60; n < 66; n++) c.msg({ t: 'on', i, id: n, n, v: 100 }); } run(.5); const t = performance.now(); run(3); const cpu = (performance.now() - t) / 30; ok('five full tracks fit the processor', cpu < 30, cpu); console.log('     CPU %', cpu.toFixed(1));
}
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' }; let asked = [], down = false;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join('docs', u === '/' ? 'index.html' : u); if (u.endsWith('.bin')) asked.push(path.basename(u)); if (!fs.existsSync(f) || down && u.endsWith('.bin')) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8108);
(async () => {
  await Promise.all([0, 1, 2, 3].map(w => new Promise(done => new Worker(__filename, { workerData: w }).on('exit', done))));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [name, width, height, touch] of [['phone', 393, 720, 1], ['desk', 1440, 800, 0]]) {
    const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 2 })).newPage(), say = (n, x, e) => ok(`${name}: ${n}`, x, e); p.setDefaultTimeout(8000); p.on('pageerror', e => say('error', false, e.message));
    const start = async () => { await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(250); }, t5 = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song.tr[4]))), loud = async () => { let m = 0; for (let i = 0; i < 12; i++) { m = Math.max(m, await p.evaluate(() => skooper.state.pk?.[4] || 0)); await p.waitForTimeout(25); } return m; };
    const row = n => p.locator('#voices .row', { hasText: n }), ready = n => p.waitForFunction(n => [...document.querySelectorAll('#voices .row')].find(r => r.textContent.startsWith(n))?.querySelector('span')?.textContent === '', n), key = async (d, k = 7) => p.evaluate(([d, k]) => skooper.midiMsg({ data: [d ? 0x90 : 0x80, 48 + k, 100] }, { name: 'x' }), [d, k]);
    asked = []; await p.goto('http://localhost:8108/'); await start(); say('nothing downloads until it is picked', !asked.length, asked); if (touch) await p.click('#tracks .tr:nth-child(5) .vb');
    await p.selectOption('#cat', 'Sampled'); say('its own area, with headings', (await p.$$eval('#voices h3', h => h.map(x => x.textContent).join())) === 'My samples,Keys,Bass and guitar,Strings,Winds,Mallets,Drums' && await p.locator('#voices .row').count() === all.length + 1); say('shows the sizes', /MB/.test(await row('CONCERT GRAND').textContent())); await p.screenshot({ path: `/tmp/sampled-${name}.png` });
    await row('SOLO FLUTE').click(); await ready('SOLO FLUTE'); say('one download', asked.join() === 'flute.bin', asked); await p.waitForTimeout(1200); await key(1); say('plays', await loud() > .02); await key(0); say('attack and release show', /ms/.test(await p.textContent('#env')), await p.textContent('#env'));
    await p.click('#stk'); await p.selectOption('#cat', 'Sampled'); say('a stack offers instruments only', await p.locator('#voices .row').count() === Z.voices.length + 1); await row('STRING SECT').click(); await ready('STRING SECT'); let s = await t5(); say('stacked', s.v === N + 15 && s.w === N + 9, s); await p.click('#stk'); await p.waitForTimeout(100);
    await p.selectOption('#cat', 'Sampled'); await row('JAZZ KIT').click(); await ready('JAZZ KIT'); await p.waitForTimeout(1200); await key(1, 0); say('a sampled kit plays', await loud() > .02 && (await t5()).v === K); await key(0, 0);
    asked = []; await p.waitForTimeout(500); await p.reload(); await start(); if (touch) await p.click('#tracks .tr:nth-child(5) .vb'); await ready('JAZZ KIT'); say('after a reload it is there without a download', !asked.length && (await t5()).v === K, asked);
    down = true; await row('GLOCKENSPIEL').click(); await p.waitForFunction(() => /try again/.test(document.querySelector('#voices').textContent)); say('says when it can’t load', /didn’t load/.test(await p.textContent('#toast'))); down = false; await row('GLOCKENSPIEL').click(); await ready('GLOCKENSPIEL'); say('and picking it again loads it', true);
    say('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); const cut = await p.$$eval('#voices .row', r => r.filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent)); say('the names fit', !cut.length, cut); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
