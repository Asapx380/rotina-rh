import { runAction, notify } from '../utils/dom.js';
import { localStore } from '../services/local-store.js';
import { refreshCases } from './cases.js';
import { refreshTemplates } from './templates.js';

export function initWorkspace(editor, pdf) {
  document.addEventListener('new-case', () => runAction(editor.newCase));
  document.addEventListener('open-case', (event) => runAction(() => editor.openCase(event.detail)));
  document.addEventListener('delete-case', (event) =>
    runAction(() => editor.deleteCase(event.detail))
  );
  document.addEventListener('clear-all-data', () =>
    runAction(async () => {
      await editor.flush();
      await localStore.clear();
      for (const key of Object.keys(localStorage))
        if (key.startsWith('rotina-rh')) localStorage.removeItem(key);
      await editor.reset();
      pdf.reset();
      await refreshCases();
      await refreshTemplates();
      document.dispatchEvent(new Event('local-data-cleared'));
      notify('Todos os dados locais do Rotina RH foram apagados.');
      location.hash = 'home';
    })
  );
}
