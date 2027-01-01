const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8098);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([[360, 640], [393, 720], [412, 780], [430, 850]].map(async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
    await p.addInitScript(() => { navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', { name: 'FM-1', state: 'connected' }]]) }); }); await p.goto('http://localhost:8098/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' });
    await p.click('#loops .row:nth-of-type(6)'); await p.click('#amode [data-v=steps]'); await p.waitForTimeout(3000);
    const look = () => p.evaluate(() => {
      const vis = e => e.offsetParent && !e.closest('.scroll'), R = e => e.getBoundingClientRect(), all = [...document.querySelectorAll('.bar button,.bar select,#tracks button,#tracks select,.fx,#fxr,.lhd button,.arp button,#con,#types button,.kh button,.kh select,#kb .k')].filter(vis);
      const cut = all.filter(e => e.tagName !== 'SELECT').filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map(e => e.id || e.textContent), low = Math.max(...all.map(e => R(e).bottom));
      const big = s => all.filter(e => e.matches(s)).map(e => R(e)), min = (s, k) => Math.round(Math.min(...big(s).map(r => r[k])));
      const rows = ['.bar', '.screen', '#fx', '.loops', '#boat', '.arp', '#chords', '.keys'].map(s => [s, document.querySelector(s)]), spill = rows.filter(([, e]) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map(x => x[0]);
      const over = all.flatMap((a, i) => all.slice(i + 1).filter(b => { if (a.matches('.k') || b.matches('.k')) return false; const x = R(a), y = R(b); return Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1; }).map(b => `${a.textContent}/${b.textContent}`)).slice(0, 5);
      return { fits: low <= innerHeight, low: Math.round(low), cut, spill, over, boat: Math.round(R(document.querySelector('#boat')).height), btnH: min('.bt button,.arp button,#con,#types button', 'height'), btnW: min('.bt button,.arp button,#con,#types button', 'width'), key: min('#kb .w', 'height'), side: document.documentElement.scrollWidth - innerWidth };
    });
    const ok = (n, r) => console.log(r.fits && !r.cut.length && !r.spill.length && !r.over.length && r.side <= 0 ? 'ok  ' : 'FAIL', w, h, n, JSON.stringify(r));
    ok('playing', await look()); await p.evaluate(() => { const s = [...document.querySelectorAll('#fx .fx input')]; s.forEach((e, i) => { e.value = i === 1 ? 100 : i === 7 ? 4 : 100; e.oninput(); }); }); await p.click('#types [data-v=key7]'); ok('chords and sliders', await look());
    await p.click('#kmode [data-v="1"]'); await p.waitForTimeout(100); await p.screenshot({ path: `/tmp/s${w}-steps.png` }); ok('steps', await look()); await p.click('#kmode [data-v="0"]'); await p.click('#tracks .tr:nth-child(4) .num'); await p.waitForTimeout(100); await p.screenshot({ path: `/tmp/s${w}-drums.png` }); ok('drums', await look()); await p.click('#tracks .tr:nth-child(5) .num'); await p.click('#con');
    await p.screenshot({ path: `/tmp/s${w}.png` });
  }));
  await b.close(); srv.close();
})();
