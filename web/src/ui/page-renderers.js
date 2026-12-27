import { getEconomicProgress } from '../core/economy-progression.js';
import { renderCharacterPortrait } from './team-portraits.js';
import { normalizePetState } from '../core/pets.js';
// Page-level renderers. Game state and domain logic remain owned by the controller.
export function filterCharacterCollection(characters, collection, filters = {}, t = value => value) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  const query = normalize(filters.query);
  return characters.filter(item => {
    if (filters.worldId && item.world !== filters.worldId) return false;
    const owned = Boolean(collection.characters?.[item.id]);
    if (filters.ownership === 'owned' && !owned) return false;
    if (filters.ownership === 'unowned' && owned) return false;
    if (filters.rarity && filters.rarity !== 'all' && String(item.rarity) !== String(filters.rarity)) return false;
    if (filters.role && filters.role !== 'all' && item.role !== filters.role) return false;
    if (query) {
      const searchable = normalize([item.id, item.name, t(item.name), item.role, t(item.role), item.description, t(item.description)].join(' '));
      if (!searchable.includes(query)) return false;
    }
    return true;
  });
}
export function createPageRenderers({ $, getState, format, formatRate, t, achievements, getAchievementProgress, normalizeCollection, characters, fiveStarPity, fourStarPity, renderMarkup }) {
  const writeMarkup = (target, markup) => { if (renderMarkup) renderMarkup(target, markup); else target.innerHTML = markup; };
  const characterFilters = { query:'', ownership:'all', rarity:'all', role:'all' };
  let activeWishTab = 'wish';
  const bindWishTabs = () => {
    const root = $('.wishes-screen');
    if (!root || root.dataset.wishTabsBound === 'true') return;
    root.dataset.wishTabsBound = 'true';
    const activate = tab => {
      activeWishTab = tab === 'cards' ? 'cards' : 'wish';
      root.querySelectorAll('[data-wish-tab]').forEach(button => {
        const selected = button.dataset.wishTab === activeWishTab;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-selected', selected ? 'true' : 'false');
        button.tabIndex = selected ? 0 : -1;
      });
      root.querySelectorAll('[data-wish-panel]').forEach(panel => { panel.hidden = panel.dataset.wishPanel !== activeWishTab; });
    };
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-wish-tab]');
      if (button && root.contains(button)) activate(button.dataset.wishTab);
    });
    root.addEventListener('keydown', event => {
      if (!event.target.closest('[data-wish-tab]') || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      const buttons = [...root.querySelectorAll('[data-wish-tab]')];
      const current = buttons.findIndex(button => button.dataset.wishTab === activeWishTab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      event.preventDefault(); activate(buttons[next]?.dataset.wishTab); buttons[next]?.focus();
    });
    activate(activeWishTab);
  };
  const bindCharacterFilters = () => {
    const search = $('#character-search');
    if (search && search.dataset.filterBound !== 'true') {
      search.dataset.filterBound = 'true';
      search.addEventListener('input', () => { characterFilters.query = search.value; renderCharacterCollection(); });
    }
    for (const [selector,key] of [['#character-ownership-filter','ownership'],['#character-rarity-filter','rarity'],['#character-role-filter','role']]) {
      const control = $(selector);
      if (control && control.dataset.filterBound !== 'true') {
        control.dataset.filterBound = 'true';
        control.addEventListener('change', () => { characterFilters[key] = control.value; renderCharacterCollection(); });
      }
    }
  };
  const renderCharacterCollection = () => {
    const list = $('#character-collection');
    if (!list) return;
    const state = getState();
    const worldId = state.worldState?.activeWorldId || 'home';
    const collection = normalizeCollection(state.collection, worldId);
    const visible = filterCharacterCollection(characters, collection, { ...characterFilters, worldId }, t);
    if (!visible.length) { writeMarkup(list, '<p class="character-collection-empty">'+t('No characters match these filters.')+'</p>'); return; }
    writeMarkup(list, visible.map(item => {
      const owned=collection.characters[item.id],active=collection.activeCharacterId===item.id;
      const level=owned?.level||0,fragments=owned?.fragments||0;
      if (!owned) return '<article class="character-card is-locked" aria-label="'+t('Unowned character')+'"><span class="character-locked-icon" aria-hidden="true">?</span></article>';
      return '<article class="character-card rarity-'+item.rarity+' is-owned"><div class="character-card-top"><span class="character-portrait">'+renderCharacterPortrait(item)+'</span><div><span class="kicker">'+t('RARITY')+' '+item.rarity+'★</span><strong>'+t(item.name)+'</strong><small>'+t(item.role)+'</small></div><span class="character-level">LV '+(level+1)+'</span></div><p>'+t(item.description)+'</p><div class="character-perk">'+t(item.perk)+' · +'+Math.round(item.bonus*(1+level*.1)*100)+'%</div><small>'+format(fragments)+' / 50 '+t('FRAGMENTS')+'</small><div class="character-actions"><button class="text-button" data-active-character="'+item.id+'" '+(active?'disabled':'')+'>'+(active?t('ACTIVE'):t('SET ACTIVE'))+'</button><button class="text-button" data-upgrade-character="'+item.id+'" '+(level>=10||fragments<50?'disabled':'')+'>'+t('UPGRADE')+'</button></div></article>';
    }).join(''));
  };
  const getAchievementsViewModel = () => {
    const state = getState();
    const states = state.achievementStates || {};
    const unlocked = achievements.filter(item => ['claimable','claimed'].includes(states[item.id]?.status)).length;
    const claimable = achievements.filter(item => states[item.id]?.status === 'claimable').length;
    let guideAssigned = false;
    const groups = [...new Set(achievements.map(item => item.category || 'Progression'))].map(category => {
      const entries = achievements.filter(item => (item.category || 'Progression') === category);
      const readyCount = entries.filter(item => states[item.id]?.status === 'claimable').length;
      const claimedCount = entries.filter(item => states[item.id]?.status === 'claimed').length;
      return {
        category,
        readyCount,
        completedCount: readyCount + claimedCount,
        total: entries.length,
        entries: entries.map(item => {
          const status = states[item.id]?.status || 'locked';
          const ready = status === 'claimable';
          const claimed = status === 'claimed';
          const progress = getAchievementProgress(item, state);
          const guided = ready && !guideAssigned;
          if (guided) guideAssigned = true;
          return {
            id: item.id,
            status,
            ready,
            claimed,
            guided,
            name: t(item.name, item.nameValues),
            description: t(item.description, { ...item.descriptionValues, metric: t(item.descriptionValues?.metric || '') }),
            current: format(progress.current),
            target: format(progress.target),
            percent: Math.round((claimed || ready ? 1 : progress.ratio) * 100),
            gems: format(item.gems),
            saveRankExp: format(item.saveRankExp)
          };
        })
      };
    });
    return {
      groups,
      countText: unlocked+' / '+achievements.length+' · '+claimable+' '+t('READY'),
      claimable,
      claimAllText: t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')
    };
  };
  const renderAchievements = (targetOverride = null) => {
    const state = getState();
    const states = state.achievementStates || {};
    const unlocked = achievements.filter(item => ['claimable','claimed'].includes(states[item.id]?.status)).length;
    const claimable = achievements.filter(item => states[item.id]?.status === 'claimable').length;
    const claimAll = $('#achievement-claim-all');
    if (claimAll) { claimAll.disabled = claimable === 0; claimAll.textContent = t('CLAIM ALL') + (claimable ? ' · ' + claimable : ''); }
    const count = $('#achievement-count');
    if (count) count.textContent = unlocked+' / '+achievements.length+' · '+claimable+' '+t('READY');
    const groups = [...new Set(achievements.map(item => item.category || 'Progression'))];
    const target = targetOverride || $('#achievement-list');
    if (!target) return;
    target.innerHTML = groups.map((category, index) => {
      const entries = achievements.filter(item => (item.category || 'Progression') === category);
      const readyCount = entries.filter(item => states[item.id]?.status === 'claimable').length;
      const claimedCount = entries.filter(item => states[item.id]?.status === 'claimed').length;
      const completedCount = readyCount + claimedCount;
      const rows = entries.map(item => {
        const status = states[item.id]?.status || 'locked';
        const ready = status === 'claimable', claimed = status === 'claimed';
        const progress = getAchievementProgress(item, state);
        const percent = Math.round((claimed || ready ? 1 : progress.ratio) * 100);
        return '<article id="achievement-'+item.id+'" data-achievement-id="'+item.id+'" class="achievement-row '+(ready?'claimable':claimed?'unlocked':'')+'"><span class="achievement-mark">'+(claimed?'✓':ready?'!':'·')+'</span><div>'+(ready?'<span class="attention-guide-cue">↓ '+t('REWARD READY')+'</span>':'')+'<strong>'+t(item.name, item.nameValues)+'</strong><small>'+t(item.description, { ...item.descriptionValues, metric: t(item.descriptionValues?.metric || '') })+'</small><small class="achievement-state">'+(claimed?t('CLAIMED'):ready?t('REWARD READY'):t('IN PROGRESS'))+' · '+format(progress.current)+' / '+format(progress.target)+'</small><span class="achievement-progress-track"><span style="width:'+percent+'%"></span></span></div><div class="achievement-reward"><span>+'+format(item.gems)+' ◆</span><small>+'+format(item.saveRankExp)+' '+t('SR EXP')+'</small>'+(ready?'<button class="buy-button achievement-claim" data-claim-achievement="'+item.id+'">'+t('Claim')+'</button>':'')+'</div></article>';
      }).join('');
      return '<details class="achievement-category" open><summary class="achievement-category-toggle"><span class="achievement-category-title"><span class="kicker">'+t('CATEGORY')+'</span><strong>'+t(category)+'</strong></span><span class="achievement-category-meta"><span class="achievement-category-count">'+completedCount+' / '+entries.length+'</span>'+(readyCount?'<span class="achievement-ready-count">'+readyCount+' '+t('READY')+'</span>':'')+'<span class="achievement-category-chevron" aria-hidden="true">⌄</span></span></summary><div class="achievement-category-entries">'+rows+'</div></details>';
    }).join('');
    const guidedTarget = target.querySelector('.achievement-row.claimable');
    if (guidedTarget) guidedTarget.classList.add('attention-guided-target');
  };
  const renderWishes = () => {
    bindWishTabs();
    const state = getState();
    const worldId=state.worldState?.activeWorldId || 'home';
    const collection=normalizeCollection(state.collection, worldId);
      const petState=normalizePetState(state);
      const petPity=petState.pity.standard;
      const pity5Remaining=Math.max(0,fiveStarPity-collection.wish.pity5);
      const pity4Remaining=Math.max(0,fourStarPity-collection.wish.pity4);
      const pity5=$('#wishes-pity-five');if(pity5)pity5.textContent=String(pity5Remaining);
      const pity4=$('#wishes-pity-four');if(pity4)pity4.textContent=String(pity4Remaining);
      const petPity5Remaining=Math.max(0,fiveStarPity-petPity.pity5),petPity4Remaining=Math.max(0,fourStarPity-petPity.pity4);
      const petPity5=$('#pets-wishes-pity-five');if(petPity5)petPity5.textContent=String(petPity5Remaining);
      const petPity4=$('#pets-wishes-pity-four');if(petPity4)petPity4.textContent=String(petPity4Remaining);
      const pity5Track=$('.wish-guarantee-five .wish-guarantee-track i');
      const pity4Track=$('.wish-guarantee-four .wish-guarantee-track i');
      if(pity5Track)pity5Track.style.width=(Math.min(100,Math.max(0,collection.wish.pity5/fiveStarPity*100)))+'%';
      if(pity4Track)pity4Track.style.width=(Math.min(100,Math.max(0,collection.wish.pity4/fourStarPity*100)))+'%';
      const petPity5Track=$('.wish-guarantee-pet-five .wish-guarantee-track i');
      const petPity4Track=$('.wish-guarantee-pet-four .wish-guarantee-track i');
      if(petPity5Track)petPity5Track.style.width=(Math.min(100,Math.max(0,petPity.pity5/fiveStarPity*100)))+'%';
      if(petPity4Track)petPity4Track.style.width=(Math.min(100,Math.max(0,petPity.pity4/fourStarPity*100)))+'%';
      const total=$('#wishes-total');if(total)total.textContent=format(collection.wish.totalWishes);
      const results=$('#wish-results');
      if(results){
        if(collection.lastResults.length){
          results.dataset.hasResults='true';
          writeMarkup(results,'<div class="wish-result-heading"><strong>'+t('Wish results')+'</strong><small>'+format(collection.lastResults.length)+' '+t('recent results')+'</small></div><div class="wish-result-grid">'+collection.lastResults.filter(entry=>entry.worldId===worldId).map(entry=>{const character=characters.find(item=>item.id===entry.characterId);return '<article class="wish-result rarity-'+entry.rarity+'"><span>'+renderCharacterPortrait(character)+'</span><strong>'+t(character.name)+'</strong><small>'+entry.rarity+'★ · '+(entry.duplicate?'+'+entry.fragments+' '+t('Fragments'):t('New character'))+'</small></article>';}).join('')+'</div>');
        }else{results.dataset.hasResults='';writeMarkup(results,'<p class="team-footnote">'+t('Your wish results will appear here.')+'</p>');}
      }
      bindCharacterFilters();
      renderCharacterCollection();
  };
  // Build a display-only snapshot; React owns presentation, never game state.
  const getStatsDashboardModel = () => {
    const state = getState();
    const playSeconds = Math.floor(Math.max(0, Number(state.saveRank?.lifetimeActiveSeconds) || 0));
    const playDays = Math.floor(playSeconds / 86400);
    const playHours = Math.floor((playSeconds % 86400) / 3600);
    const playMinutes = Math.floor((playSeconds % 3600) / 60);
    const playTime = playDays ? playDays+'d '+playHours+'h' : playHours ? playHours+'h '+playMinutes+'m' : playMinutes+'m';
    const totalGenerators=(state.generatorCounts||[]).reduce((sum,count)=>sum+(Number(count)||0),0);
    const economic = getEconomicProgress(state);
    const economicProgress = economic.nextStage ? Math.round(economic.progress * 100) + '% to ' + economic.nextStage.name : 'Maximum stage';
    const achievementStates=Object.values(state.achievementStates||{});
    const completed=achievementStates.filter(item=>['claimable','claimed'].includes(item?.status)).length;
    const claimed=achievementStates.filter(item=>item?.status==='claimed').length;
    const earnedMemories = achievements
      .filter(achievement => typeof achievement.test === 'function' && achievement.test(state))
      .slice(0, 12)
      .map(achievement => ({
        id: achievement.id,
        title: t(achievement.name, achievement.nameValues),
        description: t(achievement.description, achievement.descriptionValues),
        category: t(achievement.category)
      }));
    return {
      summary: [
        {label:t('Save Rank'),value:'SR '+format(state.saveRank?.rank||1)},
        {label:t('Lifetime Tech Points'),value:format(state.lifetimePoints)},
        {label:t('Active play time'),value:playTime},
        {label:t('Achievements completed'),value:format(completed)}
      ],
      memories: earnedMemories,
      groups: [
        {title:t('OVERVIEW'),items:[[t('Lifetime Tech Points'),format(state.lifetimePoints)],[t('Lifetime Gems Earned'),format(state.lifetimeGemsEarned||0)],[t('Current Gems'),format(state.gems||0)],[t('Prestiges'),format(state.prestige||0)],[t('Cores'),format(state.cores||0)]]},
        {title:t('ECONOMIC PROGRESSION'),items:[[t('Economic stage'),economic.stage.name+' · ×'+economic.scale.toFixed(2)],[t('Next milestone'),economicProgress],[t('Lifetime earned'),format(state.lifetimePoints)]]},
        {title:t('PRODUCTION'),items:[[t('Current production'),formatRate(state.productionRateScaled || state.perSecond, true)+' TP/s'],[t('Generators owned'),format(totalGenerators)],[t('Current run'),format(state.points)+' TP']]},
        {title:t('CLICKING'),items:[[t('Total taps'),format(state.totalClicks||0)],[t('Tap power'),format(state.perClick||1)+' TP'],[t('Tap upgrades'),format(state.upgradeLevel||0)]]},
        {title:t('UPGRADES & TEAM'),items:[[t('Core upgrades'),format((state.permanentClickLevel||0)+(state.permanentIncomeLevel||0)+(state.permanentDiscountLevel||0))],[t('Employees'),format(state.team?.employees?.length||0)]]},
        {title:t('WISHES'),items:[[t('Total Wishes'),format(state.collection?.wish?.totalWishes||0)],[t('Characters collected'),format(Object.keys(state.collection?.characters||{}).length)]]},
        {title:t('PLAYER HISTORY'),items:[[t('Active play time'),playTime],[t('Daily reward streak'),format(state.dailyStreak||0)+' days'],[t('Lifetime Save Rank EXP'),format(state.saveRank?.lifetimeExp||0)]]},
        {title:t('MILESTONES'),items:[[t('Achievements completed'),format(completed)],[t('Achievements claimed'),format(claimed)],[t('Save Rank'),'SR '+format(state.saveRank?.rank||1)]]}
      ],
      footnote: t('No lifetime Gem total is recorded for this save.') + ' ' + t('Economic stage is based on lifetime earnings and never drops when you spend currency or prestige. Generator prices and output scale together.')
    };
  };
  return { renderAchievements, renderWishes, getStatsDashboardModel, getAchievementsViewModel };
}
