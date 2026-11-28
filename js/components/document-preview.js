import { escapeHTML } from '../utils/dom.js';
import { formatDate } from '../utils/dates.js';

export function documentPreviewHTML(values, evidence) {
  const attachments = evidence.length
    ? evidence.map(renderAttachment).join('')
    : '<p>Nenhuma evidência anexada.</p>';

  return `
    <div class="paper-logo">
      ${escapeHTML(values.empresa)}<span>GESTÃO DE PESSOAS</span>
    </div>
    <h2>${escapeHTML(values.titulo)}</h2>
    <div class="doc-meta">
      <strong>Colaborador:</strong> ${escapeHTML(values.nome)}<br>
      <strong>Matrícula:</strong> ${escapeHTML(values.matricula)}<br>
      <strong>Ocorrência:</strong> ${escapeHTML(values.data)}<br>
      <strong>Responsável:</strong> ${escapeHTML(values.responsavel)}
    </div>
    ${values.rows ? `<div class="doc-label">COLABORADORES E OCORRÊNCIAS</div><table class="doc-occurrences"><thead><tr><th>Colaborador</th><th>Data</th><th>Horários</th><th>Referência</th></tr></thead><tbody>${values.rows.map((row) => `<tr><td>${escapeHTML(row.employee || '')}<br>${escapeHTML(row.registration || '')}</td><td>${escapeHTML([formatDate(row.date), formatDate(row.endDate)].filter(Boolean).join(' a '))}</td><td>${escapeHTML([row.expectedTime, row.actualTime].filter(Boolean).join(' / '))}</td><td>${escapeHTML(row.reason || '')}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="doc-label">RELATO DOS FATOS</div>
    <div class="doc-text">${escapeHTML(values.relato)}</div>
    <div class="doc-label">OBSERVAÇÕES E ORIENTAÇÕES</div>
    <div class="doc-text">${escapeHTML(values.observacoes)}</div>
    <div class="doc-label">EVIDÊNCIAS</div>
    <div class="doc-evidence">${attachments}</div>
    <div class="doc-signatures">
      <span>Responsável pelo registro</span><span>Colaborador ou ciência</span>
    </div>
  `;
}

function renderAttachment(attachment, index) {
  const description = attachment.image ? '' : ' · PDF relacionado, entregue separadamente';
  const image = attachment.image
    ? `<img src="${attachment.url}" alt="${escapeHTML(attachment.name)}">`
    : '';

  return `<p>${index + 1}. ${escapeHTML(attachment.name)}${description}</p>${attachment.caption ? `<p>${escapeHTML(attachment.caption)}</p>` : ''}${image}`;
}
