import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  parsePageRange as parsePages,
  parsePageSelection as parseSelection,
  parseOutputCommands as parseCommands,
  generatePDFs as splitPDFs,
} from '../js/services/pdf.js';
import { generateWord as makeWord, generateTemplate as makeTemplate } from '../js/services/word.js';
import { createSamplePDF as demoPDF } from '../js/data/sample-pdf.js';
import { sanitizeFilename as safeName } from '../js/utils/files.js';
import { validateTemplateFields } from '../js/services/template.js';
import { documentPreviewHTML } from '../js/components/document-preview.js';

// Os mesmos bundles usados no navegador são exercitados no ambiente de teste.
for (const library of ['docx', 'pdf-lib', 'jszip']) {
  const file = new URL(`../vendor/${library}.js`, import.meta.url);
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file.pathname });
}
const JSZip = globalThis.JSZip;
const sample = {
  kind: 'registro',
  employee: 'Mariana Oliveira',
  registration: '0042',
  company: 'Empresa Exemplo Ltda.',
  date: '2026-11-18',
  responsible: 'Ana Souza',
  narrative:
    'Não foi localizado o registro de retorno do intervalo.\nO horário efetivo ainda precisa ser esclarecido.',
  notes: 'Solicitar esclarecimento antes de concluir a ocorrência.',
};
const out = path.resolve(import.meta.dirname, '../tmp/qa');
fs.mkdirSync(out, { recursive: true });
test('páginas mantêm a ordem e rejeitam seleções incorretas', () => {
  assert.deepEqual(parsePages('3, 1-2', 6), [2, 0, 1]);
  for (const s of ['0', '7', '3-1', '1,1', '1,', 'abc', '1-999999999'])
    assert.throws(() => parsePages(s, 6));
});
test('comandos identificam fontes, nomes repetidos e referências ausentes', () => {
  const sources = [
    { id: 'a', count: 6 },
    { id: 'b', count: 3 },
  ];
  assert.equal(parseCommands('Holerites: A:1; B:1', sources)[0].selections.length, 2);
  assert.throws(() => parseCommands('X: 1', sources));
  assert.throws(() => parseCommands('X: A:1\nx: B:1', sources));
  assert.throws(() => parseSelection('C:1', sources));
  assert.throws(() => parseSelection('A:1-2; A:2', sources));
  assert.equal(safeName('../Holerite: teste'), '.. Holerite teste');
});

test('modelos exigem campos conhecidos e sem espaços nas chaves', () => {
  assert.deepEqual(validateTemplateFields('{{nome}} {{relato}} {{evidencias}}'), [
    'nome',
    'relato',
    'evidencias',
  ]);
  assert.throws(() => validateTemplateFields('{{nome}} {{relato}}'));
  assert.throws(() => validateTemplateFields('{{nome}} {{relato}} {{evidencias}} {{ campo }}'));
});

test('a prévia trata conteúdo do usuário como texto', () => {
  const html = documentPreviewHTML(
    {
      empresa: '<img src=x onerror=alert(1)>',
      nome: 'Mariana',
      titulo: 'Registro',
      matricula: '0042',
      data: '18/11/2026',
      responsavel: 'RH',
      relato: '<script>alert(1)</script>',
      observacoes: 'Texto & revisão',
    },
    []
  );
  assert.doesNotMatch(html, /<script>|<img src=x/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Texto &amp; revisão/);
});
test('separação real preserva páginas e ordem em PDF e múltiplas fontes', async () => {
  const bytes = await demoPDF(),
    document = await PDFLib.PDFDocument.load(bytes),
    sources = [
      { id: 'a', count: 6, document },
      { id: 'b', count: 6, document },
    ];
  fs.writeFileSync(path.join(out, 'fonte.pdf'), bytes);
  const outputs = parseCommands(
    'Holerite: A:1-2\nBanco de Horas: A:3-4\nJustificativa: A:5-6\nCombinado: B:6; A:1',
    sources
  );
  const results = await splitPDFs(outputs, sources);
  assert.deepEqual(
    results.map((r) => r.count),
    [2, 2, 2, 2]
  );
  for (const result of results) {
    const reopened = await PDFLib.PDFDocument.load(result.bytes);
    assert.equal(reopened.getPageCount(), 2);
    fs.writeFileSync(path.join(out, result.name), result.bytes);
  }
  await assert.rejects(() => splitPDFs([{ name: 'X', expression: 'A:7' }], sources));
});
test('Word gerado contém fatos, acentos e não inclui conclusões inventadas', async () => {
  const bytes = await makeWord(sample),
    zip = await JSZip.loadAsync(bytes),
    xml = await zip.file('word/document.xml').async('string');
  assert.match(xml, /Mariana Oliveira/);
  assert.match(xml, /Não foi localizado/);
  assert.doesNotMatch(xml, /fraude|suspensão|justa causa/);
  assert.match(xml, /w:pgSz/);
  fs.writeFileSync(path.join(out, 'Registro.docx'), bytes);
});
test('modelo Word é preenchido, inclusive campos fragmentados e evidências', async () => {
  const template = await makeTemplate(),
    z = await JSZip.loadAsync(template);
  let xml = await z.file('word/document.xml').async('string');
  xml = xml.replace('{{nome}}', '{{no</w:t></w:r><w:r><w:t>me}}');
  z.file('word/document.xml', xml);
  const splitTemplate = await z.generateAsync({ type: 'uint8array' });
  const bytes = await makeWord(
    sample,
    [{ name: 'Relatório de ponto.pdf', image: false }],
    splitTemplate
  );
  const zip = await JSZip.loadAsync(bytes),
    rendered = await zip.file('word/document.xml').async('string');
  assert.match(rendered, /Mariana Oliveira/);
  assert.match(rendered, /Relatório de ponto/);
  assert.doesNotMatch(rendered, /{{/);
  fs.writeFileSync(path.join(out, 'Modelo preenchido.docx'), bytes);
});
test('imagens são incorporadas como mídia no Word', async () => {
  const image = new Uint8Array(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6n0AAAAASUVORK5CYII=',
      'base64'
    )
  );
  const bytes = await makeWord(sample, [
    { name: 'Evidência.png', image: true, bytes: image, type: 'png', width: 1, height: 1 },
  ]);
  const zip = await JSZip.loadAsync(bytes);
  assert.ok(Object.keys(zip.files).some((x) => x.startsWith('word/media/') && x.endsWith('.png')));
});
