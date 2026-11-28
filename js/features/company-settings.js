import { $, runAction, notify, confirmAction, withBusy } from '../utils/dom.js';
import { localStore } from '../services/local-store.js';
import { exportBackup, parseBackup } from '../services/backup.js';
import { downloadFile, validateFile } from '../utils/files.js';

export async function readImage(file, limit = 20) {
  validateFile(file, ['.png', '.jpg', '.jpeg'], limit);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type =
    bytes[0] === 137 && bytes[1] === 80
      ? 'png'
      : bytes[0] === 255 && bytes[1] === 216
        ? 'jpg'
        : null;
  if (!type) throw new Error('A imagem precisa ser um PNG ou JPG válido.');
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  bitmap.close();
  if (width * height > 40000000)
    throw new Error('A imagem é grande demais. Reduza a resolução antes de anexar.');
  return { bytes, type, width, height };
}

export async function initCompanySettings({ flushDraft }) {
  let profile = (await localStore.get('settings', 'company')) || { id: 'company' };
  let logoURL;
  function render() {
    for (const field of ['name', 'header', 'footer', 'signature', 'location', 'date'])
      $(`profile-${field}`).value = profile[field] || '';
    if (logoURL) URL.revokeObjectURL(logoURL);
    $('logo-preview').replaceChildren();
    if (profile.logo) {
      logoURL = URL.createObjectURL(new Blob([profile.logo.bytes]));
      const image = document.createElement('img');
      image.src = logoURL;
      image.alt = 'Logo da empresa';
      $('logo-preview').append(image);
    }
    $('remove-logo').hidden = !profile.logo;
  }
  render();
  $('profile-logo').addEventListener('change', (event) =>
    runAction(async () => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        for (const field of ['name', 'header', 'footer', 'signature', 'location', 'date'])
          profile[field] = $(`profile-${field}`).value;
        profile.logo = await readImage(file, 2);
        render();
        notify('Logo selecionado. Salve o perfil para manter a alteração.');
      } finally {
        event.target.value = '';
      }
    })
  );
  $('remove-logo').addEventListener('click', () => {
    for (const field of ['name', 'header', 'footer', 'signature', 'location', 'date'])
      profile[field] = $(`profile-${field}`).value;
    profile.logo = null;
    render();
  });
  $('company-form').addEventListener('submit', (event) => {
    event.preventDefault();
    runAction(async () => {
      for (const field of ['name', 'header', 'footer', 'signature', 'location', 'date'])
        profile[field] = $(`profile-${field}`).value.trim();
      if (!profile.name) throw new Error('Informe o nome da empresa antes de salvar o perfil.');
      await localStore.put('settings', profile);
      document.dispatchEvent(new Event('profile-saved'));
      notify('Perfil da empresa salvo neste navegador.');
    });
  });
  $('export-backup').addEventListener('click', () =>
    runAction(() =>
      withBusy($('export-backup'), 'Preparando backup…', async () => {
        await flushDraft();
        const text = await exportBackup(localStore);
        downloadFile(
          text,
          `Rotina-RH-backup-${new Date().toISOString().slice(0, 10)}.json`,
          'application/json'
        );
        $('backup-status').textContent = 'Backup gerado. Guarde o arquivo em uma pasta protegida.';
      })
    )
  );
  $('import-backup').addEventListener('change', (event) =>
    runAction(async () => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        validateFile(file, ['.json'], 150);
        const records = parseBackup(await file.text());
        if (
          !(await confirmAction(
            'Importar backup?',
            `${records.length} registro(s) serão mesclados. Itens com o mesmo identificador serão substituídos.`
          ))
        )
          return;
        await flushDraft();
        await localStore.importRecords(records);
        profile = (await localStore.get('settings', 'company')) || { id: 'company' };
        render();
        document.dispatchEvent(new Event('data-imported'));
        document.dispatchEvent(new Event('case-saved'));
        $('backup-status').textContent =
          'Backup importado. Abra o caso desejado em Casos recentes.';
        notify('Backup importado com sucesso.');
      } finally {
        event.target.value = '';
      }
    })
  );
  $('clear-local-data').addEventListener('click', () =>
    runAction(async () => {
      if (
        !(await confirmAction(
          'Apagar todos os dados locais?',
          'Isso remove casos, anexos, modelos, predefinições, perfil e rascunhos deste endereço. Exporte um backup antes. A ação não pode ser desfeita.'
        ))
      )
        return;
      document.dispatchEvent(new Event('clear-all-data'));
    })
  );
  document.addEventListener('local-data-cleared', () => {
    profile = { id: 'company' };
    render();
  });
}
