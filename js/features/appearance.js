import { $ } from '../utils/dom.js';
export function initAppearance() {
  let theme;
  try {
    theme = localStorage.getItem('rotina-rh-theme');
  } catch {}
  theme ||= matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  function apply() {
    document.documentElement.dataset.theme = theme;
    $('theme-toggle').setAttribute(
      'aria-label',
      theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'
    );
    $('theme-toggle').setAttribute('aria-pressed', String(theme === 'dark'));
  }
  $('theme-toggle').addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    apply();
    try {
      localStorage.setItem('rotina-rh-theme', theme);
    } catch {}
  });
  $('today-label').textContent = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  apply();
}
