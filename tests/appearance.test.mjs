import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { migrateLegacyDraft } from '../js/services/legacy-draft.js';

function luminance(hex) {
  const channels = hex
    .match(/[a-f\d]{2}/gi)
    .map((value) => parseInt(value, 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
test('cores de texto e ações atendem contraste AA nos dois temas', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const themes = [
    css.match(/:root\s*\{([^}]+)}/)[1],
    css.match(/:root\[data-theme=['"]dark['"]\]\s*\{([^}]+)}/)[1],
  ];
  for (const block of themes) {
    const tokens = Object.fromEntries(
      Array.from(block.matchAll(/--([\w-]+):\s*(#[a-f\d]{6})/gi), (match) => [match[1], match[2]])
    );
    for (const [foreground, background] of [
      ['text', 'surface'],
      ['muted', 'surface'],
      ['text', 'background'],
      ['primary', 'surface'],
      ['primary', 'primary-soft'],
      ['accent', 'accent-soft'],
      ['success', 'success-soft'],
      ['warning', 'warning-soft'],
      ['error', 'error-soft'],
    ]) {
      const a = luminance(tokens[foreground]),
        b = luminance(tokens[background]);
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(contrast >= 4.5, `${foreground} sobre ${background}: ${contrast.toFixed(2)}`);
    }
  }
});
test('rascunho da versão anterior é convertido sem alterar o relato', () => {
  const saved = JSON.stringify({
    data: {
      employee: 'Pessoa Exemplo',
      registration: '0042',
      date: '2026-11-18',
      kind: 'registro',
      narrative: 'Esquecimento informado.',
      company: 'Exemplo',
      responsible: 'RH',
    },
  });
  const draft = migrateLegacyDraft(saved);
  assert.equal(draft.rows[0].employee, 'Pessoa Exemplo');
  assert.equal(draft.narrative, 'Esquecimento informado.');
  assert.equal(draft.evidence.length, 0);
  assert.equal(migrateLegacyDraft('inválido'), null);
});
