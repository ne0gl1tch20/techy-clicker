import { WORLDS } from '../core/worlds.js';
import { canGrantGems, grantGems } from '../core/currency.js';
import { addCurrencyValue, compareCurrency } from '../core/bigint-currency.js';
// Delegated gameplay actions. State and game services are injected by the main controller.
export function bindGameplayInteractions({
  document, window, $, getState, getMailFilter, setMailFilter, getActiveWishReveal,
  claimNotificationRewards, claimAllNotificationRewards, awardSaveRankExp, render, renderLive, teleportToWorld,
  renderNotificationCenter, renderAttentionIndicators, persist, schedulePersist, animateGemsToWallet,
  toast, getNotifications, markNotificationRead, syncAndroidNotificationDelivery,
  revealNextWish, showWishSummary, closeWishReveal, dismissNotification,
  snoozeNotification, setPage, claimStarterCharacter, setActiveCharacter,
  recalculateRate, t, WISH_TEN_COST, WISH_COST, format, performWishes,
  evaluateAchievements, renderWishes, startWishReveal, upgradeCharacter,
  claimAchievementReward, achievements, claimBetaReward, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem, addNotification, renderEventsPage,
  teamRenderer, renderTeam, getTeamPresets, saveTeamPreset, applyTeamPreset, renameTeamPreset, deleteTeamPreset,
  restEmployee, hireEmployee, upgradeEmployee,
  animatePurchase, expandTeam, buyGemShopItem, buyGenerator, buyGeneratorUpgrade, buyCoreUpgrade,
  buyTapUpgrade, getPrestigeSaveRankExp, getPrestigeRequirement, prestige, recordObjectiveProgress, claimObjective, claimObjectiveLevel, claimObjectivePaidLevel, claimAllObjectives, buyObjectivePass, claimWishCardGoal,
  openCurrencyStore, renderCurrencyStore, isDebugBuild, playPurchaseTone
}) {
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const walletButton = event.target.closest?.('[data-open-currency-store]');
    if (!walletButton) return;
    event.preventDefault();
    openCurrencyStore?.(walletButton.dataset.openCurrencyStore === 'gems' ? 'gems' : 'points');
  });
  let upgradeHoldTimer = null;
  let upgradeHoldStartedAt = 0;
  let suppressedUpgradeClick = null;
  let upgradeHoldAction = null;
  let previousUserSelect = null;
  const holdCaptureTarget = document.documentElement;
  const setSelectionLock = locked => {
    const body = document.body;
    if (locked) {
      if (previousUserSelect !== null) return;
      previousUserSelect = {
        root: holdCaptureTarget.style.userSelect,
        rootWebkit: holdCaptureTarget.style.webkitUserSelect,
        body: body ? body.style.userSelect : '',
        bodyWebkit: body ? body.style.webkitUserSelect : ''
      };
      holdCaptureTarget.style.userSelect = 'none';
      holdCaptureTarget.style.webkitUserSelect = 'none';
      if (body) {
        body.style.userSelect = 'none';
        body.style.webkitUserSelect = 'none';
      }
      return;
    }
    if (previousUserSelect === null) return;
    holdCaptureTarget.style.userSelect = previousUserSelect.root;
    holdCaptureTarget.style.webkitUserSelect = previousUserSelect.rootWebkit;
    if (body) {
      body.style.userSelect = previousUserSelect.body;
      body.style.webkitUserSelect = previousUserSelect.bodyWebkit;
    }
    previousUserSelect = null;
  };
  const stopUpgradeHold = () => {
    if (upgradeHoldTimer !== null) window.clearTimeout(upgradeHoldTimer);
    upgradeHoldTimer = null;
    upgradeHoldAction = null;
    setSelectionLock(false);
  };
  const purchaseUpgradeAction = action => {
    let purchased = false;
    let selector = '';
    if (action.type === 'generator') {
      purchased = buyGeneratorUpgrade(getState(), action.id);
      selector = '[data-generator-upgrade="' + action.id + '"]';
    } else if (action.type === 'generator-buy') {
      const state = getState();
      const beforeCount = Number(state.generatorCounts?.[action.id]) || 0;
      purchased = buyGenerator(state, action.id, action.quantity || 1);
      if (purchased) {
        const afterCount = Number(state.generatorCounts?.[action.id]) || 0;
        const boughtCount = Math.max(0, afterCount - beforeCount);
        if (boughtCount) recordObjectiveProgress(state, 'generators', boughtCount);
      }
      selector = '[data-buy="' + action.id + '"]';
    } else if (action.type === 'gem') {
      purchased = buyGemShopItem(getState(), action.id);
      selector = '[data-gem-buy="' + action.id + '"]';
    } else if (action.type === 'core') {
      purchased = buyCoreUpgrade(getState(), action.id);
      selector = '[data-core="' + action.id + '"]';
    } else if (action.type === 'tap') {
      purchased = buyTapUpgrade(getState());
      selector = '#tap-upgrade';
    }
    if (!purchased) return false;
    window.dispatchEvent(new CustomEvent(action.type === 'generator-buy' ? 'generator-purchased' : 'upgrade-purchased', { detail: { type: action.type, id: action.id } }));
    if (action.type === 'generator-buy' || action.type === 'generator' || action.type === 'tap') {
      const progress = Math.min(1, Math.max(0, (window.performance.now() - upgradeHoldStartedAt) / 1400));
      playPurchaseTone?.(action.type === 'generator-buy' ? 'generator-buy' : 'upgrade-buy', progress);
    }
    // Generator purchases only need the live HUD and mounted shop cards refreshed.
    // Avoid a full screen render on every repeat tick so holding BUY stays snappy.
    if (action.type === 'generator' || action.type === 'generator-buy') renderLive?.(true);
    else render();
    schedulePersist(300);
    if (action.animate) animatePurchase(selector);
    action.animate = false;
    return true;
  };
  // Match the primary tap button's hold curve: a short grace period, then
  // smooth acceleration to the same capped repeat rate for every purchase,
  // including the Double tap strength card.
  const FIRST_UPGRADE_REPEAT_DELAY_MS = 220;
  const START_UPGRADE_REPEAT_INTERVAL_MS = 150;
  const MIN_UPGRADE_REPEAT_INTERVAL_MS = 32;
  const UPGRADE_ACCELERATION_DURATION_MS = 1400;
  const scheduleUpgradeRepeat = (delay = START_UPGRADE_REPEAT_INTERVAL_MS) => {
    if (!upgradeHoldAction) return;
    upgradeHoldTimer = window.setTimeout(() => {
      upgradeHoldTimer = null;
      if (!upgradeHoldAction || !purchaseUpgradeAction(upgradeHoldAction)) {
        stopUpgradeHold();
        return;
      }
      const elapsed = Math.max(0, window.performance.now() - upgradeHoldStartedAt);
      const progress = Math.min(1, elapsed / UPGRADE_ACCELERATION_DURATION_MS);
      const easedProgress = progress * progress * (3 - 2 * progress);
      const interval = Math.round(
        START_UPGRADE_REPEAT_INTERVAL_MS -
        (START_UPGRADE_REPEAT_INTERVAL_MS - MIN_UPGRADE_REPEAT_INTERVAL_MS) * easedProgress
      );
      scheduleUpgradeRepeat(interval);
    }, delay);
  };
  document.addEventListener('pointerdown', event => {
    const button = event.target.closest?.('[data-buy], [data-generator-upgrade], [data-gem-buy], [data-core], #buy-tap');
    if (!button || button.disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    let action;
    if (button.hasAttribute('data-buy')) action = { type: 'generator-buy', id: Number(button.dataset.buy), quantity: button.dataset.buyQuantity || 1, animate: true };
    else if (button.hasAttribute('data-generator-upgrade')) action = { type: 'generator', id: Number(button.dataset.generatorUpgrade), animate: true };
    else if (button.hasAttribute('data-gem-buy')) action = { type: 'gem', id: button.dataset.gemBuy, animate: true };
    else if (button.hasAttribute('data-core')) action = { type: 'core', id: button.dataset.core, animate: true };
    else action = { type: 'tap', animate: true };

    event.preventDefault();
    stopUpgradeHold();
    upgradeHoldAction = action;
    upgradeHoldStartedAt = window.performance.now();
    suppressedUpgradeClick = { type: action.type, id: action.id, until: Date.now() + 60000 };
    setSelectionLock(true);
    try { holdCaptureTarget.setPointerCapture(event.pointerId); } catch {}
    if (!purchaseUpgradeAction(action)) {
      stopUpgradeHold();
      return;
    }
    scheduleUpgradeRepeat(FIRST_UPGRADE_REPEAT_DELAY_MS);
  }, { capture: true, passive: false });

  document.addEventListener('pointerup', stopUpgradeHold, true);
  document.addEventListener('pointercancel', stopUpgradeHold, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopUpgradeHold();
  });

  document.addEventListener('click', event => {
    const clickedUpgrade = event.target.closest?.('[data-buy], [data-generator-upgrade], [data-gem-buy], [data-core], #buy-tap');
    if (clickedUpgrade && suppressedUpgradeClick && Date.now() < suppressedUpgradeClick.until) {
      const matches = clickedUpgrade.hasAttribute('data-buy')
        ? suppressedUpgradeClick.type === 'generator-buy' && Number(clickedUpgrade.dataset.buy) === suppressedUpgradeClick.id
        : clickedUpgrade.hasAttribute('data-generator-upgrade')
          ? suppressedUpgradeClick.type === 'generator' && Number(clickedUpgrade.dataset.generatorUpgrade) === suppressedUpgradeClick.id
          : clickedUpgrade.hasAttribute('data-gem-buy')
            ? suppressedUpgradeClick.type === 'gem' && clickedUpgrade.dataset.gemBuy === suppressedUpgradeClick.id
            : clickedUpgrade.hasAttribute('data-core')
              ? suppressedUpgradeClick.type === 'core' && clickedUpgrade.dataset.core === suppressedUpgradeClick.id
              : suppressedUpgradeClick.type === 'tap';
      if (matches) { suppressedUpgradeClick = null; return; }
    }
    const activeCurrency = (WORLDS.find(world => world.id === getState().worldState?.activeWorldId) || WORLDS[0]).currency;
    const walletButton = event.target.closest('[data-open-currency-store]');
    if (walletButton) {
      openCurrencyStore?.(walletButton.dataset.openCurrencyStore === 'gems' ? 'gems' : 'points');
      return;
    }
    const mockPurchase = event.target.closest('[data-mock-purchase]');
    if (mockPurchase) {
      if (!isDebugBuild?.()) { toast(t('Simulated purchases are only available in debug builds.')); return; }
      const [kind] = String(mockPurchase.dataset.mockPurchase || '').split(':');
      const amount = String(mockPurchase.dataset.amount || '');
      const price = mockPurchase.dataset.price || '';
      if (!['points', 'gems'].includes(kind) || !/^\\d+$/.test(amount) || BigInt(amount) <= 0n) return;
      const currency = kind === 'gems' ? 'Gems' : activeCurrency;
      if (!window.confirm(t('Purchase {amount} {currency} for {price}? No real payment will be made.', {
        amount: format(amount), currency, price
      }))) return;
      if (kind === 'gems') {
        const result = grantGems(getState(), amount);
        if (!result.ok) { toast(t('The simulated purchase could not be completed.')); return; }
      } else {
        getState().points = addCurrencyValue(getState().points, amount);
        getState().lifetimePoints = addCurrencyValue(getState().lifetimePoints, amount);
      }
      render();
      renderCurrencyStore?.(kind);
      void persist();
      toast(t('Purchase complete · +{amount} {currency}', { amount: format(amount), currency }));
      return;
    }
    const cardGoalClaim=event.target.closest('[data-wish-card-goal-claim]');
    if(cardGoalClaim){claimWishCardGoal(cardGoalClaim.dataset.wishCardGoalClaim,cardGoalClaim.getBoundingClientRect());return;}
    const objectiveClaimAll = event.target.closest('[data-objective-claim-all]');
    if (objectiveClaimAll) { claimAllObjectives(objectiveClaimAll.getBoundingClientRect()); return; }
    const objectiveClaim = event.target.closest('[data-objective-claim]');
    if (objectiveClaim) { const [period, taskId] = objectiveClaim.dataset.objectiveClaim.split(':'); const result = claimObjective(period, taskId, objectiveClaim.getBoundingClientRect()); if (result?.ok) window.dispatchEvent(new CustomEvent('objective-claimed', { detail: { period, taskId } })); return; }
    const objectiveLevelClaim = event.target.closest('[data-objective-level-claim]');
    if (objectiveLevelClaim) { const level = Number(objectiveLevelClaim.dataset.objectiveLevelClaim); const result = claimObjectiveLevel(level, objectiveLevelClaim.getBoundingClientRect()); if (result?.ok) window.dispatchEvent(new CustomEvent('objective-claimed', { detail: { level } })); return; }
    const objectivePaidLevelClaim = event.target.closest('[data-objective-paid-level-claim]');
    if (objectivePaidLevelClaim) { const level = Number(objectivePaidLevelClaim.dataset.objectivePaidLevelClaim); const result = claimObjectivePaidLevel(level, objectivePaidLevelClaim.getBoundingClientRect()); if (result?.ok) window.dispatchEvent(new CustomEvent('objective-claimed', { detail: { level, paid: true } })); return; }
    if (event.target.closest('[data-objective-pass-buy]')) { buyObjectivePass(); return; }
    const worldTeleport = event.target.closest('[data-world-teleport]');
    if (worldTeleport) {
      void teleportToWorld(worldTeleport.dataset.worldTeleport);
      return;
    }
    const mailClaim = event.target.closest('[data-mail-claim]');
    if (mailClaim) {
      const pending = getNotifications(getState()).find(item => item.id === mailClaim.dataset.mailClaim && !item.dismissedAt && !item.claimedAt && item.rewards);
      if (pending?.rewards?.gems > 0 && !canGrantGems(getState(), pending.rewards.gems)) { toast('Gem wallet is full. Spend some Gems before claiming this reward.'); return; }
      const sourceRect = mailClaim.getBoundingClientRect();
      const result = claimNotificationRewards(getState(), mailClaim.dataset.mailClaim);
      if (result.ok) {
        if (result.rewards.gems) grantGems(getState(), result.rewards.gems);
        if (result.rewards.saveRankExp) awardSaveRankExp(getState(), 'mailReward', { amount: result.rewards.saveRankExp, bypassDailyCap: true });
        render(); renderNotificationCenter(); renderAttentionIndicators(); persist();
        if (result.rewards.gems) animateGemsToWallet(result.rewards.gems, sourceRect);
        toast('Mail rewards claimed');
      }
      return;
    }
    const mailClaimAll = event.target.closest('#mail-claim-all');
    if (mailClaimAll) {
      const sourceRect = mailClaimAll.getBoundingClientRect();
      const pendingGems = getNotifications(getState()).filter(item => !item.dismissedAt && !item.claimedAt && item.rewards).reduce((sum, item) => addCurrencyValue(sum, item.rewards.gems), 0);
      if (pendingGems > 0 && !canGrantGems(getState(), pendingGems)) { toast('Gem wallet is full. Spend some Gems before claiming these rewards.'); return; }
      const result = claimAllNotificationRewards(getState());
      if (result.count) {
        if (result.rewards.gems) grantGems(getState(), result.rewards.gems);
        if (result.rewards.saveRankExp) awardSaveRankExp(getState(), 'mailReward', { amount: result.rewards.saveRankExp, bypassDailyCap: true });
        render(); renderNotificationCenter(); renderAttentionIndicators(); persist();
        if (result.rewards.gems) animateGemsToWallet(result.rewards.gems, sourceRect);
        toast('Claimed rewards from ' + result.count + ' letters');
      }
      return;
    }
    const mailFilter = event.target.closest('[data-mail-filter]');
    if (mailFilter) {
      setMailFilter(mailFilter.dataset.mailFilter);
      document.querySelectorAll('[data-mail-filter]').forEach(button => button.classList.toggle('is-active', button === mailFilter));
      renderNotificationCenter();
      return;
    }
    if (event.target.closest('#mail-mark-all-read')) {
      getNotifications(getState()).filter(item => !item.readAt).forEach(item => markNotificationRead(getState(), item.id));
      renderNotificationCenter(); renderAttentionIndicators(); persist(); void syncAndroidNotificationDelivery();
      toast('All letters marked as read'); return;
    }
    const wishNext = event.target.closest('[data-wish-reveal-next]');
    const wishCard = event.target.closest('.wish-reveal-card');
    if (wishNext || wishCard) {
      const reveal = typeof getActiveWishReveal === 'function' ? getActiveWishReveal() : null;
      if (reveal && Array.isArray(reveal.results) && Number.isInteger(reveal.index)) {
        reveal.index = Math.min(reveal.index + 1, reveal.results.length);
        revealNextWish();
      }
      return;
    }
    if (event.target.closest('[data-wish-reveal-skip]')) { showWishSummary(); return; }
    if (event.target.closest('[data-wish-reveal-close]')) { closeWishReveal(); renderWishes(); return; }
    const notificationOpen = event.target.closest('[data-notification-open]');
    if (notificationOpen) {
      const item = getNotifications(getState()).find(entry => entry.id === notificationOpen.dataset.notificationOpen);
      if (item) { markNotificationRead(getState(), item.id); persist(); void syncAndroidNotificationDelivery(); const page = ['home','shop','team','more','events','minigames','achievements'].includes(item.action?.page) ? item.action.page : 'more'; setPage(page); renderAttentionIndicators(); }
      return;
    }
    const notificationRead = event.target.closest('[data-notification-read]');
    if (notificationRead) { markNotificationRead(getState(), notificationRead.dataset.notificationRead); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const notificationDismiss = event.target.closest('[data-notification-dismiss]');
    if (notificationDismiss) { dismissNotification(getState(), notificationDismiss.dataset.notificationDismiss); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const notificationSnooze = event.target.closest('[data-notification-snooze]');
    if (notificationSnooze) { snoozeNotification(getState(), notificationSnooze.dataset.notificationSnooze, 60 * 60 * 1000); persist(); void syncAndroidNotificationDelivery(); renderNotificationCenter(); renderAttentionIndicators(); return; }
    const eventsButton = event.target.closest('#open-events');
    if (eventsButton) { event.preventDefault(); setPage('events'); return; }
    const starterChoice=event.target.closest('[data-starter-character]');
    if(starterChoice){
      const result=claimStarterCharacter(getState(),starterChoice.dataset.starterCharacter);
      if(result.ok){setActiveCharacter(getState(),result.character.id);recalculateRate(getState());render();persist();toast(t('All three starter characters added to your collection'));}else toast(t('Starter pack has already been claimed.'));
      return;
    }
    const wishButton=event.target.closest('[data-wish-count]');
    if(wishButton){
      const count=Number(wishButton.dataset.wishCount),cost=count===10?WISH_TEN_COST:WISH_COST;
      if(!window.confirm(t('Spend {cost} Gems on {count} Wish(es)?',{cost:format(cost),count})))return;
      const result=performWishes(getState(),count);
      if(result.ok){
        window.dispatchEvent(new CustomEvent('wish-completed', { detail: { count, results: result.results?.length || count } }));
        evaluateAchievements(getState());
        // Open the cinematic immediately after the wish result is secured.
        // Keep the underlying UI refresh and save work from delaying its first frame.
        startWishReveal(result.combinedResults || result.results,count);
        render();persist();renderWishes();
      }else toast(t('Not enough Gems for this Wish.'));
      return;
    }
    const activeCharacter=event.target.closest('[data-active-character]');
    if(activeCharacter){if(setActiveCharacter(getState(),activeCharacter.dataset.activeCharacter)){recalculateRate(getState());render();persist();renderWishes();toast(t('Active character updated'));}return;}
    const characterUpgrade=event.target.closest('[data-upgrade-character]');
    if(characterUpgrade){const result=upgradeCharacter(getState(),characterUpgrade.dataset.upgradeCharacter);if(result.ok){recalculateRate(getState());render();persist();renderWishes();toast(t('Character upgraded'));}else toast(t('Not enough fragments'));return;}
    const achievementClaimAll = event.target.closest('#achievement-claim-all');
    if (achievementClaimAll) {
      const sourceRect = achievementClaimAll.getBoundingClientRect();
      const state = getState();
      const pending = achievements.filter(item => state.achievementStates?.[item.id]?.status === 'claimable');
      if (!pending.length) return;
      const totalGems = pending.reduce((sum, item) => addCurrencyValue(sum, item.gems), 0);
      if (!canGrantGems(state, totalGems)) { toast('Gem wallet is full. Spend some Gems before claiming these rewards.'); return; }
      let claimed = 0, gems = 0, saveRankExp = 0, rankUps = [];
      for (const item of pending) {
        const result = claimAchievementReward(state, item.id);
        if (!result.ok) continue;
        claimed++;
        gems = addCurrencyValue(gems, result.rewards.gems);
        saveRankExp += result.rewards.saveRankExp;
        rankUps.push(...(result.rankUps || []));
      }
      if (claimed) {
        render(); persist(); animateGemsToWallet(gems, sourceRect);
        toast('Claimed ' + claimed + ' achievements · +' + format(gems) + ' Gems · +' + format(saveRankExp) + ' SR EXP' + (rankUps.length ? ' · SR ' + getState().saveRank.rank : ''));
      }
      return;
    }
    const achievementClaim = event.target.closest('[data-claim-achievement]');
    if (achievementClaim) {
      const sourceRect = achievementClaim.getBoundingClientRect();
      const result = claimAchievementReward(getState(), achievementClaim.dataset.claimAchievement);
      if (result.ok) {
        render(); persist(); animateGemsToWallet(result.rewards.gems, sourceRect);
        toast('Achievement claimed · +'+result.rewards.gems+' Gems · +'+result.rewards.saveRankExp+' SR EXP'+(result.rankUps?.length?' · SR '+getState().saveRank.rank:''));
      } else toast('This achievement reward is no longer available.');
      return;
    }
    const storyContinue = event.target.closest('[data-event-story-continue]');
    if (storyContinue) {
      const result = advanceNarrativeEvent?.(storyContinue.dataset.eventStoryContinue);
      if (result?.ok) { renderEventsPage(); toast(result.dialogueComplete ? 'Conversation complete · Quest unlocked!' : 'Story updated'); }
      else if (result?.message) toast(result.message);
      return;
    }
    const storyClaim = event.target.closest('[data-event-story-claim]');
    if (storyClaim) {
      const result = claimNarrativeEventReward?.(getState(), storyClaim.dataset.eventStoryClaim);
      if (result?.ok) {
        addNotification(getState(), {
          type: 'event', title: 'Seasonal story reward',
          body: '+' + format(result.worldPointsReward) + ' ' + t('World Points') + ' · +' + result.reward + ' ' + result.currencyName + ' from ' + result.chapterTitle + '.',
          dedupeKey: 'seasonal-story-reward:' + storyClaim.dataset.eventStoryClaim + ':' + result.chapterTitle,
          action: { page: 'events' }
        }, { force: true });
        persist();
        renderLive();
        renderEventsPage(); renderNotificationCenter(); renderAttentionIndicators();
        toast('+' + format(result.worldPointsReward) + ' ' + t('World Points') + ' · +' + result.reward + ' ' + result.currencyName + (result.completed ? ' · Story complete!' : ' · Chapter complete!'));
      } else if (result?.message) toast(result.message);
      return;
    }
    const eventShopBuy = event.target.closest('[data-event-shop-buy]');
    if (eventShopBuy) {
      const [eventId, itemId] = String(eventShopBuy.dataset.eventShopBuy || '').split(':');
      const result = buyNarrativeEventItem?.(eventId, itemId);
      if (result?.ok) { renderEventsPage(); toast('Unlocked ' + result.item.title + '!'); }
      else if (result?.message) toast(result.message);
      return;
    }
    const betaClaim=event.target.closest('[data-claim-beta]');
    if(betaClaim){
      const taskId=betaClaim.dataset.claimBeta;
      const result=claimBetaReward(getState(),taskId);
      if(result.ok){
        const mail=addNotification(getState(),{
          id:'beta-reward-'+taskId,
          dedupeKey:'beta-reward-mail:'+taskId,
          type:'reward',
          title:t('Beta reward claimed: +')+format(result.reward)+' Gems',
          body:t('Track milestones and claim Gems + Save Rank EXP'),
          priority:'high',
          action:{page:'events'},
          rewards:{gems:result.reward,saveRankExp:3}
        },{force:true});
        render();persist();renderEventsPage();renderNotificationCenter();renderAttentionIndicators();
        toast('Beta reward claimed · +' + format(result.reward) + ' Gems');
      }else toast(result.message);
      return;
    }
    const savePresetButton=event.target.closest('#team-preset-save');
    if(savePresetButton){
      const input=$('#team-preset-name'),name=input?.value?.trim();
      const result=saveTeamPreset(getState(),name);
      if(result.ok){if(input)input.value='';renderTeam();persist();toast(result.message);}else toast(result.message);
      return;
    }
    const loadPreset=event.target.closest('[data-team-preset-load]');
    if(loadPreset){const result=applyTeamPreset(getState(),loadPreset.dataset.teamPresetLoad);if(result.ok){recalculateRate(getState());render();persist();toast(result.message);}else toast(result.message);return;}
    const renamePreset=event.target.closest('[data-team-preset-rename]');
    if(renamePreset){const preset=getTeamPresets(getState()).find(item=>item.id===renamePreset.dataset.teamPresetRename);if(!preset)return;const name=window.prompt('Rename team preset',preset.name);if(name===null)return;const result=renameTeamPreset(getState(),preset.id,name);if(result.ok){renderTeam();persist();}toast(result.message);return;}
    const updatePreset=event.target.closest('[data-team-preset-update]');
    if(updatePreset){const result=saveTeamPreset(getState(),null,updatePreset.dataset.teamPresetUpdate);if(result.ok){renderTeam();persist();}toast(result.message);return;}
    const deletePreset=event.target.closest('[data-team-preset-delete]');
    if(deletePreset){if(!window.confirm('Delete this team preset? Your active team will not change.'))return;const result=deleteTeamPreset(getState(),deletePreset.dataset.teamPresetDelete);if(result.ok){renderTeam();persist();}toast(result.message);return;}
    const emptyTeamSlot=event.target.closest('[data-team-empty-slot]');
    if(emptyTeamSlot){teamRenderer.setTeamTab('candidates');renderTeam();return;}
    const teamTab=event.target.closest('[data-team-tab]');
    if(teamTab){teamRenderer.setTeamTab(teamTab.dataset.teamTab);renderTeam();return;}
    const layoutButton=event.target.closest('[data-team-layout]');
    if(layoutButton){teamRenderer.setLayoutMode(layoutButton.dataset.teamLayout);renderTeam();return;}
    const teamExpandButton=event.target.closest('[data-team-expand-section]');
    if(teamExpandButton){teamRenderer.toggleExpandedSection(teamExpandButton.dataset.teamExpandSection);renderTeam();return;}
    const restButton=event.target.closest('[data-rest-employee]');
    if(restButton){const result=restEmployee(getState(),restButton.dataset.restEmployee);if(result.ok){recalculateRate(getState());render();persist();toast(result.message);}else toast(result.message);return;}
    const hireButton=event.target.closest('[data-hire-employee]');
    if(hireButton){const result=hireEmployee(getState(),hireButton.dataset.hireEmployee);if(result.ok){awardSaveRankExp(getState(),'teamAction',{amount:3});recalculateRate(getState());render();persist();animatePurchase('[data-hire-employee="'+hireButton.dataset.hireEmployee+'"]');toast(result.message);}else toast(result.message);return;}
    const levelButton=event.target.closest('[data-level-employee]');
    if(levelButton){const result=upgradeEmployee(getState(),levelButton.dataset.levelEmployee);if(result.ok){awardSaveRankExp(getState(),'teamAction',{amount:2});recalculateRate(getState());render();persist();animatePurchase('[data-level-employee="'+levelButton.dataset.levelEmployee+'"]');toast(result.message);}else toast(result.message);return;}
    if(event.target.closest('#team-expand')){const result=expandTeam(getState());if(result.ok){awardSaveRankExp(getState(),'teamAction',{amount:3});render();persist();animatePurchase('#team-expand');toast(result.message);}else toast(result.message);return;}
    const gemBuy=event.target.closest('[data-gem-buy]');
    if(gemBuy){
      const gemId = gemBuy.dataset.gemBuy;
      if(buyGemShopItem(getState(),gemId)){render();persist();animatePurchase('[data-gem-buy="'+gemId+'"]');toast('Gem upgrade purchased');}
      else toast('Not enough Gems or upgrade already maxed');
      return;
    }
    const generatorUpgrade = event.target.closest('[data-generator-upgrade]');
    if (generatorUpgrade) {
      const index = Number(generatorUpgrade.dataset.generatorUpgrade);
      if (buyGeneratorUpgrade(getState(), index)) { playPurchaseTone?.('upgrade-buy'); renderLive?.(true); persist(); window.dispatchEvent(new CustomEvent('upgrade-purchased', { detail: { type: 'generator-upgrade', id: index } })); animatePurchase('[data-generator-upgrade="'+index+'"]'); toast('Generator production multiplied by ×1.5'); }
      else toast('Not enough ' + activeCurrency + ' or upgrade limit reached');
      return;
    }
    const buy = event.target.closest('[data-buy]');
    if (buy) {
      const generatorIndex = Number(buy.dataset.buy);
      const beforeCount = Number(getState().generatorCounts?.[generatorIndex]) || 0;
      if (buyGenerator(getState(), generatorIndex, buy.dataset.buyQuantity || 1)) { playPurchaseTone?.('generator-buy'); const purchased = Math.max(0, (Number(getState().generatorCounts?.[generatorIndex]) || 0) - beforeCount); if (purchased) recordObjectiveProgress(getState(), 'generators', purchased); render(); persist(); animatePurchase('[data-buy="'+generatorIndex+'"]'); }
      else toast('Not enough ' + activeCurrency);
      return;
    }
    const core = event.target.closest('[data-core]');
    if (core) {
      const coreId = core.dataset.core;
      if (buyCoreUpgrade(getState(), coreId)) { render(); persist(); animatePurchase('[data-core="'+coreId+'"]'); toast('Permanent upgrade installed'); }
      else toast('Not enough Cores');
      return;
    }
    if (event.target.closest('#buy-tap')) {
      if (buyTapUpgrade(getState())) { playPurchaseTone?.('upgrade-buy'); render(); persist(); window.dispatchEvent(new CustomEvent('upgrade-purchased', { detail: { type: 'tap-upgrade' } })); animatePurchase('#tap-upgrade'); } else toast('Not enough ' + activeCurrency);
      return;
    }
    if (event.target.closest('#prestige')) {
      const requirement = getPrestigeRequirement(getState());
      if (compareCurrency(getState().points, requirement) < 0) { toast('You need '+format(requirement)+' '+activeCurrency); return; }
      const exp = getPrestigeSaveRankExp(getState());
      $('#prestige-confirm-requirement').textContent = format(getState().points)+' / '+format(requirement)+' '+activeCurrency;
      $('#prestige-confirm-reward').textContent = '+'+format(exp)+' Save Rank EXP and +1 Core';
      $('#prestige-confirm-retain').textContent = t('Kept: Gems, Cores, permanent upgrades, team, Save Rank and all Save Rank EXP.');
      $('#prestige-confirm-reset').textContent = t('Reset: current '+activeCurrency+', tap upgrade level, generators and fractional passive production.');
      const modal=$('#prestige-confirm-modal');modal.classList.remove('hidden');modal.setAttribute('aria-hidden','false');
      return;
    }
    if (event.target.closest('#prestige-confirm-cancel')) {
      const modal=$('#prestige-confirm-modal');modal.classList.add('hidden');modal.setAttribute('aria-hidden','true');return;
    }
    if (event.target.closest('#prestige-confirm-accept')) {
      const modal=$('#prestige-confirm-modal');modal.classList.add('hidden');modal.setAttribute('aria-hidden','true');
      const previousRank=getState().saveRank.rank;
      if (prestige(getState())) { render(); persist(); setPage('home'); toast(getState().saveRank.rank>previousRank?'Prestige complete · Save Rank increased to SR '+getState().saveRank.rank:'Prestige complete · +1 Core · Save Rank EXP added'); }
      else toast('Prestige requirement is no longer met');
      return;
    }
    if (event.target.closest('#daily-claim')) { claimDailyReward(event.target.closest('#daily-claim')); return; }
  });
  document.addEventListener('change', event => {
    if (!event.target?.matches?.('[data-purchase-quantity]')) return;
    const value = event.target.value;
    getState().purchaseQuantity = value === 'MAX' ? 'MAX' : Math.max(1, Math.min(100, Number(value) || 1));
    render();
    persist();
  });
}