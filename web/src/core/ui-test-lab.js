// Isolated visual previews for the first-launch and setup UI. Never submits or persists a profile.
export function createUiTestLab({ document = globalThis.document, onClose = () => {} } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'animation-lab-backdrop ui-test-backdrop';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'UI test catalogue');
  overlay.innerHTML = `
    <section class="animation-lab ui-test-lab">
      <header><div><span class="kicker">ISOLATED UI PREVIEW</span><h2>UI test catalogue</h2><p>Preview setup screens without changing your profile or save slots.</p></div><button type="button" class="text-button" data-ui-close>CLOSE</button></header>
      <div class="animation-lab-list ui-test-menu">
        <button type="button" class="animation-lab-item is-selected" data-ui-open="launcher"><strong>First-time setup</strong><small>Profile · save slot · ready to play</small></button>
      </div>
      <div class="ui-test-stage" data-ui-stage><p class="about-description">Choose a UI preview to open it here.</p></div>
    </section>`;
  const stage = overlay.querySelector('[data-ui-stage]');
  const source = document.querySelector('#first-launch .launcher-card');
  if (source) {
    const card = source.cloneNode(true);
    card.classList.add('ui-test-launcher-card');
    card.querySelectorAll('[id]').forEach(node => { node.id = 'ui-preview-' + node.id; });
    card.querySelectorAll('input').forEach(input => { input.value = input.type === 'text' ? 'Preview Player' : input.value; });
    card.querySelector('#ui-preview-launcher-display-name')?.setAttribute('value', 'Preview Player');
    const resource = card.querySelector('#ui-preview-launcher-resource-status');
    if (resource) resource.textContent = 'UI PREVIEW · NO DOWNLOAD OR SAVE REQUIRED';
    const account = card.querySelector('#ui-preview-launcher-account-id');
    if (account) account.textContent = 'TC-PREVIEW-0000';
    stage.replaceChildren(card);
    const steps = [...card.querySelectorAll('[data-launcher-step]')];
    const showStep = number => {
      steps.forEach(item => item.classList.toggle('hidden', Number(item.dataset.launcherStep) !== number));
      const label = card.querySelector('#ui-preview-launcher-step-label');
      if (label) label.textContent = 'STEP ' + number + ' OF 3 · PREVIEW';
      card.dataset.step = String(number);
    };
    card.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.id === 'ui-preview-launcher-next-profile') showStep(2);
      else if (button.id === 'ui-preview-launcher-back-profile') showStep(1);
      else if (button.id === 'ui-preview-launcher-next-slots') showStep(3);
      else if (button.id === 'ui-preview-launcher-back-slots') showStep(2);
      else if (button.id === 'ui-preview-launcher-slot-create') {
        const empty = card.querySelector('#ui-preview-launcher-slot-empty');
        if (empty) empty.innerHTML = '<strong>Preview Slot</strong><span>Demo slot · not saved</span>';
      } else if (button.dataset.avatar) {
        card.querySelectorAll('[data-avatar]').forEach(item => item.classList.toggle('selected', item === button));
        const avatar = card.querySelector('#ui-preview-launcher-preview-avatar');
        const finalAvatar = card.querySelector('#ui-preview-launcher-final-avatar');
        if (avatar) avatar.textContent = button.dataset.avatar;
        if (finalAvatar) finalAvatar.textContent = button.dataset.avatar;
      } else if (button.dataset.banner) {
        card.querySelectorAll('[data-banner]').forEach(item => item.classList.toggle('selected', item === button));
        card.querySelector('#ui-preview-launcher-preview')?.setAttribute('data-banner', button.dataset.banner);
      }
    });
    card.querySelector('form')?.addEventListener('submit', event => {
      event.preventDefault();
      const finalName = card.querySelector('#ui-preview-launcher-final-profile-name');
      if (finalName) finalName.textContent = card.querySelector('#ui-preview-launcher-display-name')?.value || 'Preview Player';
      const status = card.querySelector('[data-launcher-step="3"] .launcher-intro');
      if (status) status.textContent = 'Preview complete. No profile was created and no save data was changed.';
    });
    card.querySelector('#ui-preview-launcher-display-name')?.addEventListener('input', event => {
      const name = card.querySelector('#ui-preview-launcher-preview-name');
      if (name) name.textContent = event.target.value || 'New Player';
    });
    showStep(1);
  } else {
    stage.innerHTML = '<p class="about-description">The first-launch template is unavailable in this build.</p>';
  }
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); onClose(); };
  const onKey = event => { if (event.key === 'Escape') close(); };
  overlay.querySelector('[data-ui-close]').addEventListener('click', close);
  overlay.querySelector('[data-ui-open="launcher"]').addEventListener('click', () => source && stage.scrollIntoView?.({ block: 'start' }));
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  return overlay;
}
