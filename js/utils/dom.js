export const $ = (id) => document.getElementById(id);
export const escapeHTML = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
let toastTimer;
export function notify(message, error = false) {
  $('toast').textContent = message;
  $('toast').classList.toggle('error', error);
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), error ? 10000 : 6000);
}
export async function runAction(fn) {
  try {
    await fn();
  } catch (error) {
    console.error(error);
    notify(error.message || 'Não foi possível concluir esta operação.', true);
  }
}

export function bindDropZone(id, onFiles) {
  const element = $(id);
  element.addEventListener('dragover', (event) => {
    event.preventDefault();
    element.classList.add('dragging');
  });
  element.addEventListener('dragleave', () => element.classList.remove('dragging'));
  element.addEventListener('drop', (event) => {
    event.preventDefault();
    element.classList.remove('dragging');
    runAction(() => onFiles(event.dataTransfer.files));
  });
}
export function enableKeyboardUploads() {
  document.querySelectorAll('label:has(input[type=file])').forEach((label) => {
    label.tabIndex = 0;
    label.setAttribute('role', 'button');
    label.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        label.querySelector('input[type=file]').click();
      }
    });
  });
}

export function confirmAction(title, message) {
  const dialog = $('confirm-dialog');
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = message;
  dialog.returnValue = 'cancel';
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {
      once: true,
    });
    dialog.showModal();
  });
}

export async function withBusy(button, message, task) {
  const original = button.innerHTML;
  button.disabled = true;
  button.textContent = message;
  button.setAttribute('aria-busy', 'true');
  try {
    return await task();
  } finally {
    button.innerHTML = original;
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
