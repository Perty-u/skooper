/* Skooper: reads a standard MIDI file into parts, and picks which parts go on which track. GPL-3.0.
 * Everything happens in the browser. Positions are in 16th-note steps. */
const MidiFile = (() => {
  // the Skooper sound nearest to each General MIDI instrument
  const GM = ('GRAND PNO,PIANO,M1 PIANO,PIANO,RHODES,DX RHODES,HARPSICHORD,CLAV,GLASS BELL,GLASS BELL,MUSIC BOX,VIBES,MARIMBA,MARIMBA,GRAVE BELL,KOTO,' +
    'JAZZ ORGAN,JAZZ PERC,ROCK ORGAN,CATHEDRAL,FULL ORGAN,HARMONICA,HARMONICA,HARMONICA,NYLON GTR,STEEL GTR,STEEL GTR,STEEL GTR,NYLON PICK,FUZZ LEAD,FUZZ LEAD,FUZZ LEAD,' +
    'UPRIGHT,BASS,PICK BASS,ROUND BASS,FUNK BASS,FUNK BASS,SQR BASS,SUB SAW,CELLO BOW,CELLO BOW,CELLO BOW,CELLO BOW,ENSEMBLE,PLUCK,HARP,SYN TOM,' +
    'ENSEMBLE,ENSEMBLE,PWM STR,PD STRINGS,CHOIR AAH,SOUL OOH,SOUL OOH,RAVE STAB,BRASS,BRASS,BRASS,PD BRASS,BRASS,BRASS,SYNTH BRASS,SYN BRASS,' +
    'CLARINET,CLARINET,CLARINET,CLARINET,CLARINET,CLARINET,CLARINET,CLARINET,FLUTE,FLUTE,FLUTE,PAN FLUTE,BONE FLUTE,BONE FLUTE,FLUTE,BONE FLUTE,' +
    'PULSE LD,SAW LEAD,WAVE LEAD,WAVE LEAD,SYNC LEAD,VOX LEAD,SUPERSAW,SAW LEAD,GLASS PAD,WARM PAD,PAD,CHOIR AAH,BOWED METAL,SHIMMER,CLOUD PAD,PWM STR,' +
    'SHIMMER,DARK STRINGS,GLASS KEYS,WARM PAD,GLASS PAD,CRYPT CHOIR,BEND PLUCK,CLOUD PAD,SITAR,STEEL GTR,KOTO,KOTO,KALIMBA,DRONE STRING,CELLO BOW,CLARINET,' +
    'BELL,BELL,STEEL DRUM,TOMS,TOMS,TOMS,SYN TOM,RISER,WIND,WIND,OCEAN,WIND,WIND,WIND,WIND,WIND').split(',');
  const KIT = { 8: 'ACOUSTIC', 16: 'TIGHT', 24: 'ELECTRO', 25: '808', 26: '909', 32: 'JAZZ' }, OWN = ['BASS', 'PIANO', 'VOX LEAD'];

  const read = buf => {
    const d = new DataView(buf), N = d.byteLength, id = o => o + 4 <= N ? String.fromCharCode(...new Uint8Array(buf, o, 4)) : '';
    let o = id(0) === 'RIFF' ? 20 : 0;
    if (id(o) !== 'MThd') throw new Error('not a MIDI file');
    const div = d.getInt16(o + 12), beat = div > 0 ? div : -(div >> 8) * (div & 255) / 2; // ticks in a quarter note
    if (!beat) throw new Error('no timing');
    o += 8 + d.getUint32(o + 4);
    const tempo = [], sig = [], groups = new Map(), prog = [...Array(16)].map(() => []), pedal = [...Array(16)].map(() => []);
    let end = 0, count = 0;
    for (let trk = 0; o + 8 <= N; trk++) {
      const len = d.getUint32(o + 4), stop = Math.min(N, o + 8 + len), is = id(o) === 'MTrk'; let p = o + 8, at = 0, run = 0, name = '';
      o = stop; if (!is) { trk--; continue; }
      const vl = () => { let v = 0, b, n = 0; do { b = p < stop ? d.getUint8(p++) : 0; v = v * 128 + (b & 127); } while (b & 128 && ++n < 4); return v; }, open = new Map();
      const shut = (k, t) => { const e = open.get(k)?.shift(); if (e) e.end = t; };
      while (p < stop) {
        at += vl(); if (p >= stop) break;
        let s = d.getUint8(p); if (s & 128) p++; else s = run; if (!s) break;
        if (s === 0xff) {
          const type = p < stop ? d.getUint8(p++) : 0x2f, l = vl(), q = p; p += l; if (p > stop) break;
          if (type === 0x51 && l === 3) tempo.push([at, 6e7 / (d.getUint16(q) * 256 + d.getUint8(q + 2) || 5e5)]);
          else if (type === 0x58 && l >= 2) sig.push([at, d.getUint8(q) * 16 / 2 ** d.getUint8(q + 1)]);
          else if (type === 3 && !name) name = new TextDecoder().decode(new Uint8Array(buf, q, l)).replace(/[^\p{L}\p{N}\p{P} ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 28);
          else if (type === 0x2f) break;
        } else if (s >= 0xf0) { p += vl(); run = 0; }
        else {
          run = s; const c = s & 15, t = s >> 4, a = d.getUint8(p++) & 127, b = t === 12 || t === 13 ? 0 : p < stop ? d.getUint8(p++) & 127 : 0, k = c * 128 + a;
          if (t === 9 && b) {
            if (++count > 60000) throw new Error('too long');
            const g = c === 9 ? 'drums' : trk + ':' + c; if (!groups.has(g)) groups.set(g, { c, drum: c === 9, name: () => name, notes: [] });
            const e = { at, end: 0, n: a, v: b }; groups.get(g).notes.push(e); if (!open.has(k)) open.set(k, []); open.get(k).push(e);
          } else if (t === 8 || t === 9) shut(k, at);
          else if (t === 12) prog[c].push([at, a]);
          else if (t === 11 && a === 64) pedal[c].push([at, b >= 64]);
        }
        end = Math.max(end, at);
      }
      for (const l of open.values()) for (const e of l) e.end = at;
    }
    if (!groups.size) throw new Error('no notes');
    // the speed that lasts longest (a loop has one speed)
    tempo.sort((a, b) => a[0] - b[0]); if (!tempo.length || tempo[0][0] > 0) tempo.unshift([0, 120]);
    const span = new Map(); tempo.forEach(([t, b], i) => { const r = Math.round(b); span.set(r, (span.get(r) || 0) + Math.max(0, (tempo[i + 1]?.[0] ?? end) - t)); });
    let bpm = [...span].sort((a, b) => b[1] - a[1])[0][0], x = 4 / beat; // x: steps in a tick
    while (bpm > 220) { bpm /= 2; x /= 2; } while (bpm < 40 && bpm > 0) { bpm *= 2; x *= 2; }
    const spb = sig.sort((a, b) => a[0] - b[0])[0]?.[1] === 12 ? 12 : 16;
    const parts = [...groups.values()].map(g => {
      g.notes.sort((a, b) => a.at - b.at);
      const ped = pedal[g.c].sort((a, b) => a[0] - b[0]);
      if (!g.drum && ped.length) { // the sustain pedal: notes ring until it comes up, or until the same key plays again
        const next = new Map(); let j = ped.length; const ups = ped.filter(q => !q[1]).map(q => q[0]);
        const down = t => { let a = 0, b = ped.length; while (a < b) { const m = (a + b) >> 1; if (ped[m][0] <= t) a = m + 1; else b = m; } return a && ped[a - 1][1]; };
        const up = t => { let a = 0, b = ups.length; while (a < b) { const m = (a + b) >> 1; if (ups[m] <= t) a = m + 1; else b = m; } return ups[a] ?? end; };
        for (j = g.notes.length - 1; j >= 0; j--) { const e = g.notes[j]; if (down(e.end)) e.end = Math.max(e.end, Math.min(up(e.end), next.get(e.n) ?? Infinity)); next.set(e.n, e.at); }
      }
      const pr = prog[g.c].sort((a, b) => a[0] - b[0]), pg = (pr.filter(q => q[0] <= g.notes[0].at).pop() || pr[0])?.[1];
      const ev = g.notes.map(e => [e.at * x, e.n, e.v, Math.max(0.1, (e.end - e.at) * x)]), on = new Set(ev.map(e => Math.round(e[0] * 4))).size;
      return { drum: g.drum, name: g.name(), pg, ev, mean: ev.reduce((s, e) => s + e[1], 0) / ev.length, poly: ev.length / on };
    });
    const from = Math.floor(Math.min(...parts.map(p => p.ev[0][0])) / spb + 0.01) * spb; // leaves out empty bars at the start
    for (const p of parts) for (const e of p.ev) { e[0] = Math.max(0, +(e[0] - from).toFixed(3)); e[3] = +e[3].toFixed(3); }
    const bars = Math.min(400, Math.ceil(Math.max(...parts.map(p => p.ev[p.ev.length - 1][0] + 0.05)) / spb));
    return { bpm: Math.round(bpm), spb, bars, parts };
  };

  // which part goes on tracks 1 to 4: bass, chords, lead, drums. -1 for none
  const pick = ({ parts }) => {
    const L = parts.map((p, i) => ({ ...p, i })), left = L.filter(p => !p.drum), top = (l, f) => l.reduce((a, b) => a && f(a) >= f(b) ? a : b, undefined);
    const take = p => { if (p) left.splice(left.indexOf(p), 1); return p ? p.i : -1; };
    const named = re => left.filter(p => re.test(p.name)), size = p => p.ev.length;
    const bass = take(top(left.filter(p => p.pg >= 32 && p.pg < 40), size) || top(named(/\bbass|bass\b/i), size) || (left.length > 1 ? top(left.filter(p => p.mean < 52), p => -p.mean) : undefined));
    const single = left.filter(p => p.poly < 1.3 && p.mean > 55 && size(p) > 12);
    const lead = left.length > 1 || bass >= 0 && left[0]?.poly < 1.3 ? take(top(named(/vocal|\bvox|voice|melod|\blead|sing/i).filter(p => p.poly < 1.6), size) || top(single, p => size(p) * (p.pg >= 24 && p.pg < 32 ? 0.6 : 1)) || top(left.length > 1 ? left : [], p => p.mean)) : -1;
    const chords = take(top(left, p => size(p) * (p.poly > 1.5 ? 2 : 1)));
    return [bass, chords, lead, L.find(p => p.drum)?.i ?? -1];
  };

  // the key, from how long each note sounds (Krumhansl's key profiles)
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const keyOf = parts => {
    const h = Array(12).fill(0); for (const p of parts) if (!p.drum) for (const e of p.ev) h[e[1] % 12] += Math.min(e[3], 8);
    const m = h.reduce((a, b) => a + b) / 12; let best = [0, 0], top = -Infinity;
    for (let i = 0; i < 24; i++) { const w = i & 1 ? MIN : MAJ, a = w.reduce((x, y) => x + y) / 12; let s = 0, q = 0; h.forEach((x, j) => { const y = w[(j - (i >> 1) + 12) % 12] - a; s += (x - m) * y; q += y * y; }); s /= Math.sqrt(q); if (s > top) { top = s; best = [i >> 1, i & 1]; } }
    return best;
  };
  return { read, pick, keyOf, sound: (p, role) => p.drum ? KIT[p.pg] || 'ACOUSTIC' : p.pg === undefined ? OWN[role] || 'PIANO' : GM[p.pg] };
})();
if (typeof module !== 'undefined') module.exports = MidiFile;
