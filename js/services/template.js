import { TEMPLATE_FIELDS } from './word.js';

export function validateTemplateFields(text) {
  const fields = Array.from(text.matchAll(/{{([^{}]+)}}/g), (match) => match[1]);
  const unknown = fields.filter((field) => !TEMPLATE_FIELDS.includes(field));
  if (unknown.length) {
    throw new Error(
      `Campos desconhecidos: ${[...new Set(unknown)].join(', ')}. Use os campos sem espaços nas chaves.`
    );
  }

  const missing = ['nome', 'relato', 'evidencias'].filter((field) => !fields.includes(field));
  if (missing.length) {
    throw new Error(`Inclua no modelo: ${missing.map((field) => `{{${field}}}`).join(', ')}.`);
  }

  return fields;
}
