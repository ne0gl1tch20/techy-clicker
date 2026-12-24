// Owns the primary tap target's pointer feedback, click action and hold-to-repeat.
export function bindTapInteraction({ $, doTap }) {
  const tapButton = $('#tap-button');
  if (!tapButton) return;

  const FIRST_REPEAT_DELAY_MS = 220;
  const START_REPEAT_INTERVAL_MS = 150;
  const MIN_REPEAT_INTERVAL_MS = 32;
  const ACCELERATION_DURATION_MS = 1400;
  let repeatTimer = null;
  let activePointerId = null;
  let holdStartedAt = 0;

  const stopRepeating = () => {
    clearTimeout(repeatTimer);
    repeatTimer = null;
  };

  const clearHold = () => {
    stopRepeating();
    activePointerId = null;
    holdStartedAt = 0;
    tapButton.classList.remove('is-pressing');
  };

  const scheduleRepeat = delay => {
    repeatTimer = setTimeout(() => {
      if (activePointerId === null) return;
      const heldFor = Date.now() - holdStartedAt;
      const progress = Math.min(1, heldFor / ACCELERATION_DURATION_MS);
      doTap(progress);
      // Ease into rapid tapping instead of jumping straight to maximum speed.
      const easedProgress = progress * progress * (3 - 2 * progress);
      const interval = Math.round(
        START_REPEAT_INTERVAL_MS -
        (START_REPEAT_INTERVAL_MS - MIN_REPEAT_INTERVAL_MS) * easedProgress
      );
      scheduleRepeat(interval);
    }, delay);
  };

  tapButton.addEventListener('pointerdown', event => {
    if (activePointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    activePointerId = event.pointerId;
    holdStartedAt = Date.now();
    tapButton.classList.add('is-pressing');
    try { tapButton.setPointerCapture(event.pointerId); } catch {}

    // The first tap happens on pointer-down, with no hold timer or artificial delay.
    doTap(0);
    scheduleRepeat(FIRST_REPEAT_DELAY_MS);
  });

  tapButton.addEventListener('pointerup', event => {
    if (activePointerId !== event.pointerId) return;
    clearHold();
  });
  for (const eventName of ['pointercancel', 'lostpointercapture']) {
    tapButton.addEventListener(eventName, clearHold);
  }

  // Pointer input was handled on pointer-down; keep keyboard/assistive clicks working.
  tapButton.addEventListener('click', event => {
    if (event.detail > 0) {
      event.preventDefault();
      return;
    }
    doTap();
  });
}
