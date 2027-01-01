/* Skooper: the boat. GPL-3.0. In the look of the page icon, which is Skoop's own start-up animation: whole pixels,
 * black water crossed by cyan lines, a sun on the horizon and a red sail with a pink edge.
 * note() sets off a firework, fish() makes one jump, draw() paints a frame. */
const Boat = cv => {
  const c = cv.getContext('2d'), TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const unit = () => cv.clientHeight < 90 ? 1 : 2, wide = () => Math.max(40, Math.round(cv.clientWidth / unit())), high = () => Math.max(24, Math.round(cv.clientHeight / unit())); // how big a pixel is
  let W = 0, H = 0, hz = 0, last = 0, T = 0, roll = 0, tilt = 0, spin = 0, dip = 0, drop = 0, beat = -1, turn = 0, was = 0, next = 2, swell = 0, cx = 0, stars = [], shore = [], sparks = [], fishes = [], rings = [], glow = [];
  const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const mix = (a, b, f) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * clamp(f, 0, 1))).join()})`, ramp = (cols, f) => { const i = Math.min(cols.length - 2, Math.floor(clamp(f, 0, .999) * (cols.length - 1))); return mix(cols[i], cols[i + 1], f * (cols.length - 1) - i); };
  const line = (a, b, col, gap) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); c.fillStyle = col; for (let i = 0; i <= n; i++) if (!gap || i % gap) c.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), 1, 1); };
  const poly = (pts, col) => { // filled without smoothing
    c.fillStyle = col; const ys = pts.map(p => p[1]);
    for (let y = Math.ceil(Math.min(...ys) - .5); y < Math.max(...ys); y++) {
      const m = y + .5, xs = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= m) !== (b[1] <= m)) xs.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
      xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]); c.fillRect(l, y, Math.max(1, Math.round(xs[i + 1]) - l), 1); }
    }
  };
  const size = () => {
    const w = wide(), h = high(); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; hz = Math.round(H * .44); cx ||= W / 2;
    stars = [...Array(Math.round(W * hz / 190) + 5)].map(() => [rnd(W) | 0, rnd(hz * .85) | 0, rnd(TAU), Math.random() < .3 ? '#ffc9d6' : '#c9c4ff']);
    shore = []; for (let x = -10; x < W + 30; x += rnd(26, 12)) shore.push([x, hz - rnd(Math.max(2, H * .035), 0)]);
  };
  // the boat, in the pixels of the 512 wide icon, measured from the foot of the mast
  const SAIL = [[-35, -300], [-73, -107], [-119, -48], [-9, -37]], RIM = [[-140, -5], [-95, 5], [-50, 10], [10, 8], [65, -5]], BACK = [[65, -5], [15, -24], [-55, -28], [-95, -26], [-140, -5]], KEEL = [[-138, 7], [-92, 19], [-48, 27], [12, 28], [64, 16]];
  const ship = (x0, y0, sc, an, lit, b, dim) => {
    const co = Math.cos(an), si = Math.sin(an), P = ([x, y]) => [x0 + ((x + 38) * co - y * si) * sc, y0 + ((x + 38) * si + y * co) * sc], M = ([x, y]) => { const q = P([x, 0]); return [q[0] + Math.sin(T * 2.6 + y * .05) * 1.2 * dim, q[1] + (32 - y * .62) * sc]; };
    // its reflection, broken by the water
    poly(SAIL.map(M), '#3d0711'); poly([...RIM, ...[...KEEL].reverse()].map(M), '#0b1a1f'); for (let i = 0; i < 4; i++) line(M(RIM[i]), M(RIM[i + 1]), '#3b4a4d'); for (let y = Math.round(y0 + 40 * sc), k = 0; y < H; y += 2, k++) if ((k + Math.floor(T * 4)) % 3 === 0) px(x0 - 130 * sc, y, Math.round(230 * sc), 1, '#04161c');
    poly([...RIM, ...[...KEEL].reverse()].map(P), '#101a1c'); poly([...RIM, ...BACK].map(P), '#33220a');
    for (const [a, z] of [[[-95, 5], [-55, -28]], [[-50, 10], [-15, -26]], [[10, 8], [15, -24]]]) line(P(a), P(z), '#e0b45c'); for (let i = 0; i < 4; i++) line(P(BACK[i]), P(BACK[i + 1]), '#ffd98a');
    line(P([-31, -314]), P([0, 0]), '#2b3330'); line(P([-28, -314]), P([3, 0]), '#46524d'); poly(SAIL.map(P), '#6d0c18'); poly([[-35, -300], [-52, -120], [-46, -42], [-9, -37]].map(P), '#8c1322'); SAIL.forEach((q, i) => line(P(q), P(SAIL[(i + 1) % 4]), i === 3 ? '#ff8fa3' : '#ffb9c4'));
    for (let i = 0; i < 4; i++) { line(P(RIM[i]), P(RIM[i + 1]), '#ffffff'); line(P(KEEL[i]), P(KEEL[i + 1]), '#aebcc0'); } RIM.forEach((q, i) => line(P(q), P(KEEL[i]), '#ffffff'));
    if (lit) { const q = ['#ffd24a', '#ff5fa8', '#5fe9ff', '#7dff9b']; for (let k = 0; k < 7; k++) { const f = (k + .6) / 7.4, z = P([-28 + 93 * f, -310 + 302 * f + Math.sin(f * Math.PI) * 16]); px(z[0], z[1], sc > .3 ? 2 : 1, sc > .3 ? 2 : 1, q[(k + (b >= 0 ? b : Math.floor(T * 1.5))) % 4]); } }
    const z = P([-31, -318]); px(z[0], z[1] - 1, sc > .2 ? 2 : 1, 1, Math.sin(T * 3) > -.4 ? '#ffffff' : '#8fa0a0');
  };
  const splash = (x, y, n) => { rings.push({ x, y, a: 0 }); for (let i = 0; i < n; i++) sparks.push({ x, y, u: rnd(-1, 1) * H * .18, v: -H * rnd(.5, .15), g: H * 1.6, a: 0, d: .6, col: '#9ff4ff', sea: y }); };
  const jump = () => { if (fishes.length > 3) return; const d = Math.random() < .5 ? -1 : 1, x = W * rnd(.9, .1), y = hz + (H - hz) * rnd(.85, .4), v = Math.sqrt(2 * H * 1.6 * H * rnd(.32, .18)); fishes.push({ x, y, y0: y, u: d * v * .4, v: -v, col: ['#ff8a3c', '#5fe9ff', '#ffd24a', '#ff5fa8'][Math.random() * 4 | 0] }); splash(x, y, 4); };
  const burst = (n, big, bx, by) => { // over the boat: the mast ends at a quarter of the height
    if (sparks.length > 420) return;
    let x = bx !== undefined ? bx / unit() : cx + W * .34 * (clamp((n - 36) / 60, 0, 1) * 2 - 1) + rnd(-1, 1) * W * .04, y = by !== undefined ? by / unit() : H * (big ? rnd(.19, .11) : rnd(.2, .06)), hue = (n % 12 + 12) % 12 * 30, m = big ? 24 : 8, sp = H * (big ? .42 : .18);
    if (big && bx === undefined) { const near = glow.filter(g => g.big && g.a < .5), gap = H * .36; for (const d of [0, 1, -1, 2, -2, 3, -3]) { const z = x + d * gap; if (z > W * .05 && z < W * .95 && near.every(g => Math.abs(g.x - z) > gap * .8)) { x = z; break; } } } // a chord opens side by side, not on top of itself
    for (let i = 0; i < m; i++) { const a = TAU * i / m, inner = big && i % 2, s = sp * (inner ? .55 : 1); sparks.push({ x, y, x0: x, y0: y, u: Math.cos(a) * s, v: Math.sin(a) * s, g: H * .06, drag: 1.9, a: 0, d: big ? 1.5 : .8, col: `hsl(${hue} 100% ${inner ? 82 : 62}%)`, air: true, tail: big }); } // even spokes from one centre, all in one colour, so it opens as a round flower
    glow.push({ x, big, col: `hsl(${hue} 95% 60%)`, a: 0, d: big ? 1.4 : .7 }); glow = glow.slice(-10); if (big) spin += (n < 60 ? -1 : 1) * .24;
  };
  const SUN = [[214, 176, 48], [201, 122, 32], [196, 84, 24], [186, 74, 110]], MOON = [[255, 255, 255], [170, 210, 255], [110, 130, 230], [150, 90, 200]];
  // s: where the loop is (0 to 1), whether it plays, its bars, how loud it is, and whether chords are on
  const draw = (t, s, calm) => {
    size(); const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; if (!calm) T += dt; const x01 = s.play ? s.x : .68;
    if (s.play && s.x < was - .3) turn++; was = s.x; swell += (Math.min(1, s.loud || 0) - swell) * Math.min(1, dt * 5); if (!calm) roll = (roll + dt * (.35 + swell * .5)) % 1;
    const b = s.play ? Math.floor(s.x * s.bars * 4) : -1; if (b !== beat) { if (b >= 0 && !calm) { drop = 1; if (b % 8 === 0 && Math.random() < .75) jump(); } beat = b; } if (!calm && (next -= dt) < 0) { jump(); next = rnd(8, 3); }
    px(0, 0, W, H, '#000000'); for (let y = Math.round(hz * .72); y < hz; y++) px(0, y, W, 1, mix([0, 0, 0], [10, 38, 92], ((y - hz * .72) / (hz * .28)) ** 1.6));
    for (const [x, y, p, col] of stars) { const l = Math.sin(T * 1.6 + p); if (l > -.5) { c.globalAlpha = l > .6 ? 1 : .55; px(x, y, 1, 1, col); } } c.globalAlpha = 1;
    // the sun crosses the sky once per loop, and every second time it is the moon, one phase further on
    const night = turn % 2 === 1, r = Math.max(6, Math.round(H * (night ? .13 : .21))), mx = Math.round(W * (.06 + .88 * x01)), my = Math.round(hz + r * .15 - Math.sin(Math.PI * x01) * hz * (night ? .62 : .32)), ph = (((turn >> 1) + 2) % 8 + .5) / 8, k = Math.cos(ph * TAU);
    for (let j = -r; j <= r && my + j < hz; j++) { const w = Math.sqrt(r * r + r - j * j), a = !night || ph >= .5 ? -w : w * k, z = !night || ph < .5 ? w : -w * k; if (night) px(mx - w, my + j, Math.round(w * 2), 1, '#15163a'); if (z - a >= 1) px(mx + a, my + j, Math.round(z - a), 1, ramp(night ? MOON : SUN, (j + r) / (r * 2))); }
    for (const p of sparks) if (p.air) { // fireworks, behind the boat
      p.a += dt; const q = Math.exp(-p.drag * dt); p.u *= q; p.v = p.v * q + p.g * dt; p.x += p.u * dt; p.y += p.v * dt; if (p.y > hz) continue; c.globalAlpha = clamp((p.d - p.a) / (p.d * .35), 0, 1);
      if (p.tail) { const k = clamp(.12 + p.a * .5, 0, .9), q = c.globalAlpha; c.globalAlpha = q * .6; line([p.x0 + (p.x - p.x0) * k, p.y0 + (p.y - p.y0) * k], [p.x, p.y], p.col); c.globalAlpha = q; } const e = p.tail && H > 90 && p.a < p.d * .7 ? 2 : 1; px(p.x, p.y, e, e, p.col); c.globalAlpha = 1;
    }
    for (let i = 0; i + 1 < shore.length; i++) line(shore[i], shore[i + 1], mix([74, 52, 190], [54, 140, 220], shore[i][0] / W));
    // the water: lines that roll towards you, crossed by dashes that spread from the horizon
    for (let y = hz + 1; y < H; y++) px(0, y, W, 1, mix([12, 52, 62], [0, 0, 0], (y - hz) / (H - hz) * 1.7));
    const lines = H < 70 ? 9 : 15, deep = H - hz, vx = W * .5;
    for (let i = 0; i < 26; i++) { const slope = (i - 12.5) * W * .16, m = Math.max(6, deep / 5); for (let j = 0; j < m; j++) { const f = ((j + roll * 2) / m) % 1, z = f * f, y = hz + 1 + z * deep, len = 1 + z * deep * .09; if ((j + i) % 2 || f < .15) continue; c.globalAlpha = .2 + z * .6; line([vx + slope * (.25 + z * 1.6), y], [vx + slope * (.25 + (z + len / deep) * 1.6), y + len], '#3cc0e0'); } } c.globalAlpha = 1;
    for (let i = 0; i < lines; i++) { const f = (i + roll) / lines, z = f * f, y = hz + 1 + z * deep, col = mix([28, 96, 108], [72, 208, 244], z * 1.5 + swell * .25); px(0, y, W, 1, col); if (z > .3 && H > 90) { c.globalAlpha = .5; px(0, y + 1, W, 1, '#1b6f8c'); c.globalAlpha = 1; }
      const w = Math.round(r * (.9 + z) * (.55 + .45 * Math.sin(T * 3 + i * 2))); if (w > 0) px(mx - w / 2 + Math.sin(T * 2 + i) * 2, y, w, 1, night ? '#e8f2ff' : '#ffb347'); for (const g of glow) if (Math.random() > g.a / g.d) px(g.x - 3 - z * 4 + Math.sin(T * 4 + i) * (1 + z * 5), y, 5 + z * 9 | 0, 1, g.col); }
    // the boats: a slow roll, a dip on every beat, and a rock when you play. A second one sails by further off
    spin += (-tilt * 26 - spin * 2.4) * dt; tilt = clamp(tilt + spin * dt, -.28, .28); drop = Math.max(0, drop - dt * 3.2); dip += (drop * Math.max(1, H * .025) - dip) * Math.min(1, dt * 14); const sc = Math.min(H * (H < 70 ? .64 : .52) / 318, W * .5 / 220); cx = W * .5 + Math.sin(T * .2) * W * .1;
    const far = W * 1.15 - (T * W * .012) % (W * 1.3); ship(far, hz + deep * .2 + Math.sin(T * 1.3 + 2) * .7, sc * .42, Math.sin(T * .9 + 1) * .05, false, b, 0);
    ship(cx, hz + deep * (H < 70 ? .68 : .55) + Math.sin(T * 1.5) * H * .012 + dip, sc, Math.sin(T * 1.1) * .05 + tilt, s.lit, b, 1);
    const n = H < 70 ? 1 : 2;
    for (const f of fishes) {
      f.x += f.u * dt; f.y += f.v * dt; f.v += H * 1.6 * dt; const d = Math.sign(f.u), up = clamp(f.v / (H * .6), -1, 1);
      for (let k = -3; k < 4; k++) { const h = [3, 1, 2, 3, 3, 2, 1][k + 3]; px(f.x + k * d * n, f.y + (k * up - h / 2) * n, n, h * n, k === -3 ? '#ffffff' : f.col); } px(f.x + 2 * d * n, f.y + (2 * up - .6) * n, 1, 1, '#000000');
      if (f.v > 0 && f.y >= f.y0) { f.out = true; splash(f.x, f.y0, 8); }
    }
    fishes = fishes.filter(f => !f.out);
    for (const o of rings) { o.a += dt; const w = 2 + o.a * H * .2; px(o.x - w, o.y, 2 * n, 1, '#d8fbff'); px(o.x + w - 2 * n, o.y, 2 * n, 1, '#d8fbff'); } rings = rings.filter(o => o.a < .7);
    for (const p of sparks) if (!p.air) { p.a += dt; p.v += p.g * dt; p.x += p.u * dt; p.y += p.v * dt; px(p.x, p.y, 1, 1, p.col); }
    sparks = sparks.filter(p => p.a < p.d && !(p.sea && p.y > p.sea + 1)); for (const g of glow) g.a += dt; glow = glow.filter(g => g.a < g.d);
  };
  return { draw, note: burst, fish: jump, get busy() { return { sparks: sparks.length, fish: fishes.length, tilt, w: W, h: H }; }, set light(n) { turn = n; }, stale: () => W !== wide() || H !== high() };
};
