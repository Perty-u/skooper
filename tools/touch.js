// Several fingers at once on a phone: hold piano keys with one or two, work the buttons with another.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8091);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 393, height: 1500 }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', e => ok('error', false, e.message));
  await p.goto('http://localhost:8091/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(300);
  await p.addStyleTag({ content: '#app{grid-template-rows:90px 280px 66px 148px!important}' }); // everything in view at once
  const cdp = await c.newCDPSession(p), down = new Map(), wait = ms => p.waitForTimeout(ms);
  const at = async s => { const r = await p.locator(s).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height * .8 }; };
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, q]) => ({ id, ...q })) });
  const press = async (id, s) => { down.set(id, await at(s)); await send('touchStart'); await wait(50); };
  const lift = async id => { const touchPoints = [{ id, ...down.get(id) }]; down.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints }); await wait(80); }; // touchEnd takes the fingers that lift
  const tap = async (id, s) => { await press(id, s); await lift(id); };
  const on = () => p.evaluate(() => [...skooper.state.on].sort((a, b) => a - b).join()), song = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song)));
  const over = async ms => { const s = new Set(); for (let i = 0; i < ms / 25; i++) { (await on()).split(',').filter(Boolean).forEach(x => s.add(+x)); await wait(20); } return [...s].sort((a, b) => a - b).join(); };
  await p.evaluate(() => { window.clicks = 0; addEventListener('click', () => clicks++); });

  await press(0, '#kb [data-k="0"]'); ok('a key plays', await on() === '48', await on());
  await tap(1, '#oup'); ok('octave up moves the held key', await on() === '60', await on());
  await tap(1, '#oup'); await tap(1, '#odn'); await tap(1, '#odn'); ok('and back, one step per tap', await on() === '48', await on());
  await tap(1, '#types [data-v=M]'); ok('chord on under the held key', await on() === '48,52,55', await on());
  await tap(1, '#types [data-v=off]'); ok('chord off again', await on() === '48', await on());
  await lift(0); ok('lets go cleanly', await on() === '', await on());

  await press(0, '#kb [data-k="0"]'); await press(1, '#kb [data-k="7"]');
  await tap(2, '#amode [data-v=up]'); let g = await over(900); ok('arpeggio starts under two held keys', g === '48,55', g);
  await tap(2, '#aoct [data-v="2"]'); g = await over(1400); ok('arpeggio octaves with a third finger', g === '48,55,60,67', g);
  await tap(2, '#arate [data-v="1"]'); ok('arpeggio speed', (await song()).tr[4].arp.rate === 1);
  await tap(2, '#oup'); g = await over(1000); ok('octave moves the arpeggio', g === '60,67,72,79', g);
  await tap(2, '#ahold'); await lift(1); await lift(0); g = await over(900); ok('Hold keeps it going', g === '60,67,72,79', g);
  await tap(0, '#odn'); g = await over(900); ok('octave moves it hands free', g === '48,55,60,67', g);
  await tap(0, '#ahold'); await wait(200); ok('stops', await on() === '', await on());
  await tap(0, '#amode [data-v=off]'); ok('one finger: one click per tap', (await song()).tr[4].arp.mode === 'off');

  await press(0, '#kb [data-k="0"]');
  await tap(1, '#play'); ok('Play while holding', await p.evaluate(() => skooper.state.play)); await tap(1, '#play'); ok('Stop while holding', await p.evaluate(() => !skooper.state.play));
  await tap(1, '#tracks .tr:nth-child(2) .m'); ok('Mute while holding', (await song()).tr[1].mute);
  const v0 = (await song()).tr[4].vol; const r = await p.locator('#tracks .tr:nth-child(5) input').boundingBox();
  down.set(1, { x: r.x + r.width * .3, y: r.y + r.height / 2 }); await send('touchStart'); down.set(1, { x: r.x + r.width * .4, y: r.y + r.height / 2 }); await send('touchMove'); await wait(50); down.set(1, { x: r.x + r.width * .5, y: r.y + r.height / 2 }); await send('touchMove'); await wait(50); await lift(1);
  const v1 = (await song()).tr[4].vol; ok('volume slider while holding', v1 !== v0 && Math.abs(v1 - 50) < 15, [v0, v1]);
  await tap(1, '#kmode [data-v="1"]'); ok('Scale steps while holding', (await song()).steps && await on() === '48', await on());
  down.set(1, await at('#oup')); await send('touchStart'); down.set(1, await at('#types [data-v=M]')); await send('touchMove'); await lift(1); ok('sliding off a button does nothing', await on() === '48', await on());
  await lift(0); ok('nothing left sounding', await on() === '', await on());
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
