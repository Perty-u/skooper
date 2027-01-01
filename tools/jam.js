// Glide and effect sliders, saved loops (list and files) and the loop position strip, on a phone and a computer.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8090);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const one = async (name, o) => {
    const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', name, n, x ? '' : JSON.stringify(e));
    const c = await b.newContext({ ...o, acceptDownloads: true }), p = await c.newPage(); p.on('pageerror', e => ok('error', false, e.message));
    const start = async () => { await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(300); };
    await p.goto('http://localhost:8090/'); await start();
    const S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), st = () => p.evaluate(() => ({ play: skooper.state.play, rec: skooper.state.rec, pos: skooper.state.pos }));
    const slide = async (n, f) => { const r = await p.locator(`#fx .fx:nth-child(${n})`).boundingBox(); await p.mouse.click(r.x + r.width * f, r.y + r.height / 2); await p.waitForTimeout(120); };
    const label = n => p.textContent(`#fx .fx:nth-child(${n}) b`);

    ok('every slider starts off', await p.evaluate(() => [...document.querySelectorAll('#fx .fx b')].every(e => e.textContent === 'off')));
    const was0 = JSON.stringify((await S()).tr.slice(0, 4).map(t => t.fx)); await slide(1, .5); await slide(2, .25); await slide(7, .8); await slide(8, .5); let s = await S(), t = s.tr[4];
    ok('sliders reach the sound', t.fx[0] > 40 && t.fx[0] < 60 && Math.abs(t.fx[1] + 50) < 4 && t.fx[6] > 75 && t.fx[7] === 2, t.fx);
    ok('and only that track', JSON.stringify(s.tr.slice(0, 4).map(t => t.fx)) === was0); ok('labels', /^\d+$/.test(await label(1)) && /^low \d+$/.test(await label(2)), [await label(1), await label(2)]);
    await p.click('#tracks .tr:nth-child(4) .num'); ok('drums: glide, drive and chorus off', await p.evaluate(() => [...document.querySelectorAll('#fx .fx input')].map(e => +e.disabled).join('') === '10011000'));
    await slide(7, .6); ok('drum reverb', (await S()).tr[3].fx[6] > 50); await p.click('#tracks .tr:nth-child(5) .num'); ok('sliders follow the track', /^low/.test(await label(2)));

    await p.click('#lsave'); await p.fill('#mln', 'Beach <b>jam</b>'); await p.screenshot({ path: `/tmp/jam-${name}-save.png` }); await p.click('#mlf .go'); await p.waitForTimeout(150);
    ok('saved at the top of the list', (await p.textContent('#mine')).includes('Beach <b>jam</b>') && await p.getAttribute('#mine .row', 'aria-current') === 'true');
    const kept = (await S()).tr.map(t => [t.v, t.ev.length, t.fx]);
    await p.click('#call'); await p.click('#loops > .row >> nth=2'); await p.waitForTimeout(200); await p.waitForTimeout(500); await p.reload(); await start();
    await p.click('#mine .row'); await p.waitForTimeout(250); ok('loads after a reload, all 5 tracks', JSON.stringify((await S()).tr.map(t => [t.v, t.ev.length, t.fx])) === JSON.stringify(kept) && (await st()).play, (await S()).tr.map(t => [t.v, t.ev.length, t.fx]));
    await p.click('#lsave'); ok('offers the same name to update', await p.inputValue('#mln') === 'Beach <b>jam</b>'); await p.click('#mlf .go'); ok('update keeps one copy', await p.locator('#mine .row').count() === 1);
    await p.click('#lsave'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#mll .b:has-text("Download")')]); const f = `/tmp/jam-${name}.json`; await d.saveAs(f); ok('downloads a file', d.suggestedFilename().endsWith('.skooper.json') && JSON.parse(fs.readFileSync(f)).song.tr.length === 5, d.suggestedFilename());
    await p.click('#mll .b:has-text("Delete")'); ok('delete asks first', await p.locator('#mine .row').count() === 1); await p.click('#mll .b:has-text("Sure?")'); ok('delete', await p.locator('#mine .row').count() === 0);
    await p.setInputFiles('#mli', f); await p.waitForTimeout(200); ok('opens a file', await p.locator('#mine .row').count() === 1);
    for (const [n, x] of [['broken', '{'], ['other', '{"song":{"tr":[]}}']]) { fs.writeFileSync(f, x); await p.setInputFiles('#mli', f); await p.waitForTimeout(150); ok(`refuses a ${n} file`, await p.locator('#mine .row').count() === 1 && (await p.textContent('#toast')).includes('isn’t a Skooper loop')); }
    const wild = { name: 'x', song: { bpm: 1e9, bars: 7, spb: 5, key: 'q', tr: [...Array(5)].map(() => ({ v: 1e6, P: Array(71).fill(1e9), ev: [[1, 2], ['a', 1, 1, 1], [0, 999, 999, 1]], arp: { mode: 'zap', rate: 0, oct: 99 } })) } };
    fs.writeFileSync(f, JSON.stringify(wild)); await p.setInputFiles('#mli', f); await p.waitForTimeout(150); const w = await p.evaluate(() => JSON.parse(localStorage['skooper-loops'])[0].song); ok('tames odd values', w.bpm === 220 && w.bars === 4 && w.tr[0].v === 1036 && w.tr[0].ev.length === 1 && w.tr[0].arp.mode === 'off', w.tr[0]);
    await p.click('#mlx');

    await p.click('#tracks .tr:nth-child(5) .num'); await slide(3, .5); await slide(7, .5); const was = (await S()).tr[4].fx; ok('slider reset is ready', was[2] > 40 && await p.isEnabled('#fxr')); await p.click('#fxr'); await p.waitForTimeout(150);
    ok('slider reset turns all eight off', (await S()).tr[4].fx.every(x => !x) && await p.isDisabled('#fxr') && await p.evaluate(() => [...document.querySelectorAll('#fx .fx b')].every(e => e.textContent === 'off'))); await p.click('#undo'); await p.waitForTimeout(150); ok('and undo brings them back', JSON.stringify((await S()).tr[4].fx) === JSON.stringify(was) && await p.isEnabled('#fxr'));
    const row = n => p.getAttribute(`#loops > .row:has-text("${n}") >> nth=0`, 'aria-label'); ok('loops show their key', await row('Techno') === 'Techno, F minor, 130 BPM' || /^Techno, F minor, \d+ BPM$/.test(await row('Techno')), await row('Techno')); ok('every loop has a key', await p.evaluate(() => [...document.querySelectorAll('#loops > .row')].every(e => /(major|minor), \d+ BPM$/.test(e.ariaLabel)))); ok('C is labeled', /C major/.test(await row('Bossa')) && /C major/.test(await row('Disco')));
    ok('key selector sits on the keyboard', await p.locator('.keys #key').isVisible() && await p.locator('.keys #scale').isVisible() && await p.locator('.keys #kmode').isVisible()); const tint = () => p.evaluate(() => [...document.querySelectorAll('#kb .ik')].map(e => +e.dataset.k).filter(k => k < 12).sort((a, b) => a - b).join()); await p.selectOption('#key', '9'); await p.selectOption('#scale', '1'); ok('keys in A minor are colored', await tint() === '0,2,4,5,7,9,11' && await p.getAttribute('#kb .rt', 'data-k') === '9', await tint()); await p.click('#kmode [data-v="1"]'); ok('not in Scale steps', await tint() === ''); await p.click('#kmode [data-v="0"]'); const K = async v => { await p.selectOption('#key', v); await p.waitForTimeout(120); return S(); }; await p.click('#kmode [data-v="1"]'); let k = await K('off'); ok('key off: no color, no scale, Normal keys', await tint() === '' && !(await p.locator('#scale').isVisible()) && k.nokey && !k.steps && k.chord === 'off'); await p.click('#types [data-v=M]'); ok('chords still work with key off', (k = await S()).chord === 'M' && k.nokey, k.chord); await p.click('#types [data-v=key]'); await p.waitForTimeout(120); k = await S(); ok('In key brings the key back', !k.nokey && k.key === 9 && k.minor && await tint() !== ''); k = await K('off'); ok('and off stops In key', k.chord === 'off' && k.nokey); await p.evaluate(() => 0); await K('9'); await p.click('#types [data-v=off]');
    ok('one keyboard only', await p.locator('#gk').count() === 0);
    const caps = await p.evaluate(() => [...document.querySelectorAll('#kb kbd')].filter(e => e.offsetParent).map(e => e.textContent).join('')); ok('computer letters on the keys, on computers only', name === 'phone' ? caps === '' : caps === 'AWSEDFTGYHUJKOLP;\'', caps); await p.waitForTimeout(2300);
    await p.locator('#boat').scrollIntoViewIfNeeded(); const pic = () => p.evaluate(() => document.querySelector('#bc').toDataURL()), boat = () => p.evaluate(() => skooper.boat.busy); const one0 = await pic(); await p.waitForTimeout(400); ok('the boat moves', one0 !== await pic());
    const calm = (await boat()).tilt; await p.keyboard.down('a'); await p.waitForTimeout(120); const hit = await boat(); await p.keyboard.up('a'); ok('a key sets off a firework and rocks the boat', hit.sparks >= 20 && Math.abs(hit.tilt - calm) > .005, [calm, hit]);
    const n0 = (await boat()).sparks; await p.click('#boat', { position: { x: 60, y: 30 } }); await p.waitForTimeout(80); ok('a tap sets off a firework and leaves chords alone', (await boat()).sparks > n0 + 15 && (await S()).chord === 'off'); await p.click('#types [data-v=key]'); await p.waitForTimeout(150); ok('chords on makes a fish jump', (await boat()).fish > 0 && (await S()).chord !== 'off'); await p.keyboard.down('s'); await p.waitForTimeout(350); await p.locator('#boat').screenshot({ path: `/tmp/boat-${name}.png` }); await p.keyboard.up('s'); await p.click('#types [data-v=off]');

    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    const strip = () => p.evaluate(() => document.querySelector('#pb').classList.contains('on')); ok('no strip at the top', !(await strip()));
    if (!(await st()).play) await p.click('#play');
    await p.evaluate(() => scrollTo(0, document.querySelector('#help').getBoundingClientRect().top - 44)); await p.waitForTimeout(300); ok('strip shows when scrolled', await strip());
    const seen = new Set(); let match = true; for (let i = 0; i < 24; i++) { const [pos, c, now] = await p.evaluate(() => [skooper.state.pos % 64, document.querySelector('#pc').textContent, [...document.querySelectorAll('#ps i')].findIndex(e => e.classList.contains('now'))]); seen.add(c); if (pos % 4 > .8 && pos % 4 < 3.2 && now !== Math.floor(pos / 4)) match = false; await p.waitForTimeout(100); }
    ok('steps beat by beat', seen.size >= 4 && match, [...seen]); ok('one block per beat', await p.locator('#ps i').count() === 16);
    await p.screenshot({ path: `/tmp/jam-${name}.png` });
    await p.click('#pr'); await p.waitForTimeout(100); ok('record from the strip', (await st()).rec === 4); await p.click('#pr'); await p.click('#pp'); await p.waitForTimeout(100); ok('stop from the strip', !(await st()).play && await p.textContent('#pc') === '–');
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); ok('strip goes away', !(await strip())); ok('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await c.close();
  };
  await Promise.all([one('phone', { viewport: { width: 393, height: 720 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), one('desk', { viewport: { width: 1366, height: 650 } })]);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });
