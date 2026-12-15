// Owns the primary tap target's pointer feedback, click action and hold-to-repeat.
export function bindTapInteraction({ $, doTap }) {
  const tapButton = $('#tap-button');
  if (!tapButton) return;

  const HOLD_DELAY_MS = 280;
  const REPEAT_INTERVAL_MS = 90;
  let holdDelay = null;
  let repeatTimer = null;
  let repeatedDuringHold = false;
  let activePointerId = null;

  const clearHold = () => {
    clearTimeout(holdDelay);
    clearInterval(repeatTimer);
    holdDelay = null;
    repeatTimer = null;
    activePointerId = null;
    tapButton.classList.remove('is-pressing');
  };

  tapButton.addEventListener('pointerdown', event => {
    if (activePointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    activePointerId = event.pointerId;
    repeatedDuringHold = false;
    tapButton.classList.add('is-pressing');
    try { tapButton.setPointerCapture(event.pointerId); } catch {}

    holdDelay = setTimeout(() => {
      repeatedDuringHold = true;
      doTap();
      repeatTimer = setInterval(doTap, REPEAT_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  });

  tapButton.addEventListener('pointerup', event => {
    if (activePointerId !== event.pointerId) return;
    clearHold();
  });
  for (const eventName of ['pointercancel', 'lostpointercapture']) {
    tapButton.addEventListener(eventName, clearHold);
  }

  // A normal click remains a single tap. A held pointer has already generated
  // its repeated taps, so suppress the synthetic click fired on release.
  tapButton.addEventListener('click', event => {
    if (repeatedDuringHold) {
      repeatedDuringHold = false;
      event.preventDefault();
      return;
    }
    doTap();
  });
}
