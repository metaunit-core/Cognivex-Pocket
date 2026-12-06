'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const normalize = text => text.replace(/\r\n/g, '\n');
const read = file => normalize(fs.readFileSync(path.join(root, file), 'utf8'));
const modulePattern = /(from\s+['"])(\.\/?[^'"?]+\.js)(?:\?v=[^'"]*)?(['"])/g;
const registrationPattern = /^[\t ]*(?:\/\* pocket-build \*\/\n[\t ]*)?globalThis\.PocketBuild\?\.register\([^\n]*\);[\t ]*(?:\n|$)/gm;
function clean(file, text) {
  if (file.endsWith('.js')) {
    const source = text.replace(registrationPattern, '');
    if (/PocketBuild\s*\?\.\s*register\s*\(|\/\* pocket-build \*\//.test(source)) throw Error('Unrecognized build registration: ' + file);
    return source.replace(modulePattern, '$1$2$3');
  }
  return text.replace(/\n\/\* pocket-build-css \*\/[\s\S]*$/, '');
}
const html = read('index.html');
const assets = new Map();
function add(file) {
  if (file === 'js/build-runtime.js' || assets.has(file)) return;
  if (!file.startsWith('js/') && !file.startsWith('css/')) throw Error('Unexpected build input: ' + file);
  const source = clean(file, read(file)); assets.set(file, source);
  if (file.endsWith('.js')) for (const match of source.matchAll(modulePattern)) add(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[2])));
}
for (const match of html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+\.(?:js|css))(?:\?[^" ]*)?"/g)) add(match[1]);
const normalizedHtml = html.replace(/((?:src|href)="(?:js|css)\/[^"?]+\.(?:js|css))(?:\?[^" ]*)?"/g, '$1"').replace(/(<meta name="pocket-build" content=")[^"]*(">)/, '$1BUILD$2');
const template = read('tools/build-runtime.template.js');
const label = JSON.parse(read('build.config.json')).version;
if (!/^[a-zA-Z0-9.-]+$/.test(label)) throw Error('Invalid build label');
const sorted = [...assets].sort(([left], [right]) => left.localeCompare(right));
const id = label + '-' + hash(JSON.stringify([normalizedHtml, template, sorted])).slice(0, 12);
const scripts = Object.fromEntries(sorted.filter(([file]) => file.endsWith('.js')).map(([file, source]) => [file, hash(source)]));
const outputs = new Map();
for (const [file, source] of assets) {
  outputs.set(file, file.endsWith('.js') ? '/* pocket-build */\nglobalThis.PocketBuild?.register(' + JSON.stringify(file) + ', ' + JSON.stringify(id) + ', ' + JSON.stringify(scripts[file]) + ');\n' + source.replace(modulePattern, (_, before, target, after) => before + target + '?v=' + id + after) : source + '\n/* pocket-build-css */\n:root { --pocket-running-build: "' + id + '"; }\n');
}
outputs.set('index.html', normalizedHtml.replace(/((?:src|href)="(?:js|css)\/[^"?]+\.(?:js|css))"/g, '$1?v=' + id + '"').replace('content="BUILD"', 'content="' + id + '"'));
outputs.set('js/build-runtime.js', template.replace('__POCKET_BUILD_CONFIG__', JSON.stringify({ id, scripts })));
const changed = [...outputs].filter(([file, output]) => !fs.existsSync(path.join(root, file)) || read(file) !== output);
if (process.argv.includes('--check')) {
  const invalidRegistrations = [...assets].filter(([file]) => file.endsWith('.js') && [...read(file).matchAll(registrationPattern)].length !== 1).map(([file]) => file);
  if (changed.length || invalidRegistrations.length) { console.error('Build assets are stale: ' + changed.map(([file]) => file).join(', ') + (invalidRegistrations.length ? '; invalid registration count: ' + invalidRegistrations.join(', ') : '')); process.exitCode = 1; }
  else console.log('PASS coherent generated build: ' + id);
} else {
  for (const [file, output] of changed) fs.writeFileSync(path.join(root, file), output, 'utf8');
  console.log('Prepared ' + id + '; updated ' + changed.length + ' generated resource stamps/URLs.');
}
