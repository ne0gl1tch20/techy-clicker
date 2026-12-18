const PREFERENCE_KEY = 'techy-clicker-nimmy-tutorial-enabled';
const PROGRESS_KEY = 'techy-clicker-nimmy-tutorial-progress';

const steps = [
  { page: 'home', target: '#tap-button', title: 'Meet your processor', text: 'Tap the processor to generate Tech Points. This is your main way to kick-start production.', action: 'tap' },
  { page: 'shop', target: '#shop-generators', title: 'Grow production', text: 'The Shop turns Tech Points into generators and upgrades. Your production rate keeps working while you explore.', action: 'next' },
  { page: 'team', target: '#team-roster', title: 'Build your team', text: 'Your specialists add useful bonuses. You can manage your roster and presets here.', action: 'next' },
  { page: 'more', target: '.more-action[data-nav="tutorials"]', title: 'Your extra systems', text: 'More is the home for progression, collection, events, objectives and help. Open the Encyclopedia any time to explore the game in more detail.', action: 'next' },
  { page: 'tutorials', target: '#encyclopedia-search', title: 'Keep exploring', text: 'You can read much more in the Encyclopedia. It explains the game mechanics, systems, characters and world lore whenever you want to look something up.', action: 'finish' }
];

export function getNimmyTutorialPreference() {
  try { const saved = localStorage.getItem(PREFERENCE_KEY); return saved === null ? true : saved === 'true'; } catch { return true; }
}

export function setNimmyTutorialPreference(enabled) {
  try { localStorage.setItem(PREFERENCE_KEY, enabled ? 'true' : 'false'); } catch {}
  return Boolean(enabled);
}

export function createNimmyTutorial({ document = globalThis.document, window = globalThis.window, setPage = () => {}, t = value => value } = {}) {
  let index = 0;
  let active = false;
  let waitingForTap = false;
  let previousFocus = null;
  let overlay;
  let panel;
  let target;
  let tapHandler;
  let keyHandler;
  let resizeHandler;
  let scrollHandler;

  const $ = selector => document.querySelector(selector);
  const clearTarget = () => {
    target?.classList.remove('nimmy-tutorial-target');
    target?.removeAttribute('aria-describedby');
    target = null;
    if (tapHandler) document.removeEventListener('click', tapHandler, true);
    tapHandler = null;
    waitingForTap = false;
  };
  const removeGlobalHandlers = () => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    if (scrollHandler) window.removeEventListener('scroll', scrollHandler, true);
    keyHandler = resizeHandler = scrollHandler = null;
  };
  const close = (completed = false) => {
    if (!active) return;
    clearTarget();
    removeGlobalHandlers();
    active = false;
    overlay?.remove();
    overlay = null;
    panel = null;
    document.body.classList.remove('nimmy-tutorial-active');
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ completed: Boolean(completed), skipped: !completed, step: index, updatedAt: Date.now(), completedAt: completed ? Date.now() : 0, version: 1 })); } catch {}
    updateStatus();
    previousFocus?.focus?.();
    previousFocus = null;
    window.dispatchEvent(new CustomEvent('nimmy-tutorial-closed', { detail: { completed } }));
  };
  const updateStatus = () => {
    const status = $('#nimmy-tutorial-status');
    if (!status) return;
    try {
      const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null');
      status.textContent = saved?.completed ? t('Completed') : saved?.skipped ? t('Skipped · replay any time') : saved?.step > 0 ? t('In progress · replay any time') : t('Not started');
    } catch { status.textContent = t('Not started'); }
  };
  const position = () => {
    if (!target || !panel) return;
    const rect = target.getBoundingClientRect();
    const arrow = overlay?.querySelector('.nimmy-tutorial-arrow');
    if (arrow) {
      arrow.style.left = Math.max(20, Math.min(window.innerWidth - 44, rect.left + rect.width / 2 - 12)) + 'px';
      arrow.style.top = Math.max(8, rect.top - 34) + 'px';
    }
  };
  const render = () => {
    if (!active) return;
    clearTarget();
    const step = steps[index];
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ completed: false, skipped: false, step: index, updatedAt: Date.now(), version: 1 })); } catch {}
    updateStatus();
    if (step.page) setPage(step.page);
    requestAnimationFrame(() => {
      if (!active) return;
      target = $(step.target);
      if (!target || target.getClientRects().length === 0) {
        const fallback = $('#screen');
        target = fallback;
      }
      target?.classList.add('nimmy-tutorial-target');
      if (target) target.setAttribute('aria-describedby', 'nimmy-tutorial-dialog');
      const title = panel.querySelector('.nimmy-tutorial-title');
      const copy = panel.querySelector('.nimmy-tutorial-copy');
      const progress = panel.querySelector('.nimmy-tutorial-progress');
      const next = panel.querySelector('[data-nimmy-next]');
      title.textContent = t(step.title);
      copy.textContent = t(step.text);
      progress.textContent = t('STEP {current} OF {total}', { current: index + 1, total: steps.length });
      next.textContent = t(index === steps.length - 1 ? 'OPEN ENCYCLOPEDIA' : 'Next');
      waitingForTap = step.action === 'tap';
      next.disabled = waitingForTap;
      panel.querySelector('.nimmy-tutorial-hint').textContent = t(waitingForTap ? 'Tap the highlighted processor to continue.' : 'Continue when you are ready.');
      position();
      target?.scrollIntoView?.({ behavior: document.documentElement.classList.contains('reduced-motion') ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
      if (waitingForTap) {
        tapHandler = event => {
          if (event.target?.closest?.('#tap-button')) {
            waitingForTap = false;
            next.disabled = false;
            panel.querySelector('.nimmy-tutorial-hint').textContent = t('Nice. You made your first Tech Points.');
            document.removeEventListener('click', tapHandler, true);
            tapHandler = null;
          }
        };
        document.addEventListener('click', tapHandler, true);
      }
      position();
    });
  };
  const next = () => {
    if (!active || waitingForTap) return;
    if (index >= steps.length - 1) { close(true); return; }
    index += 1;
    render();
  };
  const back = () => {
    if (!active || index <= 0) return;
    index -= 1;
    render();
  };
  const start = ({ fromSetup = false } = {}) => {
    if (active) return;
    previousFocus = document.activeElement;
    index = 0;
    active = true;
    overlay = document.createElement('div');
    overlay.className = 'nimmy-tutorial-layer';
    overlay.innerHTML = '<div class="nimmy-tutorial-arrow" aria-hidden="true">⌄</div><section class="nimmy-tutorial-dialog" id="nimmy-tutorial-dialog" role="dialog" aria-modal="true" aria-labelledby="nimmy-tutorial-title"><div class="nimmy-tutorial-mascot" aria-hidden="true">N</div><div class="nimmy-tutorial-body"><div class="nimmy-tutorial-meta"><span class="nimmy-tutorial-progress"></span><button type="button" data-nimmy-close aria-label="Close tutorial">×</button></div><h2 class="nimmy-tutorial-title" id="nimmy-tutorial-title"></h2><p class="nimmy-tutorial-copy"></p><small class="nimmy-tutorial-hint"></small><div class="nimmy-tutorial-actions"><button type="button" class="text-button" data-nimmy-back>Back</button><button type="button" class="text-button" data-nimmy-skip>Skip</button><button type="button" class="buy-button" data-nimmy-next>Next</button></div></div></section>';
    document.body.append(overlay);
    panel = overlay.querySelector('.nimmy-tutorial-dialog');
    overlay.querySelector('[data-nimmy-close]').addEventListener('click', () => close(false));
    overlay.querySelector('[data-nimmy-skip]').addEventListener('click', () => close(false));
    overlay.querySelector('[data-nimmy-back]').addEventListener('click', back);
    overlay.querySelector('[data-nimmy-next]').addEventListener('click', next);
    resizeHandler = position;
    scrollHandler = position;
    window.addEventListener('resize', resizeHandler);
    window.addEventListener('scroll', scrollHandler, true);
    keyHandler = event => {
      if (event.key === 'Escape' && active) close(false);
      if (event.key === 'Tab' && active) {
        const controls = [...panel.querySelectorAll('button:not(:disabled)')];
        if (!controls.length) return;
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keyHandler);
    document.body.classList.add('nimmy-tutorial-active');
    render();
    panel.querySelector('[data-nimmy-next]').focus();
    window.dispatchEvent(new CustomEvent('nimmy-tutorial-started', { detail: { fromSetup } }));
  };
  const replay = () => start();
  const mount = () => {
    const replayButton = $('#nimmy-tutorial-replay');
    const enabledInput = $('#nimmy-tutorial-enabled');
    if (enabledInput) {
      enabledInput.checked = getNimmyTutorialPreference();
      enabledInput.addEventListener('change', () => setNimmyTutorialPreference(enabledInput.checked));
    }
    replayButton?.addEventListener('click', replay);
    updateStatus();
    $('#tutorials-start-nimmy')?.addEventListener('click', replay);
    updateStatus();
  };
  return { start, replay, close, mount, isActive: () => active };
}
