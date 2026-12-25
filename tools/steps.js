const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(8096);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, e);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([['p', 393, 720], ['d', 1366, 860]].map(async ([n, w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: n === 'd' ? 1 : 2, isMobile: n !== 'd', hasTouch: n !== 'd' })).newPage(); p.on('pageerror', e => console.log(n, 'ERR', e.message));
    await p.addInitScript(() => { const i = { name: 'FM-1', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', i]]) }); window.fake = (...d) => i.onmidimessage({ data: d }); });
    await p.goto('http://localhost:8096/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400);
    const play = async a => { await p.evaluate(a => fake(0x90, a, 100), a); await p.waitForTimeout(80); const r = await p.evaluate(() => [...bigOn()].sort((x, y) => x - y).join('.')); await p.evaluate(a => fake(0x80, a, 0), a); await p.waitForTimeout(60); return r; };
    await p.evaluate(() => { window.bigOn = () => skooper.state.on; });
    ok(n + ' normal by default', await play(60) === '60');
    await p.selectOption('#key', '7'); await p.click('#kmode [data-v="1"]');
    const got = []; for (const k of [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72]) got.push(await play(k));
    // the notes the real Skoop engine played for these keys with KEY = G (MIDI 53 up), and an octave of the same below
    ok(n + ' matches Skoop in G major', got.join() === '55,57,59,60,62,64,66,67,69,71,72,74,76,78,79', got.join());
    await play(49); ok(n + ' black key picks Major', (await p.evaluate(() => skooper.song.chord)) === 'M'); ok(n + ' chord on a step', await play(60) === '67.71.74', await play(60));
    await play(68); ok(n + ' G♯ picks m7', (await p.evaluate(() => skooper.song.chord)) === 'm7'); await play(68); ok(n + ' again turns off', (await p.evaluate(() => skooper.song.chord)) === 'off');
    await p.click('#types [data-v=key]'); ok(n + ' in-key chord on a step', await play(62) === '69.72.76'); await play(56);
    await p.evaluate(() => fake(0x90, 60, 100)); await p.evaluate(() => scrollTo(0, 1e5)); await p.waitForTimeout(200); await p.screenshot({ path: `/tmp/st-${n}.png` }); await p.evaluate(() => fake(0x80, 60, 0));
    await p.click('#tracks .tr:nth-child(4) .num'); ok(n + ' drums unaffected', await p.evaluate(() => document.querySelector('#kmode').hidden) && await play(49) !== undefined && (await p.evaluate(() => skooper.song.chord)) === 'M7');
    console.log(n, await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('#kb .k,.gh button')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) })));
  }));
  await b.close(); srv.close();
})().catch(e => { console.log(String(e).slice(0, 500)); process.exit(1); });
