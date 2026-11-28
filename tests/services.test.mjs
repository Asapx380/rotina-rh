import test from 'node:test';
import assert from 'node:assert/strict';
import { exportBackup, parseBackup, filterCases } from '../js/services/backup.js';
import { reviewDraft, suggestWriting } from '../js/services/review.js';
import { moveItem, rotatePage, outputFilename } from '../js/services/page-editor.js';
import { DOCUMENT_TYPES } from '../js/data/document-types.js';

const record = {
  id: 'case-1',
  kind: 'esquecimento',
  company: 'Empresa Exemplo',
  responsible: 'RH',
  narrative: 'Esquecimento de registro às 08:00 em 18/11/2026.',
  rows: [{ employee: 'Mariana Oliveira', registration: '0042', date: '2026-11-18' }],
  evidence: [
    {
      name: 'exemplo.pdf',
      image: false,
      bytes: new Uint8Array([0, 1, 200, 255]),
      url: 'blob:temporario',
    },
  ],
  updatedAt: '2026-11-22T12:00:00Z',
};

test('backup preserva anexos binários e descarta URLs temporárias', async () => {
  const store = { list: async (collection) => (collection === 'cases' ? [record] : []) };
  const text = await exportBackup(store);
  const restored = parseBackup(text);
  assert.deepEqual(restored[0].value.evidence[0].bytes, record.evidence[0].bytes);
  assert.equal(restored[0].value.evidence[0].url, undefined);
  assert.throws(() => parseBackup('{erro'));
  assert.throws(() =>
    parseBackup(JSON.stringify({ application: 'outro', version: 1, records: [] }))
  );
  assert.throws(() =>
    parseBackup(
      JSON.stringify({
        application: 'rotina-rh',
        version: 1,
        records: [{ collection: 'unknown', value: { id: 'x' } }],
      })
    )
  );
});
test('busca local encontra nome, matrícula e data brasileira', () => {
  for (const query of ['mariana', '0042', '18/11/2026'])
    assert.equal(filterCases([record], query).length, 1);
  assert.equal(filterCases([record], 'outra pessoa').length, 0);
});
test('revisão identifica datas impossíveis, horários inválidos e ajuste incompleto', () => {
  const invalid = {
    ...record,
    kind: 'ajuste',
    rows: [{ employee: '', date: '2026-02-30', expectedTime: '25:00' }],
  };
  assert.ok(reviewDraft(invalid).filter((issue) => issue.level === 'error').length >= 4);
  assert.equal(reviewDraft(record).filter((issue) => issue.level === 'error').length, 0);
  assert.ok(
    reviewDraft({ ...record, narrative: 'O funcionário fraudou o ponto às 25:99.' }).some((issue) =>
      issue.text.includes('intenção')
    )
  );
});
test('sugestão local mantém esquecimento e horários e deixa o original intacto', () => {
  const original = 'O colab. informou esquecimento qdo retornou às 13:05.';
  const result = suggestWriting(original);
  assert.equal(result.original, original);
  assert.match(result.suggested, /esquecimento/);
  assert.match(result.suggested, /13:05/);
  assert.equal(result.changes.length, 2);
  assert.doesNotMatch(result.suggested, /fraude|indevido/);
});
test('ordenação e rotação são imutáveis e nomes permitem apenas os campos definidos', () => {
  const pages = [
    { id: 'a', rotation: 0 },
    { id: 'b', rotation: 0 },
  ];
  assert.equal(moveItem(pages, 0, 1)[1].id, 'a');
  assert.equal(pages[0].id, 'a');
  assert.equal(rotatePage(pages, 'a', -90)[0].rotation, 270);
  assert.equal(pages[0].rotation, 0);
  assert.equal(
    outputFilename('{tipo}_{colaborador}_{mes-ano}', {
      tipo: 'Holerite',
      colaborador: 'Mariana',
      'mes-ano': '11-2026',
    }),
    'Holerite_Mariana_11-2026'
  );
  assert.throws(() => outputFilename('{cpf}', {}));
});
test('tipos administrativos têm títulos e orientações próprios', () => {
  for (const type of ['esquecimento', 'indevido', 'ausencia', 'abono', 'ajuste']) {
    assert.ok(DOCUMENT_TYPES[type].title);
    assert.ok(DOCUMENT_TYPES[type].guidance);
  }
  assert.doesNotMatch(DOCUMENT_TYPES.advertencia.title, /createParagraph/);
});
