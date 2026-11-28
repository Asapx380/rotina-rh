import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const sourceFiles = ['script.js', 'sw.js', 'offline-manifest.js'];

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

for (const directory of ['js', 'scripts', 'tests']) {
  sourceFiles.push(...walk(path.join(root, directory)).filter((file) => /\.m?js$/.test(file)));
}

let failed = false;
for (const file of sourceFiles) {
  const absolutePath = path.resolve(root, file);
  const result = spawnSync(process.execPath, ['--check', absolutePath], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || `Falha ao verificar ${file}.\n`);
  }
  const content = fs.readFileSync(absolutePath, 'utf8');
  const imports = content.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g);
  for (const [, specifier] of imports) {
    const importedPath = fileURLToPath(new URL(specifier, pathToFileURL(absolutePath)));
    if (!fs.existsSync(importedPath)) {
      failed = true;
      console.error(
        `Importação não encontrada em ${path.relative(root, absolutePath)}: ${specifier}`
      );
    }
  }
}

for (const file of [
  'vendor/docx.js',
  'vendor/pdf-lib.js',
  'vendor/jszip.js',
  'vendor/pdf.min.mjs',
  'vendor/pdf.worker.min.mjs',
]) {
  if (!fs.existsSync(path.join(root, file))) {
    failed = true;
    console.error(`Biblioteca ausente: ${file}`);
  }
}

if (failed) process.exitCode = 1;
else console.log(`${sourceFiles.length} módulos verificados. Recursos locais disponíveis.`);
