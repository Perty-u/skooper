// Draws the page icons: the sailboat from Skoop's own start-up animation, taken from the engine.
const { chromium } = require('playwright-core'), fs = require('fs');
const m = new WebAssembly.Module(fs.readFileSync('docs/engine.wasm')), im = {};
for (const i of WebAssembly.Module.imports(m)) (im[i.module] ??= {})[i.name] = () => 0;
const x = new WebAssembly.Instance(m, im).exports; x.init();
for (let t = 0; t <= 4200; t += 40) x.intro(t); // the sail is up and the sun is behind it
const px = Buffer.from(new Uint8Array(x.memory.buffer, x.screen(), 230400)).toString('base64');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage();
  // size, then the square of the 240x240 screen to use. Tab icons are closer and a little brighter, so they read when tiny
  for (const [n, sx, sy, w, f] of [[512, 40, 39, 200, ''], [192, 40, 39, 200, ''], [180, 46, 42, 172, ''], [32, 68, 49, 144, 'brightness(1.5)']]) {
    const url = await p.evaluate(([px, n, sx, sy, w, f]) => {
      const c = document.createElement('canvas'); c.width = c.height = 240;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray([...atob(px)].map(s => s.charCodeAt())), 240, 240), 0, 0);
      const o = document.createElement('canvas'); o.width = o.height = n; const g = o.getContext('2d');
      g.fillRect(0, 0, n, n); g.imageSmoothingEnabled = n < 240; g.imageSmoothingQuality = 'high'; if (f) g.filter = f;
      g.drawImage(c, sx, sy, w, w, 0, 0, n, n); return o.toDataURL('image/png');
    }, [px, n, sx, sy, w, f]);
    fs.writeFileSync(`docs/icon-${n}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
