// Opening MIDI files: the reader by itself, then the dialog and the song on a phone and a computer. Also the Match box.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const M = require('../docs/midifile.js'), F = require('./songfile'), ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8099);
const ok = (n, x, e = '') => console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(e));
(async () => {
  const m = M.read(ab(F.song())), g = M.pick(m), nm = g.map(i => m.parts[i]?.name);
  ok('speed, bars and time', m.bpm === 100 && m.bars === 24 && m.spb === 16, [m.bpm, m.bars, m.spb]); ok('picks the parts', nm.join() === 'Fingered,Rhythm piano,Vocals,Kit', nm);
  ok('leaves out the empty first bar', m.parts.every(p => p.ev[0][0] < 16)); ok('pedal holds the notes', m.parts[g[1]].ev[0][3] > 15, m.parts[g[1]].ev[0]); ok('key', M.keyOf(m.parts).join() === '9,1' || M.keyOf(m.parts).join() === '0,0', M.keyOf(m.parts));
  ok('sounds', g.map((i, k) => M.sound(m.parts[i], k)).join() === 'BASS,RHODES,FLUTE,ACOUSTIC');
  const w = M.read(ab(F.waltz())); ok('waltz, type 0, no speed', w.spb === 12 && w.bpm === 120 && w.bars === 8 && w.parts.length === 1 && M.pick(w).join() === '-1,0,-1,-1', [w, M.pick(w)]);
  const s = F.song(4); let odd = 0; for (let i = 0; i < 3000; i++) { const b = Buffer.from(s.subarray(0, i % 3 ? s.length : 20 + (i * 7) % (s.length - 20))); if (i % 3) for (let k = 0; k < 4; k++) b[14 + ((i * 7919 + k * 104729) % (b.length - 14))] = (i * 31 + k * 97) & 255; try { const r = M.read(ab(b)); M.pick(r); if (!(r.bpm >= 40 && r.bpm <= 220 && r.bars > 0 && r.parts.every(p => p.ev.every(e => e.every(Number.isFinite))))) odd++; } catch (e) { if (e instanceof TypeError || (e instanceof RangeError && !/bounds|offset/i.test(e.message))) odd++; } }
  ok('3000 damaged files do no harm', !odd, odd);

  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  fs.writeFileSync('/tmp/My_Test-Song.mid', F.song()); fs.writeFileSync('/tmp/waltz.mid', F.waltz()); fs.writeFileSync('/tmp/bad.mid', 'MThd nonsense');
  const one = async (name, o) => {
    const c = await b.newContext(o), p = await c.newPage(), k = (n, x, e) => ok(name + ' ' + n, x, e); p.on('pageerror', e => k('error', false, e.message));
    const start = async () => { await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' }); await p.waitForTimeout(300); };
    await p.goto('http://localhost:8099/'); await start();
    const S = () => p.evaluate(() => JSON.parse(JSON.stringify(skooper.song))), key = async () => { const s = await S(); return [s.key, +s.minor, +!!s.nokey].join(); }, row = async n => { await p.evaluate(n => [...document.querySelectorAll('#loops > .row')].find(e => e.firstChild.textContent === n).click(), n); await p.waitForTimeout(200); }, on = () => p.isChecked('#kmatch');
    k('key starts on the loop’s', await key() === '4,0,0' && await on(), await key()); await row('Techno'); k('key follows the loop', await key() === '5,1,0' && await p.inputValue('#key') === '5' && await p.inputValue('#scale') === '1', await key());
    let s = await S(); k('loop brings its effects, track 5 has none', s.tr.slice(0, 4).every(t => t.fx.some(x => x)) && s.tr[4].fx.every(x => !x), s.tr.map(t => t.fx)); await p.click('#tracks .tr:nth-child(1) .num'); k('and they show on the sliders', await p.textContent('.fx:nth-child(4) b') === String(s.tr[0].fx[3]) && await p.isEnabled('#fxr')); await p.click('#fxr'); await p.waitForTimeout(120); k('reset turns them off', (await S()).tr[0].fx.every(x => !x)); await p.click('#tracks .tr:nth-child(5) .num');
    await p.click('#undo'); await p.click('#undo'); await p.waitForTimeout(150); k('undo brings the key back too', await key() === '4,0,0', await key());
    await p.selectOption('#key', '2'); k('another key unticks it', !(await on())); await row('Acid'); k('then the key stays', await key() === '2,0,0', await key()); await p.click('#kmatch'); await p.waitForTimeout(120); k('ticking matches at once', await key() === '9,1,0' && await on(), await key());
    await p.selectOption('#key', 'off'); k('off unticks it', !(await on())); await p.waitForTimeout(500); await p.reload(); await start(); k('remembered after a reload', !(await on()) && (await key()).endsWith('1')); await p.click('#kmatch');

    await p.setInputFiles('#mli', '/tmp/bad.mid'); await p.waitForTimeout(150); k('refuses a broken MIDI file', (await p.textContent('#toast')).includes('isn’t'));
    await p.setInputFiles('#mli', '/tmp/My_Test-Song.mid'); await p.waitForSelector('#mf[open]'); k('names the song', await p.textContent('#mfh') === 'My Test-Song' && (await p.textContent('#mfi')).startsWith('24 bars at 100 BPM, with 5 parts.'), await p.textContent('#mfi'));
    k('dialog fits', await p.evaluate(() => { const d = document.querySelector('#mf'), r = d.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && d.scrollHeight <= d.clientHeight + 1; })); await p.screenshot({ path: `/tmp/mf-${name}.png` });
    await p.selectOption('#mft label:nth-child(3) select', { label: 'Strings (ensemble)' }); await p.click('#mff .go'); await p.waitForTimeout(500); s = await S();
    k('whole song on tracks 1 to 4', s.bars === 24 && s.bpm === 100 && s.tr.map(t => t.ev.length).join() === '96,72,24,192,0', [s.bars, s.tr.map(t => t.ev.length)]); k('it plays from the start', await p.evaluate(() => skooper.state.play && skooper.state.pos < 8 && skooper.state.pk.some(x => x > .01)));
    k('and sits in My loops', (await p.textContent('#mine .row')).startsWith('My Test-Song') && await p.getAttribute('#mine .row', 'aria-current') === 'true'); await p.screenshot({ path: `/tmp/song-${name}.png` });
    k('a button for the whole song', await p.textContent('#bars button:last-child') === '24' && await p.getAttribute('#bars button:last-child', 'aria-pressed') === 'true'); await p.click('#bars [data-v="4"]'); await p.waitForTimeout(120); k('first 4 bars', (await S()).bars === 4); await p.click('#bars button:last-child'); await p.waitForTimeout(120); s = await S(); k('and back', s.bars === 24 && s.tr[0].ev.length === 96);
    await p.evaluate(() => document.querySelector('#help').scrollIntoView()); await p.waitForTimeout(300); k('the strip shows four bars', await p.locator('#ps i').count() === 16); await p.evaluate(() => scrollTo(0, 0)); k('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.waitForTimeout(500); await p.reload(); await start(); k('still there after a reload', (await S()).bars === 24 && await p.locator('#mine .row').count() === 1);
    await p.setInputFiles('#mli', '/tmp/My_Test-Song.mid'); await p.waitForSelector('#mf[open]'); await p.selectOption('#mfl', '4'); await p.fill('#mfb', '5'); await p.click('#mff .go'); await p.waitForTimeout(300); s = await S(); k('4 bars from bar 5', s.bars === 4 && s.tr[0].ev.length === 16 && s.tr[0].ev[0][0] === 0 && await p.locator('#mine .row').count() === 2, [s.bars, s.tr[0].ev]); k('the extra button goes away', !(await p.isVisible('#bars button:last-child')));
    await p.setInputFiles('#mli', '/tmp/waltz.mid'); await p.waitForSelector('#mf[open]'); await p.click('#mff .go'); await p.waitForTimeout(300); s = await S(); k('waltz has 3 beats', s.spb === 12 && s.bars === 8 && s.tr[1].ev.length === 32, [s.spb, s.bars]);
    await c.close();
  };
  await Promise.all([one('phone', { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }), one('desk', { viewport: { width: 1366, height: 650 } })]);
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 600)); process.exit(1); });
