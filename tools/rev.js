// Raises the revision by one, everywhere. Run it once for every publish: node tools/rev.js
// The number lives in the ?v= marks of docs/index.html. The page shows it as "Rev 5", and browsers fetch the new files.
const fs = require('fs'), f = 'docs/index.html', s = fs.readFileSync(f, 'utf8'), n = Math.max(...[...s.matchAll(/\?v=(\d+)/g)].map(m => +m[1])) + 1;
fs.writeFileSync(f, s.replace(/\?v=\w+/g, `?v=${n}`)); console.log('Rev ' + n);
