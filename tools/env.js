// Attack and release, kept for each voice: the sound of every voice in Node, then the sliders, the SMK-37's second knob bank and saving in Chrome.
const fs = require('fs'), vm = require('vm'), http = require('http'), path = require('path'), { chromium } = require('playwright-core');
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
const ctx = { WebAssembly, console, Map, Set }; vm.createContext(ctx); vm.runInContext(fs.readFileSync('docs/worklet.js', 'utf8') + ';this.Core=Core;this.Engine=Engine', ctx);
const D = JSON.parse(fs.readFileSync('docs/data.json')), mod = new WebAssembly.Module(fs.readFileSync('docs/engine.wasm')), v = n => D.sounds.findIndex(s => s[1] === n);
const play = (e, sec, lv = []) => { for (let i = 0; i < sec * 44100 / 32; i++) { const s = new Int32Array(e.x.memory.buffer, e.run(), 64); let t = 0; for (const x of s) t += x * x; lv.push(Math.sqrt(t / 64) / 32768); } return lv; };
const sum = a => a.reduce((x, y) => x + y * y, 0);
const fresh = (i, env) => { const e = new ctx.Engine(mod); e.fx = [0, 0, 0, 0, 0, 0, 0, 0]; e.voice(i, null, env); for (const k of [35, 36]) e.dv.setInt16(303056 + k * 2, 0, true); play(e, .1); return e; }; // without the sound's own echo and reverb
{
  const bad = { same: [], attack: [], release: [], short: [], live: [] };
  D.sounds.forEach((s, i) => {
    const note = (env, hold = ['REGGAE ORG', 'NEON ARP'].includes(s[1]) ? .04 : .15, tail = .6) => { const e = fresh(i, env); e.on(60, 100); const a = play(e, hold); e.noff(60); return [a, play(e, tail), e]; };
    const [a0, r0, e0] = note(), own = e0.env0;
    const [a1, r1] = note([...own]); if (Math.abs(sum(a1) + sum(r1) - sum(a0) - sum(r0)) > 1e-6 * (1 + sum(a0))) bad.same.push([s[1], sum(a0), sum(a1)]);
    if (own[0] === null) return ok(`${s[1]} has no attack to set`, s[1] === 'STEP LEAD');
    const [a2] = note([105, null]); if (sum(a2) > .5 * sum(a0) && own[0] < 90) bad.attack.push([s[1], own, sum(a0), sum(a2)]);
    const [, r3] = note([null, 110]), [, r4] = note([null, 5]); if (sum(r3) < sum(r0) * 1.02 && own[1] < 100) bad.release.push([s[1], own, +sum(r0).toFixed(4), +sum(r3).toFixed(4)]); if (sum(r4) > sum(r0) * .9 && own[1] > 25) bad.short.push([s[1], own, +sum(r0).toFixed(4), +sum(r4).toFixed(4)]);
  });
  ok('the voice’s own values change nothing', !bad.same.length, bad.same); ok('attack softens the start of every voice', !bad.attack.length, bad.attack); ok('a long release rings longer', !bad.release.length, bad.release); ok('a short one stops sooner', !bad.short.length, bad.short);
}
{
  let last; const c = new ctx.Core(fs.readFileSync('docs/engine.wasm'), m => { if (m.t === 'song') last = m; }), t = () => last.song.tr[0], j = JSON.stringify, L = new Float32Array(128), R = new Float32Array(128), run = s => { for (let i = 0; i < s * 345; i++) c.render(L, R); }, P = k => c.t[0].e.a.dv.getInt16(303056 + k * 2, true);
  c.msg({ t: 'voice', i: 0, v: v('SOFT PAD') }); ok('tells the page the voice’s own', j(last.own[0]) === '[[80,95],[null,null]]', last.own[0]);
  c.msg({ t: 'env', i: 0, slot: 0, v: [10, null] }); c.msg({ t: 'sync' }); ok('set and sent', P(1) === 10 && P(4) === 95 && j(t().en) === '[10,null]', t());
  c.msg({ t: 'stack', i: 0, v: v('PIANO'), en: [null, 30] }); ok('the second voice has its own', j([t().en, t().wn]) === '[[10,null],[null,30]]' && c.t[0].e.b.dv.getInt16(303056 + 8, true) === 30 && P(4) === 95);
  const song = JSON.parse(j(last.song)); c.msg({ t: 'voice', i: 0, v: v('ORGAN') }); ok('another voice starts from its own, the second stays', j([t().en, t().wn]) === '[[null,null],[null,30]]' && P(1) === 2, t()); c.msg({ t: 'load', song }); ok('a saved song brings them back', P(1) === 10 && j(t().wn) === '[null,30]' && c.t[0].e.b.dv.getInt16(303056 + 8, true) === 30);
  c.msg({ t: 'voice', i: 0, v: 1000 }); ok('a kit has none', j(last.own[0][0]) === '[null,null]' && t().w === null); c.msg({ t: 'env', i: 0, slot: 0, v: [5, 5] }); c.msg({ t: 'on', i: 0, id: 1, n: 36, v: 100 }); run(.2);
  const l = D.loops[0]; c.msg({ t: 'load', song: { bpm: l.bpm, bars: 4, spb: l.spb, sw: l.sw, tr: [...l.tr.map(x => ({ ...x, mute: false })), null] } }); ok('a loop brings its own', c.t.slice(0, 4).every((x, i) => x.e.a.drum || !l.tr[i].P || x.e.a.dv.getInt16(303058, true) === l.tr[i].P[1]));
}
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8098);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([['phone', 393, 720, 1], ['small', 360, 640, 1], ['tablet', 820, 1100, 1], ['narrow', 1050, 700, 0], ['desk', 1440, 800, 0]].map(async ([name, width, height, touch]) => {
    const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 2 })).newPage(), say = (n, x, e) => ok(`${name}: ${n}`, x, e); p.setDefaultTimeout(8000); p.on('pageerror', e => say('error', false, e.message));
    const start = async () => { await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(250); };
    const sheet = width <= 1100, t5 = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song.tr[4]))), vals = () => p.$$eval('#env b', x => x.map(y => y.textContent).join()), open = async () => { if (sheet) await p.click('#tracks .tr:nth-child(5) .vb'); }, wait = n => p.waitForTimeout(n);
    const pick = async (c, n) => { await p.selectOption('#cat', c); await p.locator('#voices .row', { hasText: new RegExp(`^${n}$`) }).click(); await wait(120); };
    const drag = async (k, f) => { const r = await p.locator('#env .fx').nth(k).boundingBox(), y = r.y + r.height / 2; await p.mouse.move(r.x + r.width * .3, y); await p.mouse.down(); await p.mouse.move(r.x + r.width * f, y, { steps: 3 }); await p.mouse.up(); await wait(120); };
    await p.addInitScript(() => { if (!localStorage.getItem('skooper-controls')) localStorage.setItem('skooper-controls', JSON.stringify({ 2150: 0, 2151: 1, 2152: 2 })); }); // what the 37's second bank did before
    await p.goto('http://localhost:8098/'); await start(); await open(); await pick('Pads', 'SOFT PAD'); say('shows the voice’s own', await vals() === '331 ms,982 ms', await vals()); say('no way back needed yet', await p.isDisabled('#env .b'));
    await drag(0, .05); await drag(1, .97); let s = await t5(); say('sliders move', s.en[0] < 12 && s.en[1] > 118, s.en); const was = await vals();
    say('you hear it', await p.evaluate(() => skooper.state.on.length + skooper.state.pk[4]) > 0);
    await pick('Pads', 'WARM PAD'); say('another voice has its own', (await t5()).en.join() === ',' && await vals() !== was); await pick('Pads', 'SOFT PAD'); say('and the first one remembers', (await t5()).en.join() === s.en.join() && await vals() === was, await vals());
    await p.click('#stk'); say('hidden until a second voice is picked', !await p.isVisible('#env')); await pick('Pads', 'WARM PAD'); await drag(1, .1); let q = await t5(); say('sets the second voice alone', q.en.join() === s.en.join() && q.wn[1] < 20, [q.en, q.wn]); await p.click('#sks button:first-child'); say('back on the first', await vals() === was);
    const bad = await p.evaluate(() => { const P = document.querySelector('.voices').getBoundingClientRect(), o = []; for (const l of document.querySelectorAll('#env .fx')) { const a = l.querySelector('span').getBoundingClientRect(), b = l.querySelector('b').getBoundingClientRect(), r = l.getBoundingClientRect(); if (a.right > b.left || b.right > r.right || r.right > P.right) o.push(l.textContent); } return o; }); say('the text fits', !bad.length, bad);
    say('room for the list', (await p.locator('#voices').boundingBox()).height > 100, await p.locator('#voices').boundingBox()); say('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.waitForTimeout(2400); await p.screenshot({ path: `/tmp/env-${name}-stack.png` });
    await p.click('#stk'); await wait(100); await p.screenshot({ path: `/tmp/env-${name}.png` });
    // the SMK-37: bank B, knobs 1 and 2. Knob 3 stays as it was
    const knob = (a, x) => p.evaluate(([a, x]) => skooper.midiMsg({ data: [0xb0, a, x] }, { name: 'Felucca' }), [a, x]); const fx0 = (await t5()).fx.join(); await knob(103, 62); await wait(400); q = await t5(); say('a small turn moves it a little', q.en[1] < s.en[1] && q.en[1] > s.en[1] - 9 && q.fx.join() === fx0, [s.en, q.en]);
    for (let x = 60; x >= 0; x -= 2) await knob(103, x); await wait(400); say('and it reaches the end', (await t5()).en[1] === 0, (await t5()).en); for (let x = 66; x < 128; x += 2) await knob(102, x); await knob(102, 127); await wait(400); say('knob 1 is attack', (await t5()).en[0] === 127, (await t5()).en); await knob(72, 66); await wait(400); say('the first bank still moves Reso', (await t5()).fx[2] > 0 && (await t5()).en[0] === 127);
    if (sheet) { await p.click('#vx'); await knob(102, 120); say('shown when the list is closed', /^Attack /.test(await p.textContent('#toast')), await p.textContent('#toast')); await wait(400); }
    s = await t5(); await wait(500); await p.reload(); await start(); say('kept after a reload', (await t5()).en.join() === s.en.join()); await open(); await pick('Pads', 'WARM PAD'); await pick('Pads', 'SOFT PAD'); say('the voice remembers after a reload', (await t5()).en.join() === s.en.join(), (await t5()).en);
    await p.click('#env .b'); await wait(120); say('back to its own', (await t5()).en.join() === ',' && await vals() === '331 ms,982 ms'); await pick('Pads', 'WARM PAD'); await pick('Pads', 'SOFT PAD'); say('and it stays there', (await t5()).en.join() === ',');
    await pick('Bass', 'FM BASS'); say('FM voices show theirs', /s,.*s/.test(await vals()), await vals()); await p.selectOption('#cat', 'Drum kits'); await p.click('#voices .row >> nth=0'); await wait(100); say('none for a kit', !await p.isVisible('#env'));
    await p.close();
  }));
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
