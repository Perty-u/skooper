// Draws the page icons and the picture shown with shared links: the night scene of docs/boat.js, with the moon and fireworks.
const { chromium } = require('playwright-core'), fs = require('fs');
// fireworks as [note, x, y, seconds since it went off], 0 to 1 across and down
const SKY = [[38, .22, .22, .6], [46, .5, .13, .45]], TAB = [[38, .24, .27, .5]], FULL = 5; // FULL: the loop round on which boat.js shows a nearly full moon
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rubik:wght@500;700&display=swap"><body style="margin:0;background:#000">'); await p.addScriptTag({ path: 'docs/boat.js' });
  await p.evaluate(() => {
    window.scene = (w, h, x, sky, turn) => {
      let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; // the same picture every time
      const cv = document.createElement('canvas'); cv.style.cssText = `position:absolute;left:0;top:0;display:block;width:${w}px;height:${h}px`; document.body.append(cv);
      const boat = Boat(cv), at = { play: true, x, bars: 1, loud: 0 }, evs = [...sky].sort((a, b) => b[3] - a[3]); boat.light = turn; let t = 1000, k = 0; boat.draw(t, at, true);
      const end = t + evs[0][3] * 1000; for (; t < end; t += 20) { while (evs[k] && evs[k][3] * 1000 >= end - t - 1) { const [n, fx, fy] = evs[k++]; boat.note(n, true, fx * w, fy * h); } boat.draw(t + 20, at, true); }
      return cv;
    };
    window.icon = (n, size, x, sky, turn, [cx, cy, cw], f) => {
      const cv = scene(size, size, x, sky, turn), o = document.createElement('canvas'), g = o.getContext('2d'), s = cv.width; o.width = o.height = n; g.imageSmoothingEnabled = n < s * cw * 2; g.imageSmoothingQuality = 'high'; if (f) g.filter = f;
      g.drawImage(cv, cx * s, cy * s, cw * s, cw * s, 0, 0, n, n); cv.remove(); return o.toDataURL('image/png');
    };
  });
  const save = (n, url) => fs.writeFileSync(`docs/${n}.png`, Buffer.from(url.split(',')[1], 'base64'));
  // size, then the size to draw the scene at, where the moon is, and the square of it to use. The tab icon is closer and brighter, so it reads when tiny
  for (const [n, ...a] of [[512, 256, .77, [.03, 0, .94], ''], [192, 256, .77, [.03, 0, .94], ''], [180, 256, .77, [.05, .01, .9], ''], [32, 64, .79, [.06, .02, .9], 'brightness(1.35)']]) save(`icon-${n}`, await p.evaluate(([n, size, x, crop, f, sky, turn]) => icon(n, size, x, sky, turn, crop, f), [n, ...a, n < 64 ? TAB : SKY, FULL]));
  // the picture for shared links: the boat right of the middle, the name on the left
  await p.evaluate(([sky, turn]) => {
    scene(780, 315, .72, sky, turn).style.cssText += ';transform:scale(2);transform-origin:0 0;image-rendering:pixelated'; document.body.insertAdjacentHTML('beforeend', `<div style="position:absolute;left:64px;top:270px;color:#fff;font-family:Rubik,sans-serif;text-shadow:0 0 18px #000,0 0 18px #000,0 0 6px #000"><div style="font-size:118px;font-weight:700;line-height:1">Skooper</div><div style="font-size:38px;font-weight:500;line-height:1.25;margin-top:18px">A groovebox.<br>Loops, synths,<br>samples, MIDI.</div></div>`); return document.fonts.ready;
  }, [[[38, .11, .2, .6], [46, .31, .17, .45]], FULL]);
  await p.waitForTimeout(500); await p.screenshot({ path: 'docs/share.png' });
  // the card on the Perty Projects page (repo Perty-u/quest, thumbs/skooper.jpg): node tools/icon.js <where to write it>
  if (process.argv[2]) {
    await p.evaluate(([sky, turn]) => { document.body.innerHTML = ''; scene(320, 200, .8, sky, turn).style.cssText += ';transform:scale(2);transform-origin:0 0;image-rendering:pixelated'; }, [[[38, .15, .24, .6], [46, .36, .2, .45]], FULL]);
    await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 640, height: 400 } });
  }
  await b.close();
})();
