import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { generateWord, generateTemplate, DOCUMENT_TITLES } from '../js/services/word.js';
import { resolveOutputPages, generatePDFs } from '../js/services/pdf.js';
import { createSamplePDF } from '../js/data/sample-pdf.js';
import { createAutosave } from '../js/services/autosave.js';

for (const library of ['docx', 'pdf-lib', 'jszip'])
  vm.runInThisContext(fs.readFileSync(new URL(`../vendor/${library}.js`, import.meta.url), 'utf8'));
const draft = {
  kind: 'ajuste',
  company: 'Empresa Exemplo',
  responsible: 'RH',
  narrative: 'Solicitação em análise.',
  notes: 'Conferir relatório.',
  rows: [
    {
      employee: 'Mariana',
      registration: '0042',
      date: '2026-11-18',
      expectedTime: '08:01',
      actualTime: '08:00',
      reason: 'Conferência do registro',
    },
    { employee: 'João', registration: '0043', date: '2026-11-19', reason: 'Segunda ocorrência' },
  ],
};

test('Word com várias ocorrências contém tabela, cabeçalho, rodapé e legenda', async () => {
  const bytes = await generateWord(
    draft,
    [{ name: 'relatorio.pdf', image: false, caption: 'Relatório de ponto consultado' }],
    null,
    {
      header: 'Departamento pessoal',
      footer: 'Uso interno',
      location: 'São Paulo',
      date: '2026-11-22',
      signature: 'Responsável Exemplo',
    }
  );
  const zip = await JSZip.loadAsync(bytes),
    body = await zip.file('word/document.xml').async('string');
  assert.match(body, /w:tbl/);
  assert.match(body, /Mariana/);
  assert.match(body, /João/);
  assert.match(body, /08:01/);
  assert.match(body, /Relatório de ponto consultado/);
  assert.match(body, /22\/11\/2026/);
  assert.match(body, /Responsável Exemplo/);
  const header = await zip.file('word/header1.xml').async('string'),
    footer = await zip.file('word/footer1.xml').async('string');
  assert.match(header, /Departamento pessoal/);
  assert.match(footer, /Uso interno/);
  assert.match(footer, /PAGE/);
});
test('todos os tipos de documento geram o título correto sem alterar o relato', async () => {
  for (const [kind, title] of Object.entries(DOCUMENT_TITLES)) {
    const bytes = await generateWord({ ...draft, kind });
    const zip = await JSZip.loadAsync(bytes),
      xml = await zip.file('word/document.xml').async('string');
    assert.ok(xml.includes(title));
    assert.match(xml, /Solicitação em análise/);
  }
});
test('modelo personalizado aceita a tabela de várias ocorrências', async () => {
  const bytes = await generateWord(draft, [], await generateTemplate());
  const zip = await JSZip.loadAsync(bytes),
    xml = await zip.file('word/document.xml').async('string');
  assert.match(xml, /João/);
  assert.match(xml, /w:tbl/);
  assert.doesNotMatch(xml, /{{/);
});
test('editor de PDF aplica ordem e rotação e rejeita página removida', async () => {
  const document = await PDFLib.PDFDocument.load(await createSamplePDF());
  const sources = [{ id: 'a', count: 6, document }];
  const edits = {
    useEditedOrder: true,
    pages: [
      { id: 'a:1', sourceId: 'a', index: 1, rotation: 90 },
      { id: 'a:0', sourceId: 'a', index: 0, rotation: 0 },
    ],
  };
  const output = { name: 'Teste', expression: '1-2' };
  assert.deepEqual(
    resolveOutputPages(output, sources, edits).map((page) => page.index),
    [1, 0]
  );
  const [result] = await generatePDFs([output], sources, edits);
  const reopened = await PDFLib.PDFDocument.load(result.bytes);
  assert.equal(reopened.getPage(0).getRotation().angle, 90);
  assert.equal(reopened.getPage(1).getRotation().angle, 0);
  assert.throws(() =>
    resolveOutputPages(output, sources, { pages: [{ sourceId: 'a', index: 0, removed: true }] })
  );
});
test('autosave guarda uma cópia e serializa gravações antes do flush', async () => {
  const saved = [];
  const autosave = createAutosave(async (value) => {
    await Promise.resolve();
    saved.push(value);
  }, 10000);
  const original = { id: 'a', narrative: 'Primeiro' };
  autosave.schedule(original);
  original.narrative = 'Alterado sem agendar';
  await autosave.flush();
  assert.equal(saved[0].narrative, 'Primeiro');
  autosave.schedule({ id: 'a', narrative: 'Segundo' });
  const first = autosave.flush();
  autosave.schedule({ id: 'a', narrative: 'Terceiro' });
  await autosave.flush();
  await first;
  assert.deepEqual(
    saved.map((value) => value.narrative),
    ['Primeiro', 'Segundo', 'Terceiro']
  );
  autosave.schedule({ id: 'a', narrative: 'Descartado' });
  await autosave.cancel();
  assert.equal(saved.length, 3);
});
