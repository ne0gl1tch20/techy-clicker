// Owns the incremental tick loop, periodic persistence and app lifecycle timing.
export function startGameLoop({
  state, tick, getSeasonalProductionMultiplier, document, window, $,
  getEventConfig, recordEventPlaytime, renderEventsPage, render, persist, syncContextualNotifications,
  renderLive, drawStage, recordProductionHistory, syncAndroidNotificationDelivery, getPerformanceProfile=()=>({tier:'balanced'})
}) {
  let eventPlaytimeRemainder = 0;
  let lastEventRender = 0;
  let lastFrame = performance.now();
  let lastInteraction = lastFrame;
  let lastLiveRender = 0;
  let gameTimer = 0;
  // Activity changes the UI cadence, but must never postpone the simulation tick.
  // Resetting this timer on every pointer event can starve passive production
  // during rapid tapping and create uneven HUD updates.
  const noteActivity = () => { lastInteraction = performance.now(); };
  for(const event of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(event,noteActivity,{passive:true,capture:true});

  const runTick = () => {
    const now = performance.now();
    const before = (state.achievements || []).length;
    const delta = Math.min((now - lastFrame) / 1000, 1);
    tick(state, delta, getSeasonalProductionMultiplier());
    if (recordProductionHistory) recordProductionHistory(state, delta, getSeasonalProductionMultiplier(), Date.now());
    if (!document.hidden && getEventConfig().enabled) {
      eventPlaytimeRemainder += delta;
      if (eventPlaytimeRemainder >= 1) {
        const seconds = Math.floor(eventPlaytimeRemainder);
        recordEventPlaytime(seconds);
        // Check event reward rules after foreground playtime and progression metrics advance.
        syncContextualNotifications?.();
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
      lastLiveRender=now;
    } else if((now-lastInteraction<12000 && now-lastLiveRender >= (getPerformanceProfile()?.tier==='economy'?900:getPerformanceProfile()?.tier==='balanced'?500:250)) || now-lastLiveRender>=1000) {
      renderLive();
      lastLiveRender=now;
    }
    gameTimer=window.setTimeout(runTick,now-lastInteraction<12000?250:1000);
  };
  gameTimer=window.setTimeout(runTick,250);

  setInterval(persist, 10000);
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('app-backgrounded', document.hidden);
    if (document.hidden) { persist(); void syncAndroidNotificationDelivery?.(); }
    else { lastFrame = performance.now(); syncContextualNotifications?.(); void syncAndroidNotificationDelivery?.(); }
  });
  window.addEventListener('pageshow', () => { lastFrame = performance.now(); syncContextualNotifications?.(); void syncAndroidNotificationDelivery?.(); });
  window.addEventListener('resize', drawStage);
  window.addEventListener('pagehide', persist);
}
