const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8110);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, e);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const one = async (name, o) => {
    const c = await b.newContext(o), p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    // a stand-in MIDI keyboard
    await p.addInitScript(() => { const i = { name: 'FM-1', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', i]]) }); window.fake = (...d) => i.onmidimessage({ data: d }); });
    await p.goto('http://localhost:8110/'); await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(500);
    const S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), st = () => p.evaluate(() => skooper.state);
    ok(name + ' MIDI name shown', (await p.textContent('#midi')).includes('FM-1'));
    await p.click('#loops .row:nth-of-type(6)'); await p.waitForFunction(() => skooper.song.bars === 16); await p.waitForTimeout(600); // its Rhodes downloads first
    let s = await S(); ok(name + ' loop loads and plays', (await st()).play && s.tr[0].ev.length > 0, s.bpm + ' ' + (await st()).pk.map(x => x.toFixed(2)));
    const a = (await st()).pos, t0 = Date.now(); await p.waitForTimeout(1500); ok(name + ' clock runs in real time', Math.abs(((await st()).pos - a) / (s.bpm / 15) - (Date.now() - t0) / 1000) < 0.15);
    // record track 5 from the MIDI keyboard
    await p.click('#tracks .tr:nth-child(5) .r'); await p.waitForFunction(() => skooper.state.rec === 4); await p.evaluate(() => fake(0x90, 72, 100)); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/${name}-rec.png` }); await p.evaluate(() => fake(0x80, 72, 0)); await p.waitForFunction(() => skooper.song.tr[4].ev.length, null, { timeout: 4000 }).catch(() => {});
    s = await S(); ok(name + ' MIDI note recorded', s.tr[4].ev.length === 1 && s.tr[4].ev[0][1] === 72, JSON.stringify(s.tr[4].ev));
    await p.click('#tracks .tr:nth-child(5) .r');
    // chord + arp
    await p.click('#types [data-v=key]'); await p.click('#amode [data-v=steps]'); await p.evaluate(() => { fake(0x90, 60, 90); }); await p.waitForTimeout(1500); await p.screenshot({ path: `/tmp/${name}-chord.png`, fullPage: true }); ok(name + ' arp sounds', (await st()).pk[4] > 0.01); await p.evaluate(() => fake(0x80, 60, 0));
    await p.click('#aon'); await p.click('#con'); s = await S(); ok(name + ' chords off', s.chord === 'off');
    const sw = () => p.evaluate(() => ['con', 'aon'].map(i => document.getElementById(i).getAttribute('aria-checked') + document.getElementById(i).textContent).join()); ok(name + ' switches show off', await sw() === 'falseOff,falseOff' && !await p.locator('#types [aria-pressed=true],#amode [aria-pressed=true]').count(), await sw());
    await p.click('#amode [data-v=random]'); await p.click('#types [data-v=m7]'); ok(name + ' picking a kind turns the switch on', await sw() === 'trueOn,trueOn', await sw()); await p.click('#aon'); await p.click('#con'); await p.click('#aon'); await p.click('#con'); s = await S();
    ok(name + ' switches bring back the last pick', s.chord === 'm7' && s.tr.some(t => t.arp.mode === 'random') && await sw() === 'trueOn,trueOn', s.chord); await p.click('#aon'); await p.click('#con');
    // drums
    await p.click('#tracks .tr:nth-child(4) .num'); ok(name + ' drum keys labelled', (await p.textContent('#kb')).includes('Snare') && (await p.textContent('#kb')).includes('Cow\u00adbell'));
    await p.evaluate(() => { fake(0x90, 60, 100); fake(0x99, 38, 100); }); await p.waitForTimeout(60); await p.screenshot({ path: `/tmp/${name}-drum.png`, fullPage: true }); await p.evaluate(() => { fake(0x80, 60, 0); fake(0x89, 38, 0); });
    await p.click('#tracks .tr:nth-child(4) .m'); await p.click('#tracks .tr:nth-child(5) .ct button:nth-child(3)'); await p.click('#tup'); await p.click('#bars [data-v="8"]'); await p.waitForTimeout(300);
    s = await S(); ok(name + ' mute, clear, tempo, 8 bars', s.tr[3].mute && !s.tr[4].ev.length && s.bpm === 123 && s.bars === 8, `${s.bpm} ${s.bars}`);
    await p.click('#undo'); await p.waitForTimeout(200); ok(name + ' undo', (await S()).tr[4].ev.length === 1);
    const evs = async () => (await S()).tr.map(t => t.ev.length).join(); const was = await evs();
    await p.click('#call'); await p.waitForTimeout(200); ok(name + ' clear all', await evs() === '0,0,0,0,0' && await p.isDisabled('#call'), await evs()); await p.click('#undo'); await p.waitForTimeout(200); ok(name + ' undo clear all', await evs() === was, was);
    if (await p.isVisible('#tracks .tr:nth-child(2) .vs')) await p.selectOption('#tracks .tr:nth-child(2) .vs', '1005'); else { await p.click('#tracks .tr:nth-child(2) .vb'); await p.selectOption('#cat', 'Drum kits'); await p.click('#voices .row >> nth=5'); await p.click('#vx'); } await p.waitForTimeout(200); ok(name + ' drum kit on another track', (await S()).tr[1].v === 1005);
    const now = await S(); await p.click('#tracks .tr:nth-child(1) .num'); await p.click('#kmode [data-v="1"]'); await p.click('#types [data-v=m7]'); await p.selectOption('#key', '7'); await p.click('#click'); await p.click('#reset'); await p.waitForTimeout(300); s = await S();
    ok(name + ' reset', s.bpm === 120 && s.bars === 4 && s.key === 4 && s.chord === 'off' && !s.steps && s.tr[4].v === 114 && !s.tr[4].ev.length && s.tr[0].v === 15 && !s.tr[3].mute && !(await st()).play && await p.textContent('#kt') === 'Keys: VOX LEAD' && (await p.textContent('#loops [aria-current=true]')).includes('Indie electro') && await p.getAttribute('#click', 'aria-pressed') === 'false', JSON.stringify([s.bpm, s.bars, s.key, s.chord, s.steps, s.tr.map(t => t.v), await p.textContent('#kt')]));
    await p.screenshot({ path: `/tmp/${name}-reset.png` });
    await p.click('#undo'); await p.waitForTimeout(300); s = await S(); ok(name + ' undo reset', s.bpm === now.bpm && s.steps && s.key === 7 && s.tr.map(t => t.v + '.' + t.ev.length).join() === now.tr.map(t => t.v + '.' + t.ev.length).join());
    await p.click('#kmode [data-v="0"]'); await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => window.skooper); ok(name + ' song survives reload', await p.evaluate(() => JSON.parse(localStorage['skooper-song']).tr[1].v === 1005));
    ok(name + ' no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    ok(name + ' no errors', !errs.filter(e => !/fonts|ERR_/.test(e)).length, errs.join(' / ')); await c.close();
  };
  try { await Promise.all([one('desk', { viewport: { width: 1366, height: 860 } }), one('phone', { viewport: { width: 393, height: 830 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })]); } catch (e) { console.log(String(e).slice(0, 700)); }
  await b.close(); srv.close();
})();
