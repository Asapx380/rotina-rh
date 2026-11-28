import { sanitizeFilename } from '../utils/files.js';

export function moveItem(items, from, to) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  )
    return [...items];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function rotatePage(pages, id, amount = 90) {
  return pages.map((page) =>
    page.id === id ? { ...page, rotation: ((page.rotation || 0) + amount + 360) % 360 } : page
  );
}

export function outputFilename(pattern, context) {
  const allowed = ['tipo', 'colaborador', 'mes-ano'];
  const fields = Array.from(pattern.matchAll(/{([^{}]+)}/g), (match) => match[1]);
  const unknown = fields.filter((field) => !allowed.includes(field));
  if (unknown.length)
    throw new Error(
      `Padrão de nome: use somente {tipo}, {colaborador} e {mes-ano}. Campo desconhecido: ${unknown[0]}.`
    );
  return sanitizeFilename(
    pattern.replace(/{([^{}]+)}/g, (_, key) => context[key] || ''),
    'documento'
  ).replace(/\.pdf$/i, '');
}
