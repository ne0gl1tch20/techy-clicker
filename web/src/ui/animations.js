// Shrink dense numeric labels only when their own box cannot contain the value.
const counterFitObservers = new WeakMap();
const counterFitFrames = new WeakMap();
export function fitCounterText(node) {
  if (!node || node.isConnected === false || !node.dataset || !node.style ||
      typeof node.clientWidth !== 'number' || typeof node.scrollWidth !== 'number') return;
  if (!node.dataset.counterFitBaseSize) {
    const view = node.ownerDocument?.defaultView;
    const computed = view?.getComputedStyle?.(node) ||
      (typeof getComputedStyle === 'function' ? getComputedStyle(node) : null);
    if (!computed) return;
    const base = Number.parseFloat(computed.fontSize);
    if (!Number.isFinite(base) || base <= 0) return;
    node.dataset.counterFitBaseSize = String(base);
  }
  const fit = () => {
    const base = Number(node.dataset.counterFitBaseSize);
    if (!Number.isFinite(base) || base <= 0) return;
    const currentSize = Number.parseFloat(node.style.fontSize) || base;
    const available = node.clientWidth;
    const neededAtCurrentSize = node.scrollWidth;
    const neededAtBaseSize = neededAtCurrentSize * base / currentSize;
    const fittedSize = available > 0 && neededAtBaseSize > available + 1
      ? Math.round(Math.max(base * 0.72, base * available / neededAtBaseSize) * 100) / 100
      : base;
    if (Math.abs(currentSize - fittedSize) > 0.05) {
      node.style.fontSize = fittedSize + 'px';
    }
  };
  fit();

  // Observe the stable containing box, never the text node whose font size this
  // function changes. ResizeObserver callbacks are coalesced into one frame so
  // layout writes happen after the observer delivery cycle has completed.
  const view = node.ownerDocument?.defaultView;
  const Observer = view?.ResizeObserver || globalThis.ResizeObserver;
  const container = node.parentElement;
  if (typeof Observer === 'function' && container && !counterFitObservers.has(node)) {
    const scheduleFit = () => {
      if (counterFitFrames.has(node)) return;
      const requestFrame = view?.requestAnimationFrame?.bind(view) || globalThis.requestAnimationFrame;
      if (typeof requestFrame !== 'function') {
        fit();
        return;
      }
      const frame = requestFrame(() => {
        counterFitFrames.delete(node);
        if (node.isConnected !== false) fit();
      });
      counterFitFrames.set(node, frame);
    };
    const observer = new Observer(scheduleFit);
    observer.observe(container);
    counterFitObservers.set(node, observer);
  }
}

// Shared UI motion helpers. Reduced-motion preferences are read at call time.
const clickFeedbackDocuments = new WeakSet();
export function createUIAnimations({ $, format, getSettings }) {
  const settings = { get reducedMotion() { return Boolean(getSettings()?.reducedMotion); } };
  // One delegated listener gives every real button-like control the same brief
  // post-press response, including controls rendered later by screen components.
  if (typeof document !== 'undefined' && !clickFeedbackDocuments.has(document)) {
    clickFeedbackDocuments.add(document);
    document.addEventListener('click', event => {
      if (!event.isTrusted) return;
      const target = event.target?.closest?.('button:not(:disabled),[role="button"],[data-clickable],a[href]');
      // Planet buttons own their map-position transform. A generic button
      // animation would replace translate(-50%, -50%) and visibly teleport them.
      if (!target || target.classList.contains('world-map-node') || target.getAttribute('aria-disabled') === 'true' || settings.reducedMotion) return;
      try { if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return; } catch { return; }
      target.classList.remove('ui-click-feedback');
      void target.offsetWidth;
      target.classList.add('ui-click-feedback');
      target.addEventListener('animationend', () => target.classList.remove('ui-click-feedback'), { once: true });
    }, { passive: true });
  }
  let tpCounterAnimating = false;
  let tpCounterAnimationFrame = 0;
  let tpCounterValue = null;
  let tpCounterTarget = null;
  let tpCounterRun = 0;

  // The saved game balance is authoritative. This only animates its presentation.
  function animateTPCount(target) {
    const node = $('#points');
    if (!node) return;
    // Huge balances are formatted directly. Converting them to Number for a
    // visual tween would reintroduce precision loss into the presentation.
    if (typeof target === 'bigint' || typeof target === 'string' && /^\d+$/.test(target)) {
      tpCounterRun++;
      cancelAnimationFrame(tpCounterAnimationFrame);
      tpCounterAnimating = false;
      tpCounterAnimationFrame = 0;
      tpCounterValue = null;
      tpCounterTarget = String(target);
      node.textContent = format(target);
      fitCounterText(node);
      return;
    }
    const end = Number(target);
    if (!Number.isFinite(end)) return;
    const safeEnd = Math.max(0, end);

    // First render establishes the baseline; loading a save should not count up from zero.
    if (tpCounterValue == null) {
      tpCounterValue = safeEnd;
      tpCounterTarget = safeEnd;
      node.textContent = format(safeEnd);
      fitCounterText(node);
      return;
    }

    // Prestige is a hard reset, not a purchase. When the balance is reset
    // to zero, snap the HUD immediately instead of counting all the way down.
    if (safeEnd === 0 && tpCounterValue > 0) {
      tpCounterRun++;
      cancelAnimationFrame(tpCounterAnimationFrame);
      tpCounterAnimating = false;
      tpCounterAnimationFrame = 0;
      tpCounterValue = 0;
      tpCounterTarget = 0;
      node.textContent = format(0);
      fitCounterText(node);
      return;
    }

    // renderLive may run frequently. Do not restart an animation for an unchanged target.
    if (safeEnd === tpCounterTarget) return;
    tpCounterTarget = safeEnd;

    const start = tpCounterValue;
    const run = ++tpCounterRun;
    cancelAnimationFrame(tpCounterAnimationFrame);

    if (settings.reducedMotion || start === safeEnd) {
      tpCounterAnimating = false;
      tpCounterValue = safeEnd;
      node.textContent = format(safeEnd);
      fitCounterText(node);
      return;
    }

    tpCounterAnimating = true;
    const started = performance.now();
    const distance = Math.abs(safeEnd - start);
    const duration = Math.min(900, Math.max(240, 360 + Math.log10(distance + 1) * 65));

    const step = now => {
      if (run !== tpCounterRun) return;
      const progress = Math.min(1, Math.max(0, (now - started) / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      tpCounterValue = start + (safeEnd - start) * eased;
      node.textContent = format(tpCounterValue);
      fitCounterText(node);

      if (progress < 1) {
        tpCounterAnimationFrame = requestAnimationFrame(step);
      } else {
        tpCounterValue = safeEnd;
        tpCounterTarget = safeEnd;
        tpCounterAnimating = false;
        tpCounterAnimationFrame = 0;
        node.textContent = format(safeEnd);
        fitCounterText(node);
      }
    };

    tpCounterAnimationFrame = requestAnimationFrame(step);
  }

  function animateChangedText(node, value) {
    if (!node) return;
    const next = String(value);
    if (node.textContent === next) return;
    node.textContent = next;
    fitCounterText(node);
    if (settings.reducedMotion) return;
    node.classList.remove('text-value-change');
    void node.offsetWidth;
    node.classList.add('text-value-change');
    node.addEventListener('animationend', () => node.classList.remove('text-value-change'), { once: true });
  }
  function animatePurchase(selector) {
    const nodes = [...document.querySelectorAll(selector)];
    const target = nodes.find(node => node.getClientRects().length) || nodes[0];
    if (!target || settings.reducedMotion) return;
    const card = target.matches('.generator-card,.upgrade-card') ? target : target.closest('.generator-card,.upgrade-card') || target;
    card.classList.remove('purchase-success');
    void card.offsetWidth;
    card.classList.add('purchase-success');
    card.addEventListener('animationend', () => card.classList.remove('purchase-success'), { once: true });
  }
  function animateGemsToWallet(amount, sourceRect = null) {
    if (!amount) return;
    const wallet = $('#gem-wallet') || $('#gems')?.closest?.('.resource-gems') || $('.resource-gems');
    const shopBalance = $('#gem-shop-balance');
    const visible = node => {
      if (!node || node.isConnected === false) return false;
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const target = visible(wallet) ? wallet : visible(shopBalance) ? shopBalance : null;
    if (!target) return;
    const end = target.getBoundingClientRect();
    const source = typeof sourceRect?.getBoundingClientRect === 'function'
      ? sourceRect.getBoundingClientRect()
      : sourceRect;
    const hasSource = source &&
      Number.isFinite(source.left) && Number.isFinite(source.top) &&
      Number.isFinite(source.width) && Number.isFinite(source.height) &&
      source.width >= 0 && source.height >= 0;
    const start = hasSource ? source : end;
    const sx = start.left + start.width / 2, sy = start.top + start.height / 2;
    const ex = end.left + end.width / 2, ey = end.top + end.height / 2;
    const walletIcon = target.querySelector?.('.gem-wallet-icon');
    target.classList.remove('gem-wallet-receiving');
    void target.offsetWidth;
    target.classList.add('gem-wallet-receiving');
    let systemReducedMotion = false;
    try { systemReducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches); } catch {}
    const supportsFlight = typeof document.createElement('span').animate === 'function';
    if (settings.reducedMotion || systemReducedMotion || !supportsFlight) {
      target.classList.remove('gem-wallet-receiving');
      return;
    }
    (walletIcon || target).addEventListener?.('animationend', () => {
      target.classList.remove('gem-wallet-receiving');
    }, { once: true });
    const count = Math.min(8, Math.max(3, Math.ceil(Math.log10(Number(amount) + 1) * 2)));
    for (let i = 0; i < count; i++) {
      const gem = document.createElement('span');
      gem.className = 'gem-flight';
      gem.textContent = '◆';
      gem.style.left = sx + 'px';
      gem.style.top = sy + 'px';
      document.body.appendChild(gem);
      const spread = (i - (count - 1) / 2) * 7;
      const dx = ex - sx + spread, dy = ey - sy + spread * .35;
      const animation = gem.animate([
        { transform: 'translate(-50%,-50%) scale(.65) rotate(0deg)', opacity: 0 },
        { transform: 'translate(calc(-50% + ' + (dx * .35) + 'px),calc(-50% + ' + (dy * .35) + 'px)) scale(1.15) rotate(90deg)', opacity: 1, offset: .28 },
        { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(.25) rotate(240deg)', opacity: 0 }
      ], { duration: 620 + i * 35, delay: i * 38, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' });
      animation.finished.catch(() => {}).finally(() => gem.remove());
    }
  }
  let lastTapParticleAt = 0;
  function showTapParticles() {
    const preferences = getSettings() || {};
    if (preferences.reducedMotion || preferences.particles === false) return;
    try {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    } catch { return; }
    const layer = $('#tap-feedback-layer');
    if (!layer) return;
    const now = globalThis.performance?.now?.() ?? Date.now();
    // Limit bursts during rapid auto-tapping. Four tiny CSS particles per burst
    // keep the effect readable without creating a canvas or a per-frame loop.
    if (now - lastTapParticleAt < 90) return;
    lastTapParticleAt = now;
    const offsets = [[-24, -8], [-10, -27], [13, -23], [25, -5]];
    const existing = layer.querySelectorAll('.tap-particle');
    const overflow = Math.max(0, existing.length + offsets.length - 20);
    for (let i = 0; i < overflow; i++) existing[i]?.remove();
    offsets.forEach(([x, y], index) => {
      const particle = document.createElement('i');
      particle.className = 'tap-particle tap-particle-' + index;
      particle.style.setProperty('--particle-x', x + 'px');
      particle.style.setProperty('--particle-y', y + 'px');
      particle.style.setProperty('--particle-delay', (index * 14) + 'ms');
      layer.appendChild(particle);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
    });
  }

  function showTapFeedback(amount) {
    if (!amount) return;
    const layer = $('#tap-feedback-layer');
    if (!layer) return;
    const node = document.createElement('span');
    node.className = 'tap-feedback';
    node.textContent = '+' + format(amount) + ' TP';
    const reducedMotion = settings.reducedMotion || (() => {
      try { return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches); }
      catch { return false; }
    })();
    if (reducedMotion) {
      // Reduced motion keeps reward information visible without movement or fading.
      node.classList.add('tap-feedback-static');
    } else {
      node.style.setProperty('--drift', (Math.random() * 44 - 22).toFixed(0) + 'px');
      node.addEventListener('animationend', () => node.remove(), { once: true });
    }
    layer.appendChild(node);
    // CSS animation is disabled by OS-level reduced motion too, so always provide
    // a cleanup fallback rather than relying only on animationend.
    setTimeout(() => node.remove(), reducedMotion ? 1400 : 1200);
  }
  return { animateTPCount, isTPCounterAnimating: () => tpCounterAnimating, animateChangedText, animatePurchase, animateGemsToWallet, showTapFeedback, showTapParticles };
}
