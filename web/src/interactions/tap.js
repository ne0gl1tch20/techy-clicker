// Owns the primary tap target's pointer feedback and click action.
export function bindTapInteraction({ $, doTap }) {
  const tapButton = $('#tap-button');
  if (!tapButton) return;
  tapButton.addEventListener('pointerdown', () => tapButton.classList.add('is-pressing'), { passive: true });
  for (const eventName of ['pointerup', 'pointercancel', 'pointerleave']) {
    tapButton.addEventListener(eventName, () => tapButton.classList.remove('is-pressing'), { passive: true });
  }
  tapButton.addEventListener('click', doTap);
}
