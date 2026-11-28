import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function writeOfflineManifest(root) {
  const modules = [];
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name.endsWith('.js'))
        modules.push(path.relative(root, file).split(path.sep).join('/'));
    }
  }
  walk(path.join(root, 'js'));
  const assets = [
    'index.html',
    'style.css',
    'script.js',
    'sw.js',
    ...modules.sort(),
    'vendor/docx.js',
    'vendor/pdf-lib.js',
    'vendor/jszip.js',
    'vendor/pdf.min.mjs',
    'vendor/pdf.worker.min.mjs',
  ];
  const hash = crypto.createHash('sha256');
  assets.forEach((file) => hash.update(fs.readFileSync(path.join(root, file))));
  const version = hash.digest('hex').slice(0, 12);
  fs.writeFileSync(
    path.join(root, 'offline-manifest.js'),
    `export const VERSION = ${JSON.stringify(version)};\nexport const ASSETS = ${JSON.stringify([...assets, 'offline-manifest.js'], null, 2)};\n`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  writeOfflineManifest(path.resolve(import.meta.dirname, '..'));
