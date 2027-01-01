// Two stacked voices on a track: the sound in Node, then choosing, previewing and blending on a phone, a tablet and two computers.
const fs = require('fs'), vm = require('vm'), http = require('http'), path = require('path'), { chromium } = require('playwright-core');
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
const ctx = { WebAssembly, console, Map, Set }; vm.createContext(ctx); vm.runInContext(fs.readFileSync('docs/worklet.js', 'utf8') + ';this.Core=Core', ctx);
const D = JSON.parse(fs.readFileSync('docs/data.json')), L = new Float32Array(128), R = new Float32Array(128), v = n => D.sounds.findIndex(s => s[1] === n);
let last; const mk = () => new ctx.Core(fs.readFileSync('docs/engine.wasm'), m => { if (m.t === 'song') last = m.song; });
const run = (c, sec) => { const o = []; for (let i = 0; i < sec * 44100 / 128; i++) { c.render(L, R); o.push(...L); } return o; };
const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length), jump = a => a.reduce((m, x, i) => i ? Math.max(m, Math.abs(x - a[i - 1])) : 0, 0);
const A = v('PIANO'), B = v('VOX LEAD');
const note = (one, two, mix, drum) => { const c = mk(); c.msg({ t: 'voice', i: 0, v: one }); if (two !== null) { c.msg({ t: 'stack', i: 0, v: two }); c.msg({ t: 'mix', i: 0, v: mix }); } run(c, .3); c.msg({ t: 'on', i: 0, id: 1, n: drum ? 36 : 60, v: 100 }); return run(c, .5); };
const same = (a, b) => rms(a.map((x, i) => x - b[i])) / rms(b);
{
  const a = note(A, null), b = note(B, null), m = note(A, B, 50);
  ok('left end is the first voice', same(note(A, B, 0), a) < .01); ok('right end is the second', same(note(A, B, 100), b) < .02, same(note(A, B, 100), b));
  ok('the middle is both', same(m, a.map((x, i) => (x + b[i]) * Math.SQRT1_2)) < .02); const k = note(1000, 1005, 50, true); ok('drum kits stack', rms(k) > .01 && same(k, note(1000, null, 0, true)) > .1);
  let c = mk(); c.msg({ t: 'voice', i: 0, v: A }); c.msg({ t: 'stack', i: 0, v: 1000 }); ok('no kit on a synth voice', c.t[0].w === null); c.msg({ t: 'stack', i: 0, v: B }); c.msg({ t: 'voice', i: 0, v: 1000 }); ok('changing to a kit drops the second voice', last.tr[0].w === null);
  c = mk(); c.msg({ t: 'voice', i: 0, v: B }); c.msg({ t: 'on', i: 0, id: 1, n: 60, v: 100 }); const calm = jump(run(c, .6)); let t = performance.now(); c.msg({ t: 'stack', i: 0, v: B }); console.log('     ms to add a voice', (performance.now() - t).toFixed(1)); c.msg({ t: 'mix', i: 0, v: 100 }); run(c, .1); ok('a held note gets the new voice', rms(run(c, .3)) > .01);
  const sweep = []; for (let x = 100; x >= 0; x -= 10) { c.msg({ t: 'mix', i: 0, v: x }); sweep.push(...run(c, .03)); } ok('no clicks while blending', jump(sweep) < calm * 2.5, [jump(sweep), calm]);
  c.msg({ t: 'off', i: 0, id: 1 }); run(c, 6); ok('falls silent', rms(run(c, .5)) < 1e-4);
  c.msg({ t: 'stack', i: 0, v: null }); ok('back to one', last.tr[0].w === null && !c.t[0].e.b); c.msg({ t: 'undo' }); ok('undo brings it back', last.tr[0].w === B && last.tr[0].b === 0, last.tr[0]);
  c = mk(); c.msg({ t: 'voice', i: 0, v: A }); c.msg({ t: 'rec', i: 0 }); run(c, 2.2); c.msg({ t: 'hear', i: 0, n: 60, d: .5 }); ok('the preview sounds', rms(run(c, .3)) > .001); run(c, 1); c.msg({ t: 'rec', i: 0 }); ok('and is never recorded, or left on', !last.tr[0].ev.length && !c.t[0].cnt.size);
  c = mk(); for (let i = 0; i < 5; i++) { c.msg({ t: 'voice', i, v: A }); c.msg({ t: 'stack', i, v: B }); for (const n of [60, 64, 67]) c.msg({ t: 'on', i, id: n, n, v: 100 }); } t = performance.now(); run(c, 5); console.log('     CPU % with all five tracks stacked', ((performance.now() - t) / 50).toFixed(1));
}
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8097);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([['phone', 393, 720, 1], ['small', 360, 640, 1], ['tablet', 820, 1100, 1], ['narrow', 1050, 700, 0], ['desk', 1440, 800, 0]].map(async ([name, width, height, touch]) => {
    const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 2 })).newPage(), say = (n, x, e) => ok(`${name}: ${n}`, x, e); p.setDefaultTimeout(8000); p.on('pageerror', e => say('error', false, e.message));
    const start = async () => { await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(250); };
    await p.goto('http://localhost:8097/'); await start(); const sheet = width <= 1100, t5 = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song.tr[4]))), on = () => p.evaluate(() => skooper.state.on.length), vis = s => p.isVisible(s);
    const shut = await p.evaluate(() => document.querySelector('#app').scrollHeight);
    if (sheet) { say('list is closed at first', !await vis('.voices')); await p.click('#tracks .tr:nth-child(5) .vb'); }
    say('list open, no fader yet', await vis('#voices') && !await vis('#sk')); const one = (await t5()).v;
    await p.click('#stk'); say('asks for a second voice', await vis('#sks') && !await vis('#mix') && !await p.locator('#cat option:has-text("Drum kits")').count());
    await p.selectOption('#cat', 'Pads'); await p.click('#voices .row >> nth=1'); await p.waitForTimeout(120); let s = await t5();
    say('stacked', s.v === one && D.sounds[s.w]?.[0] === 'Pads' && s.b === 50, s); say('previews the pick', await on() === 1, await on()); say('fader shows', await vis('#mix')); await p.waitForTimeout(1100); say('preview ends', await on() === 0);
    const r = await p.locator('#mix').boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width * .8, r.y + r.height / 2, { steps: 4 }); await p.waitForTimeout(120); say('sounds while dragging', await on() === 1); await p.mouse.up(); await p.waitForTimeout(1200); s = await t5(); say('blend moved, sound stopped', s.b > 70 && s.b < 95 && await on() === 0, s.b);
    await p.click('#sks button:first-child'); await p.selectOption('#cat', 'Keys'); await p.click('#voices .row >> nth=0'); await p.waitForTimeout(100); const q = await t5(); say('changes the first, keeps the second', D.sounds[q.v][0] === 'Keys' && q.w === s.w && q.b === s.b, q);
    const k = await p.locator('#kb [data-k="0"]').boundingBox(); if (k.y + k.height <= height) { const a = await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#kb'), [k.x + 5, k.y + k.height * .8]); say('keys stay free to play', a); }
    const bad = await p.evaluate(() => { const P = document.querySelector('.voices').getBoundingClientRect(); return [...document.querySelectorAll('.vhd *,#sk,#sk *,#cat')].filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(); return r.left < P.left || r.right > P.right + .5 || r.bottom > P.bottom || e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON'; }).map(e => e.id || e.textContent); }); say('everything fits the list', !bad.length, bad);
    say('room for the list', (await p.locator('#voices').boundingBox()).height > 100, await p.locator('#voices').boundingBox()); say('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: `/tmp/stack-${name}.png` });
    await p.waitForTimeout(500); await p.reload(); await start(); s = await t5(); say('kept after a reload', s.v === q.v && s.w === q.w && s.b === q.b, s);
    say('track shows both names', (await p.textContent('#tracks .tr:nth-child(5) .vb')).includes(' + ') && (await p.locator('#tracks .tr:nth-child(5) .vs').inputValue()) === 'both');
    if (sheet) { await p.click('#tracks .tr:nth-child(5) .vb'); }
    await p.click('#stk'); await p.waitForTimeout(80); say('off again, fader gone', (await t5()).w === null && !await vis('#sk')); await p.click('#undo'); await p.waitForTimeout(80); say('undo', (await t5()).w === q.w && await vis('#mix'));
    if (sheet) { await p.click('#vx'); say('Done closes it', !await vis('.voices')); say('page is as it was', await p.evaluate(() => document.querySelector('#app').scrollHeight) === shut); }
    await p.click('#tracks .tr:nth-child(4) .num'); if (sheet) await p.click('#tracks .tr:nth-child(4) .vb'); await p.click('#stk'); say('a kit stacks with kits only', (await p.$$eval('#cat option', o => o.map(x => x.value).join())) === 'Sampled,Drum kits' && await p.$$eval('#voices .row', r => r.every(x => +x.dataset.v >= 1000))); await p.click('#voices .row >> nth=3'); await p.waitForTimeout(80); say('kits stacked', await p.evaluate(() => skooper.song.tr[3].w) === 1003);
    await p.click(sheet ? '#vx' : '#tracks .tr:nth-child(5) .num'); await p.click('#loops .row >> nth=3'); await p.waitForTimeout(150); say('a loop brings its own voices and leaves track 5', await p.evaluate(() => skooper.song.tr.map(t => t.w === null).join()) === 'true,true,true,true,false');
    await p.close();
  }));
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
