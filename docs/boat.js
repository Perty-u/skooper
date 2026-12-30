/* Skooper: the lake scene. GPL-3.0. The boat is a Badger Tech, the yellow 12-foot dinghy the Hoofer Sailing Club teaches on:
 * one mast close to the bow, one white sail on a boom, rounded gunwales, a deep transom with the rudder on it.
 * note() sets off a firework, fish() makes one jump, draw() paints a frame. */
const Boat = cv => {
  const c = cv.getContext('2d'), TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // the light changes every second time round the loop: night, northern lights, dusk, first light
  const LIGHT = [
    { sky: ['#070b2a', '#1b1c55', '#4b2f7d', '#a2508c'], far: ['#c9cdf5', '#4a4688'], mid: ['#322f6b', '#231f52'], near: '#120f33', sea: ['#6a4a8f', '#1f3f73', '#081a3c'], wave: ['#3a63a0', '#24518d', '#12376b', '#0a2450'], star: 1, aur: 0 },
    { sky: ['#030d24', '#07283f', '#0d4a55', '#2f8272'], far: ['#c4f2e4', '#2a5f6b'], mid: ['#173f50', '#0f2c3d'], near: '#071a28', sea: ['#2c7d74', '#12505c', '#04202f'], wave: ['#2a8a86', '#176a70', '#0c4854', '#06303d'], star: 1, aur: 1 },
    { sky: ['#1b1748', '#6a2c72', '#d9546b', '#ffb066'], far: ['#ffd9c4', '#8a4a7c'], mid: ['#5b2f66', '#40204f'], near: '#26123a', sea: ['#e88262', '#87406f', '#231745'], wave: ['#b85c74', '#7f3f70', '#4d2a5f', '#2a1a49'], star: .35, aur: 0 },
    { sky: ['#16305f', '#3f6fa0', '#9fb9c9', '#ffd8b0'], far: ['#fff4e8', '#6d86a8'], mid: ['#456689', '#2f4c6d'], near: '#1a3049', sea: ['#d9c6ae', '#4f8fa3', '#123c5a'], wave: ['#79b3bd', '#4a90a4', '#2a6a86', '#164a68'], star: .15, aur: 0 }];
  let cx = 0, busy = 0, W = 0, H = 0, R = 1, hz = 0, last = 0, T = 0, tilt = 0, spin = 0, dip = 0, drop = 0, beat = -1, turn = 0, was = 0, next = 2, fall = 5, swell = 0, light = 0, from = 0, mix = 1;
  let stars = [], sparks = [], fishes = [], rings = [], glow = [], shoot = null, art = [], halo = null, curtain = null, trees = [];
  const canvas = (w, h) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; };
  const grad = (g, y0, y1, cols) => { const q = g.createLinearGradient(0, y0, 0, y1); cols.forEach((x, i) => q.addColorStop(i / (cols.length - 1), x)); return q; };
  const ridge = (x, a, seed, jag) => { let y = 0; for (const [f, m] of [[1, .5], [2.3, .28], [5.1, .14 * jag], [11.7, .07 * jag], [23, .035 * jag]]) y += (1 - Math.abs(Math.sin(x / 300 * f + seed * f))) * m; return y * a; };
  const size = () => {
    const w = Math.max(80, cv.clientWidth), h = Math.max(60, cv.clientHeight), r = Math.min(busy > 9 ? 1 : 2, devicePixelRatio || 1); if (w === W && h === H && r === R) return;
    W = w; H = h; R = r; cv.width = Math.round(w * r); cv.height = Math.round(h * r); hz = H * .6; art = []; let s = 11; const q = () => (s = s * 16807 % 2147483647) / 2147483647;
    stars = [...Array(Math.round(W * H / 700))].map(() => [q() * W, q() ** 1.4 * hz * .9, .35 + q() * q() * 1.1, q() * TAU]);
    trees = [...Array(Math.round(W / 5))].map((_, i) => [i * 5 + q() * 4, H * (.022 + q() * .045) * (.55 + .45 * Math.sin(i * .21 + 1) ** 2)]);
    halo = canvas(128, 128); let g = halo.getContext('2d'), z = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, a] of [[0, 1], [.18, .55], [.45, .16], [1, 0]]) z.addColorStop(p, `rgba(255,255,255,${a})`); g.fillStyle = z; g.fillRect(0, 0, 128, 128);
    curtain = canvas(8, 128); g = curtain.getContext('2d'); g.fillStyle = grad(g, 0, 128, ['rgba(150,90,255,0)', 'rgba(120,120,255,.25)', 'rgba(70,240,190,.75)', 'rgba(90,255,170,.0)']); g.fillRect(0, 0, 8, 128);
  };
  const paint = i => art[i] ??= (() => { // sky, then land and water, as pictures; they only change with the size of the panel
    const L = LIGHT[i], sky = canvas(cv.width, cv.height), land = canvas(cv.width, cv.height); let g = sky.getContext('2d'); g.scale(R, R); g.fillStyle = grad(g, 0, hz, L.sky); g.fillRect(0, 0, W, hz + 2);
    g = land.getContext('2d'); g.scale(R, R);
    const range = (amp, seed, jag, fill, snow) => {
      const p = new Path2D(); p.moveTo(0, hz + 1); for (let x = 0; x <= W; x += 1.5) p.lineTo(x, hz - ridge(x, amp, seed, jag)); p.lineTo(W, hz + 1); p.closePath(); g.fillStyle = fill; g.fill(p);
      if (snow) { // caps with a ragged lower edge, brighter on the side that faces the moon
        const line = x => { const z = f => Math.abs((x * f % 1 + 1) % 1 * 2 - 1); return hz - amp * (.5 + .16 * z(.031) + .09 * z(.077) + .05 * z(.19)); };
        g.save(); g.clip(p); for (const [a, dx] of [[.5, 0], [.55, 5]]) { g.globalAlpha = a; g.fillStyle = snow; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W + 2; x += 1.5) g.lineTo(x, line(x + dx * 9) - dx * amp * .012); g.lineTo(W, 0); g.fill(); } g.restore();
      }
    };
    range(H * .42, 2.2, 1.2, grad(g, hz - H * .4, hz, [L.far[1], L.sky[2]]), L.far[0]); range(H * .22, 5.1, .9, grad(g, hz - H * .2, hz, L.mid));
    g.fillStyle = L.near; g.beginPath(); g.moveTo(0, hz + 1); for (let x = 0; x <= W; x += 4) g.lineTo(x, hz - H * .012 - ridge(x, H * .035, 1, .4)); g.lineTo(W, hz + 1); g.fill();
    for (const [x, h] of trees) for (let k = 0; k < 3; k++) { const y = hz - H * .012 - h * k * .3, w = h * (.34 - k * .08); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - h * .5); g.lineTo(x + w, y); g.fill(); }
    g.fillStyle = grad(g, hz, H, L.sea); g.fillRect(0, hz, W, H - hz); g.globalAlpha = .5; g.fillStyle = L.sky[3]; g.fillRect(0, hz, W, .8);
    return { sky, land };
  })();
  const shine = (x, y, r, col, a) => { c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; const k = shine[col] ??= (() => { const q = canvas(128, 128), g = q.getContext('2d'); g.drawImage(halo, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 128, 128); return q; })(); c.drawImage(k, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
  const HUES = [...Array(12)].map((_, i) => [`hsl(${i * 30} 100% 65%)`, `hsl(${i * 30 + 32} 100% 72%)`, `hsl(${i * 30} 95% 62%)`]);
  const splash = (x, y, n, up = 1) => { rings.push({ x, y, a: 0, s: up }); for (let i = 0; i < n; i++) sparks.push({ x, y, u: rnd(-1, 1) * H * .16 * up, v: -H * rnd(.5, .14) * up, g: H * 1.5, a: 0, d: .7, col: '#dff8ff', w: rnd(1.7, .7), sea: y + 2 }); };
  const jump = () => { if (fishes.length > 3) return; const d = Math.random() < .5 ? -1 : 1, x = W * rnd(.88, .12), y = hz + (H - hz) * rnd(.8, .35), v = Math.sqrt(2 * H * 1.5 * H * rnd(.3, .17)); fishes.push({ x, y, y0: y, u: d * v * .42, v: -v, s: H * rnd(.075, .05), col: [['#ff8f5a', '#ffd9a8'], ['#7fd0f0', '#eafcff'], ['#ffc94a', '#fff2c2'], ['#ff8fa3', '#ffe0e6']][Math.random() * 4 | 0] }); splash(x, y, 7, .7); };
  const burst = (n, big, px, py) => {
    if (sparks.length > 460) return;
    const x = px ?? cx + W * .34 * (clamp((n - 36) / 60, 0, 1) * 2 - 1) + rnd(-1, 1) * W * .04, y = py ?? H * (big ? rnd(.21, .13) : rnd(.24, .07)) /* the mast ends at a third of the height */, hue = HUES[(n % 12 + 12) % 12], sp = H * (big ? .42 : .2), kind = big ? Math.random() * 3 | 0 : 0, m = big ? 34 : 10; // peony, double ring or willow
    for (let i = 0; i < m; i++) {
      const a = TAU * i / m + rnd(.12), s = sp * (kind === 0 ? rnd(1.05, .45) : kind === 1 ? (i % 2 ? .5 : 1) : rnd(.95, .6));
      sparks.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, g: H * (kind === 2 ? .2 : .1), drag: kind === 2 ? 1.9 : 2.3, a: 0, d: big ? (kind === 2 ? 2.1 : 1.5) * rnd(1.1, .8) : .9, col: kind === 2 ? (i % 3 ? '#ffd98a' : hue[1]) : hue[i % 2], w: big ? 1.9 : 1.4, air: true });
    }
    glow.push({ x, y, col: hue[2], a: 0, d: big ? 1.3 : .7, big }); glow = glow.slice(-10); if (big) spin += (x < W * .5 ? -1 : 1) * .24;
  };
  const moon = (x, y, r, p) => {
    shine(x, y, r * 5, '#ffe9c0', .28 + .3 * (1 - Math.abs(p - .5) * 2)); c.fillStyle = 'rgba(30,30,80,.55)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    const k = Math.cos(p * TAU); c.fillStyle = '#fff6dc'; c.beginPath();
    if (p < .5) { c.arc(x, y, r, -Math.PI / 2, Math.PI / 2); c.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); } else { c.arc(x, y, r, Math.PI / 2, -Math.PI / 2); c.ellipse(x, y, Math.abs(k) * r, r, 0, -Math.PI / 2, Math.PI / 2, k > 0); }
    c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(214,190,150,.5)'; for (const [a, b, s] of [[-.35, -.3, .24], [.3, .1, .3], [-.1, .5, .18], [.45, -.45, .13]]) { c.beginPath(); c.arc(x + a * r, y + b * r, s * r, 0, TAU); c.fill(); } c.restore();
  };
  const boat = wind => { // the bow is on the right; 14 units to a foot, the waterline near 20
    const path = f => { c.beginPath(); f(); c.closePath(); }, bend = wind * 7, sail = () => { c.moveTo(24, -234); c.quadraticCurveTo(-32 - bend, -150, -110, -56); c.quadraticCurveTo(-40, -46 + bend * .5, 25, -54); };
    c.lineCap = 'round'; c.fillStyle = '#6b3f22'; path(() => { c.moveTo(-112, -13); c.lineTo(-123, -11); c.lineTo(-126, 40); c.lineTo(-113, 42); }); c.fill(); // the rudder
    path(sail); const g = c.createLinearGradient(-110, -60, 30, -120); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#f1f4fb'); g.addColorStop(1, '#c3cce2'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.strokeStyle = 'rgba(90,110,160,.22)'; c.lineWidth = 1.6; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-120, -84 - k * 38); c.quadraticCurveTo(-40, -70 - k * 38, 30, -90 - k * 38); c.stroke(); }
    c.strokeStyle = 'rgba(90,110,160,.5)'; c.lineWidth = 2.6; for (const [x, y, n] of [[-88, -76, 34], [-60, -112, 32], [-33, -148, 26], [-8, -184, 18]]) { c.beginPath(); c.moveTo(x - 16 - bend, y - 4); c.lineTo(x + n, y + 3); c.stroke(); } c.restore(); // battens
    c.strokeStyle = 'rgba(120,135,175,.55)'; c.lineWidth = 1.6; path(sail); c.stroke();
    c.strokeStyle = '#d5dbe6'; c.lineWidth = 5; c.beginPath(); c.moveTo(26, -10); c.lineTo(24, -240); c.stroke(); c.lineWidth = 4.4; c.beginPath(); c.moveTo(25, -51); c.lineTo(-113, -53); c.stroke(); // aluminum mast and boom
    c.strokeStyle = 'rgba(245,240,255,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-104, -52); c.lineTo(-96, -12); c.moveTo(4, -51); c.lineTo(25, -16); c.stroke(); // sheet and vang
    c.fillStyle = '#c4202f'; c.beginPath(); c.moveTo(24, -243); for (let k = 0; k <= 5; k++) c.lineTo(24 - k * 5, -244 + Math.sin(T * 7 - k * .9) * k * .8); for (let k = 5; k >= 0; k--) c.lineTo(24 - k * 5, -234 - k * 1.5 + Math.sin(T * 7 - k * .9) * k * .8); c.fill();
    c.strokeStyle = '#8f5a30'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-119, -14); c.lineTo(-84, -20); c.stroke(); // tiller
    for (const [x, vest, hair] of [[-72, '#e5343f', '#4a2c1c'], [-34, '#ff8a2b', '#d9a441']]) { c.fillStyle = '#274a72'; c.beginPath(); c.roundRect(x - 8, -17, 22, 10, 4); c.fill(); c.fillStyle = vest; c.beginPath(); c.roundRect(x - 8, -33, 15, 21, 5); c.fill(); c.strokeStyle = '#f0c3a0'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x, -27); c.lineTo(x < -50 ? x - 13 : x + 14, -18); c.stroke(); c.fillStyle = '#f0c3a0'; c.beginPath(); c.arc(x, -39, 5.6, 0, TAU); c.fill(); c.fillStyle = hair; c.beginPath(); c.arc(x - .6, -40.6, 6, Math.PI * .95, TAU * .99); c.fill(); } // skipper and crew
    path(() => { c.moveTo(-114, -15); c.quadraticCurveTo(-50, -7, 14, -13); c.quadraticCurveTo(44, -19, 60, -18); c.quadraticCurveTo(52, 14, 26, 29); c.quadraticCurveTo(-40, 39, -110, 27); }); const h = c.createLinearGradient(0, -18, 0, 34); h.addColorStop(0, '#ffe24d'); h.addColorStop(.5, '#ffc814'); h.addColorStop(1, '#c98500'); c.fillStyle = h; c.fill();
    c.strokeStyle = '#fff3b0'; c.lineWidth = 5; c.beginPath(); c.moveTo(-113, -14); c.quadraticCurveTo(-50, -6, 14, -12); c.quadraticCurveTo(44, -18, 58, -17); c.stroke(); c.strokeStyle = 'rgba(150,90,0,.35)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-112, -8); c.quadraticCurveTo(-50, 0, 14, -6); c.quadraticCurveTo(42, -11, 55, -11); c.stroke();
  };
  const place = (cx, by, sc, an, up) => { c.save(); c.translate(cx, by); c.rotate(an); c.scale(sc, sc * up); c.translate(26, 0); };
  const wave = (i, y, amp, x) => y + amp * (Math.sin(x * (.021 - i * .003) + T * (.9 + i * .22) + i * 2.1) * .65 + Math.sin(x * .047 - T * (1.3 + i * .1) + i) * .35);
  // s: where the loop is (0 to 1), whether it plays, its bars, how loud it is, and whether chords are on
  const draw = (t, s, calm) => {
    const t0 = performance.now(); size(); cx ||= W / 2; const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; if (!calm) T += dt; const x01 = s.play ? s.x : .74;
    if (s.play && s.x < was - .3) { turn++; const n = (turn >> 1) % 4; if (n !== light) { from = light; light = n; mix = 0; } } was = s.x; mix = Math.min(1, mix + dt / 3);
    const b = s.play ? Math.floor(s.x * s.bars * 4) : -1; if (b !== beat) { if (b >= 0 && !calm) { drop = 1; if (b % 8 === 0 && Math.random() < .75) jump(); } beat = b; }
    if (!calm && (next -= dt) < 0) { jump(); next = rnd(8, 3); } if (!calm && (fall -= dt) < 0) { shoot = { x: rnd(W * .8, W * .1), y: rnd(hz * .3), a: 0, d: Math.random() < .5 ? -1 : 1 }; fall = rnd(14, 6); }
    swell += (Math.min(1, s.loud || 0) - swell) * Math.min(1, dt * 5); const A = paint(from), B = paint(light), L = LIGHT[light], soft = k => LIGHT[from][k] * (1 - mix) + L[k] * mix, pic = k => { if (mix < 1) c.drawImage(A[k], 0, 0, W, H); c.globalAlpha = mix; c.drawImage(B[k], 0, 0, W, H); c.globalAlpha = 1; };
    c.setTransform(R, 0, 0, R, 0, 0); pic('sky');
    c.fillStyle = '#fff'; const st = soft('star'); for (const [x, y, r, p] of stars) { c.globalAlpha = st * (.45 + .5 * Math.sin(T * 1.7 + p)) ; if (c.globalAlpha > .05 && c.globalAlpha < 1) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } } c.globalAlpha = 1;
    const au = soft('aur'); if (au > .02) { c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) for (let x = -8; x < W; x += 8) { c.globalAlpha = au * (.28 + .22 * Math.sin(x * .03 + T * .7 + k * 2) + .12 * Math.sin(x * .11 - T * 1.1)) * (.7 + swell * .5); if (c.globalAlpha > 0) c.drawImage(curtain, x, hz * (.02 + k * .12) + Math.sin(x * .012 + T * .35 + k * 1.7) * hz * .13, 8, hz * (.62 + .12 * Math.sin(x * .05 + k))); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    if (shoot) { shoot.a += dt; const q = shoot.a / .7, x = shoot.x + shoot.d * q * W * .3, y = shoot.y + q * hz * .25, z = c.createLinearGradient(x, y, x - shoot.d * 60, y - 18); z.addColorStop(0, 'rgba(255,255,255,.95)'); z.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = Math.max(0, 1 - q); c.strokeStyle = z; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - shoot.d * 60, y - 18); c.stroke(); c.globalAlpha = 1; if (q >= 1) shoot = null; }
    // the moon crosses the sky once per loop and moves on a phase each time round
    const r = clamp(H * .075, 8, 26), mx = W * (.06 + .88 * x01), my = hz * (.72 - .52 * Math.sin(Math.PI * (.06 + .88 * x01))), ph = ((turn + 3) % 8 + .5) / 8, full = 1 - Math.abs(ph - .5) * 1.6; moon(mx, my, r, ph);
    const fly = air => { for (const p of sparks) {
      if (!!p.air !== air) continue;
      p.a += dt; const k = p.drag ? Math.exp(-p.drag * dt) : 1; p.u *= k; p.v = p.v * k + p.g * dt; p.x += p.u * dt; p.y += p.v * dt; const f = 1 - p.a / p.d; if (f <= 0 || p.air && p.y > hz) continue;
      if (p.air) { // a colored tail with a bright head
        const al = Math.min(1, f * 1.9) * (f < .4 ? rnd(1, .3) : 1), tail = .16 * (.4 + f); c.globalCompositeOperation = 'source-over'; c.strokeStyle = p.col; c.lineWidth = p.w * (.55 + f * .5); c.globalAlpha = al * .4; c.beginPath(); c.moveTo(p.x - p.u * tail, p.y - p.v * tail); c.lineTo(p.x, p.y); c.stroke();
        c.globalAlpha = al; c.beginPath(); c.moveTo(p.x - p.u * tail * .35, p.y - p.v * tail * .35); c.lineTo(p.x, p.y); c.stroke(); if (f > .55 || Math.random() < .2) { c.fillStyle = '#fff'; c.globalAlpha = al * .8; c.beginPath(); c.arc(p.x, p.y, p.w * .5, 0, TAU); c.fill(); }
      }
      else { c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, f * 1.5); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.w, 0, TAU); c.fill(); }
    } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
    for (const g of glow) shine(g.x, g.y, H * (g.big ? .5 : .24), g.col, .34 * (1 - g.a / g.d)); fly(true); pic('land');
    // light on the water: the moon's path and the colors of the fireworks
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let y = hz + 2, i = 0; y < H; i++, y += 2.2 + (y - hz) * .035) {
      const n = (y - hz) / (H - hz), w = (r * .5 + n * r * 1.9) * (.55 + .45 * Math.sin(T * 2.6 + i * 1.9)); c.strokeStyle = '#ffe6b4'; c.lineWidth = .8 + n * 1.5; c.globalAlpha = .55 * full * (1 - n * .45); const x = mx + Math.sin(T * 1.8 + i * 1.2) * (1.5 + n * 9); c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.stroke();
      for (const g of glow) { const v = (6 + n * 16) * (.5 + .5 * Math.sin(T * 5 + i * 2.3)); c.strokeStyle = g.col; c.globalAlpha = .6 * (1 - g.a / g.d) * (1 - n * .6); const q = g.x + Math.sin(T * 3 + i) * (2 + n * 8); c.beginPath(); c.moveTo(q - v, y); c.lineTo(q + v, y); c.stroke(); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // the boat: a slow roll, a dip on every beat, and a rock when you play
    spin += (-tilt * 24 - spin * 2.1) * dt; tilt = clamp(tilt + spin * dt, -.3, .3); drop = Math.max(0, drop - dt * 3.2); dip += (drop * H * .02 - dip) * Math.min(1, dt * 14);
    const amp = H * (.009 + swell * .012), sc = Math.min(H * .47 / 242, W * .42 / 180); cx = W * .5 + Math.sin(T * .17) * W * .13; const wl = hz + (H - hz) * .42, an = Math.sin(T * 1.05) * .05 + tilt, by = wave(1, wl, amp, cx) - 14 * sc + dip, wind = Math.sin(T * .8) * .6 + .6;
    const LW = L.wave, sheet = (i, y, a, al) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, wave(i, y, a, x)); c.lineTo(W, H); c.closePath(); c.globalAlpha = al; c.fillStyle = LW[i]; c.fill(); c.globalAlpha = al * .8; c.strokeStyle = 'rgba(220,250,255,.35)'; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W + 8; x += 8) { const y1 = wave(i, y, a, x); x ? c.lineTo(x, y1) : c.moveTo(x, y1); } c.stroke(); c.globalAlpha = 1; };
    sheet(0, hz + (H - hz) * .2, amp * .6, .3); sheet(1, wl, amp, .34);
    c.globalAlpha = .15; place(cx, by + 60 * sc, sc, -an, -.5); boat(wind); c.restore(); c.globalAlpha = 1; // its reflection
    shine(cx - 5 * sc, by - 30 * sc, 150 * sc, '#ffcf8a', .16); place(cx, by, sc, an, 1); boat(wind);
    if (s.lit) { const q = ['#ffd24a', '#ff8fa3', '#7ee0ff', '#8df29a']; for (const [ax, bx] of [[24, 58], [24, -112]]) for (let k = 0; k < 8; k++) { const f = (k + .6) / 8.4, x = ax + (bx - ax) * f, y = -236 + 225 * f + Math.sin(f * Math.PI) * 10, col = q[(k + (b >= 0 ? b : Math.floor(T * 1.5))) % 4]; c.fillStyle = col; c.beginPath(); c.arc(x, y, 3.6, 0, TAU); c.fill(); shine(x, y, 17, col, .55); } }
    shine(24, -243, 30, '#fff1a8', .6 + .25 * Math.sin(T * 3)); c.restore();
    for (const f of fishes) {
      f.x += f.u * dt; f.y += f.v * dt; f.v += H * 1.5 * dt; const k = f.s; c.save(); c.translate(f.x, f.y); c.scale(Math.sign(f.u), 1); c.rotate(Math.atan2(f.v, Math.abs(f.u))); const flap = Math.sin(T * 26) * .22;
      c.fillStyle = f.col[0]; c.beginPath(); c.moveTo(k * .95, 0); c.quadraticCurveTo(k * .3, -k * .52, -k * .7, -k * .05); c.lineTo(-k * 1.2, k * (-.4 + flap)); c.lineTo(-k * 1.02, k * flap * .5); c.lineTo(-k * 1.2, k * (.4 + flap)); c.lineTo(-k * .7, k * .05); c.quadraticCurveTo(k * .3, k * .48, k * .95, 0); c.fill();
      c.fillStyle = f.col[1]; c.beginPath(); c.moveTo(k * .9, k * .04); c.quadraticCurveTo(k * .2, k * .42, -k * .65, k * .05); c.quadraticCurveTo(k * .2, k * .16, k * .9, k * .04); c.fill(); c.fillStyle = f.col[0]; c.beginPath(); c.moveTo(k * .15, -k * .26); c.lineTo(-k * .25, -k * .52); c.lineTo(-k * .3, -k * .16); c.fill(); c.fillStyle = '#101826'; c.beginPath(); c.arc(k * .58, -k * .07, k * .075, 0, TAU); c.fill(); c.restore();
      if (f.v > 0 && f.y >= f.y0) { f.out = true; splash(f.x, f.y0, 14); }
    }
    fishes = fishes.filter(f => !f.out);
    sheet(2, hz + (H - hz) * .62, amp * 1.35, .5); sheet(3, hz + (H - hz) * .84, amp * 1.7, .62);
    c.strokeStyle = '#e9fdff'; c.lineWidth = 1.3; for (const o of rings) { o.a += dt; for (const k of [1, .55]) { c.globalAlpha = Math.max(0, 1 - o.a / 1.1) * .7; c.beginPath(); c.ellipse(o.x, o.y, (3 + o.a * H * .16) * k * o.s, (1 + o.a * H * .035) * k * o.s, 0, 0, TAU); c.stroke(); } } rings = rings.filter(o => o.a < 1.1);
    fly(false);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; sparks = sparks.filter(p => p.a < p.d && !(p.sea && p.y > p.sea)); for (const g of glow) g.a += dt; glow = glow.filter(g => g.a < g.d);
    if (R > 1) busy += (Math.min(40, performance.now() - t0) - busy) * .03; // a slow device gets a coarser picture, so playing stays smooth
  };
  return { draw, note: burst, fish: jump, get busy() { return { sparks: sparks.length, fish: fishes.length, tilt, w: W, h: H, light }; }, set light(n) { from = light; light = n % 4; mix = 1; turn = light * 2; }, stale: () => W !== Math.max(80, cv.clientWidth) || H !== Math.max(60, cv.clientHeight) };
};
