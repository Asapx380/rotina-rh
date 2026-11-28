import { $, escapeHTML, runAction, notify, confirmAction, withBusy } from '../utils/dom.js';
import { localStore } from '../services/local-store.js';
import { readDocx } from '../services/docx-reader.js';
import { validateTemplateFields } from '../services/template.js';
import { generateTemplate, TEMPLATE_FIELDS } from '../services/word.js';
import { exportBackup, parseBackup } from '../services/backup.js';
import { downloadFile, sanitizeFilename, validateFile } from '../utils/files.js';

const labels = {
  titulo: 'Tipo de documento',
  nome: 'Colaborador(es)',
  matricula: 'Matrícula(s)',
  empresa: 'Empresa',
  data: 'Data(s) da ocorrência',
  responsavel: 'Responsável',
  relato: 'Relato',
  observacoes: 'Observações',
  evidencias: 'Lista e imagens de evidências',
  ocorrencias: 'Tabela de ocorrências',
  local: 'Local de emissão',
  emissao: 'Data de emissão',
  assinatura: 'Assinatura configurada',
};

export async function refreshTemplates() {
  const templates = await localStore.list('templates');
  const selected = $('template-choice').value;
  $('template-choice').innerHTML =
    '<option value="">Modelo do tipo de documento</option>' +
    templates
      .map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`)
      .join('');
  $('template-choice').value = templates.some((item) => item.id === selected) ? selected : '';
  $('template-list').innerHTML = templates.length
    ? templates
        .map(
          (item) =>
            `<div class="case-row"><div><strong>${escapeHTML(item.name)}</strong><p>Modelo DOCX salvo neste navegador</p><div class="button-row"><button class="text-button" data-model-action="rename" data-model-id="${escapeHTML(item.id)}">Renomear</button><button class="text-button" data-model-action="duplicate" data-model-id="${escapeHTML(item.id)}">Duplicar</button><button class="text-button" data-model-action="export" data-model-id="${escapeHTML(item.id)}">Exportar</button><button class="text-button danger-text" data-model-action="delete" data-model-id="${escapeHTML(item.id)}">Excluir</button></div></div></div>`
        )
        .join('')
    : '<div class="empty-state"><p>Nenhum modelo importado.</p></div>';
}

export async function initTemplates() {
  $('template-fields').innerHTML = TEMPLATE_FIELDS.map(
    (field) => `<dt>{{${field}}}</dt><dd>${labels[field] || field}</dd>`
  ).join('');
  $('download-template').addEventListener('click', () =>
    runAction(() =>
      withBusy($('download-template'), 'Gerando modelo…', async () =>
        downloadFile(
          await generateTemplate(),
          'Modelo Rotina RH.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
      )
    )
  );
  $('template-file').addEventListener('change', (event) =>
    runAction(async () => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        let template;
        if (file.name.toLowerCase().endsWith('.json')) {
          validateFile(file, ['.json'], 30);
          const records = parseBackup(await file.text());
          if (
            records.length !== 1 ||
            records[0].collection !== 'templates' ||
            !(records[0].value.bytes instanceof Uint8Array)
          )
            throw new Error('Selecione um arquivo exportado pelo gerenciador de modelos.');
          template = { ...records[0].value, id: crypto.randomUUID() };
          validateTemplateFields((await readDocx(new File([template.bytes], 'modelo.docx'))).text);
        } else {
          const data = await readDocx(file);
          validateTemplateFields(data.text);
          template = {
            id: crypto.randomUUID(),
            name: $('model-name').value.trim() || file.name.replace(/\.docx$/i, ''),
            bytes: new Uint8Array(data.bytes),
          };
        }
        await localStore.put('templates', template);
        await refreshTemplates();
        $('template-status').textContent = `Modelo salvo: ${template.name}`;
        notify('Modelo salvo neste navegador.');
      } finally {
        event.target.value = '';
      }
    })
  );
  $('template-list').addEventListener('click', (event) =>
    runAction(async () => {
      const button = event.target.closest('[data-model-action]');
      if (!button) return;
      const template = await localStore.get('templates', button.dataset.modelId);
      if (!template) throw new Error('Modelo não encontrado.');
      const action = button.dataset.modelAction;
      if (action === 'rename') {
        const name = prompt('Novo nome do modelo:', template.name);
        if (!name?.trim()) return;
        template.name = name.trim().slice(0, 120);
        await localStore.put('templates', template);
      } else if (action === 'duplicate')
        await localStore.put('templates', {
          ...template,
          id: crypto.randomUUID(),
          name: `${template.name} (cópia)`,
        });
      else if (action === 'delete') {
        if (
          !(await confirmAction(
            'Excluir modelo?',
            'Casos que usavam este modelo passarão a usar o modelo do tipo de documento.'
          ))
        )
          return;
        await localStore.remove('templates', template.id);
      } else if (action === 'export') {
        const backup = await exportBackup({
          list: async (collection) => (collection === 'templates' ? [template] : []),
        });
        downloadFile(backup, sanitizeFilename(template.name) + '.json', 'application/json');
      }
      await refreshTemplates();
    })
  );
  document.addEventListener('data-imported', () => runAction(refreshTemplates));
  await refreshTemplates();
}
