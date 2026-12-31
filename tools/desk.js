// Checks that the whole page fits the window on computers.
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url.split('?')[0] === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8094);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const one = async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.addInitScript(() => { navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', { name: 'A keyboard with a long name', state: 'connected' }]]) }); });
    await p.goto('http://localhost:8094/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' });
    const look = async what => {
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const box = e => e.getBoundingClientRect(), vis = e => e.offsetParent && box(e).width;
        const out = [...document.querySelectorAll('#app button,#app select,#app input,#app p,#kb .k,#app h2')].filter(e => vis(e) && !e.closest('.scroll') && (box(e).bottom > innerHeight + 1 || box(e).right > innerWidth + 1));
        const cut = [...document.querySelectorAll('.bar button,.bt button,.arp button,.fx,.cb button,.cb select,.kh button,#kb .k,#call')].filter(e => vis(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1));
        const spill = ['.bar', '.screen', '.arp', '.chords', '#boat', '.cb', '.keys', 'footer'].filter(s => { const e = document.querySelector(s); return e.scrollHeight > e.clientHeight + 1; });
        const small = Math.round(Math.min(...[...document.querySelectorAll('.bt button,.arp button,.cb button')].map(e => box(e).height)));
        return { fits: scrollY === 0 && box(document.querySelector('#app')).bottom <= innerHeight + 1 && box(document.querySelector('#help')).top >= innerHeight - 1 && document.documentElement.scrollWidth <= innerWidth, out: out.map(e => e.id || e.textContent).slice(0, 5), cut: cut.map(e => e.id || e.textContent).slice(0, 8), spill, small, bar: Math.round(box(document.querySelector('.bar')).height) };
      });
      console.log(r.fits && !r.out.length && !r.cut.length && !r.spill.length ? 'ok  ' : 'FAIL', w + 'x' + h, what, JSON.stringify(r)); await p.screenshot({ path: `/tmp/k${w}-${what}.png` });
    };
    await look('start');
    await p.click('#kmode [data-v="1"]'); await p.selectOption('#key', '6'); await p.click('#types [data-v=key7]'); await p.click('#amode [data-v=steps]'); await look('steps');
    await p.click('#tracks .tr:nth-child(4) .num'); await look('drums');
  };
  await Promise.all([[1024, 700], [1280, 600], [1366, 650], [1440, 780], [1920, 950]].map(one));
  await b.close(); srv.close();
})().catch(e => { console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });
