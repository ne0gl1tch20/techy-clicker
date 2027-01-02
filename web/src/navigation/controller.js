import { canGrantGems, grantGems } from '../core/currency.js';
import { syncWishNavigation } from '../ui/game-renderer.js';
import { getAutomaticSeason } from '../core/events.js';
// Owns screen routing and Android back-stack integration. Game state remains in the main controller.
export function createNavigationController({
  $, Capacitor, App, history, location, window, document, requestAnimationFrame,
  getCurrentPage, setCurrentPage, getBackNavigationReady, setBackNavigationReady,
  getMinigameDevLaunch, setMinigameDevLaunch, getSettings, getState, getPixi, getAmbientWorld,
  mountMinigames, renderEventsPage, renderNotificationCenter, renderAchievements, renderObjectives, renderGeneratorEncyclopedia, renderEventArchive,
  renderSaveRank, renderWorlds, renderWishes, renderChangelog, renderLicenses, renderTeam, renderPets, renderMoreMenu,
  renderDeveloperLogs, renderSaveEditor, renderWeather, drawStage, persist, awardSaveRankExp,
  renderProductionBreakdown, render, animateGemsToWallet, toast, translate = value => value
}) {
  let minigamesController = null;
  // Native Android back navigation uses an in-memory page stack. WebView history
  // can contain the bootstrap/launcher URL, so it must not be used for app pages.
  const nativePageStack = [getCurrentPage()];
  const isNative = Boolean(Capacitor.isNativePlatform());

  const setPage = (next, options = {}) => {
    const { fromHistory = false, replaceHistory = false } = options;
    syncWishNavigation(getState(), document);
    if (next === getCurrentPage() && !replaceHistory) return;
    const saveRank = Math.max(1, Number(getState()?.saveRank?.rank) || 1);
    const saveRankFeature = { wishes: 'Wish', team: 'Teams', events: 'Events', worlds: 'Worlds', pets: 'Pets' }[next];
    if (saveRankFeature && saveRank < 5) {
      const feature = saveRankFeature;
      toast(next === 'pets' ? translate('Unlocks at Save Rank 5.') : feature + ' unlocks at Save Rank 5. Your current rank is ' + saveRank + '.');
      return;
    }
    const targetScreen = $('.' + next + '-screen');
    if (!targetScreen) {
      console.warn('Unknown game screen:', next);
      return;
    }

    if (!fromHistory) {
      if (isNative) {
        if (next === 'home') nativePageStack.splice(0, nativePageStack.length, 'home');
        else if (nativePageStack[nativePageStack.length - 1] !== next) nativePageStack.push(next);
      } else {
        const pageState = { ...(history.state || {}), techyClickerPage: next };
        if (replaceHistory) history.replaceState(pageState, '', location.href);
        else history.pushState(pageState, '', location.href);
      }
    }

    setCurrentPage(next);
    if (next === 'minigames') {
      minigamesController?.destroy();
      minigamesController = mountMinigames($('#minigames-root'), {
        reducedMotion: !!getSettings().reducedMotion,
        testMode: Boolean(getMinigameDevLaunch()),
        testLaunch: getMinigameDevLaunch(),
        records: getState().minigameRecords || {},
        ambientWorld: getAmbientWorld?.(),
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
          if (details.successful && details.medal && medalRank[details.medal] > (medalRank[record.medals[details.stage]] || 0)) record.medals[details.stage] = details.medal;
          record.completedStages.sort((a,b)=>a-b);
          getState().minigameRecords[details.game] = record;
          persist();
        },
        onReward: (amount, details) => {
          if (!canGrantGems(getState(), amount)) { toast('Gem wallet is full. This run could not deliver its Gem reward.'); return; }
          const gemGrant = grantGems(getState(), amount);
          if (!gemGrant.ok) return;
          awardSaveRankExp(getState(), 'minigame', { amount: 3 });
          render(); persist(); animateGemsToWallet(gemGrant.amount);
          toast('+' + gemGrant.amount + ' Gems · ' + details.game);
        }
      });
      setMinigameDevLaunch(null);
    } else if (minigamesController) {
      minigamesController.destroy();
      minigamesController = null;
    }

    if (next === 'weather') renderWeather?.();
    if (next === 'events') renderEventsPage();
    if (next === 'event-archive') renderEventArchive();

    if (next === 'notifications') renderNotificationCenter();
    if (next === 'production') renderProductionBreakdown?.();
    if (next === 'achievements') renderAchievements();
    if (next === 'objectives') renderObjectives();
    if (next === 'generator-encyclopedia') renderGeneratorEncyclopedia();
    if (next === 'save-rank') renderSaveRank();
    if (next === 'worlds') renderWorlds();
    if (next === 'wishes') renderWishes();
    if (next === 'changelog') renderChangelog();
    if (next === 'licenses') renderLicenses();
    if (next === 'team') renderTeam();
    if (next === 'pets') renderPets();
    if (next === 'more') renderMoreMenu?.();
    if (next === 'developer' && !$('#developer-menu')?.classList.contains('hidden')) {
      renderDeveloperLogs();
      renderSaveEditor();
    }
    document.querySelectorAll('.home-screen,.shop-screen,.currency-store-screen,.production-screen,.team-screen,.stats-screen,.achievements-screen,.objectives-screen,.generator-encyclopedia-screen,.save-rank-screen,.worlds-screen,.wishes-screen,.pets-screen,.weather-screen,.more-screen,.settings-screen,.about-screen,.licenses-screen,.developer-screen,.slots-screen,.music-screen,.events-screen,.event-archive-screen,.notifications-screen,.profile-screen,.minigames-screen,.changelog-screen,.privacy-policy-screen,.tutorials-screen').forEach(node => node.classList.add('hidden'));
    targetScreen.classList.remove('hidden');
    document.querySelector('.event-archive-launcher')?.classList.toggle('hidden', next !== 'events');
    document.querySelector('.wish-history-launcher')?.classList.toggle('hidden', next !== 'wishes');
    document.querySelector('.event-calendar-launcher')?.classList.toggle('hidden', next !== 'events');
    const localNow = new Date();
    const isNewYearCelebration = (localNow.getMonth() === 11 && localNow.getDate() >= 26)
      || (localNow.getMonth() === 0 && localNow.getDate() <= 5);
    document.querySelector('.newyear-countdown-launcher')?.classList.toggle('hidden', next !== 'events' || !isNewYearCelebration);
    if (next !== 'events') {
      document.querySelector('.event-calendar-popover')?.classList.add('hidden');
      document.querySelector('.event-calendar-launcher')?.setAttribute('aria-expanded', 'false');
    }
    document.querySelector('.wish-actions-premium')?.classList.toggle('hidden', next !== 'wishes');
    if (next === 'achievements') requestAnimationFrame(() => {
      const target = document.querySelector('.achievement-row.claimable');
      if (target) target.scrollIntoView({ behavior: getSettings().reducedMotion ? 'instant' : 'smooth', block: 'center' });
    });
    if (next === 'events') requestAnimationFrame(() => {
      const target = document.querySelector('.beta-task.event-guided-target');
      if (target) target.scrollIntoView({ behavior: getSettings().reducedMotion ? 'instant' : 'smooth', block: 'center' });
    });
    const activeNavPage = next === 'currency-store' ? 'shop' : (['settings','about','licenses','stats','production','achievements','objectives','generator-encyclopedia','save-rank','worlds','events','pets','profile','slots','music','developer','minigames','changelog','notifications','privacy-policy','tutorials','weather'].includes(next) ? 'more' : next);
    document.querySelectorAll('.nav-item').forEach(node => node.classList.toggle('active', node.dataset.page === activeNavPage));
    $('#screen').scrollTo({ top: 0, behavior: getSettings().reducedMotion ? 'instant' : 'smooth' });
    if (next === 'home') requestAnimationFrame(() => {
      drawStage();
      if (getSettings().reducedMotion) getPixi()?.ticker.stop();
      else getPixi()?.ticker.start();
    });
  };

  // Settings categories are nested inside Settings, not separate app pages.
  // Handle Back locally before the app page stack returns to More.
  const returnFromSettingsCategory = () => {
    if (getCurrentPage() !== 'settings') return false;
    const detail = document.querySelector('.settings-screen .settings-category-detail');
    if (!detail || detail.classList.contains('hidden')) return false;
    const backButton = detail.querySelector('.settings-category-heading button');
    if (backButton) backButton.click();
    else detail.classList.add('hidden');
    return true;
  };

  if (!isNative) {
    window.addEventListener('popstate', event => {
      if (returnFromSettingsCategory()) {
        history.pushState({ ...(history.state || {}), techyClickerPage: 'settings' }, '', location.href);
        return;
      }
      const target = event.state?.techyClickerPage || 'home';
      if (target !== getCurrentPage()) setPage(target, { fromHistory: true });
    });
  }

  const setupAndroidBackNavigation = async () => {
    if (!isNative || getBackNavigationReady()) return;
    try {
      await App.addListener('backButton', async () => {
        if (returnFromSettingsCategory()) return;
        if (nativePageStack.length > 1) {
          nativePageStack.pop();
          const previous = nativePageStack[nativePageStack.length - 1] || 'home';
          setPage(previous, { fromHistory: true, replaceHistory: true });
          return;
        }
        const shouldExit = window.confirm('Do you want to exit?');
        if (shouldExit) {
          try { await App.exitApp(); }
          catch (error) { console.warn('Could not close the app from the back button.', error); }
        }
      });
      setBackNavigationReady(true);
    } catch (error) {
      console.warn('Android back-button listener could not be registered.', error);
    }
  };
  return { setPage, setupAndroidBackNavigation };
}
