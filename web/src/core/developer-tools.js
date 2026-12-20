import { canGrantGems, grantGems } from './currency.js';
import { addCurrencyValue, compareCurrency, currencyStateValue, subtractCurrencyValue, toCurrencyBigInt } from './bigint-currency.js';
// Developer console commands and local save JSON editor.
export function createDeveloperTools({
  $, document, getState, setState, getSettings, format, awardSaveRankExp,
  saveRankThreshold, render, persist, toast, addNotification,
  renderNotificationCenter, renderAttentionIndicators, createAnimationLab,
  performWishes, startWishReveal, createMinigameDevSuite, setMinigameDevLaunch,
  setPage, createUiTestLab, ARCADE_GAME_IDS, animateGemsToWallet,
  renderDailyPopup, GENERATORS, recalculateRate,
  translate = value => value, syncAndroidNotificationDelivery,
  getAndroidNotificationDiagnostics, scheduleAndroidTestNotification
}) {
function runDevCommand(raw) {
  const state = getState();
  const settings = getSettings();
  const [command='', ...args] = raw.trim().split(/\s+/);
  const name = command.toLowerCase();
  const output = $('#dev-command-output');
  const report = message => { if(output) output.textContent = message; };
  if (!name) { report('Type a command. Try help.'); return; }
  if (name === 'help') {
    report('Commands: cheat <unlimited-gems|all-world-points> · money <amount> · give gems <amount> · take gems <amount> · addsr <amount> · unlockworld <home|candy|cosmic> · gems · daily · daily reset · testmail [reward|event|system|reminder] · testui · testminigames · testminigame <id> [stage] · notifications · syncnotifications · testnotification · help');
    return;
  }
  if (name === 'cheat') {
    const code = (args[0] || '').toLowerCase();
    if (args.length !== 1 || !['unlimited-gems', 'all-world-points'].includes(code)) {
      report('Usage: cheat <unlimited-gems|all-world-points>');
      return;
    }
    // BigInt-backed currency supports arbitrary-size decimal strings. This
    // 1,000-digit balance behaves as unlimited in normal gameplay without
    // overflowing JavaScript Number precision.
    const unlimited = '1' + '0'.repeat(1000);
    if (code === 'unlimited-gems') {
      state.gems = unlimited;
      render(); persist();
      report('Unlimited Gems enabled. Your Gem wallet now holds 10^1000 Gems. Lifetime earnings were left unchanged.');
      toast('Unlimited Gems enabled');
      return;
    }
    const worldIds = ['home', 'candy', 'cosmic'];
    state.worldState ||= { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 0, candy: 0, cosmic: 0 }, economies: {} };
    state.worldState.economies ||= {};
    for (const worldId of worldIds) {
      state.worldState.economies[worldId] ||= {};
      state.worldState.economies[worldId].points = unlimited;
    }
    state.points = unlimited;
    render(); persist();
    report('All-world points enabled. Techy World, Candy World and Cosmic World each now hold 10^1000 points. World unlocks and lifetime stats were left unchanged.');
    toast('All worlds maxed');
    return;
  }
  if (name === 'unlockworld') {
    const worldId = (args[0] || '').toLowerCase();
    const worlds = ['home', 'candy', 'cosmic'];
    if (args.length !== 1 || !worlds.includes(worldId)) {
      report('Usage: unlockworld <home|candy|cosmic>');
      return;
    }
    state.worldState ||= { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 0, candy: 0, cosmic: 0 }, economies: {} };
    state.worldState.unlocked = [...new Set([...(state.worldState.unlocked || ['home']), worldId])];
    state.worldState.prestigeCounts ||= { home: 0, candy: 0, cosmic: 0 };
    persist(); render();
    report('Unlocked ' + ({ home: 'Techy World', candy: 'Candy World', cosmic: 'Cosmic World' }[worldId]) + '. This developer override does not grant Prestige.');
    return;
  }
  if (name === 'addsr') {
    const amount = Number(args[0]);
    if (args.length !== 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) {
      report('Usage: addsr <positive Save Rank EXP amount up to 1e9>');
      return;
    }
    const result = awardSaveRankExp(state, 'developer', { amount: Math.floor(amount), bypassDailyCap: true });
    if (!result.ok) { report('Save Rank EXP could not be added.'); return; }
    render(); persist();
    report('Added '+format(result.awarded)+' Save Rank EXP. SR '+state.saveRank.rank+' · '+format(state.saveRank.exp)+' / '+format(saveRankThreshold(state.saveRank.rank))+' EXP'+(result.rankUps.length?' · Rank up: '+result.rankUps.join(', '):'')+'.');
    if(result.rankUps.length) toast('Save Rank increased to SR '+state.saveRank.rank);
    return;
  }
  if (name === 'notifications') {
    if (args.length) { report('Usage: notifications'); return; }
    report(translate('Notification diagnostics') + '…');
    void getAndroidNotificationDiagnostics?.().then(result => report([
      translate('Android permission: {status}', { status: result.permission?.display || 'unknown' }),
      translate('Pending Android notifications: {count}', { count: result.pendingCount || 0 }),
      translate('Scheduled Android notifications: {count}', { count: result.scheduledCount || 0 })
    ].join('\\n'))).catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'syncnotifications') {
    if (args.length) { report('Usage: syncnotifications'); return; }
    report(translate('Checking…'));
    void syncAndroidNotificationDelivery?.().then(result => report(translate('Notification reconciliation completed: {scheduled} scheduled, {cancelled} cancelled.', {
      scheduled: result?.scheduled || 0, cancelled: result?.cancelled || 0
    }))).catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'testnotification') {
    if (args.length) { report('Usage: testnotification'); return; }
    report(translate('Checking…'));
    void scheduleAndroidTestNotification?.({
      title: translate('Techy Clicker notification test'),
      body: translate('Your Android notification delivery is working.'),
      translate
    }).then(result => report(result?.ok
      ? translate('Test notification scheduled.')
      : translate('Notification test could not be scheduled: {reason}', { reason: result?.reason || 'unavailable' })))
      .catch(error => report(translate('Notification test could not be scheduled: {reason}', { reason: error?.message || 'unavailable' })));
    return;
  }
  if (name === 'testmail') {
    const kind = (args[0] || 'reward').toLowerCase();
    if (args.length > 1 || !['reward','event','system','reminder'].includes(kind)) {
      report('Usage: testmail [reward|event|system|reminder]'); return;
    }
    const reward = kind === 'reward';
    const result = addNotification(state, {
      type: kind,
      title: reward ? 'Test delivery · Core supply crate' : 'Test delivery · ' + kind.toUpperCase(),
      body: reward ? 'A developer test letter with claimable attachments. Claiming it changes only this local save.' : 'This is a test letter sent by the developer mailbox command.',
      id: 'test-mail-' + Date.now().toString(36),
      priority: 'high',
      dedupeKey: null,
      rewards: reward ? { gems: 125, saveRankExp: 5 } : null,
      action: { page: 'wishes' }
    }, { preferences: { enabled: true, maxPerDay: 10 }, now: Date.now() });
    if (!result.ok) { report('Test letter could not be delivered: ' + result.reason); return; }
    renderNotificationCenter(); renderAttentionIndicators(); persist();
    report('Delivered test letter: ' + result.notification.title + (reward ? ' · +125 Gems · +5 Save Rank EXP' : '') + '. Open More → Mailbox.');
    return;
  }
  if (name === 'testui') {
    if (args.length) { report('Usage: testui'); return; }
    document.querySelector('.animation-lab-backdrop [data-lab-close]')?.click();
    document.body.append(createAnimationLab({
      reducedMotion: Boolean(settings?.reducedMotion),
      onLaunch: target => {
        if (target === 'wish') {
          const testState = structuredClone(state);
          testState.gems = Math.max(1600, Number(testState.gems) || 0);
          const result = performWishes(testState, 10, { rng: () => 0.5 });
          if (result.ok) startWishReveal(result.results, 10);
          else toast('Wish preview could not be prepared.');
        } else if (target === 'arcade') {
          document.body.append(createMinigameDevSuite({
            onLaunch: launch => { setMinigameDevLaunch(launch); setPage('minigames'); }
          }));
        } else if (target === 'setup') {
          document.body.append(createUiTestLab());
        }
      }
    }));
    report('Developer test lab opened. Animation, Wish, arcade and first-launch previews are available.');
    return;
  }
  if (name === 'testminigames' || name === 'testminigame') {
    if (name === 'testminigame' && args.length) {
      const id = args[0].toLowerCase();
      const stage = args.length > 1 ? Number(args[1]) : 1;
      if (args.length > 2 || !ARCADE_GAME_IDS.includes(id) || !Number.isInteger(stage) || stage < 1 || stage > 20) {
        report('Usage: testminigame <game-id> [stage 1-20]. Use testminigames to browse all ten games.');
        return;
      }
      setMinigameDevLaunch({ id, stage });
      setPage('minigames');
      report('Launching isolated test run: ' + id + ' · stage ' + stage + '. No rewards or player records will be changed.');
      return;
    }
    if (args.length) { report('Usage: testminigames'); return; }
    document.body.append(createMinigameDevSuite({
      onLaunch: launch => {
        setMinigameDevLaunch(launch);
        setPage('minigames');
        const output = $('#dev-command-output');
        if (output) output.textContent = 'Test launch ready: ' + launch.id + ' · stage ' + launch.stage + '. Rewards and player records are disabled.';
      }
    }));
    report('Arcade developer suite opened. All ten games have isolated quick-launch controls.');
    return;
  }
  if (name === 'gems') {
    if(args.length){report('Usage: gems');return;}
    report('Gem balance: '+format(state.gems||0)+'.');
    return;
  }
  if ((name === 'give' && args[0]?.toLowerCase()==='gems') || name === 'gems+') {
    const amount = Number(args[name==='give'?1:0]);
    if ((name==='give'?args.length!==2:args.length!==1) || !Number.isFinite(amount) || amount<=0 || amount>1e12) { report('Usage: give gems <positive amount>'); return; }
    const value=Math.floor(amount), sourceRect=$('#dev-command-input')?.getBoundingClientRect?.()||null; if(!canGrantGems(state,value)){report('Gem wallet is full or the amount is invalid.');return;} const result=grantGems(state,value); if(!result.ok){report('Gem grant failed.');return;} render(); animateGemsToWallet(result.amount,sourceRect); persist();
    report('Added '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('+'+format(value)+' Gems'); return;
  }
  if (name === 'take' && args[0]?.toLowerCase()==='gems') {
    const amount=Number(args[1]);
    if(args.length!==2||!Number.isFinite(amount)||amount<=0||amount>1e12){report('Usage: take gems <positive amount>');return;}
    const value=Math.floor(amount); if(compareCurrency(state.gems,value)<0){report('Not enough Gems. Balance: '+format(state.gems||0)+'.');return;}
    state.gems=subtractCurrencyValue(state.gems,value); render(); persist(); report('Removed '+format(value)+' Gems. Balance: '+format(state.gems)+'.'); toast('-'+format(value)+' Gems'); return;
  }
  if (name === 'money' || name === 'give' || name === 'points') {
    const amount = name==='give' ? Number(args[0]) : (args.length ? Number(args[0]) : 1000);
    if (args.length > 1 || !Number.isFinite(amount) || amount <= 0 || amount > 1e15) {
      report('Usage: money <positive amount up to 1e15>');
      return;
    }
    const value = Math.floor(amount);
    state.points = addCurrencyValue(state.points,value);
    state.lifetimePoints = addCurrencyValue(state.lifetimePoints,value);
    render(); persist();
    report('Added ' + format(value) + ' Tech Points. Balance: ' + format(state.points) + '.');
    toast('+' + format(value) + ' Tech Points');
    return;
  }
  if (name === 'daily') {
    if (args.length === 1 && args[0].toLowerCase() === 'reset') {
      state.lastDailyClaim = 0;
      state.lastDailyDay = '';
      state.dailyStreak = 0;
      persist();
      renderDailyPopup();
      report('Daily reward state reset. Day 1 popup is ready.');
      return;
    }
    if (args.length) { report('Usage: daily or daily reset'); return; }
    renderDailyPopup(true);
    report('Daily reward popup opened in preview mode. No reward was claimed.');
    return;
  }
  report('Unknown command. Type help for available commands.');
}

function renderSaveEditor() {
  const state = getState();
  const field=$('#dev-save-json'); if(field)field.value=JSON.stringify(state,null,2);
  const status=$('#dev-save-status'); if(status)status.textContent='Local save · '+Object.keys(state).length+' fields';
}

async function applySaveEditor() {
  const state = getState();
  const status=$('#dev-save-status');
  try {
    const parsed=JSON.parse($('#dev-save-json').value);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Save must be a JSON object.');
    const bad=new Set(['__proto__','prototype','constructor']);
    const scan=v=>{if(!v||typeof v!=='object')return;for(const k of Object.keys(v)){if(bad.has(k))throw new Error('Unsafe property: '+k);scan(v[k]);}};
    scan(parsed);
    const currencyKeys=['points','gems','lifetimePoints','lifetimeGemsEarned'];
    for(const key of currencyKeys)if(parsed[key]!==undefined&&!((typeof parsed[key]==='string'&&/^\d+$/.test(parsed[key]))||(typeof parsed[key]==='number'&&Number.isFinite(parsed[key])&&Number.isInteger(parsed[key])&&parsed[key]>=0)))throw new Error(key+' must be a non-negative whole-number balance or decimal string.');
    const numeric=['perClick','perSecond','passiveProgress','upgradeCost','upgradeLevel','prestige','prestigeCost','prestigeMultiplier','cores','permanentClickLevel','permanentIncomeLevel','permanentDiscountLevel' ,'totalClicks','lastDailyClaim','dailyStreak'];
    for(const key of numeric)if(parsed[key]!==undefined&&(!Number.isFinite(Number(parsed[key]))||Number(parsed[key])<0))throw new Error(key+' must be a non-negative number.');
    if(parsed.generatorCounts!==undefined&&(!Array.isArray(parsed.generatorCounts)||parsed.generatorCounts.length>GENERATORS.length||parsed.generatorCounts.some(v=>!Number.isFinite(Number(v))||Number(v)<0)))throw new Error('Invalid generatorCounts array.');
    if(parsed.achievements!==undefined&&(!Array.isArray(parsed.achievements)||parsed.achievements.some(v=>typeof v!=='string')))throw new Error('Invalid achievements array.');
    if(parsed.gemUpgrades!==undefined&&(!parsed.gemUpgrades||typeof parsed.gemUpgrades!=='object'||Array.isArray(parsed.gemUpgrades)||Object.entries(parsed.gemUpgrades).some(([k,v])=>!['tap','income','discount'].includes(k)||!Number.isInteger(Number(v))||Number(v)<0||Number(v)>5)))throw new Error('gemUpgrades must contain valid tap, income and discount levels from 0 to 5.');
    // The editor JSON is a gameplay-data payload, not an authority for the storage revision.
    // Keep the live revision so applying an older editor snapshot cannot impersonate an external write.
    const next={...state,...parsed,version:4,saveRevision:state.saveRevision};
    next.generatorCounts=Array.from({length:GENERATORS.length},(_,i)=>Math.floor(Number(next.generatorCounts?.[i])||0));
    for(const key of numeric)next[key]=Math.max(0,Number(next[key])||0);
    for(const key of currencyKeys)if(next[key]!==undefined)next[key]=currencyStateValue(toCurrencyBigInt(next[key]));
    next.gemUpgrades={tap:0,income:0,discount:0,...(next.gemUpgrades||{})};
    for(const key of ['tap','income','discount'])next.gemUpgrades[key]=Math.max(0,Math.min(5,Math.floor(Number(next.gemUpgrades[key])||0)));
    next.achievements=Array.isArray(next.achievements)?next.achievements:[];
    recalculateRate(next); setState(next); await persist(); render(); renderSaveEditor();
    if(status)status.textContent='JSON applied and saved locally.';
    toast('Save data updated');
  } catch(error) { if(status)status.textContent='Not applied · '+(error.message||String(error)); }
}

  return { runDevCommand, renderSaveEditor, applySaveEditor };
}
