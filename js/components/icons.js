export function renderIcons() {
  const paths = {
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 M8 17h6',
    layers: 'm12 3 10 5-10 5L2 8Z M2 12l10 5 10-5 M2 16l10 5 10-5',
    layout: 'M3 3h18v18H3Z M3 9h18 M9 9v12',
    clock: 'M12 8v4l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    shield: 'M12 22s9-4 9-11V5l-9-3-9 3v6c0 7 9 11 9 11Z m-4-10 3 3 5-6',
    upload: 'M12 16V3 m-5 5 5-5 5 5 M4 16v5h16v-5',
    download: 'M12 3v13 m-5-5 5 5 5-5 M4 16v5h16v-5',
    paperclip: 'm21 11-8 8a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8',
    save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2 M7 3v6h10V3 M7 21v-8h10v8',
    refresh: 'M20 7a9 9 0 0 0-15-2L2 8 M2 3v5h5 M4 17a9 9 0 0 0 15 2l3-3 M22 21v-5h-5',
    info: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  };
  document
    .querySelectorAll('[data-icon]')
    .forEach(
      (el) =>
        (el.outerHTML = `<svg class="icon ${el.className}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[el.dataset.icon] || paths.file}"/></svg>`)
    );
}
