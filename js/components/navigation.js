import { $ } from '../utils/dom.js';
const views = {
  home: 'Início',
  word: 'Nova ocorrência',
  pdf: 'Separar PDF',
  cases: 'Casos recentes',
  models: 'Modelos',
  settings: 'Empresa e dados',
};
export function initNavigation(onViewChange = () => {}) {
  function showView() {
    const requested = location.hash.slice(1);
    const view = Object.hasOwn(views, requested) ? requested : 'home';
    document.querySelectorAll('.view').forEach((section) => {
      section.hidden = section.id !== 'view-' + view;
    });
    document.querySelectorAll('[data-view]').forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('breadcrumb').textContent = views[view];
    onViewChange(view);
  }
  document.querySelectorAll('[data-view]').forEach((button) =>
    button.addEventListener('click', () => {
      location.hash = button.dataset.view;
    })
  );
  window.addEventListener('hashchange', showView);
  showView();
}
