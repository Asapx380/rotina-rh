import {
  $,
  escapeHTML,
  notify,
  runAction,
  bindDropZone,
  confirmAction,
  withBusy,
} from '../utils/dom.js';
import { downloadFile, validateFile, sanitizeFilename } from '../utils/files.js';
import { localStore } from '../services/local-store.js';
import { createAutosave } from '../services/autosave.js';
import { DOCUMENT_TYPES, createDraft, createOccurrence } from '../data/document-types.js';
import { sampleCase } from '../data/sample-case.js';
import { getTemplateValues, generateWord } from '../services/word.js';
import { reviewDraft, suggestWriting } from '../services/review.js';
import { readDocx } from '../services/docx-reader.js';
import { documentPreviewHTML } from '../components/document-preview.js';
import { readImage } from './company-settings.js';
import { loadLibrary } from '../services/libraries.js';
import { moveItem } from '../services/page-editor.js';
import { migrateLegacyDraft } from '../services/legacy-draft.js';

const steps = ['Dados do caso', 'Relato dos fatos', 'Evidências', 'Revisão', 'Exportar'];
const formFields = {
  title: 'case-title',
  kind: 'kind',
  company: 'company',
  responsible: 'responsible',
  narrative: 'narrative',
  notes: 'notes',
  templateId: 'template-choice',
};

export async function initDocumentEditor() {
  const active = await localStore.get('settings', 'active-case');
  let draft = active ? await localStore.get('cases', active.caseId) : null;
  if (!draft && !(await localStore.get('settings', 'legacy-imported'))) {
    try {
      draft = migrateLegacyDraft(localStorage.getItem('rotina-rh-draft-v1'));
    } catch {}
    if (draft) {
      await localStore.put('cases', { ...draft, updatedAt: new Date().toISOString() });
      await localStore.put('settings', { id: 'active-case', caseId: draft.id });
      await localStore.put('settings', { id: 'legacy-imported', complete: true });
    }
  }
  draft ||= createDraft();
  let suggestion,
    draggedEvidence,
    attachmentBusy = false;
  const urls = new Set();
  const autosave = createAutosave(async (snapshot) => {
    try {
      snapshot.updatedAt = new Date().toISOString();
      await localStore.put('cases', snapshot);
      await localStore.put('settings', { id: 'active-case', caseId: snapshot.id });
      $('autosave-status').textContent =
        `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
      document.dispatchEvent(new Event('case-saved'));
    } catch (error) {
      $('autosave-status').textContent =
        'Falha ao salvar. Tente Ctrl+S e confira o espaço disponível.';
      throw error;
    }
  });

  $('kind').innerHTML = Object.entries(DOCUMENT_TYPES)
    .map(([id, type]) => `<option value="${id}">${escapeHTML(type.title)}</option>`)
    .join('');

  function capture() {
    for (const [field, id] of Object.entries(formFields)) draft[field] = $(id).value.trim();
    $('occurrence-rows')
      .querySelectorAll('[data-row]')
      .forEach((element) => {
        const row = draft.rows[Number(element.dataset.row)];
        element.querySelectorAll('[data-field]').forEach((input) => {
          row[input.dataset.field] = input.value.trim();
        });
      });
    return draft;
  }

  function scheduleSave() {
    capture();
    draft.status = 'rascunho';
    $('reviewed').checked = false;
    updateExportButtons();
    $('autosave-status').textContent = 'Salvando neste computador…';
    autosave.schedule(draft);
  }

  function revokeURLs() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
  }
  function imageURL(item) {
    if (!item.image || !item.bytes) return '';
    const url = URL.createObjectURL(new Blob([item.bytes]));
    urls.add(url);
    return url;
  }

  function renderRows() {
    const period = ['ausencia', 'abono'].includes(draft.kind);
    const adjustment = draft.kind === 'ajuste';
    $('occurrence-rows').innerHTML = draft.rows
      .map(
        (row, index) => `
      <div class="occurrence-row" data-row="${index}">
        <div class="row-heading"><strong>Ocorrência ${index + 1}</strong><button type="button" class="text-button danger-text" data-remove-row="${index}" ${draft.rows.length === 1 ? 'disabled' : ''}>Remover</button></div>
        <div class="field-row">
          <label>Nome do colaborador<input data-field="employee" maxlength="160" value="${escapeHTML(row.employee)}" required></label>
          <label>Matrícula<input data-field="registration" maxlength="50" value="${escapeHTML(row.registration)}"></label>
          <label>${period ? 'Data inicial' : 'Data da ocorrência'}<input type="date" data-field="date" value="${escapeHTML(row.date)}" required></label>
          ${period ? `<label>Data final<input type="date" data-field="endDate" value="${escapeHTML(row.endDate || '')}"></label>` : ''}
        </div>
        <div class="field-row">
          <label>${adjustment ? 'Horário registrado' : 'Horário previsto / informado'}<input type="time" data-field="expectedTime" value="${escapeHTML(row.expectedTime || '')}"></label>
          <label>${adjustment ? 'Horário solicitado' : 'Horário verificado'}<input type="time" data-field="actualTime" value="${escapeHTML(row.actualTime || '')}"></label>
          <label>${draft.kind === 'abono' ? 'Referência do atestado / abono' : 'Motivo ou referência'}<input data-field="reason" maxlength="500" value="${escapeHTML(row.reason || '')}"></label>
        </div>
      </div>`
      )
      .join('');
    $('kind-guidance').textContent = DOCUMENT_TYPES[draft.kind]?.guidance || '';
  }

  function renderEvidence() {
    revokeURLs();
    $('evidence-list').innerHTML =
      draft.evidence
        .map(
          (item, index) => `
      <div class="evidence-item" draggable="true" data-evidence="${index}">
        <div>${item.image ? `<img src="${imageURL(item)}" alt="${escapeHTML(item.name)}">` : '<span class="pill">PDF</span>'}</div>
        <div><strong>${index + 1}. ${escapeHTML(item.name)}</strong>
          <label>Legenda<input data-caption="${index}" maxlength="500" value="${escapeHTML(item.caption || '')}" placeholder="Descreva o que esta evidência mostra."></label>
          <div class="button-row"><button type="button" class="text-button" data-evidence-up="${index}" ${index === 0 ? 'disabled' : ''}>Subir</button><button type="button" class="text-button" data-evidence-down="${index}" ${index === draft.evidence.length - 1 ? 'disabled' : ''}>Descer</button><button type="button" class="text-button danger-text" data-evidence-remove="${index}">Remover</button></div>
        </div>
      </div>`
        )
        .join('') || '<div class="empty-state"><p>Nenhuma evidência anexada.</p></div>';
  }

  async function fillForm() {
    $('reviewed').checked = false;
    const profile = await localStore.get('settings', 'company');
    if (!draft.company) draft.company = profile?.name || '';
    if (!draft.responsible) draft.responsible = profile?.signature || '';
    for (const [field, id] of Object.entries(formFields)) $(id).value = draft[field] || '';
    renderRows();
    renderEvidence();
    showStep(draft.step || 0);
    $('autosave-status').textContent = draft.updatedAt
      ? 'Caso recuperado deste navegador'
      : 'Rascunho local · comece preenchendo os dados';
  }

  function review() {
    capture();
    const issues = reviewDraft(draft);
    $('review-issues').innerHTML = issues.length
      ? issues
          .map(
            (issue) =>
              `<p class="issue ${issue.level === 'error' ? 'error' : ''}">${escapeHTML(issue.text)}</p>`
          )
          .join('')
      : '<p class="issue success">Campos e formatos conferidos. Revise também os fatos e as evidências.</p>';
    suggestion = suggestWriting(draft.narrative);
    $('original-text').textContent = suggestion.original || 'Nenhum relato informado.';
    let cursor = 0;
    const changes = suggestion.changes;
    let html = '';
    for (const change of changes) {
      const position = change.start;
      if (position < 0) continue;
      html +=
        escapeHTML(suggestion.original.slice(cursor, position)) +
        `<mark>${escapeHTML(change.suggested)}</mark>`;
      cursor = position + change.original.length;
    }
    html += escapeHTML(suggestion.original.slice(cursor));
    $('suggested-text').innerHTML = html || 'Nenhum relato informado.';
    $('writing-changes').textContent = changes.length
      ? `${changes.length} abreviação(ões) identificada(s). A sugestão só será aplicada se você aceitar.`
      : 'Nenhuma substituição automática sugerida. O texto foi preservado.';
    $('apply-writing').disabled = !changes.length;
    return issues;
  }

  function showStep(index) {
    draft.step = Math.max(0, Math.min(4, index));
    document.querySelectorAll('[data-panel]').forEach((panel) => {
      panel.hidden = Number(panel.dataset.panel) !== draft.step;
    });
    document.querySelectorAll('[data-step]').forEach((button) => {
      const step = Number(button.dataset.step);
      button.classList.toggle('active', step === draft.step);
      button.classList.toggle('completed', step < draft.step);
      button.setAttribute('aria-current', step === draft.step ? 'step' : 'false');
    });
    $('wizard-progress').value = draft.step + 1;
    $('step-description').textContent = `Etapa ${draft.step + 1} de 5 · ${steps[draft.step]}`;
    $('wizard-back').disabled = draft.step === 0;
    $('wizard-next').hidden = draft.step === 4;
    if (draft.step === 3) review();
    if (draft.step === 4) {
      review();
      renderPreview();
    }
    updateExportButtons();
  }

  function renderPreview() {
    const evidence = draft.evidence.map((item) => ({ ...item, url: imageURL(item) }));
    $('word-preview').innerHTML = documentPreviewHTML(getTemplateValues(draft), evidence);
  }

  function updateExportButtons() {
    const blocked =
      !$('reviewed').checked ||
      attachmentBusy ||
      reviewDraft(draft).some((issue) => issue.level === 'error');
    $('download-word').disabled = blocked;
    $('download-case').disabled = blocked;
  }

  async function addEvidence(files) {
    if (attachmentBusy) throw new Error('Aguarde a leitura dos anexos atuais.');
    if (draft.evidence.length + files.length > 12)
      throw new Error('Use no máximo 12 anexos por caso.');
    attachmentBusy = true;
    $('autosave-status').textContent = 'Lendo anexos…';
    const additions = [];
    try {
      for (const file of files) {
        validateFile(file, ['.png', '.jpg', '.jpeg', '.pdf'], 20);
        const image = !file.name.toLowerCase().endsWith('.pdf');
        let properties;
        if (image) properties = await readImage(file);
        else {
          const library = await loadLibrary('pdf');
          const bytes = new Uint8Array(await file.arrayBuffer());
          await library.PDFDocument.load(bytes);
          properties = { bytes };
        }
        additions.push({
          id: crypto.randomUUID(),
          name: file.name,
          image,
          caption: '',
          ...properties,
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      draft.evidence.push(...additions);
      renderEvidence();
      scheduleSave();
    } finally {
      attachmentBusy = false;
      updateExportButtons();
    }
  }

  async function exportDocument(includeAttachments) {
    capture();
    if (reviewDraft(draft).some((issue) => issue.level === 'error'))
      throw new Error('Corrija os campos indicados na etapa Revisão antes de exportar.');
    if (!$('reviewed').checked) throw new Error('Confirme a revisão dos fatos e dos anexos.');
    const button = $(includeAttachments ? 'download-case' : 'download-word');
    await withBusy(button, 'Preparando documento…', async () => {
      const profile = (await localStore.get('settings', 'company')) || {};
      const template = draft.templateId
        ? await localStore.get('templates', draft.templateId)
        : null;
      if (draft.templateId && !template)
        throw new Error('O modelo escolhido foi removido. Selecione outro modelo.');
      const bytes = await generateWord(draft, draft.evidence, template?.bytes || null, profile);
      const name = sanitizeFilename(
        draft.title ||
          `${draft.rows[0].registration || 'sem-matricula'} - ${draft.rows[0].employee} - ${DOCUMENT_TYPES[draft.kind].title}`
      );
      if (includeAttachments) {
        const Zip = await loadLibrary('zip'),
          zip = new Zip();
        zip.file(name + '.docx', bytes);
        draft.evidence.forEach((item, index) =>
          zip.file(`Anexos/${index + 1} - ${sanitizeFilename(item.name)}`, item.bytes)
        );
        downloadFile(
          await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }),
          name + '.zip',
          'application/zip'
        );
      } else
        downloadFile(
          bytes,
          name + '.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        );
      draft.status = 'exportado';
      autosave.schedule(draft);
      await autosave.flush();
      notify('Documento gerado. Confira o arquivo no Word antes de usar.');
    });
    updateExportButtons();
  }

  $('word-form').addEventListener('submit', (event) => event.preventDefault());
  $('word-form').addEventListener('input', (event) => {
    const caption = event.target.dataset.caption;
    if (caption !== undefined) draft.evidence[Number(caption)].caption = event.target.value;
    if (event.target.id !== 'reviewed') scheduleSave();
  });
  $('kind').addEventListener('change', () => {
    capture();
    renderRows();
    scheduleSave();
  });
  $('reviewed').addEventListener('change', updateExportButtons);
  $('add-occurrence').addEventListener('click', () => {
    capture();
    if (draft.rows.length >= 50) {
      notify('Use no máximo 50 ocorrências por documento.', true);
      return;
    }
    draft.rows.push(createOccurrence());
    renderRows();
    scheduleSave();
  });
  $('occurrence-rows').addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-row]');
    if (!button) return;
    capture();
    draft.rows.splice(Number(button.dataset.removeRow), 1);
    renderRows();
    scheduleSave();
  });
  $('wizard-next').addEventListener('click', () =>
    runAction(async () => {
      capture();
      const errors = reviewDraft(draft).filter((issue) => issue.level === 'error');
      if (draft.step === 0) {
        const relevant = errors.filter((issue) => !issue.text.includes('relato'));
        if (relevant.length) throw new Error(relevant[0].text);
      }
      if (draft.step === 1 && !draft.narrative.trim())
        throw new Error('Descreva os fatos no relato antes de continuar.');
      if (attachmentBusy) throw new Error('Aguarde a leitura dos anexos antes de continuar.');
      showStep(draft.step + 1);
      autosave.schedule(capture());
    })
  );
  $('wizard-back').addEventListener('click', () => {
    capture();
    showStep(draft.step - 1);
    autosave.schedule(draft);
  });
  document.querySelectorAll('[data-step]').forEach((button) =>
    button.addEventListener('click', () => {
      capture();
      showStep(Number(button.dataset.step));
      autosave.schedule(draft);
    })
  );
  $('refresh-review').addEventListener('click', review);
  $('apply-writing').addEventListener('click', () => {
    if (!suggestion) return;
    $('narrative').value = suggestion.suggested;
    scheduleSave();
    review();
    notify('Sugestão aplicada ao relato.');
  });
  $('evidence-files').addEventListener('change', (event) =>
    runAction(async () => {
      try {
        await addEvidence(event.target.files);
      } finally {
        event.target.value = '';
      }
    })
  );
  bindDropZone('evidence-drop', addEvidence);
  $('evidence-list').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    capture();
    if (button.dataset.evidenceRemove !== undefined)
      draft.evidence.splice(Number(button.dataset.evidenceRemove), 1);
    if (button.dataset.evidenceUp !== undefined) {
      const index = Number(button.dataset.evidenceUp);
      draft.evidence = moveItem(draft.evidence, index, index - 1);
    }
    if (button.dataset.evidenceDown !== undefined) {
      const index = Number(button.dataset.evidenceDown);
      draft.evidence = moveItem(draft.evidence, index, index + 1);
    }
    renderEvidence();
    scheduleSave();
  });
  $('evidence-list').addEventListener('dragstart', (event) => {
    const item = event.target.closest('[data-evidence]');
    if (item) draggedEvidence = Number(item.dataset.evidence);
  });
  $('evidence-list').addEventListener('dragover', (event) => event.preventDefault());
  $('evidence-list').addEventListener('drop', (event) => {
    event.preventDefault();
    const target = event.target.closest('[data-evidence]');
    if (target && draggedEvidence !== undefined) {
      capture();
      draft.evidence = moveItem(draft.evidence, draggedEvidence, Number(target.dataset.evidence));
      renderEvidence();
      scheduleSave();
    }
    draggedEvidence = undefined;
  });
  $('narrative-file').addEventListener('change', (event) =>
    runAction(async () => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const { text } = await readDocx(file);
        if (!text.trim())
          throw new Error(
            'Não foi encontrado texto no Word. Documentos digitalizados precisam de transcrição.'
          );
        const combined = [$('narrative').value.trim(), text].filter(Boolean).join('\n\n');
        if (combined.length > 30000)
          throw new Error(
            'O relato excederia 30.000 caracteres. Reduza o texto antes de importar.'
          );
        $('narrative').value = combined;
        $('import-status').textContent = `Texto importado de ${file.name}. Confira as informações.`;
        scheduleSave();
      } finally {
        event.target.value = '';
      }
    })
  );
  $('download-word').addEventListener('click', () => runAction(() => exportDocument(false)));
  $('download-case').addEventListener('click', () => runAction(() => exportDocument(true)));

  async function flush() {
    if (attachmentBusy) throw new Error('Aguarde a leitura dos anexos antes desta ação.');
    await autosave.flush();
  }
  async function openCase(record) {
    await flush();
    revokeURLs();
    draft = structuredClone(record);
    await fillForm();
    location.hash = 'word';
  }
  async function newCase() {
    await flush();
    draft = createDraft();
    await fillForm();
    location.hash = 'word';
  }
  async function deleteCase(id) {
    if (draft.id === id) await autosave.cancel();
    else await flush();
    await localStore.remove('cases', id);
    if (draft.id === id) {
      draft = createDraft();
      await fillForm();
      await localStore.remove('settings', 'active-case');
    }
    document.dispatchEvent(new Event('case-saved'));
    notify('Caso removido deste navegador.');
  }
  $('new-case').addEventListener('click', () => runAction(newCase));
  $('clear-draft').addEventListener('click', () =>
    runAction(async () => {
      if (
        await confirmAction(
          'Limpar este rascunho?',
          'Este caso e seus anexos serão removidos do histórico local. Os demais casos serão mantidos.'
        )
      )
        await deleteCase(draft.id);
    })
  );
  $('demo-word').addEventListener('click', () =>
    runAction(async () => {
      await newCase();
      draft = {
        ...draft,
        ...sampleCase,
        kind: 'esquecimento',
        title: 'Exemplo fictício · Mariana Oliveira',
        rows: [
          createOccurrence({
            employee: sampleCase.employee,
            registration: sampleCase.registration,
            date: sampleCase.date,
            expectedTime: '13:00',
          }),
        ],
      };
      await fillForm();
      scheduleSave();
      notify('Exemplo fictício carregado.');
    })
  );
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.key.toLowerCase() === 's' && location.hash === '#word') {
      event.preventDefault();
      runAction(async () => {
        capture();
        autosave.schedule(draft);
        await flush();
        notify('Rascunho salvo.');
      });
    }
    if (event.altKey && event.key.toLowerCase() === 'n') {
      event.preventDefault();
      runAction(newCase);
    }
    if (event.altKey && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      location.hash = 'pdf';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') autosave.flush().catch(() => {});
  });
  document.addEventListener('profile-saved', () =>
    runAction(async () => {
      const profile = await localStore.get('settings', 'company');
      if (!draft.company) {
        $('company').value = profile.name;
        scheduleSave();
      }
    })
  );
  document.addEventListener('data-imported', () =>
    runAction(async () => {
      await autosave.cancel();
      const restored = await localStore.get('cases', draft.id);
      if (restored) {
        draft = restored;
        await fillForm();
      }
    })
  );
  await fillForm();
  return {
    flush,
    newCase,
    openCase,
    deleteCase,
    async reset() {
      await autosave.cancel();
      revokeURLs();
      draft = createDraft();
      await fillForm();
    },
  };
}
