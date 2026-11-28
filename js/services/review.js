import { DOCUMENT_TYPES } from '../data/document-types.js';

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function reviewDraft(draft) {
  const issues = [];
  if (!DOCUMENT_TYPES[draft.kind])
    issues.push({ level: 'error', text: 'Selecione um tipo de documento válido.' });
  if (!draft.company?.trim())
    issues.push({
      level: 'error',
      text: 'Informe o nome da empresa no perfil ou nos dados do caso.',
    });
  if (!draft.responsible?.trim())
    issues.push({ level: 'error', text: 'Informe o responsável pelo registro.' });
  if (!draft.narrative?.trim())
    issues.push({ level: 'error', text: 'Descreva os fatos no relato.' });
  if (!draft.rows?.length)
    issues.push({ level: 'error', text: 'Adicione pelo menos uma ocorrência.' });
  for (const [index, row] of (draft.rows || []).entries()) {
    const prefix = `Ocorrência ${index + 1}: `;
    if (!row.employee?.trim())
      issues.push({ level: 'error', text: prefix + 'informe o colaborador.' });
    if (!validDate(row.date || ''))
      issues.push({ level: 'error', text: prefix + 'informe uma data válida.' });
    if (row.endDate && (!validDate(row.endDate) || row.endDate < row.date))
      issues.push({
        level: 'error',
        text: prefix + 'a data final deve ser válida e igual ou posterior à inicial.',
      });
    for (const key of ['expectedTime', 'actualTime'])
      if (row[key] && !/^([01]\d|2[0-3]):[0-5]\d$/.test(row[key]))
        issues.push({ level: 'error', text: prefix + 'use horários entre 00:00 e 23:59.' });
    if (draft.kind === 'ajuste' && (!row.expectedTime || !row.actualTime))
      issues.push({
        level: 'error',
        text: prefix + 'informe o horário registrado e o horário solicitado.',
      });
    if (['ausencia', 'abono'].includes(draft.kind) && !row.reason?.trim())
      issues.push({
        level: 'warning',
        text: prefix + 'confira a justificativa ou a referência do documento apresentado.',
      });
  }
  if (!(draft.evidence || []).length)
    issues.push({
      level: 'warning',
      text: 'Nenhuma evidência foi anexada. Confira se o caso precisa de comprovantes.',
    });
  if ((draft.evidence || []).some((file) => !file.image))
    issues.push({
      level: 'warning',
      text: 'Os PDFs serão relacionados no Word. Entregue também os arquivos originais ou baixe o pacote do caso.',
    });
  const text = draft.narrative || '';
  for (const date of text.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g))
    if (!validDate(`${date[3]}-${date[2]}-${date[1]}`))
      issues.push({ level: 'warning', text: `Confira a data ${date[0]} no relato.` });
  for (const time of text.matchAll(/\b(\d{1,2}):(\d{2})\b/g))
    if (+time[1] > 23 || +time[2] > 59)
      issues.push({ level: 'warning', text: `Confira o horário ${time[0]} no relato.` });
  if (/\b(fraude|fraudou|má-fé|mentiu|culpado|desonesto)\b/i.test(text))
    issues.push({
      level: 'warning',
      text: 'O relato contém termos que atribuem intenção ou culpa. Confira a fonte e mantenha a descrição dos fatos verificáveis.',
    });
  return issues;
}

export function suggestWriting(text) {
  const changes = [];
  // Apenas abreviações inequívocas; não muda fatos, intenção ou classificação da ocorrência.
  const expansions = {
    'colab.': 'colaborador',
    'func.': 'funcionário',
    qdo: 'quando',
    tbm: 'também',
  };
  const suggested = text.replace(
    /\b(?:colab\.(?=\s|$)|func\.(?=\s|$)|qdo\b|tbm\b)/gi,
    (original, start) => {
      const replacement = expansions[original.toLowerCase()];
      changes.push({ original, suggested: replacement, start });
      return replacement;
    }
  );
  return { original: text, suggested, changes };
}
