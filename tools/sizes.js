const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join('docs', q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(8098);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  await Promise.all([[360, 640], [393, 720], [412, 780]].map(async ([w, h]) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
    await p.addInitScript(() => { navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', { name: 'FM-1', state: 'connected' }]]) }); }); await p.goto('http://localhost:8098/'); await p.waitForSelector('#go:enabled'); await p.click('#go'); await p.waitForSelector('#start', { state: 'detached' });
    await p.click('#loops .row:nth-of-type(6)'); await p.click('#amode [data-v=steps]'); await p.waitForTimeout(3000);
    const r = await p.evaluate(() => {
      const bot = Math.max(...['.bar', '.screen', '.loops', '.arp'].map(s => document.querySelector(s).getBoundingClientRect().bottom));
      const cut = [...document.querySelectorAll('.bar button,.bar select,.bt button,.arp button,.fx,.num')].filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1)).map(e => e.id || e.textContent);
      const small = Math.min(...[...document.querySelectorAll('.bt button,.arp button')].map(e => e.getBoundingClientRect().height));
      const bar = document.querySelector('.bar'); return { flower: Math.round(innerHeight - document.querySelector('.chords').getBoundingClientRect().top), bot, view: innerHeight, cut, small, barOver: bar.scrollHeight - bar.clientHeight, loops: [...document.querySelectorAll('#loops .row')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), side: document.documentElement.scrollWidth - innerWidth };
    });
    console.log(w, h, JSON.stringify(r)); await p.screenshot({ path: `/tmp/s${w}.png` });
  }));
  await b.close(); srv.close();
})();
