// Checks what the MIDI button says and does: allowed without a keyboard, blocked, question closed or waiting, no MIDI at all.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8093);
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
    await p.goto('http://localhost:8093/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(700);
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
    await p.addInitScript(() => { window.kb = { name: 'SMK-37', state: 'connected' }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', kb]]) }); });
    const start = async () => { await p.goto('http://localhost:8093/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(400); };
    const send = (...d) => p.evaluate(d => kb.onmidimessage({ data: d }), d), S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), wait = ms => p.waitForTimeout(ms); await start();
    await send(0xb0, 20, 127); await send(0xb0, 21, 0); await send(0xb0, 22, 64); await wait(400); let s = await S(); const fx = s.tr[4].fx;
    ok(name + ' unknown sliders take Glide, Filter, Reso', fx[0] === 100 && fx[1] === -100 && fx[2] === 50, JSON.stringify(fx)); ok(name + ' screen follows', await p.textContent('.fx:nth-child(1) b') === '100' && (await p.textContent('#toast')).includes('Reso'), await p.textContent('#toast'));
    await send(0xb0, 21, 64); await send(0xb0, 20, 0); await send(0xb0, 22, 0); await wait(350); ok(name + ' and turn off again', (await S()).tr[4].fx.every(x => !x), JSON.stringify((await S()).tr[4].fx));
    await send(0xb0, 7, 0); ok(name + ' volume moves your track', (await S()).tr[4].vol === 0); await send(0xb0, 7, 127); await send(0xb0, 1, 90); await send(0xe0, 0, 100); await send(0x90, 60, 100); await wait(150); ok(name + ' plays with mod and bend', await p.evaluate(() => skooper.state.pk[4] > .001)); await send(0x80, 60, 0); await send(0xe0, 0, 64); await send(0xb0, 1, 0);
    await p.click('#midi'); ok(name + ' name opens the list', await p.locator('#mcl .mcr').count() === 5 && await p.evaluate(() => { const r = document.querySelector('#mc').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), await p.locator('#mcl .mcr').count()); await send(0xb0, 20, 50); await wait(80); await p.screenshot({ path: `/tmp/midi-${name}.png` });
    await p.selectOption('.mcr[data-k="20"] select', { label: 'Volume of track 1' }); await p.click('#mcx'); await send(0xb0, 20, 127); ok(name + ' reassigned', (await S()).tr[0].vol === 100); await send(0xb0, 0, 5); await send(0xb0, 121, 0);
    await wait(500); await start(); await send(0xb0, 20, 0); ok(name + ' remembered after a reload', (await S()).tr[0].vol === 0); await p.click('#midi'); ok(name + ' bank changes ignored', await p.locator('#mcl .mcr').count() === 5); await p.click('#mcr'); ok(name + ' forgets', await p.locator('#mcl .mcr').count() === 0 && await p.isVisible('#mcn')); await c.close();
  };
  const E = 'MIDI is allowed, but no keyboard was found';
  await Promise.all([controls('controls', { viewport: { width: 1366, height: 650 } }), controls('controlsphone', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }), one('empty', 'empty', 'granted', E), one('emptyphone', 'empty', 'granted', E, true), one('blocked', 'no', 'denied', 'MIDI is blocked for this site'), one('closed', 'no', 'prompt', 'MIDI is not allowed yet'), one('waiting', 'wait', 'prompt', 'Choose Allow'), one('nomidi', 'none', '', 'This browser can’t use MIDI')]);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
