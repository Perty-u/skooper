const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(8096);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, e);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([['p', 393, 720], ['d', 1366, 860]].map(async ([n, w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: n === 'd' ? 1 : 2, isMobile: n !== 'd', hasTouch: n !== 'd' })).newPage(); p.on('pageerror', e => console.log(n, 'ERR', e.message));
    await p.addInitScript(() => { const i = { name: 'FM-1', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', i]]) }); window.fake = (...d) => i.onmidimessage({ data: d }); });
    await p.goto('http://localhost:8096/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400);
    const play = async a => { await p.evaluate(a => fake(0x90, a, 100), a); await p.waitForTimeout(80); const r = await p.evaluate(() => [...bigOn()].sort((x, y) => x - y).join('.')); await p.evaluate(a => fake(0x80, a, 0), a); await p.waitForTimeout(60); return r; };
    await p.evaluate(() => { window.bigOn = () => [...skooper.state.on]; });
    ok(n + ' normal by default', await play(60) === '60');
    await p.selectOption('#key', '7'); await p.click('#kmode [data-v="1"]');
    const got = []; for (const k of [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72]) got.push(await play(k));
    // the notes the real Skoop engine played for these keys with KEY = G (MIDI 53 up), and an octave of the same below
    ok(n + ' matches Skoop in G major', got.join() === '55,57,59,60,62,64,66,67,69,71,72,74,76,78,79', got.join());
    await play(49); ok(n + ' black key picks Major', (await p.evaluate(() => skooper.song.chord)) === 'M'); ok(n + ' chord on a step', await play(60) === '67.71.74', await play(60));
    await play(68); ok(n + ' G♯ picks m7', (await p.evaluate(() => skooper.song.chord)) === 'm7'); await play(68); ok(n + ' again turns off', (await p.evaluate(() => skooper.song.chord)) === 'off');
    // the keyboard under the boat: numbered steps, and it plays
    const lab = () => p.evaluate(() => [...document.querySelectorAll('#kb .oc:first-child .w span')].map(e => e.textContent).join('')); ok(n + ' steps numbered', await lab() === '1234567', await lab());
    const press = async sel => { const b = await p.locator(sel).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height * .85); await p.mouse.down(); await p.waitForTimeout(120); const r = await p.evaluate(() => bigOn().map(x => x % 12).sort((x, y) => x - y).join('.')); await p.mouse.up(); await p.waitForTimeout(80); return r + '/' + await p.evaluate(() => bigOn().length); };
    await p.locator('#kb').scrollIntoViewIfNeeded(); let g = await press('#kb [data-k="4"]'); ok(n + ' keyboard plays step 3', g === '11/0', g);
    await p.click('#types [data-v=key]'); await p.locator('#kb').scrollIntoViewIfNeeded(); g = await press('#kb [data-k="0"]'); ok(n + ' and chords when on', g.split('.').length > 2 && g.endsWith('/0'), g); await p.click('#types [data-v=off]');
    await p.click('#types [data-v=key]'); ok(n + ' in-key chord on a step', await play(62) === '69.72.76'); await play(56);
    await p.evaluate(() => fake(0x90, 60, 100)); await p.evaluate(() => scrollTo(0, 1e5)); await p.waitForTimeout(200); await p.screenshot({ path: `/tmp/st-${n}.png` }); await p.evaluate(() => fake(0x80, 60, 0));
    await p.click('#tracks .tr:nth-child(4) .num'); ok(n + ' drums unaffected', await p.evaluate(() => document.querySelector('#kmode').hidden) && await play(49) !== undefined && (await p.evaluate(() => skooper.song.chord)) === 'M7');
    console.log(n, await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('#kb .k,.kh button')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) })));
    await p.locator('#kb').scrollIntoViewIfNeeded(); g = await p.evaluate(() => { const e = document.querySelector('#kb [data-k="0"]').getBoundingClientRect(); return [e.x + 9, e.y + 9]; }); await p.mouse.move(...g); await p.mouse.down(); await p.waitForTimeout(60); ok(n + ' drum keys play', await p.evaluate(() => !!document.querySelector('#kb .lt'))); await p.mouse.up();
    await p.waitForTimeout(1200); await p.reload(); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(300); ok(n + ' chords off after reopening', await p.evaluate(() => skooper.song.chord === 'off' && skooper.song.steps === true));
  }));
  await b.close(); srv.close();
})().catch(e => { console.log(String(e).slice(0, 500)); process.exit(1); });
