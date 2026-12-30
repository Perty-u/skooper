/* Skooper: the scene behind the chord button. GPL-3.0. The boat is the one from Skoop's start-up animation.
 * Drawn small and scaled up, so everything is whole pixels. note() sets off a firework, fish() makes one jump. */
const Boat = cv => {
  const c = cv.getContext('2d'), bg = document.createElement('canvas'), TAU = Math.PI * 2;
  const DIM = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]; // ordered dither, for soft skies from few colours
  const SKY = ['#120c2b', '#1d1440', '#2f1d57', '#4c2a66', '#7a3d6c'], SEA = ['#17616b', '#10505b', '#0b3f4b', '#07303c'];
  let W = 0, H = 0, hz = 0, last = 0, clock = 0, tilt = 0, spin = 0, dip = 0, drop = 0, beat = -1, turn = 0, was = 0, next = 2500, stars = [], sparks = [], fishes = [], rings = [], glow = [];
  const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const bands = (g, cols, y0, y1) => {
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      const f = (y - y0) / (y1 - y0) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(f)); g.fillStyle = cols[f - i > (DIM[y & 3][x & 3] + .5) / 16 ? i + 1 : i]; g.fillRect(x, y, 1, 1);
    }
  };
  const size = () => {
    const w = Math.max(40, Math.round(cv.clientWidth / 2)), h = Math.max(40, Math.round(cv.clientHeight / 2)); if (w === W && h === H) return false;
    W = cv.width = bg.width = w; H = cv.height = bg.height = h; hz = Math.round(H * .55);
    const g = bg.getContext('2d'); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    bands(g, SKY, 0, hz); bands(g, SEA, hz, H);
    stars = [...Array(Math.round(W * hz / 130))].map(() => [Math.floor(rnd() * W), Math.floor(rnd() * hz * .8), rnd() * TAU]);
    for (const [col, top, a, b] of [['#2a1a4d', .2, .09, .043], ['#1a1238', .1, .13, .071]]) for (let x = 0; x < W; x++) { // two ridges
      const y = Math.round(H * top * (.6 + .3 * Math.sin(x * a + 1) + .25 * Math.sin(x * b * 5 + 2) * .5)); g.fillStyle = col; g.fillRect(x, hz - y, 1, y);
    }
    return true;
  };
  const poly = (pts, col) => { // filled without smoothing
    c.fillStyle = col; const ys = pts.map(p => p[1]);
    for (let y = Math.ceil(Math.min(...ys) - .5); y < Math.max(...ys); y++) {
      const m = y + .5, xs = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] <= m) !== (b[1] <= m)) xs.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
      xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i]); c.fillRect(l, y, Math.max(1, Math.round(xs[i + 1]) - l), 1); }
    }
  };
  const line = (a, b, col) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); for (let i = 0; i <= n; i++) px(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 1, 1, col); };
  const moon = (x, y, r, phase) => {
    const k = Math.cos(phase * TAU); // the edge of the shadow is half an ellipse
    for (let j = -r; j <= r; j++) {
      const w = Math.sqrt(r * r + r - j * j), a = phase < .5 ? w * k : -w, b = phase < .5 ? w : -w * k;
      px(x - w, y + j, Math.round(w * 2), 1, '#2b2150'); if (b - a >= 1) px(x + a, y + j, Math.round(b - a), 1, '#fff3cf');
    }
    if (phase > .3 && phase < .7) { px(x - r * .3, y - r * .3, 2, 2, '#e6d3a3'); px(x + r * .3, y + r * .2, 2, 1, '#e6d3a3'); px(x - r * .1, y + r * .5, 1, 1, '#e6d3a3'); }
  };
  const splash = (x, y, n, up = 26) => { rings.push({ x, y, a: 0 }); for (let i = 0; i < n; i++) sparks.push({ x, y, u: (Math.random() - .5) * 26, v: -up * (.4 + Math.random() * .6), g: 70, a: 0, d: .6, col: '#bdf3ee', w: 1, sea: y }); };
  const jump = () => { if (fishes.length > 3) return; const d = Math.random() < .5 ? -1 : 1, x = W * (.15 + Math.random() * .7), y = hz + (H - hz) * (.45 + Math.random() * .4), v = Math.sqrt(H) * (6 + Math.random() * 1.6); fishes.push({ x: x - d * v * .22, y, y0: y, u: d * v * .4, v: -v, col: ['#ff9a5c', '#9fe8ff', '#ffd24a'][Math.random() * 3 | 0] }); splash(x - d * v * .22, y, 4); };
  const burst = (n, big) => {
    if (sparks.length > 420) return;
    const x = W * (.12 + .76 * Math.min(1, Math.max(0, (n - 36) / 60))) + (Math.random() - .5) * W * .1, y = hz * (big ? .22 + Math.random() * .3 : .15 + Math.random() * .5), hue = n % 12 * 30, m = big ? 26 : 9, sp = Math.min(W, H) * (big ? .34 : .17);
    for (let i = 0; i < m; i++) { const a = TAU * i / m + Math.random() * .2, s = sp * (big && i % 2 ? .55 : 1) * (.85 + Math.random() * .3); sparks.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, g: 16, drag: 1.7, a: 0, d: big ? 1.5 : .8, col: `hsl(${hue + (i % 2 ? 24 : 0)} 100% ${i % 3 ? 66 : 82}%)`, w: 1, tail: big }); }
    glow.push({ x, col: `hsl(${hue} 90% 66%)`, a: 0, d: big ? 1.4 : .7 }); glow = glow.slice(-12);
    if (big) spin += (n < 60 ? -1 : 1) * .22;
  };
  // s: where the loop is (0 to 1), whether it plays, its bars, how loud it is, and whether chords are on
  const draw = (t, s, calm) => {
    size(); const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; if (!calm) clock += dt; const T = clock;
    if (s.play && s.x < was - .3) turn++; was = s.x;
    const b = s.play ? Math.floor(s.x * s.bars * 4) : -1; if (b !== beat) { if (b >= 0) { drop = 1; if (b % 8 === 0 && Math.random() < .7) jump(); } beat = b; }
    if (!calm && (next -= dt * 1000) < 0) { jump(); next = 3500 + Math.random() * 5000; }
    c.drawImage(bg, 0, 0);
    for (const [x, y, p] of stars) { const l = Math.sin(T * 1.6 + p); if (l > -.6) px(x, y, 1, 1, l > .75 ? '#ffffff' : '#8d7fc0'); }
    // the moon rises from left to right once per loop, clear of the words, and moves on a phase each time round
    const mx = W * (.08 + .82 * (s.play ? s.x : .95)), r = Math.max(5, Math.round(Math.min(W, H) * .085)), my = hz * (.8 - .52 * (s.play ? s.x : .95) ** 1.4), ph = ((turn + 3) % 8 + .5) / 8, full = 1 - Math.abs(ph - .5) * 2;
    moon(Math.round(mx), Math.round(my), r, ph);
    const cx = W * .54 + Math.sin(T * .23) * W * .07, wl = hz + (H - hz) * .36, sea = Math.min(1, s.loud || 0);
    for (let y = hz + 1, i = 0; y < H; i++, y += 2 + Math.floor((y - hz) / 14)) { // moonlight, colours of the fireworks, and ripples
      const near = (y - hz) / (H - hz), sway = Math.sin(T * 2.1 + i * 1.3) * (1 + near * 4), len = Math.round((r * .5 + near * r * 1.3) * (.6 + .4 * Math.sin(T * 3 + i * 2)));
      if (len > 0) px(mx + sway - len / 2, y, len, 1, full > .3 ? '#ffe9b0' : '#b9a98f');
      for (const g of glow) if (i % 2 === 0 && Math.random() > g.a / g.d) px(g.x + Math.sin(T * 4 + i) * (2 + near * 5) - 3, y + 1, 3 + near * 4 | 0, 1, g.col);
      for (let k = 0; k < 3; k++) { const x = ((i * 47 + k * W / 3 + T * (5 + near * 12) * (i % 2 ? 1 : -1)) % (W + 20) + W + 20) % (W + 20) - 10, w = Math.round((2 + near * 8) * (.5 + .5 * Math.sin(T * 1.7 + i * 2.4 + k * 2)) * (1 + sea)); if (w > 1) px(x, y, w, 1, (i + k) % 3 ? '#2f8f95' : '#6fd6d2'); }
    }
    // the boat: a slow roll, a dip on every beat, and a rock when you play
    spin += (-tilt * 26 - spin * 2.4) * dt; tilt += spin * dt; tilt = Math.max(-.3, Math.min(.3, tilt)); drop = Math.max(0, drop - dt * 3.2); dip += (drop * 2.4 - dip) * Math.min(1, dt * 14);
    const an = Math.sin(T * 1.1) * .055 + tilt, sc = Math.min(H * .5 / 242, W * .62 / 160), by = wl + Math.sin(T * 1.5) * 1.6 + dip, co = Math.cos(an), si = Math.sin(an);
    const P = ([x, y]) => [cx + 14 * sc + (x * co - y * si) * sc, by + (x * si + y * co) * sc], M = l => l.map(P);
    for (let k = 1; k < 7; k++) { const w = Math.round((62 - k * 8) * sc * (1 + .15 * Math.sin(T * 3 + k))); px(cx - w + Math.sin(T * 2.4 + k) * 2, by + 25 * sc + k * 2, w * 2, 1, k % 2 ? '#093039' : '#5e2038'); }
    poly(M([[-25, -230], [-55, -85], [-90, -38], [-5, -30]]), '#c4202f'); poly(M([[-25, -230], [-32, -120], [-34, -34], [-5, -30]]), '#e0394a');
    line(P([-25, -230]), P([-55, -85]), '#ffb3c0'); line(P([-55, -85]), P([-90, -38]), '#ffb3c0'); line(P([-90, -38]), P([-5, -30]), '#ffb3c0');
    line(P([-27, -242]), P([3, -2]), '#2a1c22'); line(P([-26, -236]), P([52, -7]), '#8b7bb0');
    poly(M([[-108, -12], [52, -9], [45, 6], [36, 27], [-90, 27], [-102, 8]]), '#f4efe2'); poly(M([[-104, 9], [42, 9], [36, 27], [-90, 27]]), '#cfd9dc'); poly(M([[-105, -14], [-70, -25], [20, -22], [52, -9]]), '#a8683a');
    if (s.lit) { const q = ['#ffd24a', '#ff8fa3', '#7ee0ff', '#8df29a']; for (let k = 0; k < 7; k++) { const f = (k + .5) / 7, sag = Math.sin(f * Math.PI) * 12, a = P([-26 + 78 * f, -236 + 229 * f + sag]); px(a[0], a[1], 1, 1, q[(k + (b > 0 ? b : Math.floor(T * 1.5))) % 4]); px(a[0], a[1] + 1, 1, 1, q[(k + (b > 0 ? b : Math.floor(T * 1.5))) % 4]); } }
    const top = P([-27, -242]); px(top[0], top[1] - 1, 2, 2, Math.sin(T * 3) > -.4 ? '#fff1a8' : '#c79a4a');
    for (let k = -3; k < 4; k++) if (Math.sin(T * 2.6 + k * 1.9) > 0) px(cx + k * 24 * sc - 2, by + 26 * sc, 4, 1, '#c8f5f0');
    for (const f of fishes) {
      f.x += f.u * dt; f.y += f.v * dt; f.v += H * 1.15 * dt; const d = Math.sign(f.u), up = Math.max(-1, Math.min(1, f.v / 40));
      for (let k = -3; k < 4; k++) { const h = k === -3 ? 3 : k === -2 ? 1 : k === 3 ? 1 : 3; px(f.x + k * d, f.y + k * up - (h >> 1), 1, h, k === -3 ? '#ffffff' : f.col); } px(f.x + 2 * d, f.y + 2 * up - 1, 1, 1, '#0b1a22');
      if (f.v > 0 && f.y >= f.y0) { f.out = true; splash(f.x, f.y0, 9); }
    }
    fishes = fishes.filter(f => !f.out);
    for (const o of rings) { o.a += dt; const w = 2 + o.a * 16; px(o.x - w, o.y, 3, 1, '#c8f5f0'); px(o.x + w - 3, o.y, 3, 1, '#c8f5f0'); } rings = rings.filter(o => o.a < .7);
    for (const p of sparks) {
      p.a += dt; const k = p.drag ? Math.exp(-p.drag * dt) : 1; p.u *= k; p.v = p.v * k + p.g * dt; const ox = p.x, oy = p.y; p.x += p.u * dt; p.y += p.v * dt;
      if (p.a > p.d * .65 && Math.random() < .45) continue; if (p.drag && p.y > hz) continue;
      if (p.tail && p.a < p.d * .5) { c.globalAlpha = .45; px(ox - p.u * .05, oy - p.v * .05, 1, 1, p.col); c.globalAlpha = 1; } px(p.x, p.y, 1, 1, p.col);
    }
    sparks = sparks.filter(p => p.a < p.d && !(p.sea && p.y > p.sea + 1)); for (const g of glow) g.a += dt; glow = glow.filter(g => g.a < g.d);
  };
  return { draw, note: burst, fish: jump, get busy() { return { sparks: sparks.length, fish: fishes.length, tilt, w: W, h: H }; }, stale: () => cv.width !== Math.max(40, Math.round(cv.clientWidth / 2)) || cv.height !== Math.max(40, Math.round(cv.clientHeight / 2)) };
};
