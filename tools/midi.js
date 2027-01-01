// Checks what the MIDI button says and does: allowed without a keyboard, blocked, question closed or waiting, no MIDI at all.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8093);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : e);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const one = async (name, first, perm, title, phone) => {
    const p = await (await b.newContext(phone ? { viewport: { width: 393, height: 720 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 650 } })).newPage(); p.on('pageerror', e => ok(name + ' error', false, e.message));
    await p.addInitScript(([first, perm]) => {
      window.calls = 0; window.mode = first; window.kb = { name: 'Donner', state: 'connected' }; window.acc = null;
      const q = navigator.permissions.query.bind(navigator.permissions); navigator.permissions.query = d => d.name === 'midi' ? Promise.resolve({ state: perm }) : q(d);
      if (first === 'none') { Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined }); return; }
      navigator.requestMIDIAccess = async () => { calls++; if (mode === 'wait') await new Promise(r => window.allow = r); if (mode === 'no') throw new DOMException('no', 'SecurityError'); return acc = { inputs: new Map(mode === 'ok' ? [['a', kb]] : []) }; };
    }, [first, perm]);
    await p.goto('http://localhost:8093/'); await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(700);
    const n = await p.evaluate(() => calls); await p.click('#midi'); await p.waitForTimeout(700);
    if (first !== 'none') ok(name + ' button asks again', await p.evaluate(() => calls) > n);
    ok(name + ' explains', (await p.textContent('#mhh')) === title && await p.evaluate(() => document.querySelector('#mh').open), await p.textContent('#mhh'));
    ok(name + ' help fits', await p.evaluate(() => { const r = document.querySelector('#mh').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
    await p.screenshot({ path: `/tmp/midi-${name}.png` });
    if (first === 'none') { await p.click('#mhx'); return ok(name + ' closes', !(await p.evaluate(() => document.querySelector('#mh').open))); }
    if (perm === 'denied') { await Promise.all([p.waitForNavigation(), p.click('#mhr')]); return ok(name + ' reloads', true); }
    if (first === 'wait') await p.evaluate(() => { mode = 'ok'; allow(); });
    else if (first === 'empty' && !phone) { await p.click('#mhr'); await p.waitForTimeout(100); ok(name + ' says still not found', await p.textContent('#mhr') === 'Still not found'); await p.evaluate(() => { acc.inputs.set('a', kb); acc.onstatechange(); }); }
    else { await p.evaluate(() => { mode = 'ok'; }); await p.click('#mhr'); }
    await p.waitForTimeout(200);
    ok(name + ' then connects', await p.evaluate(() => !document.querySelector('#mh').open && document.querySelector('#midi').textContent === 'Donner'), await p.textContent('#midi'));
    await p.evaluate(() => kb.onmidimessage({ data: [0x90, 60, 100] })); await p.waitForTimeout(100); ok(name + ' and plays', await p.evaluate(() => [...skooper.state.on].includes(60)));
  };
  // the keyboard's own controls: pitch, mod, and sliders that Skooper has not seen before
  const controls = async (name, view) => {
    const c = await b.newContext(view), p = await c.newPage(); p.on('pageerror', e => ok(name + ' error', false, e.message));
    await p.addInitScript(() => { window.kb = { name: 'Other keys', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', kb]]) }); });
    const start = async () => { await p.goto('http://localhost:8093/'); await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400); };
    const send = (...d) => p.evaluate(d => kb.onmidimessage({ data: d }), d), S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), wait = ms => p.waitForTimeout(ms); await start();
    await send(0xb0, 20, 127); await send(0xb0, 21, 0); await send(0xb0, 22, 64); await wait(400); let s = await S(); const fx = s.tr[4].fx;
    ok(name + ' unknown sliders take Glide, Filter, Reso', fx[0] === 100 && fx[1] === -100 && fx[2] === 50, JSON.stringify(fx)); ok(name + ' screen follows', await p.textContent('#fx .fx:nth-child(1) b') === '100' && (await p.textContent('#toast')).includes('Reso'), await p.textContent('#toast'));
    await send(0xb0, 21, 64); await send(0xb0, 20, 0); await send(0xb0, 22, 0); await wait(350); ok(name + ' and turn off again', (await S()).tr[4].fx.every(x => !x), JSON.stringify((await S()).tr[4].fx));
    await send(0xb0, 7, 0); ok(name + ' volume moves your track', (await S()).tr[4].vol === 0); await send(0xb0, 7, 127); await send(0xb0, 1, 90); await send(0xe0, 0, 100); await send(0x90, 60, 100); await wait(150); ok(name + ' plays with mod and bend', await p.evaluate(() => skooper.state.pk[4] > .001)); await send(0x80, 60, 0); await send(0xe0, 0, 64); await send(0xb0, 1, 0);
    await p.click('#midi'); ok(name + ' name opens the list', await p.locator('#mcl .mcr').count() === 5 && await p.evaluate(() => { const r = document.querySelector('#mc').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), await p.locator('#mcl .mcr').count()); await send(0xb0, 20, 50); await wait(80); await p.screenshot({ path: `/tmp/midi-${name}.png` });
    await p.selectOption('.mcr[data-k="20"] select', { label: 'Volume of track 1' }); await p.click('#mcx'); await send(0xb0, 20, 127); ok(name + ' reassigned', (await S()).tr[0].vol === 100); await send(0xb0, 0, 5); await send(0xb0, 121, 0);
    await wait(500); await start(); await send(0xb0, 20, 0); ok(name + ' remembered after a reload', (await S()).tr[0].vol === 0); await p.click('#midi'); ok(name + ' bank changes ignored', await p.locator('#mcl .mcr').count() === 5); await p.click('#mcr'); ok(name + ' forgets', await p.locator('#mcl .mcr').count() === 0 && await p.isVisible('#mcn')); await c.close();
  };
  // the SMK-37 with Sloop 3 in DAW mode: exactly the numbers its firmware sends, with choices left over from before
  const smk = async name => {
    const c = await b.newContext({ viewport: { width: 1366, height: 650 } }), p = await c.newPage(); p.on('pageerror', e => ok(name + ' error', false, e.message));
    await p.addInitScript(() => { localStorage.setItem('skooper-controls', '{"1":8,"20":1,"21":2,"76":9,"77":10,"2068":1,"2118":9}'); window.kb = { name: 'Felucca', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', kb]]) }); });
    await p.goto('http://localhost:8093/'); await p.waitForFunction(() => window.skooper); await p.mouse.click(2, 2); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400);
    const send = (...d) => p.evaluate(d => kb.onmidimessage({ data: d }), d), S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), wait = ms => p.waitForTimeout(ms);
    for (let i = 0; i < 9; i++) await send(0xb0, 0, i); ok(name + ' says when its map is empty', (await p.textContent('#toast')).includes('same number'), await p.textContent('#toast'));
    for (const cc of [112, 113, 114, 118, 119, 85, 86, 88, 110, 111]) { await send(0xb0, cc, 127); await send(0xb0, cc, 0); }
    ok(name + ' other buttons take no slider', await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('skooper-controls'))).length) === 7);
    // a knob counts from 64 when DAW mode comes on, 2 a click: small turns move a little from wherever the slider is
    const fxv = async () => (await p.evaluate(() => [...document.querySelectorAll('#fx .fx input')].map(x => +x.value))), set = (n, v) => p.evaluate(([n, v]) => { const x = document.querySelectorAll('#fx .fx input')[n]; x.value = v; x.oninput(); }, [n, v]);
    const go = async (cc, from, to) => { for (let v = from; v !== to;) { v = v < to ? Math.min(to, v + 2) : Math.max(to, v - 2); await send(0xb0, cc, v); } };
    for (let i = 0; i < 7; i++) await send(0xb0, 70 + i, 66); ok(name + ' small turns up from 0 stay small', (await fxv()).slice(0, 7).every((x, i) => i === 1 ? x === 0 : x > 0 && x <= 5), String(await fxv()));
    await set(5, 80); await send(0xb0, 75, 64); ok(name + ' small turn down from 80', (await fxv())[5] >= 76 && (await fxv())[5] < 80, String(await fxv())); await go(75, 64, 110); await send(0xb0, 75, 62); { const a = (await fxv())[5]; ok(name + ' DAW mode off and on does not jump', a > 88 && a < 97, String(a)); }
    await go(75, 62, 0); ok(name + ' reaches the low end', (await fxv())[5] === 0, String(await fxv())); await go(75, 0, 64);
    { const t1 = (await S()).tr[0].fx[6]; await p.evaluate(() => document.querySelectorAll('.tr button')[0].click()); await wait(100); const a = (await fxv())[6]; await send(0xb0, 76, 68); const c1 = (await fxv())[6]; ok(name + ' another track starts from its own place', a === t1 && Math.abs(c1 - a) <= 5 && c1 > a, [t1, a, c1].join()); await p.evaluate(() => document.querySelectorAll('.tr button')[document.querySelectorAll('.tr button').length / 5 * 4].click()); await wait(100); }
    for (let i = 0; i < 8; i++) await go(70 + i, i === 6 ? 68 : i === 7 ? 64 : i === 5 ? 64 : 66, 127); await wait(400); let s = await S();
    ok(name + ' knobs move the 8 sliders in order', JSON.stringify(s.tr[4].fx) === '[100,100,100,100,100,100,100,4]', JSON.stringify(s.tr[4].fx));
    for (let i = 0; i < 8; i++) await go(70 + i, 127, 0); ok(name + ' every knob reaches the bottom', String(await fxv()) === '0,-100,0,0,0,0,0,0', String(await fxv())); await go(71, 0, 127); await set(1, 0);
    for (let i = 0; i < 4; i++) await send(0xb0, 20 + i, [0, 32, 64, 127][i]); await wait(300); s = await S();
    ok(name + ' sliders set the volumes', JSON.stringify(s.tr.slice(0, 4).map(t => t.vol)) === '[0,25,50,100]', JSON.stringify(s.tr.map(t => t.vol)));
    await send(0xb0, 26, 100); await send(0xb0, 30, 100); await wait(300); ok(name + ' nothing else moves a sound or the speed', JSON.stringify((await S()).tr[4].fx) === JSON.stringify(s.tr[4].fx) && (await S()).bpm === s.bpm);
    await p.evaluate(() => { window.sent = []; const f = MessagePort.prototype.postMessage; MessagePort.prototype.postMessage = function (m, ...r) { sent.push(m); return f.call(this, m, ...r); }; });
    await send(0xb0, 1, 90); await send(0xe0, 0, 100); ok(name + ' mod and pitch reach the sound', await p.evaluate(() => sent.some(m => m.t === 'mod' && m.v === 90) && sent.some(m => m.t === 'bend' && m.v === 4608)), await p.evaluate(() => JSON.stringify(sent)));
    await send(0xb0, 115, 127); await send(0xb0, 115, 0); await wait(200); ok(name + ' Play starts', await p.evaluate(() => skooper.state.play)); await send(0xb0, 115, 127); await wait(200); ok(name + ' Play stops', !(await p.evaluate(() => skooper.state.play)));
    await send(0xb0, 117, 127); await send(0xb0, 117, 0); await wait(200); ok(name + ' Rec records your track', await p.evaluate(() => skooper.state.rec) === 4); await send(0xb0, 117, 127); await wait(200);
    await p.click('#midi'); const l = await p.locator('#mcl .mcr span').allTextContents(); ok(name + ' list names them', l.length === 15 && l.includes('Knob 1') && l.includes('Slider 4') && l.includes('Mod 1'), l.join()); const opts = k => p.locator(`.mcr[data-k="${k}"] option`).allTextContents(), so = await opts(2068), kn = await opts(2118);
    ok(name + ' sliders offer volumes, knobs the sound', so.length === 7 && so.every(x => /Volume|Nothing/.test(x)) && kn.length === 11 && !kn.some(x => /Volume|Speed/.test(x)), so + ' / ' + kn); await p.screenshot({ path: '/tmp/midi-smk.png' }); await c.close();
  };
  const E = 'MIDI is allowed, but no keyboard was found';
  await Promise.all([smk('smk37'), controls('controls', { viewport: { width: 1366, height: 650 } }), controls('controlsphone', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }), one('empty', 'empty', 'granted', E), one('emptyphone', 'empty', 'granted', E, true), one('blocked', 'no', 'denied', 'MIDI is blocked for this site'), one('closed', 'no', 'prompt', 'MIDI is not allowed yet'), one('waiting', 'wait', 'prompt', 'Choose Allow'), one('nomidi', 'none', '', 'This browser can’t use MIDI')]);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
