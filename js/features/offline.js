import { $, runAction, notify, withBusy } from '../utils/dom.js';

export async function initOffline() {
  async function prepare() {
    if (!('serviceWorker' in navigator))
      throw new Error(
        'Este navegador não oferece preparação offline. Use uma versão atual do Chrome ou Edge.'
      );
    const registration = await navigator.serviceWorker.register(
      new URL('../../sw.js', import.meta.url),
      { type: 'module' }
    );
    const worker = registration.installing || registration.waiting || registration.active;
    if (worker && worker.state !== 'activated')
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () =>
            reject(
              new Error(
                'A preparação offline não terminou. Mantenha a aplicação aberta e tente novamente.'
              )
            ),
          45000
        );
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated') {
            clearTimeout(timeout);
            resolve();
          }
          if (worker.state === 'redundant') {
            clearTimeout(timeout);
            reject(
              new Error(
                'Não foi possível guardar todos os recursos. Reabra com conexão e tente novamente.'
              )
            );
          }
        });
      });
    $('offline-detail').textContent =
      'Aplicação preparada para uso offline neste endereço. Somente os arquivos do site ficam no cache; casos e anexos permanecem no IndexedDB.';
    $('offline-status').textContent = navigator.onLine ? 'Disponível offline' : 'Modo offline';
  }
  $('prepare-offline').addEventListener('click', () =>
    runAction(() =>
      withBusy($('prepare-offline'), 'Preparando recursos…', async () => {
        await prepare();
        notify('Aplicação preparada para uso offline.');
      })
    )
  );
  window.addEventListener('offline', () => {
    $('offline-status').textContent = 'Modo offline';
  });
  window.addEventListener('online', () => {
    $('offline-status').textContent = 'Processamento local';
  });
  try {
    await prepare();
  } catch (error) {
    $('offline-detail').textContent = error.message;
  }
}
