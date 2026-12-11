export function confirmInApp({ title = 'Are you sure?', message = '', confirmLabel = 'CONFIRM', cancelLabel = 'CANCEL' } = {}) {
  const root = document.querySelector('#app-confirm-dialog');
  if (!root) return Promise.resolve(false);
  const titleNode = root.querySelector('#app-confirm-title');
  const messageNode = root.querySelector('#app-confirm-message');
  const confirmButton = root.querySelector('#app-confirm-accept');
  const cancelButton = root.querySelector('#app-confirm-cancel');
  titleNode.textContent = title;
  messageNode.textContent = message;
  confirmButton.textContent = confirmLabel;
  cancelButton.textContent = cancelLabel;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  return new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      root.classList.add('hidden');
      root.setAttribute('aria-hidden', 'true');
      confirmButton.removeEventListener('click', accept);
      cancelButton.removeEventListener('click', cancel);
      root.removeEventListener('click', backdrop);
      document.removeEventListener('keydown', escape);
      resolve(value);
    };
    const accept = () => finish(true);
    const cancel = () => finish(false);
    const backdrop = event => { if (event.target === root) cancel(); };
    const escape = event => { if (event.key === 'Escape') cancel(); };
    confirmButton.addEventListener('click', accept);
    cancelButton.addEventListener('click', cancel);
    root.addEventListener('click', backdrop);
    document.addEventListener('keydown', escape);
    cancelButton.focus();
  });
}
