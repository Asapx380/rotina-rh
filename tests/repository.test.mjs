import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : [file];
  });
}

test('front-end não contém chaves da OpenAI nem lê a configuração privada', () => {
  const files = ['index.html', 'script.js', 'sw.js', ...sourceFiles(path.join(root, 'js'))];
  for (const file of files) {
    const text = fs.readFileSync(path.resolve(root, file), 'utf8');
    assert.doesNotMatch(text, /sk-(?:proj-)?[A-Za-z0-9_-]{20,}/, file);
    assert.doesNotMatch(text, /process\.env\.OPENAI_API_KEY/, file);
    assert.doesNotMatch(text, /fetch\s*\(\s*['"][^'"]*\.env(?:['"?])/i, file);
  }
});

test('exemplo de ambiente fica sem credenciais e configurações reais são ignoradas', () => {
  const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(example, /^OPENAI_API_KEY=\s*$/m);
  assert.match(example, /^OPENAI_MODEL=\s*$/m);
  const ignored = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  for (const rule of [
    '.env',
    '.env.*',
    '!.env.example',
    'rotina-rh/',
    'tmp/',
    'dist/',
    '*.docx',
    '*.pdf',
  ])
    assert.ok(ignored.split(/\r?\n/).includes(rule), rule);
});
