// Builds docs/engine.wasm from the Skoop browser engine: adds direct note calls,
// and leaves the text off the flower page so the site can draw its own.
const fs = require('fs');
require('wabt')().then(w => {
  let t = fs.readFileSync('/tmp/ref/skoop.wat', 'utf8');
  const a = t.indexOf('(func $chords_draw '), b = t.indexOf('\n  (func $', a + 10);
  let body = t.slice(a, b);
  const header = f => {
    const i = t.indexOf('(func $' + f + ' ');
    return t.slice(i, t.indexOf('\n', i));
  };
  console.log(header('cv_text'), '|', header('ch_text'));
  body = body.split('call $cv_text').join('call $cv_text_off').split('call $ch_text').join('call $ch_text_off');
  t = t.slice(0, a) + body + t.slice(b);
  const stub = f => {
    const h = header(f).replace('$' + f + ' ', '$' + f + '_off ');
    return '  ' + h + (h.includes('(result i32)') ? ' (i32.const 0)' : '') + ')\n';
  };
  const ex = ['trk_note_on', 'trk_note_off'].map(f => `  (export "${f}" (func $${f}))\n`).join('');
  const e = t.indexOf('  (export "memory"');
  t = t.slice(0, e) + stub('cv_text') + stub('ch_text') + ex + t.slice(e);
  const m = w.parseWat('s.wat', t, { bulk_memory: true });
  m.validate();
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/engine.wasm', m.toBinary({}).buffer);
  console.log(fs.statSync('docs/engine.wasm').size);
}).catch(e => console.log(String(e).slice(0, 800)));
