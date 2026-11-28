import { $, escapeHTML, runAction, notify, confirmAction } from '../utils/dom.js';
import { localStore } from '../services/local-store.js';
import { filterCases } from '../services/backup.js';
import { DOCUMENT_TYPES } from '../data/document-types.js';

export async function refreshCases() {
  const cases = await localStore.list('cases');
  const filtered = filterCases(cases, $('case-search').value);
  $('cases-list').innerHTML = renderCases(filtered);
  $('recent-cases').innerHTML = renderCases(filterCases(cases, '').slice(0, 4));
}

function renderCases(cases) {
  if (!cases.length)
    return '<div class="empty-state"><h3>Nenhum caso encontrado</h3><p>Crie uma ocorrência ou ajuste os termos da busca.</p></div>';
  return cases
    .map((record) => {
      const names =
        record.rows
          .map((row) => row.employee)
          .filter(Boolean)
          .join(', ') || 'Colaborador não informado';
      const date = new Date(record.updatedAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        hour12: false,
      });
      return `<div class="case-row"><div><strong>${escapeHTML(record.title || names)}</strong><p>${escapeHTML(names)} · ${escapeHTML(DOCUMENT_TYPES[record.kind]?.title || 'Ocorrência')}</p><p>Atualizado em ${escapeHTML(date)} · ${record.evidence.length} anexo(s)</p></div><div class="button-row"><span class="pill">${record.status === 'exportado' ? 'Exportado' : 'Rascunho'}</span><button class="button secondary" data-open-case="${escapeHTML(record.id)}">Continuar</button><button class="text-button danger-text" data-delete-case="${escapeHTML(record.id)}">Excluir</button></div></div>`;
    })
    .join('');
}

export async function initCases() {
  $('case-search').addEventListener('input', () => runAction(refreshCases));
  document.addEventListener('case-saved', () => runAction(refreshCases));
  document.addEventListener('click', (event) =>
    runAction(async () => {
      const open = event.target.closest('[data-open-case]');
      if (open) {
        const record = await localStore.get('cases', open.dataset.openCase);
        if (!record) throw new Error('Este caso não está mais disponível. Atualize a lista.');
        document.dispatchEvent(new CustomEvent('open-case', { detail: record }));
      }
      const remove = event.target.closest('[data-delete-case]');
      if (
        remove &&
        (await confirmAction(
          'Excluir caso?',
          'O caso e seus anexos serão removidos deste navegador. Esta ação não remove arquivos baixados.'
        ))
      ) {
        document.dispatchEvent(
          new CustomEvent('delete-case', { detail: remove.dataset.deleteCase })
        );
      }
    })
  );
  $('cases-new').addEventListener('click', () => document.dispatchEvent(new Event('new-case')));
  $('home-new-case').addEventListener('click', (event) => {
    event.preventDefault();
    document.dispatchEvent(new Event('new-case'));
  });
  await refreshCases();
}
