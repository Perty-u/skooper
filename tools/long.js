// Loops of up to 16 bars: the redone ones, how they come in, and your own track under them. In Node, then in Chrome on a phone and a computer.
const fs = require('fs'), http = require('http'), path = require('path'), { chromium } = require('playwright-core'), { redo } = require('./arrange');
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
const D = JSON.parse(fs.readFileSync('docs/data.json')), Z = JSON.parse(fs.readFileSync('docs/samples.json')), Core = new Function(fs.readFileSync('docs/worklet.js', 'utf8') + ';return Core')(), N = D.sounds.length, K = D.kits.length, L = new Float32Array(128), R = new Float32Array(128);
const meta = Object.fromEntries([...Z.voices.map((v, i) => [N + i, { r: v.r }]), ...Z.kits.map((v, i) => [1000 + K + i, {}])]);
{
  const long = D.loops.filter(l => redo[l.n]), bad = [], bars = l => l.tr.map(t => new Set(t.ev.map(e => Math.floor(e[0] / l.spb))).size);
  ok('every redone loop is there', long.length === Object.keys(redo).length, long.length);
  for (const l of long) {
    if (l.bars !== 16 || !l.tr.some(t => meta[t.v])) bad.push([l.n, l.bars]);
    for (const [k, t] of l.tr.entries()) { const max = t.v < 1000 && !meta[t.v] ? 127 : 110; for (const e of t.ev) if (!(e[0] >= 0 && e[0] < 16 * l.spb && e[1] > 15 && e[1] <= max && e[2] > 0 && e[2] < 128 && e[3] > 0)) bad.push([l.n, k, e]); if (t.ev.length > 8000) bad.push([l.n, 'too long to save']); }
    const b = bars(l); if (b[0] < 8 || b[1] < 16 || b[3] < 16) bad.push([l.n, b]);
    const same = (a, b) => JSON.stringify(l.tr[3].ev.filter(e => e[0] >= a * l.spb && e[0] < (a + 4) * l.spb).map(e => [+(e[0] - a * l.spb).toFixed(2), e[1]])) === JSON.stringify(l.tr[3].ev.filter(e => e[0] >= b * l.spb && e[0] < (b + 4) * l.spb).map(e => [+(e[0] - b * l.spb).toFixed(2), e[1]])); if (same(0, 4)) bad.push([l.n, 'drums repeat']);
  }
  ok('all 16 bars are filled, and nothing is out of range', !bad.length, bad.slice(0, 5)); ok('the others are as they were', D.loops.filter(l => !redo[l.n]).every(l => !l.bars && l.tr.every(t => !meta[t.v] && t.ev.every(e => e[0] < 64))));
}
{
  let last; const c = new Core(fs.readFileSync('docs/engine.wasm'), m => { if (m.t === 'song') last = m.song; }, meta), run = s => { for (let i = 0; i < s * 344.5; i++) c.render(L, R); }, ld = (l, x = {}) => c.msg({ t: 'load', song: { bpm: 120, bars: l.bars || 4, spb: l.spb, sw: l.sw, tr: [...l.tr, null] }, play: true, ...x }), by = n => D.loops.find(l => l.n === n);
  ld(by('Techno')); c.msg({ t: 'rec', i: 4 }); run(.3); c.msg({ t: 'on', i: 4, id: 1, n: 60, v: 100 }); run(.2); c.msg({ t: 'off', i: 4, id: 1 }); c.msg({ t: 'rec', i: 4 }); const one = last.tr[4].ev.length;
  run(8.2); const p0 = c.pos; ld(by('Funk')); run(0); ok('a new loop comes in on the beat, in its first bars', Math.abs((p0 - c.pos) % 64) < 1e-6 && c.pos < 64 && p0 > 64, [p0, c.pos]); ok('16 bars', c.len === 256 && last.bars === 16);
  ok('your 4 bars go on through all 16', one === 1 && last.tr[4].ev.length === 4 && new Set(last.tr[4].ev.map(e => e[0] % 64)).size === 1, last.tr[4].ev);
  run(10); ok('plays on past bar 4', c.pos > 64 && c.pos < 256); c.msg({ t: 'bars', v: 4 }); ok('4 keeps the first 4 bars', c.len === 64); c.msg({ t: 'bars', v: 16 }); ok('and 16 brings the rest back', last.tr[1].ev.length === by('Funk').tr[1].ev.length);
  ld(by('Techno')); c.msg({ t: 'bars', v: 16 }); ok('a 4 bar loop repeats in 16', last.tr[0].ev.length === 4 * by('Techno').tr[0].ev.length);
  ok('its balance goes with the sound', (ld(by('Funk')), c.t[1].lv !== 0) && (c.msg({ t: 'voice', i: 1, v: 3 }), c.t[1].lv === 0)); ld(by('Xmas waltz')); ok('waltz: 16 bars of 3', c.len === 192 && c.pos < 48 + 1, c.pos);
}
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' }; let slow = 0, down = false;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join('docs', u === '/' ? 'index.html' : u), bin = u.endsWith('.bin'); setTimeout(() => { if (!fs.existsSync(f) || down && bin) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }, bin ? slow : 0); }).listen(8121);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [name, width, height, touch] of [['phone', 360, 640, 1], ['desk', 1440, 800, 0]]) {
    const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch })).newPage(), say = (n, x, e) => ok(`${name}: ${n}`, x, e); p.setDefaultTimeout(9000); p.on('pageerror', e => say('error', false, e.message));
    const start = async () => { await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(250); }, pick = n => p.evaluate(n => [...document.querySelectorAll('#loops > .row')].find(e => e.firstChild.textContent === n).click(), n), S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), on = () => p.evaluate(() => document.querySelector('#loops [aria-current=true]')?.firstChild.textContent), busy = () => p.evaluate(() => document.querySelector('#loops [aria-busy]')?.firstChild.textContent ?? '');
    await p.goto('http://localhost:8121/'); await start(); await pick('Techno'); await p.waitForTimeout(200);
    slow = 900; await pick('Reggae'); await p.waitForTimeout(500); say('waits for the sounds while the old loop plays on', (await S()).bars === 4 && await on() === 'Techno' && await busy() === 'Reggae' && await p.evaluate(() => skooper.state.play && Math.max(...skooper.state.pk) > .01) && /Reggae starts when/.test(await p.textContent('#toast')), [await on(), await busy(), await p.textContent('#toast')]);
    await p.waitForFunction(() => skooper.song.bars === 16); await p.waitForTimeout(1500); say('then comes in complete', await on() === 'Reggae' && !await busy() && await p.evaluate(() => skooper.state.play && skooper.state.pos < 128 && skooper.state.pk.slice(0, 4).filter(x => x > .001).length > 1), await p.evaluate(() => skooper.state)); say('16 is lit', await p.getAttribute('#bars [data-v="16"]', 'aria-pressed') === 'true');
    await pick('Jazz trio'); await p.waitForTimeout(150); await pick('Acid'); await p.waitForTimeout(3500); say('picking another one calls it off', await on() === 'Acid' && !await busy() && (await S()).bars === 4, [await on(), await busy()]); slow = 0;
    down = true; await pick('Hero field'); await p.waitForFunction(() => skooper.song.bars === 16); say('loads even if its sounds can’t', await on() === 'Hero field' && /didn’t load/.test(await p.textContent('#toast')), await p.textContent('#toast')); down = false; await pick('Hero field'); await p.waitForTimeout(1500); say('and picking it again gets them', await p.evaluate(() => skooper.state.pk[2] > .001 || skooper.state.pk[0] > .001));
    await p.click('#bars [data-v="4"]'); await p.waitForTimeout(150); say('4 bars', (await S()).bars === 4); await p.click('#bars [data-v="16"]'); await p.waitForTimeout(150); say('16 bars', (await S()).bars === 16);
    await p.click('#lsave'); await p.fill('#mln', 'Long one'); await p.keyboard.press('Enter'); await p.waitForTimeout(600); await p.reload(); await start(); await pick('Techno'); await p.waitForTimeout(150); await p.click('#mine .row'); await p.waitForTimeout(250); const s = await S(); say('a saved one comes back whole', s.bars === 16 && s.tr[0].lv === D.loops.find(l => l.n === 'Hero field').tr[0].lv && Math.max(...s.tr[3].ev.map(e => e[0])) > 250, [s.bars, s.tr[0].lv]);
    const r = await p.evaluate(() => [...document.querySelectorAll('.bar button,.bar select')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).every((r, i, a) => r.right <= innerWidth && r.left >= 0 && a.every((q, j) => j <= i || r.right <= q.left + 1 || q.right <= r.left + 1 || r.bottom <= q.top + 1 || q.bottom <= r.top + 1))); say('the top row fits', r); await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
