// The SMK-37's 16 pads in DAW mode, with the notes its firmware sends: bank A plays drums, bank B mutes and picks tracks and steps through loops.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8107);
let bad = 0; const ok = (n, x, e = '') => { if (!x) bad = 1; console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : e); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [name, view] of [['computer', { viewport: { width: 1366, height: 650 } }], ['phone', { viewport: { width: 393, height: 720 }, isMobile: true, hasTouch: true }]]) {
    const p = await (await b.newContext(view)).newPage(); p.on('pageerror', e => ok(name + ' error', false, e.message));
    await p.addInitScript(() => {
      window.kb = { name: 'Felucca', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', kb]]) });
      window.sent = []; const f = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (m, ...r) { sent.push(m); return f.call(this, m, ...r); };
    });
    await p.goto('http://localhost:8107/'); await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400);
    const wait = ms => p.waitForTimeout(ms), S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), st = () => p.evaluate(() => ({ play: skooper.state.play, rec: skooper.state.rec })), toast = () => p.textContent('#toast');
    const pad = async (n, v = 100) => { await p.evaluate(([n, v]) => { kb.onmidimessage({ data: [0x99, n, v] }); kb.onmidimessage({ data: [0xd9, 40] }); kb.onmidimessage({ data: [0x89, n, 64] }); }, [n, v]); await wait(120); };
    const top = i => 60 + i, bottom = i => 52 + i, sel = () => p.evaluate(() => [...document.querySelectorAll('.tr')].findIndex(x => x.classList.contains('sel'))), loop = () => p.evaluate(() => +document.querySelector('#loops .row[aria-current=true]')?.dataset.i);
    await p.evaluate(() => { sent.length = 0; }); for (let i = 0; i < 16; i++) await pad(i < 8 ? 44 + i : 28 + i, 50 + i);
    const on = await p.evaluate(() => sent.filter(m => m.t === 'on').map(m => [m.i, m.n, m.v])), off = await p.evaluate(() => sent.filter(m => m.t === 'off').length);
    ok(name + ' 16 pads, 16 drums on the loop’s kit, as hard as you hit', JSON.stringify(on) === JSON.stringify([36, 35, 38, 39, 42, 46, 44, 37, 40, 43, 48, 49, 51, 70, 63, 56].map((n, i) => [3, n, 50 + i])) && off === 16, JSON.stringify(on) + off);
    ok(name + ' your own track stays picked', await sel() === 4);
    await p.evaluate(() => kb.onmidimessage({ data: [0x99, 44, 120] })); await wait(60); ok(name + ' a pad sounds', await p.evaluate(() => skooper.state.pk[3] > .01)); await p.evaluate(() => kb.onmidimessage({ data: [0x89, 44, 64] }));
    await pad(top(3)); ok(name + ' mutes track 4', (await S()).tr[3].mute && await toast() === 'Track 4 muted', await toast()); await pad(44); ok(name + ' says why the pads are silent', (await toast()).includes('is muted'), await toast()); await pad(top(3)); ok(name + ' and back on', !(await S()).tr[3].mute);
    await p.evaluate(() => kb.onmidimessage({ data: [0xb0, 117, 127] })); await wait(150); await pad(44); ok(name + ' says pads are not recorded on track 5', (await st()).rec === 4 && (await toast()).includes('Record that track'), await toast()); await p.evaluate(() => kb.onmidimessage({ data: [0xb0, 117, 127] })); await wait(150);
    for (let i = 0; i < 5; i++) { await pad(bottom(i)); ok(`${name} picks track ${i + 1}`, await sel() === i); }
    for (const i of [5, 6, 7]) await pad(bottom(i)); ok(name + ' spare pads do nothing', await sel() === 4);
    const a = await loop(), y = await p.evaluate(() => scrollY); await pad(top(6)); await p.waitForFunction(() => !document.querySelector('#loops [aria-busy]')); await wait(200); ok(name + ' next loop plays', await loop() === a + 1 && (await st()).play, await loop());
    ok(name + ' and shows in the list without moving the page', await p.evaluate(y => { const r = document.querySelector('#loops .row[aria-current=true]').getBoundingClientRect(), c = document.querySelector('#loops').getBoundingClientRect(); return scrollY === y && r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1; }, y));
    await pad(top(5)); await p.waitForFunction(() => !document.querySelector('#loops [aria-busy]')); await wait(200); ok(name + ' loop back', await loop() === a); const bpm = (await S()).bpm; await pad(top(6)); await p.waitForFunction(() => !document.querySelector('#loops [aria-busy]')); await wait(200); await pad(top(7)); await wait(200); ok(name + ' Undo', (await S()).bpm === bpm && await toast() === 'Undone', await toast());
    for (let i = 0; i < 43; i++) await p.evaluate(() => { kb.onmidimessage({ data: [0x99, 66, 99] }); }); await wait(400); await p.waitForFunction(() => !document.querySelector('#loops [aria-busy]')); await wait(200); ok(name + ' goes round the whole list', await loop() >= 0 && await p.evaluate(() => skooper.state.play));
    // recording a beat with the pads
    await pad(bottom(3)); await p.evaluate(() => document.querySelectorAll('.tr .bt')[3].lastChild.click()); await wait(200); const n0 = (await S()).tr[3].ev.length; await p.evaluate(() => kb.onmidimessage({ data: [0xb0, 117, 127] })); await wait(200); await pad(51); await pad(44); await p.evaluate(() => kb.onmidimessage({ data: [0xb0, 117, 127] })); await wait(200);
    ok(name + ' records the pads on the drum track', (await S()).tr[3].ev.length === n0 + 2, n0 + ' ' + (await S()).tr[3].ev.length);
    await p.click('#midi'); ok(name + ' box explains the pads and fits', await p.isVisible('#mcp') && await p.evaluate(() => { const r = document.querySelector('#mc').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })); await p.screenshot({ path: `/tmp/pads-${name}.png` }); await p.click('#mcx');
    await p.evaluate(() => { kb.name = 'Other'; sent.length = 0; kb.onmidimessage({ data: [0x99, 38, 90] }); }); await wait(60); ok(name + ' other keyboards keep standard drum notes', await p.evaluate(() => sent.some(m => m.t === 'on' && m.n === 38)));
  }
  await b.close(); srv.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
