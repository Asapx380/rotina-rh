import { createDraft, createOccurrence, DOCUMENT_TYPES } from '../data/document-types.js';

export function migrateLegacyDraft(text) {
  if (!text) return null;
  let saved;
  try {
    saved = JSON.parse(text);
  } catch {
    return null;
  }
  const data = saved?.data;
  if (!data || typeof data.narrative !== 'string' || typeof data.employee !== 'string') return null;
  return {
    ...createDraft(),
    kind: DOCUMENT_TYPES[data.kind] ? data.kind : 'registro',
    company: String(data.company || ''),
    responsible: String(data.responsible || ''),
    narrative: data.narrative,
    notes: String(data.notes || ''),
    rows: [
      createOccurrence({
        employee: data.employee,
        registration: String(data.registration || ''),
        date: String(data.date || ''),
      }),
    ],
  };
}
