// Owns screen routing and Android back-stack integration. Game getState() remains in the main controller.
export function createNavigationController({
  $, Capacitor, App, history, location, window, document, requestAnimationFrame,
  getCurrentPage, setCurrentPage, getBackNavigationReady, setBackNavigationReady,
  getMinigameDevLaunch, setMinigameDevLaunch, getSettings, getState, getPixi,
  mountMinigames, renderEventsPage, renderNotificationCenter, renderAchievements,
  renderSaveRank, renderWorlds, renderWishes, renderChangelog, renderTeam,
  renderDeveloperLogs, renderSaveEditor, drawStage, persist, awardSaveRankExp,
  render, animateGemsToWallet, toast
}) {
  let minigamesController = null;
  const setPage = (next, options = {}) => {
    const { fromHistory = false, replaceHistory = false } = options;
  if (next === getCurrentPage() && !replaceHistory) return;
  if (!fromHistory && getBackNavigationReady()) {
    const pageState = { ...(history.getState() || {}), techyClickerPage: next };
    if (replaceHistory) history.replaceState(pageState, '', location.href);
    else history.pushState(pageState, '', location.href);
  }
  setCurrentPage(next);
  if (next === 'minigames') {
    minigamesController?.destroy();
    minigamesController = mountMinigames($('#minigames-root'), {
      reducedMotion: !!getSettings().reducedMotion,
      testMode: Boolean(getMinigameDevLaunch()),
      testLaunch: getMinigameDevLaunch(),
      records: getState().minigameRecords || {},
      onResult: details => {
        if (details.testMode) return;
        getState().minigameRecords = getState().minigameRecords && typeof getState().minigameRecords === 'object' ? getState().minigameRecords : {};
        const record = getState().minigameRecords[details.game] || { bestScore: 0, runs: 0, completedStages: [], medals: {} };
        record.runs = Math.max(0, Number(record.runs) || 0) + 1;
        record.bestScore = Math.max(Number(record.bestScore) || 0, Number(details.score) || 0);
        record.completedStages = Array.isArray(record.completedStages) ? record.completedStages : [];
        record.medals = record.medals && typeof record.medals === 'object' ? record.medals : {};
        if (details.successful && !record.completedStages.includes(details.stage)) record.completedStages.push(details.stage);
        const medalRank = { bronze: 1, silver: 2, gold: 3 };
        if (details.successful && details.medal && medalRank[details.medal] > (medalRank[record.medals[details.stage]]||0)) record.medals[details.stage] = details.medal;
        record.completedStages.sort((a,b)=>a-b);
        getState().minigameRecords[details.game] = record;
        persist();
      },
      onReward: (amount, details) => {
        getState().gems = Math.max(0, Math.floor(Number(getState().gems) || 0)) + amount;
        const rankAward = awardSaveRankExp(getState(), 'minigame', { amount: 3 });
        render(); persist(); animateGemsToWallet(amount);
        toast('+' + amount + ' Gems · ' + details.game);
      }
    });
    setMinigameDevLaunch(null);
  } else if (minigamesController) {
    minigamesController.destroy(); minigamesController = null;
  }
  if (next === 'events') renderEventsPage();
  if (next === 'notifications') renderNotificationCenter();
  if (next === 'achievements') renderAchievements();
  if (next === 'save-rank') renderSaveRank();
  if (next === 'worlds') renderWorlds();
  if (next === 'wishes') renderWishes();
  if (next === 'changelog') renderChangelog();
  if (next === 'team') renderTeam();
  if (next === 'developer' && !$('#developer-menu')?.classList.contains('hidden')) {
    renderDeveloperLogs();
    renderSaveEditor();
  }
  const targetScreen = $('.'+next+'-screen');
  if (!targetScreen) { console.warn('Unknown game screen:', next); return; }
  document.querySelectorAll('.home-screen,.shop-screen,.team-screen,.stats-screen,.achievements-screen,.save-rank-screen,.worlds-screen,.wishes-screen,.more-screen,.getSettings()-screen,.about-screen,.licenses-screen,.developer-screen,.slots-screen,.music-screen,.events-screen,.notifications-screen,.profile-screen,.minigames-screen,.changelog-screen').forEach(node=>node.classList.add('hidden'));
  targetScreen.classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(node=>node.classList.toggle('active',node.dataset.page===(['getSettings()','about','licenses','stats','achievements','save-rank','worlds','wishes','events','profile','slots','music','developer','minigames','changelog','notifications'].includes(next)?'more':next)));
  $('#screen').scrollTo({top:0,behavior:getSettings().reducedMotion?'instant':'smooth'});
  // Recalculate Pixi only after Home is visible. Hidden screens report a 0x0 stage.
  if (next === 'home') requestAnimationFrame(() => {
    drawStage();
    if (getSettings().reducedMotion) getPixi()?.ticker.stop();
    else pixi?.ticker.start();
  });
  };
  const setupAndroidBackNavigation = () => {
    if (!Capacitor.isNativePlatform() || getBackNavigationReady()) return;
  setBackNavigationReady(true);
  history.replaceState({ ...(history.getState() || {}), techyClickerPage: getCurrentPage() }, '', location.href);

  window.addEventListener('popstate', event => {
    const target = event.getState()?.techyClickerPage || 'home';
    if (target !== getCurrentPage()) setPage(target, { fromHistory: true });
  });

  App.addListener('backButton', async () => {
    if (getCurrentPage() !== 'home') {
      if (history.getState()?.techyClickerPage === getCurrentPage() && history.length > 1) {
        history.back();
      } else {
        setPage('home', { fromHistory: true });
        history.replaceState({ ...(history.getState() || {}), techyClickerPage: 'home' }, '', location.href);
      }
      return;
    }

    const shouldExit = window.confirm('Do you want to exit?');
    if (shouldExit) {
      try { await App.exitApp(); }
      catch (error) { console.warn('Could not close the app from the back button.', error); }
    }
  }).catch(error => console.warn('Android back-button listener could not be registered.', error));
  };
  return { setPage, setupAndroidBackNavigation };
}
