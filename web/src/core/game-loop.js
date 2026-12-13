// Owns the incremental tick loop, periodic persistence and app lifecycle timing.
export function startGameLoop({
  state, tick, getSeasonalProductionMultiplier, document, window, $,
  getEventConfig, recordEventPlaytime, renderEventsPage, render, persist,
  renderLive, drawStage
}) {
  let eventPlaytimeRemainder = 0;
  let lastEventRender = 0;
  let lastFrame = performance.now();

  setInterval(() => {
    const now = performance.now();
    const before = (state.achievements || []).length;
    const delta = Math.min((now - lastFrame) / 1000, 1);
    tick(state, delta * getSeasonalProductionMultiplier());
    if (!document.hidden && getEventConfig().enabled) {
      eventPlaytimeRemainder += delta;
      if (eventPlaytimeRemainder >= 1) {
        const seconds = Math.floor(eventPlaytimeRemainder);
        recordEventPlaytime(seconds);
        eventPlaytimeRemainder -= seconds;
      }
    }
    lastFrame = now;
    if (!$('.events-screen')?.classList.contains('hidden') && Date.now() - lastEventRender >= 1000) {
      renderEventsPage();
      lastEventRender = Date.now();
    }
    if ((state.achievements || []).length !== before) {
      render();
      persist();
    } else {
      renderLive();
    }
  }, 250);

  setInterval(persist, 10000);
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('app-backgrounded', document.hidden);
    if (document.hidden) persist();
    else lastFrame = performance.now();
  });
  window.addEventListener('pageshow', () => { lastFrame = performance.now(); });
  window.addEventListener('resize', drawStage);
  window.addEventListener('pagehide', persist);
}
