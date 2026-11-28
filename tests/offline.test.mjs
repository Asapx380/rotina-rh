import test from 'node:test';
import assert from 'node:assert/strict';
import { isApplicationRequest } from '../js/services/offline-policy.js';
import { suggestWriting } from '../js/services/review.js';

test('cache offline aceita somente arquivos conhecidos do aplicativo e nunca documentos', () => {
  const scope = 'http://localhost:4173/rh/';
  const files = ['index.html', 'script.js', 'vendor/docx.js'];
  const request = (url, method = 'GET') => ({ url, method });
  assert.equal(isApplicationRequest(request(scope), scope, files), true);
  assert.equal(isApplicationRequest(request(scope + 'script.js'), scope, files), true);
  for (const entry of [
    request(scope + 'relatorio.pdf'),
    request(scope + 'backup.json'),
    request('https://outro.exemplo/script.js'),
    request('blob:http://localhost:4173/x'),
    request(scope + 'script.js', 'POST'),
  ])
    assert.equal(isApplicationRequest(entry, scope, files), false);
});
test('diff local acompanha a ordem original das substituições', () => {
  const result = suggestWriting('qdo o colab. retornou, tbm informou esquecimento.');
  assert.deepEqual(
    result.changes.map((change) => change.original),
    ['qdo', 'colab.', 'tbm']
  );
  assert.ok(result.changes[0].start < result.changes[1].start);
});
