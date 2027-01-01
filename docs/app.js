/* Skooper: the page. GPL-3.0. The looper and the sound engine are in worklet.js. */
(async () => {
const $ = id => document.getElementById(id), el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const COL = ['#5b9bff', '#2ed573', '#ffc52e', '#ff7a3c', '#ff8fa3'], NAME = ['Bass', 'Chords', 'Lead', 'Drums', 'Extra'];
const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], BLACK = [1, 3, 6, 8, 10];
const LANES = [[36, 'Kick'], [35, 'Kick 2'], [38, 'Snare'], [39, 'Clap'], [42, 'Hat'], [46, 'Open hat'], [44, 'Pedal hat'], [37, 'Rim'], [40, 'Snare 2'], [43, 'Low tom'], [48, 'High tom'], [49, 'Crash'], [51, 'Ride'], [70, 'Shaker'], [63, 'Conga'], [56, 'Cow\u00adbell']];
const GM = [1, 0, 7, 2, 3, 8, 9, 4, 9, 6, 9, 5, 10, 10, 11, 10, 12, 11, 12, 13, 11, 15, 11, 13, 12, 14, 14, 14, 14, 14, 14, 14, 15, 15, 13, 13, 15, 15, 13, 13, 7, 7, 7, 14, 14, 15, 15];
const TYPES = [['off', 'Off'], ['key', 'In key'], ['key7', 'In key 7'], ['M', 'Major'], ['m', 'Minor'], ['M7', 'M7'], ['m7', 'm7'], ['M6', 'M6'], ['m6', 'm6'], ['M9', 'M9'], ['m9', 'm9'], ['s2', 'sus2'], ['s4', 'sus4']];
const MODES = [['off', 'Off'], ['up', 'Up'], ['down', 'Down'], ['updown', 'Up and down', 'Up/down'], ['random', 'Random'], ['steps', 'Steps between fingers', 'Steps'], ['order', 'As pressed', 'Pressed'], ['chord', 'Whole chord', 'Chord']];
const RATES = [[4, '1/4'], [2, '1/8'], [4 / 3, '1/8T'], [1, '1/16'], [2 / 3, '1/16T'], [0.5, '1/32']];
const SAVE = 'skooper-song';

let D, Z, bytes, node, ac, S, sel = 4, base = 48, mbase = 48, st = { pos: 0, play: false, rec: -1 }, loopOn = -1;
const post = m => node && node.port.postMessage(m);
const isDrum = i => S.tr[i].v >= 1000, vname = v => (v >= 1000 ? D.kits[v - 1000] : D.sounds[v]?.[1]) ?? SMP[v]?.n ?? 'Deleted sample';
const second = i => S.tr[i].w ?? null, tname = i => vname(S.tr[i].v) + (second(i) === null ? '' : ` + ${vname(second(i))}`); // a track can stack a second voice
// a long label and a short one for phones
const two = (b, l, s = l) => { b.replaceChildren(...(l === s ? [l] : [el('span', 'lg', l), el('span', 'sm', s)])); return b; };
const press = (b, on) => b.setAttribute('aria-pressed', on);
const flip = (b, on) => { b.setAttribute('aria-checked', on); b.lastChild.textContent = on ? 'On' : 'Off'; }; // the On/Off switches
const toast = (t, ms = 2200) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), ms); };

const VER = new URL(document.currentScript.src).search; // index.html's ?v= goes on every file, so a reload never mixes old and new
document.querySelectorAll('.rev').forEach(e => e.textContent = VER.replace(/^\?v=(\d+)$/, 'Rev $1')); // tools/rev.js raises it
try {
  const get = async u => { const r = await fetch(u + VER); if (!r.ok) throw new Error(u); return r; };
  [D, Z, bytes] = await Promise.all([get('data.json').then(r => r.json()), get('samples.json').then(r => r.json()), get('engine.wasm').then(r => r.arrayBuffer())]);
} catch (e) { $('go').textContent = 'The sounds did not load. Check the connection and reload the page.'; return; }

/* ---------- sampled voices ---------- */
/* recordings of real instruments (samples.json, made by tools/samples.py). In the lists they follow the engine's own sounds and kits.
 * Each one is a file that downloads the first time a track uses it, and the browser keeps it */
const SMP = {}; // by voice number. g: which heading it goes under, f: the file, h: changes with the file, b: its size, s: seconds of sound, r: release
Z.voices.forEach(v => { SMP[D.sounds.length] = v; D.sounds.push(['Sampled', v.n]); });
Z.kits.forEach(v => { SMP[1000 + D.kits.length] = v; D.kits.push(v.n); });
const SHELF = 'skooper-samples', small = matchMedia('(max-width:760px),(max-height:500px)').matches || navigator.deviceMemory <= 4; // phones keep them in mono, which takes half the memory
const ROOM = (small ? 110 : 420) * 1e6, got = new Map(); // voice number: 'wait', 'bad' or the bytes of memory it takes. The one used last is at the end
/* sounds recorded with the microphone: voices 500 to 999, and chopped beats, which are kits, 1500 to 1999. Kept in this browser's own database. They play like the sampled ones */
const MICKEY = 'skooper-mic', MIC0 = 500, own = v => v >= MIC0 && v < 1000 || v >= 1500 && v < 2000;
const shop = fn => new Promise((ok, no) => {
  const o = indexedDB.open(MICKEY, 1); o.onupgradeneeded = () => o.result.createObjectStore('s', { keyPath: 'id' }); o.onerror = () => no(o.error);
  o.onsuccess = () => { const d = o.result, t = d.transaction('s', 'readwrite'), q = fn(t.objectStore('s')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; };
});
let read = false; // false: the samples could not be read, so none of them counts as deleted
const addMic = ({ id, n, chop }) => { SMP[id] = { n, r: 70, mic: true, chop, g: 'My samples' }; }; // chop: how many pieces
const mics = () => Object.keys(SMP).filter(k => SMP[k].mic).map(Number).sort((a, b) => b % 500 - a % 500 || b - a); // the newest first
try { (await Promise.race([shop(s => s.getAll()), new Promise((_, no) => setTimeout(no, 2000))])).forEach(addMic); read = true; } catch {}
const gone = v => read && own(v) && !SMP[v], plain = v => v >= 1000 ? 1000 : D.sounds.findIndex(s => s[1] === 'VOX LEAD'); // a sample that was deleted, and what plays in its place
const shelf = async v => { // from what the browser kept, or else the web
  const u = `samples/${v.f}.bin?h=${v.h}`; let c; try { c = await caches.open(SHELF); const r = await c.match(u); if (r) return await r.arrayBuffer(); } catch {}
  const r = await fetch(u); if (!r.ok) throw new Error(u); const b = await r.arrayBuffer(); if (b.byteLength !== v.b) throw new Error('cut short');
  try { for (const k of await c.keys()) if (k.url.includes(`/${v.f}.bin`)) await c.delete(k); await c.put(u, new Response(b.slice(0))); } catch {} // older versions go
  return b;
};
const PAD = 1105; // some browsers leave in the silence that an MP3 starts with
const unpack = async (buf, mono) => {
  const n = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), z = []; let size = 0;
  for (const r of list) {
    const a = await ac.decodeAudioData(buf.slice(4 + n + r.o, 4 + n + r.o + r.s)), l = a.getChannelData(0), q = a.numberOfChannels > 1 ? a.getChannelData(1) : l;
    let i = 0; while (i < 3000 && Math.abs(l[i]) + Math.abs(q[i]) < .03) i++;
    const skip = i > 700 ? PAD : 0, len = Math.min(r.n, a.length - skip), L = new Int16Array(len), R = mono || q === l ? null : new Int16Array(len);
    if (R) for (let j = 0; j < len; j++) { L[j] = Math.max(-1, Math.min(1, l[j + skip])) * 32767; R[j] = Math.max(-1, Math.min(1, q[j + skip])) * 32767; } else for (let j = 0; j < len; j++) L[j] = Math.max(-1, Math.min(1, (l[j + skip] + q[j + skip]) / 2)) * 32767;
    size += len * (R ? 4 : 2); z.push({ k: r.k, l: r.l, g: r.g, a: r.a || 0, e: r.e && r.e < len - 3 ? r.e : 0, L, R });
  }
  return { z, size };
};
const coming = new Map(), due = new Set(); // what is on its way, and what the loop you picked is waiting for
const getVoice = id => { const p = coming.get(id) || fetchVoice(id).finally(() => coming.delete(id)); coming.set(id, p); return p; };
const fetchVoice = async id => {
  const v = SMP[id]; got.set(id, 'wait'); marks(); const slow = v.mic ? 0 : setTimeout(() => { if (!due.has(id)) toast(`Getting ${v.n}, ${(v.b / 1e6).toFixed(1)} MB`); }, 350);
  try {
    const { z, size } = v.mic ? await shop(s => s.get(id)).then(({ z }) => ({ z: [z].flat(), size: [z].flat().reduce((n, r) => n + r.L.length * 2, 0) })) : await unpack(await shelf(v), small); got.delete(id); got.set(id, size);
    node.port.postMessage({ t: 'bank', id, z }, z.flatMap(r => r.R ? [r.L.buffer, r.R.buffer] : [r.L.buffer]));
    if (S.tr[sel].v === id || S.tr[sel].w === id) { if (fetchVoice.hear) hear(); } fetchVoice.hear = false;
  } catch (e) { console.warn(e); got.set(id, 'bad'); toast(v.mic ? `${v.n} can’t be read in this browser any more.` : `${v.n} didn’t load. Check the connection, then pick it again.`); }
  clearTimeout(slow); marks(); tidy();
};
const inUse = id => due.has(id) || S.tr.some(t => t.v === id || t.w === id);
const tidy = () => { let sum = 0; for (const x of got.values()) if (x > 0) sum += x; for (const [id, x] of [...got]) if (sum > ROOM && x > 0 && !inUse(id)) { got.delete(id); post({ t: 'drop', id }); sum -= x; } };
const stock = again => { if (node) for (const t of S.tr) for (const id of [t.v, t.w]) if (SMP[id]) { const x = got.get(id); if (x > 0) { got.delete(id); got.set(id, x); } else if (!x || again && x === 'bad') getVoice(id); } };
const marks = () => { for (const b of $('voices').querySelectorAll('.row')) if (SMP[b.dataset.v]) { const x = got.get(+b.dataset.v), s = b.querySelector('span'); s.textContent = x === 'wait' ? 'loading' : SMP[b.dataset.v].mic && x !== 'bad' ? SMP[b.dataset.v].chop ? `${SMP[b.dataset.v].chop} pcs` : '' : x > 0 ? '' : x === 'bad' ? 'try again' : `${(SMP[b.dataset.v].b / 1e6).toFixed(1)} MB`; } };

/* ---------- song ---------- */
const track = (v, x) => ({ v, P: null, ev: [], vol: 80, mute: false, arp: { mode: 'off', rate: 2, oct: 1, hold: false }, ...x });
const fromLoop = l => ({ bpm: l.bpm, bars: l.bars || 4, spb: l.spb, sw: l.sw, tr: [...l.tr.map(t => ({ ...t, mute: false })), null] });
const FIRST = D.loops.findIndex(l => l.n === 'Indie electro'); // the loop a new visitor starts with
// track 5, the one you play, starts empty with the same VOX LEAD as the loop's melody
const lead = l => { const v = D.sounds.findIndex(s => s[1] === 'VOX LEAD'); return track(v, { P: l.tr.find(t => t && t.v === v)?.P.slice() ?? null }); };
const fresh = () => { const l = fromLoop(D.loops[FIRST]); const k = D.loops[FIRST].k; return { key: k[0], minor: !!k[1], nokey: false, chord: 'off', ...l, tr: [...l.tr.map(t => t && track(t.v, t)).slice(0, 4), lead(l)] }; };
try { S = JSON.parse(localStorage.getItem(SAVE)); if (!S || S.tr.length !== 5) throw 0; loopOn = S.loop ?? -1; } catch { S = fresh(); loopOn = FIRST; }
const save = () => { clearTimeout(save.t); save.t = setTimeout(() => { try { localStorage.setItem(SAVE, JSON.stringify({ ...S, loop: loopOn })); } catch {} }, 400); };

/* ---------- lists ---------- */
/* loops you save: kept in this browser, and as files to move or share */
const MYKEY = 'skooper-loops';
let mine = [];
const num = (x, lo, hi, d) => Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
const cleanEnv = e => [0, 1].map(k => Number.isFinite(e?.[k]) ? Math.round(num(e[k], 0, 127)) : null);
const cleanSong = o => { // a file can hold anything, so take only what fits
  if (!o || !Array.isArray(o.tr) || o.tr.length !== 5) throw new Error('not a loop');
  const spb = o.spb === 12 ? 12 : 16, bars = [1, 2, 4, 8].includes(o.bars) || Number.isInteger(o.bars) && o.bars > 8 && o.bars <= 400 ? o.bars : 4; // more than 16: a song from a MIDI file
  return { bpm: Math.round(num(o.bpm, 40, 220, 120)), bars, spb, sw: num(o.sw, 0, 100, 0), key: Math.round(num(o.key, 0, 11, 0)), minor: !!o.minor, nokey: !!o.nokey && !o.steps, steps: !!o.steps, chord: 'off', tr: o.tr.map(t => {
    const known = x => gone(x) ? plain(x) : x < MIC0 && !D.sounds[x] && !SMP[x] ? 0 : x, fit = x => own(Math.round(x)) ? x : num(x, 0, 999 + D.kits.length, 0), v = known(Math.round(fit(t?.v))), a = t?.arp || {};
    const w = Number.isFinite(t?.w) && !gone(Math.round(t.w)) ? known(Math.round(fit(t.w))) : null;
    return {
      v, w: w !== null && w >= 1000 === v >= 1000 ? w : null, en: cleanEnv(t?.en), wn: cleanEnv(t?.wn), b: Math.round(num(t?.b, 0, 100, 50)), mute: !!t?.mute, vol: num(t?.vol, 0, 100, 80), lv: num(t?.lv, -24, 12, 0),
      P: Array.isArray(t?.P) && t.P.length >= 71 ? t.P.slice(0, 71).map(x => Math.round(num(x, -128, 127, 0))) : null,
      fx: [...Array(8)].map((_, k) => Math.round(num(t?.fx?.[k], k === 1 ? -100 : 0, k === 7 ? 4 : 100, 0))),
      ev: (Array.isArray(t?.ev) ? t.ev : []).slice(0, 8000).filter(e => Array.isArray(e) && e.length >= 4 && e.every(Number.isFinite) && e[0] >= 0 && e[0] < Math.max(8, bars) * spb).map(e => [e[0], Math.round(num(e[1], 0, 127)), Math.round(num(e[2], 1, 127)), num(e[3], 0.05, 8 * spb)]),
      arp: { mode: MODES.some(m => m[0] === a.mode) ? a.mode : 'off', rate: RATES.some(r => Math.abs(r[0] - a.rate) < 0.01) ? a.rate : 2, oct: [1, 2, 3].includes(a.oct) ? a.oct : 1, hold: !!a.hold }
    };
  }) };
};
const cleanName = n => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 30) || 'My loop';
try { for (const l of JSON.parse(localStorage.getItem(MYKEY)) || []) try { mine.push({ id: String(l.id), n: cleanName(l.n), song: cleanSong(l.song) }); } catch {} } catch {}
const keepMine = list => { try { localStorage.setItem(MYKEY, JSON.stringify(list)); mine = list; myList(); return true; } catch { toast('This browser has no room left to save. Delete a loop first.'); return false; } };
const playMine = l => { panic(); hush(); loopOn = l.id; post({ t: 'load', song: l.song, play: true, mark: true, stop: l.song.bars > 16 }); toast(`${l.n} loaded on all 5 tracks`); };
const myList = () => {
  $('mine').replaceChildren(...mine.length ? [el('h3', '', 'My loops')] : [], ...mine.map(l => {
    const b = el('button', 'row', l.n); b.append(el('span', 'bp', l.song.bpm)); b.dataset.i = l.id; b.setAttribute('aria-current', l.id === loopOn);
    b.onclick = () => playMine(l);
    return b;
  }));
  $('mlh').hidden = !mine.length;
  $('mll').replaceChildren(...mine.map(l => {
    const d = el('div', 'ml'), dl = el('button', 'b', 'Download'), rm = el('button', 'b', 'Delete'); d.append(el('span', '', l.n), dl, rm);
    dl.setAttribute('aria-label', `Download ${l.n}`);
    dl.onclick = () => {
      const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ skooper: 1, name: l.n, song: l.song })], { type: 'application/json' }));
      a.download = (l.n.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'loop') + '.skooper.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    };
    rm.onclick = () => { if (rm.dataset.sure) { keepMine(mine.filter(x => x !== l)); return; } rm.dataset.sure = 1; rm.textContent = 'Sure?'; setTimeout(() => { delete rm.dataset.sure; rm.textContent = 'Delete'; }, 2500); };
    return d;
  }));
};
const freeName = n => { const has = x => mine.some(l => l.n === x); if (!has(n)) return n; let i = 2; while (has(`${n} ${i}`)) i++; return `${n} ${i}`; };
const addLoop = (n, song) => { // saving under a name that exists replaces that loop
  const old = mine.find(l => l.n === n), l = { id: old?.id ?? 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n, song };
  return keepMine(old ? mine.map(x => x === old ? l : x) : [l, ...mine]) ? l : null;
};
$('lsave').onclick = () => { const l = mine.find(l => l.id === loopOn); $('mln').value = l ? l.n : freeName('My loop'); myList(); $('ml').showModal(); };
$('mlf').onsubmit = e => {
  e.preventDefault(); const n = cleanName($('mln').value), was = mine.some(l => l.n === n), l = addLoop(n, cleanSong(S));
  if (l) { loopOn = l.id; $('ml').close(); draw(); showLoop(); save(); toast(was ? `${n} updated` : `${n} saved to your loops`); }
};
$('mlx').onclick = () => $('ml').close();
$('mlo').onclick = $('lopen').onclick = () => $('mli').click();
/* songs from MIDI files: read here in the browser and kept in My loops. The file goes nowhere */
let mf;
const midiSong = (buf, name) => {
  mf = { ...MidiFile.read(buf), n: cleanName(name.replace(/\.[^.]*$/, '').replace(/_/g, ' ')) };
  const got = MidiFile.pick(mf), names = mf.parts.map((p, i) => `${p.name || `Part ${i + 1}`} (${MidiFile.sound(p, got.indexOf(i)).toLowerCase()})`);
  $('mfh').textContent = mf.n; $('mfi').textContent = `${mf.bars} ${mf.bars === 1 ? 'bar' : 'bars'} at ${mf.bpm} BPM, with ${mf.parts.length} ${mf.parts.length === 1 ? 'part' : 'parts'}.${mf.parts.length > 4 ? ' Skooper plays four of them, and picked these:' : ''}`;
  $('mft').replaceChildren(...got.map((g, i) => {
    const l = el('label', 'mcr'), s = el('select'), n = el('span', '', `${i + 1} ${NAME[i]}`); n.style.setProperty('--c', COL[i]);
    s.append(new Option('Nothing', -1), ...names.map((x, k) => [x, k]).filter(([, k]) => mf.parts[k].drum === (i === 3)).map(([x, k]) => new Option(x, k))); s.value = g; l.append(n, s); return l;
  }));
  $('mfl').replaceChildren(new Option(`Whole song (${mf.bars} bars)`, 0), ...[4, 8, 16].filter(x => x < mf.bars).map(x => new Option(`${x} bars`, x))); $('mfl').parentNode.hidden = mf.bars < 5;
  $('mfb').max = mf.bars; $('mfb').value = 1; $('mfl').onchange(); if ($('ml').open) $('ml').close(); $('mf').showModal();
};
$('mfl').onchange = () => { $('mfs').hidden = !+$('mfl').value; };
$('mfx').onclick = () => $('mf').close();
$('mff').onsubmit = e => {
  e.preventDefault(); const { spb } = mf, len = +$('mfl').value, from = len ? (num(Math.round(+$('mfb').value), 1, mf.bars, 1) - 1) * spb : 0, end = from + (len || mf.bars) * spb;
  const cut = p => p.ev.filter(e => e[0] >= from && e[0] < end).map(([p, n, v, d]) => [+(p - from).toFixed(3), n, v, d]), at = [...$('mft').querySelectorAll('select')].map(s => mf.parts[+s.value]);
  const tr = at.map((p, i) => {
    if (!p) return track(i === 3 ? 1000 : D.sounds.findIndex(s => s[1] === ['BASS', 'PIANO', 'VOX LEAD'][i]));
    const n = MidiFile.sound(p, i); let ev = cut(p);
    if (p.drum) ev = ev.filter(e => e[1] >= 35 && e[1] <= 81).map(e => [e[0], LANES[GM[e[1] - 35]][0], e[2], 0.5]);
    return track(p.drum ? 1000 + D.kits.indexOf(n) : D.sounds.findIndex(s => s[1] === n), { ev });
  }), [key, minor] = MidiFile.keyOf(at.filter(p => p).length ? at.filter(p => p) : mf.parts), five = S.tr[4];
  if (!tr.some(t => t.ev.length)) return toast('There are no notes there. Pick another part or another bar.');
  const l = addLoop(freeName(mf.n), cleanSong({ bpm: mf.bpm, bars: len || [1, 2, 4, 8, 16].find(x => x >= mf.bars) || mf.bars, spb, sw: 0, key, minor: !!minor, tr: [...tr, { ...five, ev: [] }] }));
  if (l) { $('mf').close(); playMine(l); showLoop(); }
};
$('mli').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f);
};
const openFile = async f => {
  try { if (f.size > 4e6) throw 0; const buf = await f.arrayBuffer(), h = String.fromCharCode(...new Uint8Array(buf, 0, Math.min(4, buf.byteLength))); if (h === 'MThd' || h === 'RIFF') return midiSong(buf, f.name); const o = JSON.parse(new TextDecoder().decode(buf)), l = addLoop(freeName(cleanName(o.name)), cleanSong(o.song)); if (l) toast(`${l.n} added to your loops`); } catch { toast('That file isn’t a Skooper loop or a MIDI file.'); }
};
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) openFile(f); });
/* a loop with sampled voices waits until they are here. What plays now carries on, and the loop then comes in complete */
let picked = -1, turnNo = 0;
const hush = () => { turnNo++; picked = -1; due.clear(); for (const b of $('loops').querySelectorAll('[aria-busy]')) b.removeAttribute('aria-busy'); }; // something else was picked
const ready = async (i, go) => {
  hush(); const l = D.loops[i], need = [...new Set(l.tr.flatMap(t => [t.v, t.w]))].filter(v => SMP[v] && !(got.get(v) > 0)); if (!need.length || !node) return go();
  const me = turnNo; picked = i; for (const t of l.tr) for (const v of [t.v, t.w]) if (SMP[v]) due.add(v);
  const mb = need.reduce((a, v) => a + SMP[v].b, 0) / 1e6, slow = setTimeout(() => { if (me === turnNo) toast(`${l.n} starts when its sounds are here (${mb.toFixed(1)} MB)`); }, 350);
  $('loops').querySelector(`.row[data-i="${i}"]`).setAttribute('aria-busy', true);
  await new Promise(r => setTimeout(r, 150)); if (me === turnNo) await Promise.all(need.map(getVoice)); clearTimeout(slow); // stepping quickly through the list downloads nothing
  if (me !== turnNo) return;
  go(); hush(); if (need.some(v => got.get(v) === 'bad')) toast(`Some sounds of ${l.n} didn’t load. Check the connection, then pick it again.`);
};
D.loops.forEach((l, i) => {
  const g = D.groups.find(g => g[1] === i);
  if (g) $('loops').append(el('h3', '', g[0]));
  const b = el('button', 'row', l.n), kn = l.k && NOTE[l.k[0]]; // k: the key, only on loops where it is clear
  if (kn) { const k = el('span', 'ky', kn); k.append(el('i', 'kl', l.k[1] ? ' minor' : ' major'), el('i', 'ks', l.k[1] ? 'm' : '')); b.append(k); }
  b.append(el('span', 'bp', l.bpm)); b.setAttribute('aria-label', `${l.n}, ${kn ? `${kn} ${l.k[1] ? 'minor' : 'major'}, ` : ''}${l.bpm} BPM`); if (kn) b.title = `${kn} ${l.k[1] ? 'minor' : 'major'}`; b.dataset.i = i;
  b.onclick = () => ready(i, () => { loopOn = i; const k = match ? { key: l.k[0], minor: !!l.k[1], nokey: false } : {}; Object.assign(S, k); post({ t: 'load', song: { ...fromLoop(l), ...k }, play: true, mark: true }); toast(`${l.n} loaded on tracks 1 to 4`); if (match) { rehold(); label(); } });
  $('loops').append(b);
});
/* the Match box: Key follows the loop you load */
const MKEY = 'skooper-match', loopKey = () => { const l = D.loops[loopOn], m = mine.find(l => l.id === loopOn)?.song; return l ? l.k : m && !m.nokey ? [m.key, +m.minor] : null; };
const keyFits = () => { const k = loopKey(); return !k || !S.nokey && S.key === k[0] && +S.minor === k[1]; };
let match = true; try { const m = localStorage.getItem(MKEY); match = m === null ? !S.nokey : m === '1'; if (m === null && match && loopKey()) [S.key, S.minor] = [loopKey()[0], !!loopKey()[1]]; } catch {}
const setMatch = v => { match = v; $('kmatch').checked = v; try { localStorage.setItem(MKEY, v ? '1' : '0'); } catch {} };
$('kmatch').checked = match;
const CATS = ['Sampled', ...new Set(D.sounds.map(s => s[0]).filter(c => c !== 'Sampled')), 'Drum kits'], KITS = D.kits.map((k, i) => [1000 + i, k]);
const HEADS = [...new Set(Z.voices.map(v => v.g))], under = ([v]) => HEADS.indexOf(SMP[v]?.g); // newer sampled voices have the last numbers, but go under their own heading
const inCat = c => c === 'Drum kits' ? KITS.filter(x => !SMP[x[0]]) : [...c === 'Sampled' ? mics().map(v => [v, SMP[v].n]) : [], ...D.sounds.map((s, i) => [i, s[1], s[0]]).filter(x => x[2] === c).sort((a, b) => under(a) - under(b)), ...c === 'Sampled' ? KITS.filter(x => SMP[x[0]]) : []];
const catOf = v => SMP[v] ? 'Sampled' : v >= 1000 ? 'Drum kits' : D.sounds[v]?.[0] ?? 'Sampled';
/* slot: which of the track's two voices the list changes. adding: Stack is pressed and the second one isn't picked yet */
let slot = 0, adding = false, shown = '';
const inSlot = () => slot ? second(sel) : S.tr[sel].v;
/* attack and release belong to the voice: what you set is kept for it, and comes along each time you pick it. null is the voice's own */
const EKEY = 'skooper-voices'; let kept = {}, owns = null; try { for (const [v, e] of Object.entries(JSON.parse(localStorage.getItem(EKEY)) || {})) if (D.sounds[v] || SMP[v]) kept[v] = cleanEnv(e); } catch {}
const keptEnv = v => [...kept[v] || [null, null]], envOf = () => S.tr[sel][slot ? 'wn' : 'en'] || [null, null], ownEnv = () => owns?.[sel]?.[slot] || [null, null];
const putEnv = e => { // for the voice the list is on
  const v = inSlot(), first = !kept[v]; S.tr[sel][slot ? 'wn' : 'en'] = e;
  if (e.some(x => x !== null)) kept[v] = e; else delete kept[v];
  try { localStorage.setItem(EKEY, JSON.stringify(kept)); } catch {}
  post({ t: 'env', i: sel, slot, v: e }); return first && !!kept[v];
};
const envText = p => { const t = 10000 ** (p / 127); return t < 995 ? `${Math.round(t)} ms` : `${(t / 1000).toFixed(1)} s`; };
const envSet = (k, x) => { const e = [...envOf()], own = ownEnv()[k]; if (own === null) return; e[k] = x === own ? null : x; if (putEnv(e)) toast(`${vname(inSlot())} keeps this from now on`); envShow(); };
const envShow = () => {
  const on = inSlot() !== null && !isDrum(sel), e = envOf(), own = ownEnv(); $('env').hidden = !on; if (!on) return;
  $('env').style.setProperty('--c', COL[sel]); $('env').setAttribute('aria-label', `Attack and release of ${vname(inSlot())}`);
  ER.forEach(({ l, s, b }, k) => {
    const x = e[k] ?? own[k]; s.disabled = own[k] === null; if (!s.matches(':active')) s.value = x ?? 0;
    b.textContent = x === null ? '' : envText(+s.value); s.setAttribute('aria-valuetext', b.textContent); l.style.setProperty('--a', '0%'); l.style.setProperty('--z', s.value / 1.27 + '%'); l.classList.toggle('used', e[k] !== null);
  });
  envr.disabled = e.every(x => x === null);
};
const ER = ['Attack', 'Release'].map((n, k) => {
  const l = el('label', 'fx'), s = el('input'), b = el('b'); s.type = 'range'; s.min = 0; s.max = 127; s.value = 0; s.setAttribute('aria-label', n); l.title = k ? 'How long a note rings after you let go' : 'How slowly a note comes in';
  s.oninput = () => envSet(k, +s.value);
  s.onchange = () => { s.blur(); post({ t: 'sync' }); hear(k ? .3 : Math.min(3, .5 + 10 ** (s.value / 31.75) / 1000)); }; // lets you hear it, unless the loop already does
  l.append(s, el('span', '', n), b); $('env').append(l); return { l, s, b };
});
const envr = el('button', 'b', '↺'); envr.setAttribute('aria-label', 'Back to the voice’s own attack and release'); envr.title = 'Back to the voice’s own'; $('env').append(envr);
envr.onclick = () => { putEnv([null, null]); envShow(); post({ t: 'sync' }); hear(.5); toast(`${vname(inSlot())} is back to its own attack and release`); };
const setVoice = (i, v) => {
  const dr = isDrum(i), t = S.tr[i]; t.v = v; t.lv = 0; t.en = keptEnv(v); if (isDrum(i) !== dr) { t.w = null; slot = 0; adding = false; }
  post({ t: 'voice', i, v, en: t.en }); stock(); select(i); if (!dr) rehold();
};
const setSecond = v => { const en = S.tr[sel].wn = keptEnv(v); S.tr[sel].w = v; adding = false; post({ t: 'stack', i: sel, v, en }); stock(); draw(); keys(); picker(); save(); };
/* a note to choose by while nothing else plays this track: one from the middle of its part, or the key's own */
const hear = (d = .9) => {
  const t = S.tr[sel], ns = t.ev.map(e => e[1]).sort((a, b) => a - b), root = S.nokey ? 0 : S.key;
  if (!live.size) post({ t: 'hear', i: sel, n: isDrum(sel) ? 36 : ns.length ? ns[ns.length >> 1] : (catOf(t.v) === 'Bass' || SMP[t.v]?.low ? 36 : 60) + root, d });
};
const voiceList = () => {
  let head = ''; const dr = isDrum(sel), top = [];
  if ($('cat').value === 'Sampled' && !(slot && dr)) { const b = el('button', 'row mic', 'Record a sound'); b.onclick = openMic; top.push(el('h3', '', head = 'My samples'), b); }
  $('voices').replaceChildren(...top, ...inCat($('cat').value).filter(([v]) => !slot || v >= 1000 === dr).flatMap(([v, n]) => {
    const b = el('button', 'row', n), g = SMP[v]?.g, top = g && g !== head ? [el('h3', '', head = g)] : []; b.dataset.v = v; if (g) b.append(el('span'));
    b.onclick = () => { if (slot) setSecond(v); else setVoice(sel, v); if (second(sel) !== null) hear(); if (SMP[v]) { const x = got.get(v); if (x === 'bad') stock(true); if (!(x > 0)) fetchVoice.hear = true; } };
    if (!SMP[v]?.mic) return [...top, b];
    const d = el('div', 'mine'), x = el('button', 'del'); x.title = 'Delete'; x.setAttribute('aria-label', `Delete ${n}`); micSure(x, v, '', 'Delete?'); d.append(b, x); return [...top, d];
  }));
  markVoice(); marks();
};
const markVoice = () => { const o = slot ? S.tr[sel].v : second(sel); for (const b of $('voices').querySelectorAll('.row')) { b.setAttribute('aria-current', +b.dataset.v === inSlot()); if (+b.dataset.v === o) b.dataset.o = slot ? 1 : 2; else delete b.dataset.o; } };
// the list and, only while there is something to stack, the two voices and the fader between them
const picker = () => {
  const t = S.tr[sel], w = second(sel), on = adding || w !== null; if (!on) slot = 0;
  press($('stk'), on); $('sk').hidden = !on; $('mxr').hidden = w === null;
  $('sk').style.setProperty('--c', COL[sel]); $('vh').textContent = sheet ? `Track ${sel + 1}` : 'Voices';
  [...$('sks').children].forEach((b, k) => { const v = k ? w : t.v; b.textContent = v === null ? 'Pick one below' : vname(v); press(b, slot === k); b.setAttribute('aria-label', `Voice ${k + 1}: ${b.textContent}`); });
  if (!$('mix').matches(':active')) $('mix').value = t.b ?? 50; showMix(); envShow();
  // a second voice has to be the same kind as the first: a kit with a kit, a sound with a sound
  const dr = isDrum(sel), cats = CATS.filter(c => !slot || c === 'Sampled' || (c === 'Drum kits') === dr), sig = [sel, slot, adding, inSlot(), cats.length, dr].join();
  if (sig === shown) return markVoice();
  shown = sig; const was = $('cat').value, v = inSlot(), want = v === null ? was : catOf(v);
  $('cat').replaceChildren(...cats.map(c => new Option(c))); $('cat').value = cats.includes(want) ? want : cats[0]; voiceList();
};
const showMix = () => { const v = +$('mix').value, [a, b] = $('mxr').querySelectorAll('b'); a.textContent = 100 - v; b.textContent = v; $('mix').setAttribute('aria-valuetext', `${100 - v}% ${vname(S.tr[sel].v)}, ${v}% ${second(sel) === null ? '' : vname(second(sel))}`); };
$('cat').onchange = () => { voiceList(); $('voices').scrollTop = 0; $('cat').blur(); };
$('stk').onclick = () => {
  if (second(sel) !== null) { slot = 0; setSecond(null); toast('Back to one voice. Undo brings the stack back.'); return; }
  adding = !adding; slot = +adding; picker();
};
[...$('sks').children].forEach((b, k) => { b.onclick = () => { slot = k; picker(); if (inSlot() !== null) $('voices').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }); }; });
{
  const m = $('mix'); let beat; const end = () => { clearInterval(beat); beat = 0; };
  m.oninput = () => { if (Math.abs(m.value - 50) < 3) m.value = 50; S.tr[sel].b = +m.value; showMix(); post({ t: 'mix', i: sel, v: +m.value }); };
  m.onchange = () => { m.blur(); post({ t: 'sync' }); };
  m.onpointerdown = () => { end(); hear(); beat = setInterval(hear, isDrum(sel) ? 500 : 1000); }; // repeats while you drag
  for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, end);
}
/* on smaller screens the same list opens over the page when you press a track's sound, and the keys stay free to play */
let sheet = false;
const openSheet = v => { sheet = v; if (!v) { adding = false; slot = 0; } document.querySelector('.voices').classList.toggle('open', v); picker(); if (v) $('voices').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }); };
$('vx').onclick = () => openSheet(false);

/* ---------- recording a sound ---------- */
const groups = () => CATS.map(c => { const g = document.createElement('optgroup'); g.label = c; g.append(...inCat(c).map(([v, n]) => new Option(n, v))); return g; });
const micVoices = () => { R.forEach(({ vs }) => { vs.querySelectorAll('optgroup').forEach(g => g.remove()); vs.prepend(...groups()); }); shown = ''; draw(); keys(); picker(); micList(); };
const MAXREC = 20, HINT = 'Hum a note, pluck a string, or tap out a beat. Up to 20 seconds. The loop stops while you record.';
let take = null, tape = null, trial = null; // the sound being cut, the recording that runs, the one being listened to
const micSay = t => { $('mks').textContent = t; };
const micView = () => {
  press($('mkr'), !!tape); $('mkr').textContent = tape ? 'Stop' : take ? 'Record again' : 'Record'; $('mkr').classList.toggle('go', !take || !!tape); $('mkf').hidden = !!tape;
  [...$('mkw').children].forEach((b, k) => press(b, !!take?.chop === !!k)); $('mkw').nextElementSibling.hidden = $('mko').parentNode.hidden = !!take?.chop; MKP.l.hidden = !take?.chop; $('mkc').classList.toggle('chop', !!take?.chop);
  $('mkc').hidden = !take && !tape; $('mkt').hidden = $('mkd').hidden = !take || !!tape; $('mkm').hidden = !!take || !!tape || !mics().length; micDraw();
};
const micDraw = () => {
  const c = $('mkc'); if (c.hidden) return; const w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'), q = Math.min(2, devicePixelRatio || 1); c.width = w * q; c.height = h * q; x.scale(q, q);
  const n = Math.floor(w / 3), pk = tape ? tape.pk : take.pk;
  for (let i = 0; i < n; i++) {
    const v = tape ? pk[pk.length - n + i] || 0 : pk[Math.floor(i / n * pk.length)], t = i / n * (take?.x.length || 0), y = Math.max(1, Math.min(1, v) * (h - 12) / 2);
    x.fillStyle = tape ? '#ff8f8f' : t >= take.s && t < take.e ? '#5fe0cc' : '#2b626a'; x.fillRect(i * 3, h / 2 - y, 2, 2 * y);
  }
  if (!tape && take.chop) { x.font = '600 11px Rubik,sans-serif'; take.cuts.forEach((v, i) => { const a = v / take.x.length * w; if (i === take.now) { x.fillStyle = '#ffffff40'; x.fillRect(a, 0, ((take.cuts[i + 1] ?? take.e) - v) / take.x.length * w, h); } x.fillStyle = '#ffc52e'; x.fillRect(a, 0, 1.5, h); if (((take.cuts[i + 1] ?? take.e) - v) / take.x.length * w > 13) x.fillText(i + 1, a + 3, 11); }); }
  if (!tape) { x.fillStyle = '#fff'; for (const v of [take.s, take.e]) x.fillRect(Math.min(w - 2, v / take.x.length * w), 0, 2, h); }
};
const micStop = () => { const t = tape; if (!t) return null; tape = null; clearTimeout(t.end); t.stream.getTracks().forEach(x => x.stop()); t.src?.disconnect(); t.n?.port.postMessage(0); t.n?.disconnect(); return t; };
const micHush = () => { if (trial) { trial.onended = null; try { trial.stop(); } catch {} trial = null; } $('mkp').textContent = 'Listen'; };
const micStart = async () => {
  micHush(); panic(); if (st.play) post({ t: 'play' }); $('mkr').disabled = true; micSay('Allow the microphone if the browser asks.'); let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw { name: 'none' };
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); // these are for calls, and spoil music
    if (!$('mk').open) { stream.getTracks().forEach(t => t.stop()); return; } // closed while the browser was asking
    const src = ac.createMediaStreamSource(stream), n = new AudioWorkletNode(ac, 'skoop-mic', { channelCount: 1, channelCountMode: 'explicit' }), off = ac.createGain(); off.gain.value = 0; src.connect(n).connect(off).connect(ac.destination);
    const t = tape = { stream, src, n, got: [], pk: [], end: setTimeout(micDone, MAXREC * 1000) };
    n.port.onmessage = ({ data }) => { if (tape !== t) return; t.got.push(data); let m = 0; for (const v of data) m = Math.max(m, Math.abs(v)); t.pk.push(m); micDraw(); const left = MAXREC - t.got.length * 1024 / 44100; micSay(`Recording. ${Math.max(0, Math.ceil(left))} seconds left.`); };
    stream.getTracks()[0].onended = () => { if (tape === t) micDone(); }; // unplugged
    micSay('Recording.');
  } catch (e) {
    stream?.getTracks().forEach(t => t.stop()); tape = null; console.warn(e);
    micSay({ NotAllowedError: 'The microphone is blocked. Allow it with the icon next to the web address, then press Record.', NotFoundError: 'No microphone was found. Plug one in, then press Record.', NotReadableError: 'Another app is using the microphone. Close it there, then press Record.', none: 'This browser can’t record here.' }[e.name] || 'The microphone didn’t start. Try an up to date Chrome.');
  } finally { $('mkr').disabled = false; micView(); }
};
const micDone = () => {
  const t = micStop(); if (!t) return; const raw = new Float32Array(t.got.length * 1024); t.got.forEach((b, i) => raw.set(b, i * 1024));
  micTake(raw, t.pk.some(v => v >= .99));
};
const micTake = (raw, loud) => {
  const x = MicSound.clean(raw), at = MicSound.edges(x); if (!at) { take = null; micSay('I didn’t hear anything. Check that the browser uses the right microphone, then try again.'); return micView(); }
  const n = 300, pk = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = Math.floor(i * x.length / n), e = (i + 1) * x.length / n; j < e; j++) m = Math.max(m, Math.abs(x[j])); return m; }), top = Math.max(...pk);
  take = { x, pk: pk.map(v => v / top), s: at[0], e: at[1], loud }; take.e = Math.max(take.e, Math.min(x.length, take.s + MINCUT)); $('mko').checked = MicSound.steady(x, take.s, take.e);
  take.hits = MicSound.hits(x, take.s, take.e); take.n = Math.min(16, Math.max(2, 1 + inside(1).length)); take.chop = inside(1).length > 2; // four hits or more are a beat
  const word = take.chop ? 'BEAT' : 'SAMPLE', names = mics().map(v => SMP[v].n); if (/^(|(SAMPLE|BEAT) \d+)$/.test($('mki').value)) { let i = 1; while (names.includes(`${word} ${i}`)) i++; $('mki').value = `${word} ${i}`; }
  micNote(); micView(); micTrims(); micTry();
};
/* a sound file goes the same way as a recording, without the microphone */
const micFile = async f => {
  micHush(); panic(); if (st.play) post({ t: 'play' }); micSay('Opening it.');
  try { if (f.size > 60e6) throw 0; const a = await ac.decodeAudioData(await f.arrayBuffer()); if (!$('mk').open) return; const n = Math.min(a.length, MAXREC * a.sampleRate), x = new Float32Array(n); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / a.numberOfChannels; } micTake(x, false); if (take && a.length > n) micSay($('mks').textContent + ` Only its first ${MAXREC} seconds are here.`); }
  catch (e) { console.warn(e); take = null; micSay('This file can’t be opened. Try an MP3 or WAV, not too long.'); micView(); }
};
/* the cuts: the start, and the clearest hits after it, as many as the Pieces slider asks for. few: only the ones that stand out */
const inside = few => { const h = take.hits.filter(h => h.at > take.s + 1300 && h.at < take.e - 1300); return few && h.length ? h.filter(x => x.w > h[Math.min(3, h.length - 1)].w * .45) : h; };
const micCuts = () => { const h = inside(); take.now = -1; MKP.s.max = Math.max(2, Math.min(16, h.length + 1)); MKP.s.value = take.n; take.n = +MKP.s.value; take.cuts = [take.s, ...h.slice(0, take.n - 1).map(h => h.at).sort((a, b) => a - b)]; const n = take.cuts.length; MKP.b.textContent = n; MKP.s.setAttribute('aria-valuetext', n); MKP.l.style.setProperty('--a', '0%'); MKP.l.style.setProperty('--z', (MKP.s.max > 2 ? (take.n - 2) / (MKP.s.max - 2) * 100 : 100) + '%'); };
/* finds the note, and sets the menu to it. What lies between two notes is tuned away */
const micNote = () => {
  if (take.chop) { micCuts(); return micSay(`${take.cuts.length} pieces, each on a key and a pad of its own. Tap the picture to hear one.`); }
  const p = MicSound.pitch(take.x, take.s, take.e); take.off = p === null ? 0 : p - Math.round(p); $('mkn').value = Math.max(24, Math.min(96, p === null ? 60 : Math.round(p)));
  micSay((p === null ? 'No clear note in this one, so C4 plays it as it was recorded.' : `It sounds like ${$('mkn').selectedOptions[0].text}, and it’s tuned for you.`) + (take.loud ? ' It was too loud for the microphone, so move back a little if it crackles.' : ''));
};
const MINCUT = 2205; // 50 ms
const micTrims = () => { [take.s, take.e].forEach((v, k) => { const { s, b, l } = MKT[k]; s.max = take.x.length; s.value = v; b.textContent = `${(v / 44100).toFixed(2)} s`; s.setAttribute('aria-valuetext', b.textContent); l.style.setProperty('--a', k ? v / take.x.length * 100 + '%' : '0%'); l.style.setProperty('--z', k ? '100%' : v / take.x.length * 100 + '%'); }); if (take.chop) micCuts(); micDraw(); };
const micCut = (k, v) => { if (k) take.e = Math.round(Math.max(take.s + MINCUT, Math.min(take.x.length, v))); else take.s = Math.round(Math.max(0, Math.min(take.e - MINCUT, v))); micTrims(); };
const MKT = ['Start', 'End'].map((n, k) => {
  const l = el('label', 'fx'), s = el('input'), b = el('b'); s.type = 'range'; s.min = 0; s.step = 441; s.setAttribute('aria-label', n); s.oninput = () => micCut(k, +s.value); s.onchange = () => { micNote(); micTry(); };
  l.append(s, el('span', '', n), b); $('mkt').append(l); return { l, s, b };
});
const MKP = { l: el('label', 'fx pcs'), s: el('input'), b: el('b') };
MKP.s.type = 'range'; MKP.s.min = 2; MKP.s.max = 16; MKP.s.setAttribute('aria-label', 'Pieces'); MKP.l.append(MKP.s, el('span', '', 'Pieces'), MKP.b); $('mkt').append(MKP.l);
MKP.s.oninput = () => { take.n = +MKP.s.value; micNote(); micDraw(); };
[...$('mkw').children].forEach((b, k) => { b.onclick = () => { take.chop = !!k; micNote(); micView(); micTry(); }; });
$('mkf').onclick = () => $('mkg').click(); $('mkg').onchange = () => { const f = $('mkg').files[0]; $('mkg').value = ''; if (f) micFile(f); };
{ let k = -1; const c = $('mkc'), at = e => { const r = c.getBoundingClientRect(); return (e.clientX - r.left) / r.width * take.x.length; };
  c.onpointerdown = e => { if (!take || tape) return; const v = at(e), near = 14 / c.clientWidth * take.x.length; if (take.chop && Math.abs(v - take.s) > near && Math.abs(v - take.e) > near) { if (v > take.s && v < take.e) micPiece(take.cuts.findLastIndex(x => x <= v)); return; } k = Math.abs(v - take.s) < Math.abs(v - take.e) ? 0 : 1; c.setPointerCapture(e.pointerId); micCut(k, v); };
  c.onpointermove = e => { if (k >= 0) micCut(k, at(e)); }; c.onpointerup = c.onpointercancel = () => { if (k >= 0) { k = -1; micNote(); micTry(); } }; }
for (let n = 24; n <= 96; n++) $('mkn').append(new Option(NOTE[n % 12] + (Math.floor(n / 12) - 1), n));
const micMake = () => MicSound.make(take.x, take.s, take.e, +(+$('mkn').value + take.off).toFixed(2), $('mko').checked);
const micPieces = () => MicSound.chop(take.x, take.cuts, take.e, LANES.map(l => l[0]));
const micPiece = i => { take.now = i; micTry(micPieces()[i]); micDraw(); };
const micWhole = () => take.chop ? { ...MicSound.chop(take.x, [take.s], take.e, [36])[0] } : micMake();
const micTry = (z = micWhole()) => { // as it will sound, at its own pitch
  micHush(); const b = ac.createBuffer(1, z.L.length, 44100), o = ac.createBufferSource(), g = ac.createGain(), d = b.getChannelData(0), long = z.e ? Math.max(3, z.e / 44100 + 1) : z.L.length / 44100; for (let i = 0; i < d.length; i++) d[i] = z.L[i] / 32768;
  o.buffer = b; if (z.e) { o.loop = true; o.loopStart = z.a / 44100; o.loopEnd = z.e / 44100; } g.gain.value = z.g * .6; g.gain.setValueAtTime(z.g * .6, ac.currentTime + long - .1); g.gain.linearRampToValueAtTime(z.e ? 0 : z.g * .6, ac.currentTime + long);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + long); trial = o; o.onended = micHush; $('mkp').textContent = 'Stop';
};
$('mkp').onclick = () => trial ? micHush() : micTry(); $('mko').onchange = () => micTry();
$('mkd').onsubmit = async e => {
  e.preventDefault(); if (!take) return; micHush(); const chop = take.chop ? take.cuts.length : 0, first = chop ? 1500 : MIC0, mark = MICKEY + (chop ? '-nextkit' : '-next'); let next = first; try { next = +localStorage.getItem(mark) || first; } catch {} // a number is never used twice, so a saved loop can't find the wrong sound behind it
  const id = Math.max(next, ...mics().filter(v => v >= 1000 === !!chop).map(v => v + 1)), n = $('mki').value.replace(/\s+/g, ' ').trim().toUpperCase() || 'SAMPLE'; if (id > first + 499) return micSay('There is no room for more samples.');
  try { await shop(s => s.put({ id, n, chop, z: chop ? micPieces() : micMake() })); } catch (x) { console.warn(x); return micSay('This browser has no room left to keep it. Delete a sample first.'); }
  try { localStorage.setItem(mark, id + 1); } catch {} navigator.storage?.persist?.().catch(() => {});
  addMic({ id, n, chop }); post({ t: 'meta', id, r: SMP[id].r, chop }); $('mk').close(); fetchVoice.hear = true; micVoices();
  if (slot && isDrum(sel) === !!chop) setSecond(id); else { slot = 0; setVoice(sel, id); } shown = ''; picker(); $('voices').scrollTop = 0; toast(chop ? `${n} is on track ${sel + 1}. The white keys play its ${chop} pieces.` : `${n} is on track ${sel + 1}. Play the keys.`);
};
const micList = () => {
  $('mkl').replaceChildren(...mics().map(v => {
    const d = el('div', 'ml'), rm = el('button', 'b', 'Delete'); rm.type = 'button'; rm.setAttribute('aria-label', `Delete ${SMP[v].n}`); d.append(el('span', '', SMP[v].n), rm); micSure(rm, v, 'Delete', 'Sure?');
    return d;
  }));
};
/* the first press asks, and says what still uses the sample. The second one deletes it */
const micSure = (b, v, say, ask) => { b.onclick = () => {
  if (b.dataset.sure) return micDrop(v);
  b.dataset.sure = 1; b.textContent = ask; setTimeout(() => { delete b.dataset.sure; b.textContent = say; }, 4000);
  const has = t => t.v === v || t.w === v, on = [...S.tr.flatMap((t, i) => has(t) ? [`track ${i + 1}`] : []), ...mine.filter(l => l.song.tr.some(has)).map(l => l.n)];
  toast(on.length ? `Used by ${on.slice(0, 2).join(', ')}${on.length > 2 ? ` and ${on.length - 2} more` : ''}. Press again to delete it.` : `Press again to delete ${SMP[v].n}`, 4000);
}; };
const micDrop = async v => {
  try { await shop(s => s.delete(v)); } catch { return toast('It could not be deleted'); }
  const n = SMP[v].n, list = $('cat').value, at = $('voices').scrollTop; delete SMP[v]; got.delete(v); delete kept[v]; post({ t: 'drop', id: v });
  S.tr.forEach((t, i) => { if (t.w === v) { t.w = null; post({ t: 'stack', i, v: null }); } if (t.v === v) { t.v = plain(v); t.lv = 0; t.en = keptEnv(t.v); post({ t: 'voice', i, v: t.v, en: t.en }); } });
  if (mine.some(l => l.song.tr.some(t => t.v === v || t.w === v))) keepMine(mine.map(l => ({ ...l, song: cleanSong(l.song) })));
  slot = 0; adding = false; micVoices(); micView(); save(); toast(`${n} is deleted`);
  if ($('cat').value !== list) { $('cat').value = list; voiceList(); } $('voices').scrollTop = at; // the list stays where it was
};
const openMic = () => { take = null; $('mki').value = ''; micSay(HINT); micList(); $('mk').showModal(); micView(); };
$('mkr').onclick = () => tape ? micDone() : micStart();
$('mkx').onclick = () => $('mk').close(); $('mk').onclose = () => { micStop(); micHush(); take = null; };

/* ---------- tracks ---------- */
const R = COL.map((c, i) => {
  const r = el('div', 'tr'); r.style.setProperty('--c', c);
  const num = el('button', 'num', i + 1), ct = el('div', 'ct'), vs = el('select', 'vs'), vb = el('button', 'vb'), bt = el('div', 'bt'), rec = two(el('button', 'r'), 'Record', 'Rec'), mute = el('button', 'm', 'Mute'), clr = el('button', '', 'Clear');
  const lane = el('div', 'lane'), cv = el('canvas'), ph = el('u'), em = el('em'), vol = el('div', 'vol'), sl = el('input'), mt = el('div', 'mt'), mi = el('i');
  num.setAttribute('aria-label', `Track ${i + 1}, ${NAME[i]}`); vs.setAttribute('aria-label', `Voice of track ${i + 1}`);
  vs.append(...groups());
  const both = new Option('', 'both'); both.hidden = true; vs.append(both); // what the closed menu shows for two stacked voices
  vs.onchange = () => { setVoice(i, +vs.value); vs.blur(); };
  vb.onclick = () => { const shut = sheet && sel === i; select(i); openSheet(!shut); };
  sl.type = 'range'; sl.min = 0; sl.max = 100; sl.setAttribute('aria-label', `Volume of track ${i + 1}`);
  sl.oninput = () => { S.tr[i].vol = +sl.value; sl.style.setProperty('--v', sl.value + '%'); post({ t: 'vol', i, v: +sl.value }); save(); };
  mt.append(mi); vol.append(el('span', '', 'Volume'), sl, mt); bt.append(rec, mute, clr); ct.append(vs, vb, bt); lane.append(cv, em, ph); r.append(num, ct, lane, vol);
  num.onclick = lane.onclick = () => select(i);
  rec.onclick = () => { select(i); post({ t: 'rec', i }); };
  mute.onclick = () => { S.tr[i].mute = !S.tr[i].mute; post({ t: 'mute', i, v: S.tr[i].mute }); draw(); save(); };
  clr.onclick = () => { if (S.tr[i].ev.length) { post({ t: 'clear', i }); toast(`Track ${i + 1} cleared. Undo brings it back.`); } };
  $('tracks').append(r);
  return { r, vs, vb, both, rec, mute, clr, lane, cv, ph, em, sl, mi };
});
const paint = i => {
  const { cv, lane, em } = R[i], t = S.tr[i], w = lane.clientWidth, h = lane.clientHeight, q = Math.min(2, devicePixelRatio || 1), L = S.bars * S.spb;
  if (!w) return;
  cv.width = w * q; cv.height = h * q;
  const c = cv.getContext('2d'); c.scale(q, q);
  for (let s = 0, by = S.bars > 8 ? 4 * S.spb : 4; s < L; s += by) { c.fillStyle = s % S.spb ? '#161c1d' : '#364040'; c.fillRect(s / L * w, 0, 1, h); }
  c.fillStyle = COL[i];
  const ev = t.ev.filter(e => e[0] < L), dr = isDrum(i);
  const row = dr ? n => (n < 35 || n > 81 ? 0 : GM[n - 35]) : n => n;
  let lo = dr ? 0 : 200, hi = dr ? 15 : 0;
  if (!dr) { for (const e of ev) { lo = Math.min(lo, e[1]); hi = Math.max(hi, e[1]); } const x = Math.max(0, 12 - (hi - lo)) / 2; lo -= x; hi += x; }
  const rh = (h - 6) / (hi - lo + 1), bh = Math.max(2, rh - 0.6);
  for (const [p, n, v, d] of ev) {
    c.globalAlpha = 0.45 + 0.55 * v / 127;
    const x = p / L * w, ww = dr ? Math.max(3, w / L * 0.6) : Math.max(3, d / L * w - 1), y = 3 + (hi - row(n)) * rh;
    c.fillRect(x, y, ww, bh);
    if (x + ww > w) c.fillRect(0, y, x + ww - w, bh);
  }
  em.textContent = ev.length ? '' : i === sel ? 'Press Record and play' : 'Empty';
};
const draw = () => {
  const L = S.bars * S.spb;
  const every = S.bars > 8 ? [2, 4, 8, 16, 32, 64].find(x => S.bars / x <= 10) : 1; // a long song: not every bar gets a number
  $('ruler').replaceChildren(...[...Array(Math.ceil(S.bars / every))].map((_, i) => { const e = el('span', '', i * every + 1); e.style.flexGrow = Math.min(every, S.bars - i * every); return e; }));
  R.forEach((r, i) => {
    const t = S.tr[i];
    r.r.classList.toggle('sel', i === sel); r.r.classList.toggle('mu', t.mute); press(r.mute, t.mute);
    r.both.textContent = r.vb.textContent = tname(i); r.vs.value = second(i) === null ? t.v : 'both'; r.vb.setAttribute('aria-label', `Voice of track ${i + 1}: ${tname(i)}`); r.sl.value = t.vol; r.sl.style.setProperty('--v', t.vol + '%'); r.clr.disabled = !t.ev.length;
    paint(i);
  });
  if (document.activeElement !== $('bpm')) $('bpm').value = S.bpm;
  let far = 0; for (const t of S.tr) for (const e of t.ev) if (e[0] > far) far = e[0]; far = Math.max(S.bars, Math.ceil((far + .05) / S.spb)); // a song longer than 16 bars gets a button of its own
  const all = $('bars').lastChild; all.hidden = far <= 16; $('bars').parentNode.classList.toggle('long', far > 16); if (far > 16) { all.dataset.v = far; all.textContent = far; all.setAttribute('aria-label', `The whole song, ${far} bars`); }
  for (const b of $('bars').children) press(b, +b.dataset.v === S.bars);
  $('call').disabled = !S.tr.some(t => t.ev.length);
  for (const b of $('loops').querySelectorAll('.row')) b.setAttribute('aria-current', b.dataset.i === String(loopOn));
  drawFx();
  $('key').value = S.nokey ? 'off' : S.key; $('scale').value = +S.minor; $('scale').hidden = !!S.nokey;
  for (const b of $('types').children) press(b, b.dataset.v === S.chord);
  const dr = isDrum(sel), a = S.tr[sel].arp, on = S.chord !== 'off';
  $('chords').classList.toggle('on', on && !dr); $('chords').classList.toggle('na', dr);
  $('arp').classList.toggle('na', dr); $('ky').hidden = dr; $('at').textContent = dr ? 'not for drums' : `on track ${sel + 1}`;
  for (const [id, v] of [['amode', a.mode], ['arate', a.rate], ['aoct', a.oct]]) for (const b of $(id).children) press(b, id === 'amode' ? b.dataset.v === v : Math.abs(+b.dataset.v - v) < 0.01);
  press($('ahold'), a.hold); flip($('con'), on); flip($('aon'), a.mode !== 'off');
  $('anote').textContent = dr ? 'This track plays drums. Pick another track for arpeggios and chords.' : a.mode === 'steps' ? 'Hold a low and a high note. It walks the scale between them.' : a.mode === 'off' ? '' : 'Hold a few notes. The pattern follows the loop and records with it.';
  if (!label.t) label();
};
const select = i => { if (i !== sel) { slot = 0; adding = false; } sel = i; post({ t: 'sel', i }); picker(); draw(); keys(); };

/* ---------- glide and effects ---------- */
// name, what a screen reader says, and which drum tracks lack. In the order the worklet keeps them
const FX = [['Glide', '', 1], ['Filter', ''], ['Reso', 'Resonance'], ['Drive', '', 1], ['Chorus', '', 1], ['Delay', ''], ['Reverb', ''], ['Stutter', '']], CUTS = ['off', '1/8', '1/16', '1/32', '1/64'];
const fxShow = (k, v) => {
  const { l, s, b } = FR[k], t = k === 7 ? CUTS[v] : !v ? 'off' : k !== 1 ? v : v < 0 ? `low ${-v}` : `high ${v}`, x = k === 7 ? v * 25 : v;
  b.textContent = t; s.setAttribute('aria-valuetext', t); l.classList.toggle('used', !!v);
  l.style.setProperty('--a', (k === 1 ? Math.min(50, 50 + v / 2) : 0) + '%'); l.style.setProperty('--z', (k === 1 ? Math.max(50, 50 + v / 2) : x) + '%');
};
const FR = FX.map(([n, say], k) => {
  const l = el('label', 'fx'), s = el('input'), b = el('b');
  s.type = 'range'; s.min = k === 1 ? -100 : 0; s.max = k === 7 ? 4 : 100; s.value = 0; s.setAttribute('aria-label', say || n);
  s.oninput = () => { let v = +s.value; if (k === 1 && Math.abs(v) < 6) v = 0; fxShow(k, v); fxAny(); post({ t: 'fx', i: sel, k, v }); };
  s.onchange = () => { s.blur(); post({ t: 'sync' }); };
  l.append(s, el('span', '', n), b); $('fx').append(l); return { l, s, b };
});
const fxr = el('button', 'b', 'Reset'); fxr.id = 'fxr'; $('fx').append(fxr);
fxr.onclick = () => { post({ t: 'fxoff', i: sel }); toast(`Sliders on track ${sel + 1} are off. Undo brings them back.`); };
const fxAny = () => { fxr.disabled = FR.every(r => !+r.s.value); fxr.setAttribute('aria-label', `Turn off all sliders on track ${sel + 1}`); };
const drawFx = () => {
  const dr = isDrum(sel), p = S.tr[sel].fx || []; $('fx').style.setProperty('--c', COL[sel]); $('fx').setAttribute('aria-label', `Glide and effects on track ${sel + 1}`);
  FR.forEach((r, k) => { const no = dr && !!FX[k][2]; r.s.disabled = no; r.l.classList.toggle('na', no); if (!r.s.matches(':active')) r.s.value = p[k] || 0; fxShow(k, no ? 0 : +r.s.value); }); fxAny();
};

/* ---------- transport ---------- */
const seg = (id, list, fn) => $(id).append(...list.map(([v, n, s]) => { const b = two(el('button'), n, s); b.dataset.v = v; b.onclick = () => fn(v); return b; }));
seg('bars', [1, 2, 4, 8, 16].map(x => [x, x]), v => post({ t: 'bars', v }));
{ const b = el('button'); b.hidden = true; b.onclick = () => post({ t: 'bars', v: +b.dataset.v }); $('bars').append(b); }
const bpm = v => { S.bpm = Math.min(220, Math.max(40, Math.round(v) || S.bpm)); $('bpm').value = S.bpm; post({ t: 'bpm', v: S.bpm }); save(); };
for (const [id, d] of [['tdn', -1], ['tup', 1]]) {
  let h; const b = $(id), end = () => clearTimeout(h);
  b.onpointerdown = () => { bpm(S.bpm + d); const go = n => { h = setTimeout(() => { bpm(S.bpm + d); go(70); }, n); }; go(400); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = end;
  b.onclick = e => { if (!e.detail) bpm(S.bpm + d); };
}
$('bpm').onchange = e => { bpm(+e.target.value); e.target.blur(); };
let taps = [];
$('tap').onpointerdown = () => { const n = performance.now(); if (n - taps[taps.length - 1] > 2000) taps = []; taps.push(n); taps = taps.slice(-5); if (taps.length > 1) bpm(60000 * (taps.length - 1) / (n - taps[0])); };
$('play').onclick = $('pp').onclick = () => post({ t: 'play' });
$('pr').onclick = () => post({ t: 'rec', i: sel });
$('undo').onclick = () => { hush(); post({ t: 'undo' }); };
const phone = matchMedia('(max-width:760px)'), topRow = document.querySelector('.top');
const seat = () => { // on phones Clear all sits with the loops, and the boat rides on the piano keys
  (phone.matches ? $('lsave').parentNode : topRow).append($('call')); (phone.matches ? $('kb') : $('chords')).before($('boat'));
};
seat(); phone.onchange = () => { seat(); showLoop(); };
const showLoop = () => { const r = $('loops').querySelector(`[data-i="${loopOn}"]`); if (r) { const a = r.getBoundingClientRect(), b = $('loops').getBoundingClientRect(); if (phone.matches) $('loops').scrollLeft += a.left - b.left - 40; else $('loops').scrollTop += a.top - b.top - 34; } }; // show the loaded loop in the list
showLoop();
$('call').onclick = () => { hush(); loopOn = -1; post({ t: 'clearall' }); toast('All 5 tracks cleared. Undo brings them back.'); };
let clk = false;
$('click').onclick = () => { clk = !clk; press($('click'), clk); post({ t: 'click', v: clk }); };
$('reset').onclick = () => { // back to what a new visitor gets; Undo brings the old song back
  panic(); hush(); setMatch(true); S = { ...fresh(), steps: false }; loopOn = FIRST; base = mbase = 48; taps = [];
  if (clk) $('click').click();
  $('snap').value = '1'; post({ t: 'snap', v: 1 });
  post({ t: 'load', song: S, mark: true, stop: true }); select(4); label(); showLoop(); save();
  toast('Back to the default song. Undo brings yours back.');
};
$('snap').onchange = e => { post({ t: 'snap', v: +e.target.value }); e.target.blur(); };

/* ---------- chords and arpeggio ---------- */
const boat = Boat($('bc')), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
S.chord = 'off'; // chords always start off
let lastChord = 'key'; // what the switch turns back on
const setChord = v => { if (v.startsWith('key')) needKey('In key chords follow it'); if (v !== 'off') lastChord = v; S.chord = v; post({ t: 'set', v: { chord: v } }); if (!still) boat.fish(); label(); rehold(); draw(); keys(); save(); };
seg('types', TYPES.slice(1), v => setChord(v)); $('con').onclick = () => setChord(S.chord === 'off' ? lastChord : 'off');
$('boat').onclick = e => { // a firework where you tap
  const r = $('boat').getBoundingClientRect(); if (!still) boat.note(60 + Math.random() * 12 | 0, true, e.detail ? e.clientX - r.left : undefined, e.detail ? Math.min(e.clientY - r.top, r.height * .25) : undefined);
};
$('key').append(new Option('Off', 'off'), ...NOTE.map((n, i) => new Option(n, i)));
$('key').onchange = $('scale').onchange = e => {
  S.nokey = $('key').value === 'off'; if (!S.nokey) S.key = +$('key').value; S.minor = $('scale').value === '1';
  const v = { key: S.key, minor: S.minor, nokey: S.nokey };
  if (S.nokey) { // what follows the key stops too
    if (S.steps) v.steps = S.steps = false;
    if (S.chord.startsWith('key')) v.chord = S.chord = 'off';
  }
  post({ t: 'set', v }); label(); rehold(); e?.target.blur(); draw(); keys(); save();
  if (match && !keyFits()) setMatch(false); // another key by hand: it no longer matches
};
$('kmatch').onchange = e => {
  const on = e.target.checked, k = loopKey(); setMatch(on); e.target.blur(); if (!on) return;
  if (k) { $('key').value = k[0]; $('scale').value = k[1]; $('key').onchange(); toast(`Key is ${NOTE[k[0]]} ${k[1] ? 'minor' : 'major'} now and follows the loops`); } else toast('Key follows the next loop you pick');
};
const needKey = what => { if (S.nokey) { S.nokey = false; post({ t: 'set', v: { nokey: false } }); toast(`Key is back on, because ${what}`); } };
const label = (n, q) => {
  clearTimeout(label.t); label.t = 0;
  if (n === undefined) {
    $('cn').textContent = '';
  } else { $('cn').textContent = NOTE[n % 12] + (q || ''); label.t = setTimeout(() => label(), 1500); }
};
const arp = v => { const was = S.tr[sel].arp.mode === 'off'; S.tr[sel].arp = { ...S.tr[sel].arp, ...v }; post({ t: 'arp', i: sel, v }); if (was !== (S.tr[sel].arp.mode === 'off')) rehold(); draw(); keys(); save(); };
const lastArp = []; // for each track, the pattern its switch turns back on
$('aon').onclick = () => { const m = S.tr[sel].arp.mode; if (m !== 'off') lastArp[sel] = m; arp({ mode: m === 'off' ? lastArp[sel] || 'up' : 'off' }); };
seg('amode', MODES.slice(1), mode => arp({ mode })); seg('arate', RATES, rate => arp({ rate })); seg('aoct', [[1, '1', '1 oct'], [2, '2', '2 oct'], [3, '3', '3 oct']], oct => arp({ oct: phone.matches && S.tr[sel].arp.oct === oct ? oct % 3 + 1 : oct })); // phones show one octave button, and pressing it moves on
seg('kmode', [[0, 'Normal keys', 'Normal'], [1, 'Scale steps']], v => { if (v) needKey('Scale steps follow it'); S.steps = !!v; post({ t: 'set', v: { steps: S.steps } }); rehold(); draw(); keys(); save(); });
{ const b = $('kmode').lastChild; b.replaceChildren('Scale', el('i', '', ' steps')); b.setAttribute('aria-label', 'Scale steps'); }
$('ahold').onclick = () => arp({ hold: !S.tr[sel].arp.hold });

// what a key plays with the current settings: root note, chord name, and whether an off-scale key moved to the scale
const SUF = { off: '', M: '', m: 'm', M7: 'M7', m7: 'm7', M6: '6', m6: 'm6', M9: 'M9', m9: 'm9', s2: 'sus2', s4: 'sus4' };
/* Scale steps, as on Skoop's Chords page: C is the root of the chosen key, each white key is the next step of the
 * scale, and the black keys pick the chord type (the same keys as on the FM-1; pressing the lit one turns chords off) */
const STYPE = { 1: 'M', 3: 'm', 6: 'M6', 8: 'M7', 10: 'M9', 13: 's2', 15: 's4', 18: 'm6', 20: 'm7', 22: 'm9' };
const steps = () => !!S.steps && !isDrum(sel);
const stepType = n => STYPE[(n + 240) % 24];
const mapped = n => {
  if (!steps() || BLACK.includes(n % 12)) return n;
  const d = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][n % 12], sc = S.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return Math.min(127, 60 + S.key + sc[d] + 12 * (Math.floor(n / 12) - 5));
};
const plays = n => {
  n = mapped(n);
  if (!S.chord.startsWith('key')) return { r: n, q: SUF[S.chord], moved: false };
  const sc = S.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], deg = x => sc.indexOf((x - S.key + 120) % 12);
  let r = n; while (deg(r) < 0) r--;
  const i = deg(r), up = k => (sc[(i + k) % 7] - sc[i] + 12) % 12, min = up(2) === 3, dim = up(4) === 6;
  return { r, moved: r !== n, min, q: S.chord === 'key' ? (dim ? 'dim' : min ? 'm' : '') : dim ? 'm7♭5' : min ? 'm7' : up(6) === 11 ? 'M7' : '7' };
};
/* the boat: fireworks for the notes you hear on the chosen track, big ones for the keys you press */
let bt = 0, seen = true, shot = new Set();
new IntersectionObserver(e => seen = e[0].isIntersecting).observe($('boat'));
const fire = (n, big) => { if (!still && seen) boat.note(n, big); };
const heardNotes = on => { let c = 0; for (const n of on) if (!shot.has(n) && ![...live.values()].some(l => l.n === n) && c++ < 4) fire(n, false); shot = new Set(on); };
const scene = t => {
  if (!seen || t - bt < 33 || (still && bt && !boat.stale())) return;
  const L = S.bars * S.spb; bt = t;
  boat.draw(t, { play: st.play && st.pos >= 0, x: st.play && st.pos >= 0 ? st.pos % L / L : 0, bars: S.bars, loud: st.pk ? Math.max(...st.pk) : 0, lit: S.chord !== 'off' && !isDrum(sel) }, still);
};

/* ---------- playing ---------- */
const live = new Map(), lit = new Set();
const noteOn = (id, k, v, i = sel) => { // k: the key pressed (on a drum track, the drum's note)
  if (!node) return;
  if (i === sel && steps() && BLACK.includes(k % 12)) { const c = stepType(k); setChord(S.chord === c ? 'off' : c); return; }
  const n = i === sel ? mapped(k) : k;
  if (live.has(id)) noteOff(id);
  live.set(id, { i, n, k, v }); post({ t: 'on', i, id, n, v });
  if (!isDrum(i)) { const x = plays(k); label(x.r, x.q); }
  fire(n, true);
  light();
};
// gives the keys being held now their new notes after a setting changes; d moves the ones on the screen by an octave
const rehold = (d = 0) => {
  const list = [];
  if (node && !isDrum(sel)) for (const [id, l] of [...live]) {
    if (l.i !== sel || (d && id[0] === 'm')) continue;
    const k = l.k + d; if (steps() && BLACK.includes(k % 12)) { noteOff(id); continue; }
    const n = mapped(k); live.set(id, { ...l, k, n }); list.push({ id, n, v: l.v });
  }
  if (list.length) { post({ t: 'swap', i: sel, list }); light(); }
  return list.length;
};
const noteOff = id => { const l = live.get(id); if (l) { live.delete(id); post({ t: 'off', i: l.i, id }); light(); } };
const wi = k => { let c = 0; for (let j = 0; j < k; j++) if (!BLACK.includes(j % 12)) c++; return c; };
const lane = k => { k = Math.max(0, Math.min(24, k)); return k === 22 ? 15 : wi(BLACK.includes(k % 12) ? k - 1 : k); };
const keyNote = k => isDrum(sel) ? LANES[lane(k)][0] : base + k;
let kt = '';
/* the computer key that plays each key, printed on it. Browsers that tell give the letters of the layout in use */
let CAPS = [...'AWSEDFTGYHUJKOLP;\''];
const cap = k => { const e = el('kbd', '', CAPS[k]); e.setAttribute('aria-hidden', true); return CAPS[k] ? [e] : []; };
navigator.keyboard?.getLayoutMap?.().then(m => { CAPS = PCODE.map((c, i) => m.get(c)?.toUpperCase() || CAPS[i]); kt = ''; keys(); }).catch(() => {});
const keys = () => {
  const dr = isDrum(sel), cut = SMP[S.tr[sel].v]?.chop, id = [dr, base, sel, cut].join();
  $('kt').textContent = cut ? `Pieces: ${tname(sel)}` : dr ? `Drums: ${tname(sel)}` : `Keys: ${tname(sel)}`;
  $('odn').parentNode.style.visibility = dr ? 'hidden' : '';
  $('kb').className = dr ? 'dr' : ''; $('kb').style.setProperty('--c', COL[sel]);
  guide();
  if (id === kt) { if (!dr) for (const e of $('kb').querySelectorAll('.k')) fill(e, +e.dataset.k); return light(); }
  kt = id;
  $('kb').replaceChildren(...[[0, 12, 7], [12, 25, 8]].map(([a, b, n]) => {
    const o = el('div', 'oc'); o.style.width = n / 15 * 100 + '%';
    for (let k = a; k < b; k++) {
      const bl = BLACK.includes(k % 12), x = wi(k) - wi(a), e = el('div', 'k ' + (bl ? 'bk' : 'w'));
      e.dataset.k = k; e.style.width = (bl ? 66 : 100) / n + '%'; e.style.left = (bl ? x - 0.33 : x) / n * 100 + '%';
      if (dr) e.append(...cap(k), bl && k !== 22 ? '' : !cut ? LANES[lane(k)][1] : lane(k) < cut ? lane(k) + 1 : '–'); else fill(e, k);
      o.append(e);
    }
    return o;
  }));
  light();
};
const keyText = k => {
  if (steps() && BLACK.includes(k % 12)) return ['', TYPES.find(t => t[0] === stepType(base + k))[1].replace('Major', 'M').replace('Minor', 'm'), false];
  const x = plays(base + k), oc = S.chord === 'off' ? x.r / 12 - 1 : 0;
  if (steps()) return [wi((base + k) % 12) + 1, NOTE[x.r % 12] + x.q, false]; // the step of the scale, then what it plays
  return [NOTE[x.r % 12] + (oc && Number.isInteger(oc) ? oc : ''), x.q, x.moved];
};
const degree = n => (S.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).indexOf((n - S.key + 120) % 12);
const fill = (e, k) => { const d = steps() || S.nokey ? -1 : degree(base + k); e.classList.toggle('ik', d >= 0); e.classList.toggle('rt', d === 0); // softly colors the keys that are in the key, its first note a little more
  const [a, b, m] = keyText(k); e.replaceChildren(...cap(k), el('span', '', a), el('small', '', b)); e.classList.toggle('mv', m); e.classList.toggle('st', steps()); e.classList.toggle('ty', steps() && BLACK.includes(k % 12) && stepType(base + k) === S.chord); };
const guide = () => {
  const dr = isDrum(sel), a = S.tr[sel].arp, kn = NOTE[S.key] + (S.minor ? ' minor' : ' major');
  let t = dr ? 'Each white key is a drum. A black key repeats the white key on its left, except the last one.'
    : steps() ? `The numbers are the steps of ${kn}, so the C key plays ${NOTE[S.key]}. Black keys pick the chord type. Press the lit one to turn chords off.`
    : S.chord === 'off' ? `Not transposed: C plays C.${S.nokey ? '' : ` Color on top marks the keys in ${kn}.`}`
    : S.chord.startsWith('key') ? `Each key plays a chord in ${kn}. Striped keys aren’t in it, so they play the one below.`
    : 'Not transposed. Each key plays the same kind of chord, built on its own note.' + (S.nokey ? '' : ` Color on top marks the keys in ${kn}.`);
  if (!dr && a.mode !== 'off') t += a.mode === 'chord' ? ' The arpeggio repeats the whole chord while you hold it.' : ' The arpeggio plays the notes you hold one by one.';
  $('kmode').hidden = dr; for (const b of $('kmode').children) press(b, +b.dataset.v === +!!S.steps);
  $('gp').textContent = t;
};
const light = () => {
  const on = new Set(lit); for (const l of live.values()) if (l.i === sel) on.add(l.n);
  for (const e of $('kb').querySelectorAll('.k')) { const k = +e.dataset.k; e.classList.toggle('lt', on.has(mapped(keyNote(k))) && !(steps() && BLACK.includes(k % 12)) && !(isDrum(sel) && BLACK.includes(k % 12) && k !== 22)); }
};
const oct = d => { // keys held on the screen or the computer move along, and so does an arpeggio that Hold keeps going
  const b = base; base = Math.min(84, Math.max(12, base + d)); keys();
  if (base !== b && !rehold(base - b)) post({ t: 'shift', i: sel, d: base - b });
};
$('odn').onclick = () => oct(-12); $('oup').onclick = () => oct(12);
const ptr = new Map();
const vel = (e, k) => { const r = k.getBoundingClientRect(); return Math.round(60 + 60 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))); };
{
  const kb = $('kb');
  const under = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]'); return k && kb.contains(k) ? k.dataset.k : undefined; };
  const press = (e, k) => { ptr.set(e.pointerId, k); noteOn('p' + e.pointerId, keyNote(+k), vel(e, kb.querySelector(`[data-k="${k}"]`))); };
  kb.onpointerdown = e => { const k = under(e); if (!k) return; e.preventDefault(); kb.setPointerCapture(e.pointerId); press(e, k); };
  kb.onpointermove = e => {
    if (!ptr.has(e.pointerId)) return;
    const k = under(e); if (!k || k === ptr.get(e.pointerId) || steps() && BLACK.includes(k % 12)) return;
    press(e, k);
  };
  kb.onpointerup = kb.onpointercancel = e => { ptr.delete(e.pointerId); noteOff('p' + e.pointerId); };
}
$('kb').oncontextmenu = e => e.preventDefault(); // no long-press menu while a key is held
/* Browsers only turn the first finger into a click. While one finger holds a key, this makes the others work the buttons too. */
const fing = new Map(); let ghost = {};
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  if (e.isPrimary) fing.clear();
  const multi = fing.size > 0; if (multi) for (const f of fing.values()) f.multi = true;
  fing.set(e.pointerId, { el: e.target.closest?.('button,select,a,.lane'), multi });
}, true);
addEventListener('pointercancel', e => fing.delete(e.pointerId), true);
addEventListener('pointerup', e => {
  const f = fing.get(e.pointerId); fing.delete(e.pointerId);
  if (!f?.multi || !f.el?.isConnected || f.el.disabled || !f.el.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
  ghost = { el: f.el, t: performance.now() };
  if (f.el.tagName === 'SELECT') try { f.el.showPicker(); } catch {} else f.el.click();
}, true);
addEventListener('click', e => { // the same tap, if this browser made a click after all
  if (e.isTrusted && e.detail && ghost.el?.contains(e.target) && performance.now() - ghost.t < 500) { e.preventDefault(); e.stopPropagation(); }
}, true);
const PC = 'awsedftgyhujkolp;\'';
// by where the key sits, not the letter on it, so AZERTY, QWERTZ, Dvorak and non-Latin layouts play the same
const PCODE = 'A W S E D F T G Y H U J K O L P'.split(' ').map(c => 'Key' + c).concat('Semicolon', 'Quote');
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || !node || /INPUT|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return;
  const k = e.key.toLowerCase();
  if (document.querySelector('dialog[open]')) return;
  if (k === ' ') { e.preventDefault(); if (!e.repeat) post({ t: 'play' }); return; }
  const i = e.code ? PCODE.indexOf(e.code) : PC.indexOf(k); if (i >= 0) { e.preventDefault(); if (!e.repeat) noteOn('c' + (e.code || k), keyNote(i), 100); }
});
addEventListener('keyup', e => { if (e.key === ' ' && node && e.target.tagName === 'BUTTON') e.preventDefault(); noteOff('c' + (e.code || e.key.toLowerCase())); });
const panic = () => { for (const id of [...live.keys()]) noteOff(id); };
addEventListener('blur', () => { for (const id of [...live.keys()]) if (id[0] !== 'm') noteOff(id); });

/* ---------- MIDI ---------- */
let ma;
/* the keyboard's own sliders, knobs and mod. Every maker numbers them differently, so an unknown one takes the next free
 * slider here the first time it moves. The person can change that in the box behind the keyboard's name, and it is remembered */
const CKEY = 'skooper-controls', AIMS = [...FX.map(([n, say]) => say || n), 'Vibrato', ...COL.map((c, i) => `Volume of track ${i + 1}`), 'Volume of your track', 'Speed', 'Nothing', 'Attack', 'Release'];
const VIB = 8, VOL = 9, MYVOL = 14, SPEED = 15, NONE = 16, ATK = 17, REL = 18, USUAL = { 1: VIB, 5: 0, 72: REL, 73: ATK, 7: MYVOL, 11: MYVOL, 71: 2, 74: 1, 91: 6, 93: 4 }; // the ones the MIDI standard names
const NOTCC = a => a === 0 || a === 6 || a === 32 || a === 38 || a >= 96 && a <= 101 || a >= 120; // bank changes and the like
let aims = {}; try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(CKEY)) || {})) if (+k >= 0 && +k < 4096 && AIMS[v]) aims[k] = v; } catch {}
/* the M-VAVE SMK-37 with Sloop 3 (DAW mode) sends fixed numbers, so what its knobs and sliders do is known from the start:
 * the 8 knobs are the 8 sliders on the screen in the same order, its 4 sliders are the volumes of tracks 1 to 4. The second banks:
 * Attack and Release, then the same knobs; and track 5 and your track. Its sliders only ever move volumes and its knobs only the sound. A Mac can go on calling it by an older firmware's name, such as Felucca. Its choices are kept apart from other keyboards' (from OWN up) */
const OWN = 2048, isSmk = i => /smk-?37|felucca|sloop/i.test(i?.name || ''), SMK = { 1: VIB, 20: VOL, 21: VOL + 1, 22: VOL + 2, 23: VOL + 3, 24: VOL + 4, 25: MYVOL, 26: NONE, 27: NONE };
for (let i = 0; i < 8; i++) SMK[70 + i] = SMK[102 + i] = i;
SMK[102] = ATK; SMK[103] = REL;
const SMKBTN = [85, 86, 88, 110, 111, 112, 113, 114, 115, 117, 118, 119], SMKPLAY = 115, SMKREC = 117; // its buttons: only Play and Rec do something here
const fits = (k, v) => v === NONE || k < OWN || ((k & 127) >= 20 && (k & 127) < 28 ? v >= VOL && v <= MYVOL : (k & 127) === 1 || v < 8 || v >= ATK);
for (const k in aims) if (!fits(+k, aims[k])) delete aims[k];
try { if (!localStorage.getItem(CKEY + '-b')) { for (const k in aims) if (k >= OWN && ((k & 127) === 102 && aims[k] === 0 || (k & 127) === 103 && aims[k] === 1)) delete aims[k]; localStorage.setItem(CKEY + '-b', '1'); } } catch {} // once: knobs 1 and 2 of bank B used to be Glide and Filter again
const smkName = a => a >= 70 && a < 78 ? `Knob ${a - 69}` : a >= 102 && a < 110 ? `Knob ${a - 101}, bank B` : a >= 20 && a < 24 ? `Slider ${a - 19}` : a >= 24 && a < 28 ? `Slider ${a - 23}, bank B` : '';
const keepAims = () => { try { localStorage.setItem(CKEY, JSON.stringify(aims)); } catch {} };
const ctlName = k => k >= OWN && smkName(k & 127) || `${{ 1: 'Mod', 5: 'Portamento', 7: 'Volume', 11: 'Expression', 71: 'Resonance', 74: 'Cutoff', 91: 'Reverb', 93: 'Chorus' }[k & 127] || 'Control'} ${k & 127}${k >> 7 & 15 ? `, channel ${(k >> 7 & 15) + 1}` : ''}`;
/* the SMK-37's knobs turn without end, but it sends each as a number that starts at 64 whenever DAW mode comes on. So only the change
 * counts: it moves the slider that share of the way it has left, which never jumps and still gets to both ends */
const turn = {}, at = {};
const dial = to => to < 8 ? FR[to] : ER[to - ATK], lacks = to => isDrum(sel) && (to >= ATK || !!FX[to][2]);
const nudge = (k, v, to) => { // the slider's new place, or undefined to leave it
  let was = turn[k]; turn[k] = v;
  if (was === undefined ? Math.abs(v - 64) <= 16 : Math.abs(v - was) > 12 && Math.abs(v - 64) <= 8) was = 64; // DAW mode has just come on
  if (was === undefined || was === v || lacks(to)) return;
  const s = dial(to).s, lo = +s.min, hi = +s.max; let p = at[to];
  if (!p || p.i !== sel || p.shown !== +s.value) p = at[to] = { i: sel, x: +s.value }; // moved on the screen, or another track
  p.x += v > was ? (hi - p.x) * (v - was) / (127 - was) : (p.x - lo) * (v - was) / was;
  return p.x;
};
const aim = (k, v) => { // v: 0 to 127
  const to = aims[k];
  if (to >= ATK) { // moves the voice the list is on
    const knob = k >= OWN, x = knob ? nudge(k, v, to) : v, { s } = dial(to); if (x === undefined || lacks(to) || s.disabled) return;
    s.value = Math.round(x); if (knob) at[to].shown = +s.value; envSet(to - ATK, +s.value); clearTimeout(aim.t); aim.t = setTimeout(() => post({ t: 'sync' }), 250);
    if (!$('env').offsetParent) toast(`${AIMS[to]} ${envText(+s.value)}`);
  } else if (to < 8) {
    const knob = k >= OWN, near = knob ? nudge(k, v, to) : 0; if (near === undefined || lacks(to)) return;
    let x = knob ? Math.round(near) : to === 7 ? Math.round(v / 127 * 4) : to === 1 ? Math.round((v < 64 ? (v - 64) / 64 : (v - 64) / 63) * 100) : Math.round(v / 127 * 100); if (to === 1 && Math.abs(x) < 6) x = 0;
    FR[to].s.value = x; if (knob) at[to].shown = x; fxShow(to, x); fxAny(); post({ t: 'fx', i: sel, k: to, v: x }); clearTimeout(aim.t); aim.t = setTimeout(() => post({ t: 'sync' }), 250);
  } else if (to === VIB) { if (modOn !== undefined && modOn !== sel) post({ t: 'mod', i: modOn, v: 0 }); modOn = v ? sel : undefined; post({ t: 'mod', i: sel, v }); }
  else if (to <= MYVOL) { const { sl } = R[to === MYVOL ? sel : to - VOL]; sl.value = Math.round(v / 127 * 100); sl.oninput(); }
  else if (to === SPEED) bpm(60 + v);
};
let modOn, bendOn;
const ctl = (k, v) => {
  if (aims[k] === undefined) {
    const used = new Set(Object.keys(aims).filter(x => x >= OWN === k >= OWN).map(x => aims[x])), free = [...FX.keys(), VOL, VOL + 1, VOL + 2, VOL + 3, VOL + 4].find(x => !used.has(x)), known = k >= OWN ? SMK[k & 127] ?? NONE : USUAL[k & 127];
    aims[k] = known ?? free ?? NONE; keepAims(); if (aims[k] !== NONE && known !== VIB) toast(`${ctlName(k)} on your keyboard now moves ${AIMS[aims[k]]}`);
    if ($('mc').open) ctlList();
  }
  aim(k, v); const r = $('mcl').querySelector(`[data-k="${k}"]`); if (r && $('mc').open) { r.classList.add('hit'); clearTimeout(r.t); r.t = setTimeout(() => r.classList.remove('hit'), 400); r.querySelector('i').style.width = v / 127 * 100 + '%'; }
};
const ctlList = () => {
  const now = ma ? [...ma.inputs.values()].filter(i => i.state === 'connected') : [], ks = Object.keys(aims).map(Number).filter(k => now.some(i => isSmk(i) === k >= OWN)); $('mcn').hidden = !!ks.length; $('mcr').hidden = !ks.length;
  $('mcl').replaceChildren(...ks.map(k => {
    const l = el('label', 'mcr'), s = el('select'), n = el('span', '', ctlName(k)); l.dataset.k = k; n.append(el('i')); s.append(...[...AIMS.keys()].filter(i => i !== NONE && fits(k, i)).concat(NONE).map(i => new Option(AIMS[i], i))); s.value = aims[k];
    s.onchange = () => { if (aims[k] === VIB && modOn !== undefined) { post({ t: 'mod', i: modOn, v: 0 }); modOn = undefined; } aims[k] = +s.value; keepAims(); }; l.append(n, s); return l;
  }));
};
$('mcr').onclick = () => { aims = {}; keepAims(); ctlList(); if (modOn !== undefined) { post({ t: 'mod', i: modOn, v: 0 }); modOn = undefined; } };
$('mcx').onclick = () => $('mc').close();
/* the SMK-37's 16 pads (DAW mode, channel 10). Bank A is the drums, in the order its own drum kit has them: from Kick at the top left
 * to Cowbell at the bottom right. Bank B, top row: mute tracks 1 to 5, the loop before, the next loop, Undo. Bottom row: pick tracks 1 to 5 */
const PADS = 36, PADS2 = 52, padLane = n => LANES[n >= PADS + 8 ? n - PADS - 8 : n - PADS + 8][0];
const stepLoop = d => {
  const now = picked >= 0 ? picked : D.loops[loopOn] ? loopOn : d > 0 ? -1 : 0, r = $('loops').querySelector(`.row[data-i="${(now + d + D.loops.length) % D.loops.length}"]`), c = $('loops'), a = r.getBoundingClientRect(), b = c.getBoundingClientRect();
  r.click(); c.scrollTop += a.top - b.top - (b.height - a.height) / 2; c.scrollLeft += a.left - b.left - (b.width - a.width) / 2; // only the list scrolls, never the page
};
const padB = n => {
  const i = (n - PADS2) % 8;
  if (n < PADS2 + 8) { if (i < 5) select(i); }
  else if (i < 5) { R[i].mute.onclick(); toast(`Track ${i + 1} ${S.tr[i].mute ? 'muted' : 'on'}`); }
  else if (i < 7) stepLoop(i === 5 ? -1 : 1);
  else if (!$('undo').disabled) { $('undo').onclick(); toast('Undone'); }
};
const padDrum = (id, n, v) => { // plays your track if it has drums, or else the loop's
  const ds = [3, 4, 0, 1, 2].filter(isDrum), i = isDrum(sel) ? sel : ds.find(i => !S.tr[i].mute) ?? ds[0];
  if (i === undefined) return toast('The pads need a drum kit. Pick one for any track.');
  noteOn(id, padLane(n), v, i);
  if (S.tr[i].mute) toast(`Track ${i + 1} is muted, so the pads are silent`);
  else if (st.rec >= 0 && st.rec !== i) toast(`The pads play track ${i + 1}. Record that track to keep them.`);
};
const midiMsg = (e, from) => {
  const [s, a, b] = e.data, c = s & 15, type = s & 0xf0, id = 'm' + c + '.' + a;
  // the play and stop buttons on keyboards that have them (MIDI Start, Continue and Stop)
  if ((s === 0xfa || s === 0xfb) && !st.play || s === 0xfc && st.play) post({ t: 'play' });
  if (s >= 0xf0) return;
  if (type === 0x90 && b) {
    $('midi').classList.add('hit'); clearTimeout(midiMsg.t); midiMsg.t = setTimeout(() => $('midi').classList.remove('hit'), 150);
    if (c === 9 && isSmk(from) && a >= PADS && a < PADS2 + 16) return a < PADS2 ? padDrum(id, a, b) : padB(a);
    if (c === 9) { // the drum channel: standard drum notes
      const i = isDrum(sel) ? sel : [3, 4, 0, 1, 2].find(isDrum);
      if (i !== undefined) return noteOn(id, LANES[a < 35 || a > 81 ? 0 : GM[a - 35]][0], b, i);
    }
    while (a > mbase + 24) mbase += 12;
    while (a < mbase) mbase -= 12;
    if (isDrum(sel)) noteOn(id, LANES[lane(a - mbase)][0], b);
    else { if (base !== mbase) { base = mbase; keys(); } noteOn(id, a, b); }
  } else if (type === 0x80 || type === 0x90) noteOff(id);
  else if (type === 0xb0 && a === 64) post({ t: 'sus', on: b >= 64 });
  else if (type === 0xb0 && (a === 123 || a === 120)) panic();
  else if (type === 0xb0 && isSmk(from) && !a) { // its DAW MAP is empty, so every control says 0
    if (++midiMsg.zero === 8) toast('Your keyboard sends the same number for every knob and slider. See Connect a keyboard, under How to use Skooper, for the fix.');
  } else if (type === 0xb0 && isSmk(from) && SMKBTN.includes(a)) { if (b && a === SMKPLAY) post({ t: 'play' }); if (b && a === SMKREC) post({ t: 'rec', i: sel }); }
  else if (type === 0xb0 && !NOTCC(a)) ctl((isSmk(from) ? OWN : 0) + (c << 7 | a), b);
  else if (type === 0xe0) { const v = ((b << 7) | a) - 8192; if (bendOn !== undefined && bendOn !== sel) post({ t: 'bend', i: bendOn, v: 0 }); bendOn = v ? sel : undefined; post({ t: 'bend', i: sel, v }); }
};
midiMsg.zero = 0;
const midiList = () => {
  const l = [...ma.inputs.values()].filter(i => i.state === 'connected' && !/midi through/i.test(i.name || ''));
  for (const i of ma.inputs.values()) i.onmidimessage = e => midiMsg(e, i);
  $('midi').classList.toggle('on', !!l.length);
  $('midi').lastChild.textContent = l.length ? l.map(i => i.name || 'MIDI keyboard').join(', ') : 'No MIDI keyboard';
  if (l.length && $('mh').open) { $('mh').close(); toast(`${$('midi').lastChild.textContent} is connected. Play a key.`); }
};
const say = t => { $('midi').lastChild.textContent = t; };
const midiPerm = async () => { try { return (await navigator.permissions.query({ name: 'midi' })).state; } catch { return ''; } };
// asks the browser for MIDI; resolves to what stands in the way: 'none' (no MIDI in this browser), 'blocked', 'ask' (the question was closed), 'empty' or 'ok'
const midi = async () => {
  if (!navigator.requestMIDIAccess) { say('This browser has no MIDI'); return 'none'; }
  const wait = setTimeout(() => { say('Allow MIDI?'); if ($('mh').open) midiHelp('wait'); }, 500);
  try {
    const n = await navigator.requestMIDIAccess();
    if (ma) { ma.onstatechange = null; for (const i of ma.inputs.values()) i.onmidimessage = null; }
    ma = n; ma.onstatechange = () => { panic(); midiList(); };
  } catch {
    $('midi').classList.remove('on');
    if (await midiPerm() === 'prompt') { say('Allow MIDI?'); return 'ask'; }
    say('MIDI is blocked'); return 'blocked';
  } finally { clearTimeout(wait); }
  midiList(); return $('midi').classList.contains('on') ? 'ok' : 'empty';
};
const MAC = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints, DROID = /Android/.test(navigator.userAgent);
const HELP = {
  wait: ['Choose Allow', ['Your browser is asking if Skooper may use MIDI. The question is near the address bar. Choose Allow.']],
  ask: ['MIDI is not allowed yet', ['Press Try again, then choose Allow when your browser asks.']],
  blocked: ['MIDI is blocked for this site', ['The browser won’t ask again by itself once it’s blocked. You need to unblock it:', DROID ? 'Tap the icon to the left of the web address, then Permissions.' : 'Click the icon to the left of the web address, then Site settings.', 'Set MIDI devices to Allow, or reset the permissions.', 'Reload this page.', 'If you opened Skooper inside another app, open it in Chrome instead.']],
  none: ['This browser can’t use MIDI', ['Safari doesn’t support MIDI keyboards, and neither does any browser on iPhone or iPad.', 'Open Skooper in Chrome on a computer or an Android phone.']],
  empty: ['MIDI is allowed, but no keyboard was found', [
    `Your browser gave Skooper permission, but your ${MAC ? 'Mac' : DROID ? 'phone' : 'computer'} isn’t offering it a keyboard. Lights on the keyboard only prove it has power.`,
    'Try another USB cable. Many cables only charge and carry no data.', 'Plug it straight in, without a hub, and try another port if you have one.',
    ...(MAC ? ['Quit Chrome fully with ⌘Q, then open it again with the keyboard plugged in.', 'To see if the Mac finds it, open the Audio MIDI Setup app and choose Window, then Show MIDI Studio. If the keyboard isn’t there, the cable, port or keyboard is the problem, not Skooper.']
      : DROID ? ['Swipe down, tap the USB notification and look for a MIDI option.'] : ['Close the browser fully, then open it again with the keyboard plugged in.'])]],
};
const midiHelp = why => {
  const [h, l] = HELP[why]; $('mhh').textContent = h; $('mhl').replaceChildren(...l.map(t => el('li', '', t)));
  $('mhr').hidden = why === 'none'; $('mhr').textContent = why === 'blocked' ? 'Reload page' : 'Try again'; $('mhr').dataset.why = why;
  if (!$('mh').open) $('mh').showModal();
};
const midiTry = async () => {
  const b = $('mhr'); b.disabled = true; let slow = setTimeout(() => midiHelp('wait'), 500);
  const why = await midi(); clearTimeout(slow); b.disabled = false;
  if (why !== 'ok') { const again = $('mh').open && $('mhh').textContent === HELP[why][0]; midiHelp(why); if (again) { b.textContent = 'Still not found'; setTimeout(() => { b.textContent = 'Try again'; }, 1500); } }
  else { if ($('mh').open) $('mh').close(); toast(`${$('midi').lastChild.textContent} is connected. Play a key.`); }
};
$('midi').onclick = () => { if (!$('midi').classList.contains('on')) return midiTry(); ctlList(); $('mct').textContent = $('midi').lastChild.textContent; $('mcp').hidden = ![...ma.inputs.values()].some(i => i.state === 'connected' && isSmk(i)); $('mc').showModal(); };
$('mhr').onclick = () => $('mhr').dataset.why === 'blocked' ? location.reload() : midiTry();
$('mhx').onclick = () => $('mh').close();

/* ---------- start ---------- */
addEventListener('resize', draw);
/* the strip that says where the loop is once the tracks have scrolled away: one step per beat */
const beat = {};
const strip = () => {
  const N = S.bars * S.spb / 4, per = S.spb / 4, p = Math.floor((st.play ? st.pos : 0) / 4), at = st.play ? (p < 0 ? p : p % N) : -99, rec = st.rec >= 0;
  const n = S.bars > 8 ? 4 * per : N, off = S.bars > 8 && at > 0 ? Math.floor(at / n) * n : 0, now = at < 0 ? at : at - off; // a long song shows four bars at a time
  if (beat.n !== n || beat.per !== per || beat.off !== off) { beat.n = n; beat.per = per; beat.off = off; beat.now = undefined; $('ps').replaceChildren(...[...Array(n)].map((_, i) => { const e = el('i', i % per ? '' : 'b1'); if (!(i % per)) e.append(el('span', '', (off + i) / per + 1)); return e; })); }
  if (beat.now === now && beat.rec === rec && beat.sel === sel) return;
  Object.assign(beat, { now, rec, sel });
  $('pc').textContent = now === -99 ? '–' : now < 0 ? `in ${-now}` : `${Math.floor((off + now) / per) + 1}.${now % per + 1}`;
  [...$('ps').children].forEach((e, i) => { e.className = (i % per ? '' : 'b1 ') + (i < now ? 'was' : i === now ? 'now' : ''); });
  press($('pp'), st.play); $('pp').setAttribute('aria-label', st.play ? 'Stop' : 'Play');
  $('pb').classList.toggle('rc', rec); press($('pr'), st.rec === sel); $('pr').lastChild.textContent = sel + 1; $('pr').setAttribute('aria-label', `Record track ${sel + 1}`); $('pr').style.setProperty('--c', COL[sel]);
};
new IntersectionObserver(([e]) => $('pb').classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0)).observe(document.querySelector('.screen'));
const tick = t => {
  strip();
  requestAnimationFrame(tick); scene(t);
  const L = S.bars * S.spb, x = st.play && st.pos >= 0 ? st.pos % L / L : 0;
  R.forEach((r, i) => { r.ph.style.transform = `translateX(${x * r.lane.clientWidth}px)`; r.mi.style.transform = `scaleX(${Math.min(1, st.pk ? st.pk[i] : 0)})`; });
};
const heard = m => {
  if (m.t === 'song') {
    m.song.tr.forEach((t, i) => { if (gone(t.v)) post({ t: 'voice', i, v: plain(t.v) }); else if (gone(t.w)) post({ t: 'stack', i, v: null }); }); // Undo can bring back a sample that was deleted
    S = { ...S, ...m.song }; owns = m.own; $('undo').disabled = !m.undo; stock(); draw(); keys(); picker(); save(); }
  if (m.t === 'st') {
    const ch = m.play !== st.play || m.rec !== st.rec || (m.pos < 0) !== (st.pos < 0);
    const same = m.on.length === lit.size && m.on.every(n => lit.has(n));
    st = m;
    if (!same) { lit.clear(); m.on.forEach(n => lit.add(n)); light(); heardNotes(m.on); }
    if (ch) { press($('play'), m.play); $('play').lastChild.textContent = m.play ? 'Stop' : 'Play'; }
    if (ch || m.pos < 0) R.forEach((r, i) => { const on = m.rec === i; press(r.rec, on); r.r.classList.toggle('rc', on); if (on) m.pos < 0 ? two(r.rec, 'In ' + Math.ceil(-m.pos / 4)) : two(r.rec, 'Stop rec', 'Stop'); else two(r.rec, 'Record', 'Rec'); });
  }
};
/* The page opens straight into the app. Browsers keep sound off until a tap or a key, so the first one anywhere turns it on and takes the note away */
const wakeUp = () => ac?.resume().catch(() => {}), FIRSTS = ['pointerdown', 'pointerup', 'click', 'keydown'];
const sounding = () => { if (ac?.state !== 'running' || !node) return; $('start')?.remove(); for (const f of FIRSTS) removeEventListener(f, wakeUp, true); };
for (const f of FIRSTS) addEventListener(f, wakeUp, true);
const begin = async () => {
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100, latencyHint: 'interactive' }); ac.onstatechange = sounding;
    await ac.audioWorklet.addModule('worklet.js' + VER);
    const n = new AudioWorkletNode(ac, 'skoop', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { bytes, meta: Object.fromEntries(Object.entries(SMP).map(([k, v]) => [k, { r: v.r, chop: v.chop }])) } });
    const g = ac.createGain(), l = ac.createDynamicsCompressor(); g.gain.value = 0.6; l.threshold.value = -6; l.knee.value = 4; l.ratio.value = 14; l.attack.value = 0.002; l.release.value = 0.12;
    n.connect(g).connect(l).connect(ac.destination); $('go').disabled = false; $('go').textContent = 'Tap anywhere for sound';
    await new Promise((ok, no) => { n.onprocessorerror = no; n.port.onmessage = ok; });
    n.port.onmessage = e => heard(e.data);
    node = n; window.skooper = { get song() { return S; }, get state() { return st; }, midiMsg, ac, boat };
    post({ t: 'load', song: S }); post({ t: 'sel', i: sel });
    const lat = () => post({ t: 'lat', v: (ac.baseLatency || 0) + (ac.outputLatency || 0) }); lat(); setInterval(lat, 2000);
    sounding(); midi();
    const wake = () => navigator.wakeLock?.request('screen').catch(() => {}); wake();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); ac.resume(); } });
  } catch (e) { $('go').disabled = true; $('go').textContent = 'The sound could not start in this browser. Try an up to date Chrome.'; console.error(e); }
};
myList(); select(sel); label(); requestAnimationFrame(tick);
begin();
})();
