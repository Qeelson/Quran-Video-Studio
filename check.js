// Validate the static app files, service-worker cache and Android web asset bundle.
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/android-apk.yml', 'utf8');
const copyLine = workflow.split('\n').find(line => line.includes('cp index.html'));
if (!copyLine) throw new Error('Android asset copy command is missing.');
const copied = new Set(copyLine.trim().split(/\s+/));
const refs = [...html.matchAll(/(?:src|href)=["']\.\/([^"'?#]+)["']/g)]
  .map(match => match[1]).filter(file => !file.startsWith('#'));
const missingHtml = [...new Set(refs.filter(file => !fs.existsSync(file)))];
if (missingHtml.length) throw new Error('Missing local HTML assets: ' + missingHtml.join(', '));
const missingAndroid = [...new Set(refs.filter(file => !copied.has(file) && !file.startsWith('fonts/') && !file.startsWith('assets/')))];
if (missingAndroid.length) throw new Error('HTML assets missing from Android build: ' + missingAndroid.join(', '));
const scripts = [...html.matchAll(/<script src=["']\.\/([^"']+)["']/g)].map(match => match[1]);
const missingScripts = scripts.filter(file => !copied.has(file));
if (missingScripts.length) throw new Error('Scripts missing from Android build: ' + missingScripts.join(', '));
const sw = fs.readFileSync('sw.js', 'utf8');
const coreMatch = sw.match(/const CORE = \[(.*?)\];/s);
if (!coreMatch) throw new Error('Service worker CORE cache list is missing.');
const cached = [...coreMatch[1].matchAll(/['"]\.\/([^'"]+)['"]/g)].map(match => match[1]);
const missingCache = cached.filter(file => !fs.existsSync(file));
if (missingCache.length) throw new Error('Missing service-worker cache assets: ' + missingCache.join(', '));
if (!copied.has('sw.js')) throw new Error('Service worker is missing from the Android build.');
console.log('Static assets, scripts, service-worker cache and Android bundle checks passed.');