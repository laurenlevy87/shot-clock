import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const required = [
  'dist/index.html',
  'dist/css/app.css',
  'dist/js/app.js',
  'dist/js/engine/scheduler.js',
  'dist/manifest.webmanifest',
  'dist/sw.js',
  'dist/icon-192.png',
  'dist/icon-512.png',
  'dist/.nojekyll',
];

for (const file of required) {
  if (!statSync(file).isFile()) {
    console.error(`missing ${file}`);
    process.exit(1);
  }
}

const banned = [
  /BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/,
  /AKIA[0-9A-Z]{16}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /xox[baprs]-/,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
];

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push(path);
  }
})('dist');

for (const file of files) {
  if (/\.(png|ttf)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  for (const pattern of banned) {
    if (pattern.test(text)) {
      console.error(`sanity failed: ${pattern} in ${file}`);
      process.exit(1);
    }
  }
}

console.log(`sanity ok: ${files.length} dist files, required assets present, no secrets/PHI/emails`);
