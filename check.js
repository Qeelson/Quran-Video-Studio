// Every local script in index.html must be in the Android build.
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const copy = fs.readFileSync('.github/workflows/android-apk.yml', 'utf8').split('\n').find(line => line.includes('cp index.html'));
const missing = [...html.matchAll(/<script src="\.\/([^"]+)"/g)].map(m => m[1]).filter(file => !copy.split(/\s+/).includes(file));
if (missing.length) { console.error('Missing from Android build:', missing.join(', ')); process.exit(1); }
console.log('Android file list OK');
