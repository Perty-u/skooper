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
  const E = 'MIDI is allowed, but no keyboard was found';
  await Promise.all([one('empty', 'empty', 'granted', E), one('emptyphone', 'empty', 'granted', E, true), one('blocked', 'no', 'denied', 'MIDI is blocked for this site'), one('closed', 'no', 'prompt', 'MIDI is not allowed yet'), one('waiting', 'wait', 'prompt', 'Choose Allow'), one('nomidi', 'none', '', 'This browser can’t use MIDI')]);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
