import {
  $,
  escapeHTML,
  notify,
  runAction,
  bindDropZone,
  confirmAction,
  withBusy,
} from '../utils/dom.js';
import { downloadFile, validateFile } from '../utils/files.js';
import { loadLibrary, loadPDFRenderer } from '../services/libraries.js';
import { localStore } from '../services/local-store.js';
import { parseOutputCommands, resolveOutputPages, generatePDFs } from '../services/pdf.js';
import { moveItem, rotatePage, outputFilename } from '../services/page-editor.js';
import { createSamplePDF } from '../data/sample-pdf.js';

export async function initPDFOrganizer() {
  const state = {
    sources: [],
    pages: [],
    outputs: [],
    active: null,
    visible: 12,
    orderChanged: false,
    renderVersion: 0,
    busy: false,
    resultURLs: [],
  };
  let draggedPage;

  function clearResults() {
    state.resultURLs.forEach((url) => URL.revokeObjectURL(url));
    state.resultURLs = [];
    $('pdf-results').replaceChildren();
    $('pdf-results').hidden = true;
  }
  function filename(output) {
    const [year, month] = ($('pdf-month').value || '').split('-');
    return (
      outputFilename($('filename-pattern').value || '{tipo}', {
        tipo: output.name,
        colaborador: $('pdf-employee').value.trim(),
        'mes-ano': year && month ? `${month}-${year}` : '',
      }) + '.pdf'
    );
  }
  function sourceLabel(id) {
    return String.fromCharCode(65 + state.sources.findIndex((source) => source.id === id));
  }
  function renderSources() {
    $('pdf-sources').innerHTML = state.sources
      .map(
        (source) =>
          `<div class="file-row ${source.id === state.active ? 'selected' : ''}"><button class="file-select" data-preview-pdf="${source.id}"><strong>${sourceLabel(source.id)} · ${escapeHTML(source.name)}</strong><small>${source.count} páginas originais</small></button><button data-remove-pdf="${source.id}" aria-label="Remover ${escapeHTML(source.name)}">×</button></div>`
      )
      .join('');
    $('use-edited-pages').disabled = !state.sources.length || state.busy;
    $('restore-pages').disabled = !state.sources.length || state.busy;
  }
  function renderOutputs() {
    clearResults();
    let invalid = false;
    const names = new Set();
    $('pdf-outputs').innerHTML =
      state.outputs
        .map((output, index) => {
          let name = '',
            description = '';
          try {
            name = filename(output);
            const key = name.toLocaleLowerCase('pt-BR');
            if (names.has(key))
              throw new Error('Os nomes finais ficaram iguais. Inclua {tipo} no padrão de nome.');
            names.add(key);
            const pages = resolveOutputPages(output, state.sources, {
              pages: state.pages,
              useEditedOrder: state.orderChanged,
            });
            description = `${pages.length} página(s) · ${output.expression}`;
          } catch (error) {
            invalid = true;
            description = error.message;
          }
          return `<div class="output-row"><div class="row-heading"><strong>${escapeHTML(name || output.name)}</strong><button class="text-button danger-text" data-remove-output="${index}">Remover</button></div><p>${escapeHTML(description)}</p></div>`;
        })
        .join('') ||
      '<div class="empty-state"><p>Monte a separação para conferir os nomes de saída.</p></div>';
    $('generate-pdfs').disabled = !state.outputs.length || invalid || state.busy;
  }
  async function addPDFs(files) {
    if (state.busy) throw new Error('Aguarde o processamento atual.');
    if (state.sources.length + files.length > 10)
      throw new Error('Use no máximo 10 PDFs por lote.');
    state.busy = true;
    const additions = [];
    $('pdf-page-info').textContent = 'Lendo arquivos…';
    try {
      const library = await loadLibrary('pdf');
      for (const file of files) {
        validateFile(file, ['.pdf'], 30);
        const bytes = new Uint8Array(await file.arrayBuffer());
        let document;
        try {
          document = await library.PDFDocument.load(bytes);
        } catch {
          throw new Error(`Não foi possível abrir ${file.name}. Use um PDF válido e sem senha.`);
        }
        if (document.getPageCount() > 300)
          throw new Error('Use PDFs com até 300 páginas por arquivo.');
        additions.push({
          id: crypto.randomUUID(),
          name: file.name,
          count: document.getPageCount(),
          bytes,
          document,
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      state.sources.push(...additions);
      additions.forEach((source) => {
        for (let index = 0; index < source.count; index++)
          state.pages.push({
            id: `${source.id}:${index}`,
            sourceId: source.id,
            index,
            rotation: 0,
            removed: false,
          });
      });
      state.outputs = [];
      state.active = additions.at(-1)?.id || state.active;
      state.visible = 12;
    } finally {
      state.busy = false;
      renderSources();
      renderOutputs();
    }
    await renderThumbnails();
  }

  async function renderThumbnails() {
    const version = ++state.renderVersion,
      source = state.sources.find((item) => item.id === state.active);
    $('pdf-thumbnails').replaceChildren();
    $('load-more-pages').hidden = true;
    if (!source) {
      $('pdf-page-info').textContent = 'Adicione um PDF para começar.';
      return;
    }
    const pages = state.pages.filter((page) => page.sourceId === source.id);
    $('pdf-page-info').textContent = `${source.name} · carregando miniaturas…`;
    let task, document;
    try {
      const renderer = await loadPDFRenderer();
      if (version !== state.renderVersion) return;
      task = renderer.getDocument({ data: source.bytes.slice(), isEvalSupported: false });
      document = await task.promise;
      for (const item of pages.slice(0, state.visible)) {
        if (version !== state.renderVersion) return;
        const page = await document.getPage(item.index + 1);
        if (version !== state.renderVersion) return;
        const viewport = page.getViewport({
          scale: 0.38,
          rotation: (page.rotate + item.rotation) % 360,
        });
        const container = window.document.createElement('div');
        container.className = `thumbnail ${item.removed ? 'removed' : ''}`;
        container.draggable = true;
        container.dataset.pageId = item.id;
        const canvas = window.document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.setAttribute('aria-label', `Página original ${item.index + 1}`);
        container.append(canvas);
        const label = window.document.createElement('span');
        label.textContent = `${sourceLabel(source.id)} · Página ${item.index + 1}${item.removed ? ' · removida' : ''}`;
        container.append(label);
        const controls = window.document.createElement('div');
        controls.className = 'page-controls';
        controls.innerHTML = `<button data-page-action="up" title="Mover página para cima" aria-label="Mover página ${item.index + 1} para cima">↑</button><button data-page-action="down" title="Mover página para baixo" aria-label="Mover página ${item.index + 1} para baixo">↓</button><button data-page-action="rotate" title="Girar 90 graus" aria-label="Girar página ${item.index + 1}">↻</button><button data-page-action="remove" title="${item.removed ? 'Restaurar' : 'Remover'} página">${item.removed ? 'Restaurar' : 'Remover'}</button>`;
        container.append(controls);
        $('pdf-thumbnails').append(container);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (version === state.renderVersion) {
        $('pdf-page-info').textContent =
          `${source.name} · ${Math.min(state.visible, pages.length)} de ${pages.length} páginas carregadas`;
        $('load-more-pages').hidden = state.visible >= pages.length;
      }
    } catch (error) {
      if (version === state.renderVersion) {
        $('pdf-page-info').textContent =
          'Não foi possível renderizar a prévia. A seleção por número continua disponível.';
        console.error(error);
      }
    } finally {
      if (document) await document.destroy();
      else if (task) await task.destroy();
    }
  }

  function interpret() {
    if (state.busy) throw new Error('Aguarde o processamento atual.');
    state.outputs = parseOutputCommands($('pdf-command').value, state.sources);
    renderOutputs();
  }
  async function refreshPresets() {
    const presets = await localStore.list('presets');
    $('pdf-preset').innerHTML =
      '<option value="">Selecione uma predefinição</option>' +
      presets
        .map(
          (preset) => `<option value="${escapeHTML(preset.id)}">${escapeHTML(preset.name)}</option>`
        )
        .join('');
  }
  const date = new Date();
  $('pdf-month').value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  $('pdf-files').addEventListener('change', (event) =>
    runAction(async () => {
      try {
        await addPDFs(event.target.files);
      } finally {
        event.target.value = '';
      }
    })
  );
  bindDropZone('pdf-drop', addPDFs);
  $('pdf-sources').addEventListener('click', (event) =>
    runAction(async () => {
      if (state.busy) throw new Error('Aguarde o processamento atual.');
      const preview = event.target.closest('[data-preview-pdf]');
      if (preview) {
        state.active = preview.dataset.previewPdf;
        state.visible = 12;
        renderSources();
        await renderThumbnails();
      }
      const remove = event.target.closest('[data-remove-pdf]');
      if (remove) {
        state.sources = state.sources.filter((source) => source.id !== remove.dataset.removePdf);
        state.pages = state.pages.filter((page) => page.sourceId !== remove.dataset.removePdf);
        state.outputs = [];
        state.active = state.sources[0]?.id;
        renderSources();
        renderOutputs();
        await renderThumbnails();
        notify('Fonte removida. Monte a separação novamente para conferir as referências.');
      }
    })
  );
  $('demo-pdf').addEventListener('click', () =>
    runAction(() =>
      withBusy($('demo-pdf'), 'Preparando exemplo…', async () => {
        if (state.busy) throw new Error('Aguarde o processamento atual.');
        state.sources = [];
        state.pages = [];
        state.orderChanged = false;
        await addPDFs([
          new File([await createSamplePDF()], 'Documentos fictícios.pdf', {
            type: 'application/pdf',
          }),
        ]);
        $('pdf-command').value = 'Holerite: 1-2\nBanco de Horas: 3-4\nJustificativa: 5-6';
        $('pdf-employee').value = 'Mariana';
        $('pdf-month').value = '2026-11';
        interpret();
      })
    )
  );
  $('interpret-command').addEventListener('click', () => runAction(async () => interpret()));
  $('first-pages').addEventListener('click', () =>
    runAction(async () => {
      if (!state.sources.length) throw new Error('Adicione pelo menos um PDF.');
      $('pdf-command').value =
        'Holerites: ' + state.sources.map((source) => `${sourceLabel(source.id)}:1`).join('; ');
      interpret();
    })
  );
  $('pdf-command').addEventListener('input', () => {
    if (!state.busy) {
      state.outputs = [];
      renderOutputs();
    }
  });
  ['filename-pattern', 'pdf-employee', 'pdf-month'].forEach((id) =>
    $(id).addEventListener('input', renderOutputs)
  );
  $('pdf-outputs').addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-output]');
    if (button && !state.busy) {
      state.outputs.splice(Number(button.dataset.removeOutput), 1);
      renderOutputs();
    }
  });
  $('load-more-pages').addEventListener('click', () =>
    runAction(async () => {
      state.visible += 12;
      await renderThumbnails();
    })
  );
  $('pdf-thumbnails').addEventListener('click', (event) =>
    runAction(async () => {
      if (state.busy) throw new Error('Aguarde a geração terminar.');
      const button = event.target.closest('[data-page-action]'),
        container = event.target.closest('[data-page-id]');
      if (!button || !container) return;
      const index = state.pages.findIndex((page) => page.id === container.dataset.pageId),
        page = state.pages[index];
      switch (button.dataset.pageAction) {
        case 'up':
          state.pages = moveItem(state.pages, index, index - 1);
          state.orderChanged = true;
          break;
        case 'down':
          state.pages = moveItem(state.pages, index, index + 1);
          state.orderChanged = true;
          break;
        case 'rotate':
          state.pages = rotatePage(state.pages, page.id);
          break;
        case 'remove':
          state.pages = state.pages.map((item) =>
            item.id === page.id ? { ...item, removed: !item.removed } : item
          );
          break;
      }
      renderOutputs();
      await renderThumbnails();
    })
  );
  $('pdf-thumbnails').addEventListener('dragstart', (event) => {
    draggedPage = event.target.closest('[data-page-id]')?.dataset.pageId;
  });
  $('pdf-thumbnails').addEventListener('dragover', (event) => event.preventDefault());
  $('pdf-thumbnails').addEventListener('drop', (event) => {
    event.preventDefault();
    if (state.busy) return;
    const target = event.target.closest('[data-page-id]');
    if (target && draggedPage) {
      state.pages = moveItem(
        state.pages,
        state.pages.findIndex((page) => page.id === draggedPage),
        state.pages.findIndex((page) => page.id === target.dataset.pageId)
      );
      state.orderChanged = true;
      renderOutputs();
      runAction(renderThumbnails);
    }
    draggedPage = null;
  });
  $('use-edited-pages').addEventListener('click', () =>
    runAction(async () => {
      const pages = state.pages.filter((page) => !page.removed);
      if (!pages.length) throw new Error('Restaure pelo menos uma página para exportar.');
      $('pdf-command').value =
        'Documento organizado: ' +
        pages.map((page) => `${sourceLabel(page.sourceId)}:${page.index + 1}`).join('; ');
      interpret();
    })
  );
  $('restore-pages').addEventListener('click', () =>
    runAction(async () => {
      state.pages = state.sources.flatMap((source) =>
        Array.from({ length: source.count }, (_, index) => ({
          id: `${source.id}:${index}`,
          sourceId: source.id,
          index,
          rotation: 0,
          removed: false,
        }))
      );
      state.orderChanged = false;
      renderOutputs();
      await renderThumbnails();
    })
  );
  $('save-preset').addEventListener('click', () =>
    runAction(async () => {
      if (!$('pdf-command').value.trim())
        throw new Error('Escreva uma separação antes de salvar a predefinição.');
      const name = prompt('Nome da predefinição:', 'Holerite e banco de horas');
      if (!name?.trim()) return;
      await localStore.put('presets', {
        id: crypto.randomUUID(),
        name: name.trim().slice(0, 120),
        command: $('pdf-command').value,
        pattern: $('filename-pattern').value,
      });
      await refreshPresets();
      notify('Predefinição salva.');
    })
  );
  $('pdf-preset').addEventListener('change', () =>
    runAction(async () => {
      const preset = await localStore.get('presets', $('pdf-preset').value);
      if (preset) {
        $('pdf-command').value = preset.command;
        $('filename-pattern').value = preset.pattern || '{tipo}';
        state.outputs = [];
        renderOutputs();
        if (state.sources.length) interpret();
      }
    })
  );
  $('delete-preset').addEventListener('click', () =>
    runAction(async () => {
      const id = $('pdf-preset').value;
      if (!id) throw new Error('Selecione uma predefinição para excluir.');
      if (
        await confirmAction('Excluir predefinição?', 'A regra salva será removida deste navegador.')
      ) {
        await localStore.remove('presets', id);
        await refreshPresets();
      }
    })
  );
  $('generate-pdfs').addEventListener('click', () =>
    runAction(async () => {
      if (state.busy || !state.outputs.length) return;
      const outputs = state.outputs.map((output) => ({
        ...output,
        name: filename(output).replace(/\.pdf$/i, ''),
      }));
      state.busy = true;
      renderSources();
      try {
        await withBusy($('generate-pdfs'), 'Gerando arquivos…', async () => {
          clearResults();
          const results = await generatePDFs(outputs, state.sources, {
            pages: state.pages,
            useEditedOrder: state.orderChanged,
          });
          const Zip = await loadLibrary('zip'),
            zip = new Zip();
          results.forEach((result) => zip.file(result.name, result.bytes));
          downloadFile(
            await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }),
            'Documentos organizados.zip',
            'application/zip'
          );
          $('pdf-results').hidden = false;
          $('pdf-results').innerHTML =
            '<h3>PDFs gerados</h3><p class="field-help">O ZIP foi solicitado ao navegador. Os arquivos também estão disponíveis abaixo.</p>';
          results.forEach((result) => {
            const url = URL.createObjectURL(new Blob([result.bytes], { type: 'application/pdf' }));
            state.resultURLs.push(url);
            const link = document.createElement('a');
            link.href = url;
            link.download = result.name;
            link.textContent = `${result.name} · ${result.count} página(s)`;
            $('pdf-results').append(link);
          });
          notify(`${results.length} arquivo(s) gerado(s).`);
        });
      } finally {
        state.busy = false;
        renderSources();
      }
    })
  );
  document.addEventListener('data-imported', () => runAction(refreshPresets));
  await refreshPresets();
  renderOutputs();
  return {
    reset() {
      state.renderVersion++;
      state.sources = [];
      state.pages = [];
      state.outputs = [];
      state.active = null;
      clearResults();
      renderSources();
      renderOutputs();
      $('pdf-thumbnails').replaceChildren();
      refreshPresets();
    },
  };
}
