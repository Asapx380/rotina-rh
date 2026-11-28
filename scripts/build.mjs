import fs from 'node:fs';
import path from 'node:path';
import { writeOfflineManifest } from './offline-manifest.mjs';
const root = path.resolve(import.meta.dirname, '..');
const target = path.join(root, 'dist');
fs.mkdirSync(target, { recursive: true });
writeOfflineManifest(root);
for (const name of [
  'index.html',
  'style.css',
  'script.js',
  'sw.js',
  'offline-manifest.js',
  'js',
  'vendor',
]) {
  fs.cpSync(path.join(root, name), path.join(target, name), { recursive: true });
}
console.log('Aplicação estática preparada em dist. Nenhum arquivo foi enviado.');
