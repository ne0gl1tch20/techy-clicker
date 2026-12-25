import { fitCounterText } from './animations.js';
import { saveRankThreshold, SAVE_RANK_PERKS, MAX_SAVE_RANK, SAVE_RANK_GEM_CONVERSION_RATE } from '../core/progression.js';
import { WORLDS, getWorldUnlockProgress, normalizeWorldState } from '../core/worlds.js';
import {
  enqueueSaveRankReveals,
  normalizePendingSaveRankReveals
} from '../core/save-rank-reveals.js';

const ROADMAP_WORLD_MILESTONES = Object.freeze({ 10: 'candy' });
const SAVE_RANK_FEATURE_MILESTONES = Object.freeze({ 5: { id: 'feature-access', name: 'Wish, Teams, Events & Worlds Access', description: 'Unlock Wish, Teams, Events and the Worlds screen', features: ['Wish', 'Teams', 'Events', 'Worlds'] } });


export function buildSaveRankRoadmapModel({ rank = 1, translate = value => value } = {}) {
  const currentRank = Math.min(MAX_SAVE_RANK, Math.max(1, Math.floor(Number(rank) || 1)));
  const lastRank = Math.max(20, Math.min(MAX_SAVE_RANK, currentRank + 4));
  return Array.from({ length: lastRank }, (_, index) => {
    const level = index + 1;
    const perks = SAVE_RANK_PERKS.filter(perk => perk.rank === level);
    const worldId = ROADMAP_WORLD_MILESTONES[level] || null;
    const world = worldId ? WORLDS.find(item => item.id === worldId) : null;
    const feature = SAVE_RANK_FEATURE_MILESTONES[level] || null;
    const status = level < currentRank ? 'complete' : level === currentRank ? 'current' : level === currentRank + 1 ? 'next' : 'locked';
    const rewards = [
      ...perks.map(perk => translate(perk.name)),
      ...(feature ? [translate(feature.name)] : []),
      ...(world ? [translate('Worlds access')] : [])
    ];
    return { level, status, rewards, label: translate('Save Rank {rank}', { rank: level }) + ', ' +
      (status === 'complete' ? translate('UNLOCKED') : status === 'current' ? translate('CURRENT RANK') : status === 'next' ? translate('NEXT RANK') : translate('LOCKED')) };
  });
}
export function buildSaveRankRoadmap({ rank = 1, exp = 0, worldState = {}, format = value => String(value), translate = value => value } = {}) {
  const currentRank = Math.min(MAX_SAVE_RANK, Math.max(1, Math.floor(Number(rank) || 1)));
  const lastRank = Math.max(20, Math.min(MAX_SAVE_RANK, currentRank + 4));
  return Array.from({ length: lastRank }, (_, index) => {
    const level = index + 1;
    const perks = SAVE_RANK_PERKS.filter(perk => perk.rank === level);
    const worldId = ROADMAP_WORLD_MILESTONES[level] || null;
    const world = worldId ? WORLDS.find(item => item.id === worldId) : null;
    const feature = SAVE_RANK_FEATURE_MILESTONES[level] || null;
    const status = level < currentRank ? 'complete' : level === currentRank ? 'current' : level === currentRank + 1 ? 'next' : 'locked';
    const rewardMarkup = [
      ...perks.map(perk => '<span class="save-rank-node-reward">' + translate(perk.name) + '</span>'),
      ...(feature ? ['<span class="save-rank-node-reward is-feature">✦ ' + translate(feature.name) + '</span>'] : []),
      ...(world ? ['<span class="save-rank-node-reward is-world">' + translate('Worlds access') + '</span>'] : [])
    ];
    const title = rewardMarkup.length ? rewardMarkup.join('') : level === 20 ? '' : '<span class="save-rank-node-reward is-generic">' + translate('Rank milestone') + '</span>';
    return '<button type="button" class="save-rank-node is-' + status + '" data-save-rank-node="' + level + '" aria-label="' +
      translate('Save Rank {rank}', { rank: level }) + ', ' +
      (status === 'complete' ? translate('UNLOCKED') : status === 'current' ? translate('CURRENT RANK') : status === 'next' ? translate('NEXT RANK') : translate('LOCKED')) +
      '" ' + (status === 'current' ? 'aria-current="step"' : '') + ' style="--roadmap-index:' + index + '">' +
      '<span class="save-rank-node-rail" aria-hidden="true"><span class="save-rank-node-dot">' +
      (status === 'complete' ? '✓' : level) + '</span></span><span class="save-rank-node-card">' +
      '<span class="save-rank-node-top"><strong>SR ' + level + '</strong><small>' +
      (status === 'complete' ? translate('EARNED') : status === 'current' ? translate('YOU ARE HERE') : status === 'next' ? translate('NEXT RANK') : translate('UPCOMING')) +
      '</small></span><span class="save-rank-node-rewards">' + title + '</span></span></button>';
  }).join('');
}

export function createSaveRankController({
  $, document, getState, getSettings, format, translate, persist, onRoadmap, onDetail, onProgress
}) {
  let lastObservedSaveRank = null;
  let lastRoadmapElement = null;
  let lastRoadmapMarkup = null;
  let activeReveal = false;
  let activeRevealThrough = null;
  let queueWrite = Promise.resolve();
  let revealAnimationToken = 0;
  let revealAnimationTimers = [];

  function cancelRevealAnimation() {
    revealAnimationToken += 1;
    for (const timer of revealAnimationTimers) clearTimeout(timer);
    revealAnimationTimers = [];
  }

  function animateRankSequence(from, to) {
    cancelRevealAnimation();
    const token = revealAnimationToken;
    const counter = $('#rank-up-counter');
    const rewards = $('#rank-up-unlocks');
    if (!counter) return;
    counter.textContent = 'SR ' + from;
    const cards = [...(rewards?.querySelectorAll?.('[data-unlock-rank]') || [])];
    if (reducedMotion()) {
      counter.textContent = 'SR ' + to;
      for (const card of cards) {
        card.classList.add('is-unlocked');
        const status = card.querySelector?.('.rank-reward-state');
        if (status) status.textContent = translate('UNLOCKED');
      }
      return;
    }
    let elapsed = 0;
    const total = Math.max(1, to - from);
    for (let rank = from + 1; rank <= to; rank += 1) {
      const progress = (rank - from) / total;
      elapsed += 85 + Math.round(progress * 285);
      const timer = setTimeout(() => {
        if (token !== revealAnimationToken) return;
        counter.textContent = 'SR ' + rank;
        counter.classList.remove('is-ticking');
        void counter.offsetWidth;
        counter.classList.add('is-ticking');
        for (const card of cards.filter(item => Number(item.dataset.unlockRank) === rank)) {
          card.classList.add('is-unlocking');
          const unlockTimer = setTimeout(() => {
            if (token !== revealAnimationToken) return;
            card.classList.remove('is-unlocking');
            card.classList.add('is-unlocked');
            const status = card.querySelector?.('.rank-reward-state');
            if (status) status.textContent = translate('UNLOCKED');
          }, 260);
          revealAnimationTimers.push(unlockTimer);
        }
      }, elapsed);
      revealAnimationTimers.push(timer);
    }
  }

  function reducedMotion() {
    if (getSettings()?.reducedMotion) return true;
    try { return Boolean(document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); }
    catch { return false; }
  }

  function showRankDetails(level) {
    const rank = Math.max(1, Math.floor(Number(level) || 1));
    const state = getState();
    const rankState = state?.saveRank || { rank: 1, exp: 0 };
    const currentRank = Math.max(1, Number(rankState.rank) || 1);
    const perks = SAVE_RANK_PERKS.filter(perk => perk.rank === rank);
    const worldId = ROADMAP_WORLD_MILESTONES[rank] || null;
    const world = worldId ? WORLDS.find(item => item.id === worldId) : null;
    const feature = SAVE_RANK_FEATURE_MILESTONES[rank] || null;
    const normalizedWorldState = normalizeWorldState(state?.worldState, state?.prestige, currentRank);
    const worldProgress = world ? getWorldUnlockProgress(normalizedWorldState, world, currentRank) : null;
    const worldUnlocked = Boolean(world && normalizedWorldState.unlocked.includes(world.id));
    const earned = rank <= currentRank, current = rank === currentRank;
    const threshold = rank >= MAX_SAVE_RANK ? SAVE_RANK_GEM_CONVERSION_RATE : saveRankThreshold(rank);
    const rewards = [
      ...perks.map(perk => ({ name:translate(perk.name), description:translate(perk.description), status:earned?translate('UNLOCKED'):translate('LOCKED PREVIEW'), world:false })),
      ...(feature ? [{ name:translate(feature.name), description:translate(feature.description), status:earned?translate('UNLOCKED'):translate('LOCKED PREVIEW'), world:false, feature:true }] : []),
      ...(world ? [{ name:translate('Worlds access'), description:translate(world.description), status:worldUnlocked?translate('WORLD UNLOCKED'):translate('WORLD ACCESS LOCKED'), world:true,
        requirement:!worldUnlocked&&worldProgress?[(!worldProgress.prestigeUnlocked?translate('Requires {count} Prestige in {world}.',{count:worldProgress.required,world:translate(WORLDS.find(item=>item.id===worldProgress.sourceWorld)?.name||worldProgress.sourceWorld)}):''),(!worldProgress.saveRankUnlocked?translate('Requires Save Rank {rank}.',{rank:worldProgress.requiredSaveRank}):'')].filter(Boolean).join(' '):'' }] : [])
    ];
    onDetail?.({
      title:translate('Save Rank {rank}',{rank}),
      status:earned?translate('UNLOCKED'):translate('Reach Save Rank {rank} to unlock',{rank}),
      current,
      rewards,
      emptyText:earned?translate('No additional reward is assigned to this rank.'):translate('No additional reward has been announced for this rank yet.'),
      progress:current?{
        current:format(rankState.exp||0),target:format(threshold),
        percent:Math.min(100,Math.max(0,Number(rankState.exp)||0)/threshold*100),
        next:format(Math.max(0,threshold-(Number(rankState.exp)||0)))+' '+translate(rank>=MAX_SAVE_RANK?'EXP to +1 Gem':'EXP to SR {rank}',{rank:rank+1})
      }:null
    });
    const detail=$('#save-rank-detail');
    if(detail){detail.hidden=false;detail.classList.toggle('is-reduced-motion',reducedMotion());}
  }

  function bindRoadmap() {
    const roadmap = $('#save-rank-unlocks');
    if (roadmap && roadmap.dataset.roadmapBound !== 'true') {
      roadmap.dataset.roadmapBound = 'true';
      roadmap.addEventListener('click', event => {
        const node = event.target?.closest?.('[data-save-rank-node]');
        if (node && roadmap.contains(node)) showRankDetails(node.dataset.saveRankNode);
      });
    }
  }

  async function showNextSaveRankReveal() {
    if (activeReveal) return;
    try { await queueWrite; } catch {
      try { await persist(); queueWrite = Promise.resolve(); } catch { return; }
    }

    const state = getState();
    const queued = normalizePendingSaveRankReveals(state?.pendingSaveRankReveals);
    state.pendingSaveRankReveals = queued;
    if (!queued.length) return;

    let modal = $('#save-rank-up-modal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', '<div id="save-rank-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="rank-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PERMANENT PROGRESSION</span><div class="rank-up-emblem">SR</div><h2 id="rank-up-title">SAVE RANK UP</h2><strong id="rank-up-counter" class="rank-up-counter" aria-live="off">SR</strong><strong id="rank-up-value"></strong><p id="rank-up-description"></p><div id="rank-up-unlocks" class="slot-level-reveal-perks"></div><button type="button" class="buy-button" id="rank-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="rank-up-queue"></small></section></div>');
      modal = $('#save-rank-up-modal');
      $('#rank-up-continue').addEventListener('click', async () => {
        const button = $('#rank-up-continue');
        if (button.disabled || !activeReveal) return;
        button.disabled = true;
        cancelRevealAnimation();
        const current = getState();
        const before = normalizePendingSaveRankReveals(current.pendingSaveRankReveals);
        current.pendingSaveRankReveals = activeRevealThrough === null
          ? before
          : before.filter(rank => rank > activeRevealThrough);
        try {
          await persist();
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          activeReveal = false;
          activeRevealThrough = null;
          button.disabled = false;
          await showNextSaveRankReveal();
        } catch {
          current.pendingSaveRankReveals = before;
          button.disabled = false;
          const description = $('#rank-up-description');
          if (description) description.textContent = 'Could not save this progression update. Tap CONTINUE to retry.';
        }
      });
    }

    activeReveal = true;
    const from = Math.max(1, queued[0] - 1);
    const to = queued[queued.length - 1];
    const count = queued.length;
    activeRevealThrough = to;

    $('#rank-up-value').textContent = count > 1
      ? 'SAVE RANK ' + from + ' → ' + to
      : 'SAVE RANK ' + to;
    $('#rank-up-description').textContent = count > 1
      ? 'You gained ' + count + ' Save Ranks. Watch each rank unlock in sequence. All EXP overflow is preserved.'
      : 'Your Save Rank increased. EXP overflow is preserved.';

    const unlocked = SAVE_RANK_PERKS.filter(perk => perk.rank > from && perk.rank <= to);
    const milestoneCards = unlocked.map(perk =>
      '<article class="rank-reward-card" data-unlock-rank="' + perk.rank + '"><span class="rank-reward-icon" aria-hidden="true"><span class="rank-reward-locked">🔒</span><span class="rank-reward-open">✓</span></span><span class="rank-reward-copy"><strong>SR ' + perk.rank + ' · ' + translate(perk.name) + '</strong><small>' + translate(perk.description) + '</small><small class="rank-reward-state">LOCKED</small></span></article>'
    );
    for (const [rank, feature] of Object.entries(SAVE_RANK_FEATURE_MILESTONES)) {
      if (Number(rank) > from && Number(rank) <= to) milestoneCards.push(
        '<article class="rank-feature-unlock rank-reward-card" data-unlock-rank="' + rank + '"><span class="rank-reward-icon" aria-hidden="true"><span class="rank-reward-locked">🔒</span><span class="rank-reward-open">✓</span></span><span class="rank-reward-copy"><strong>SR ' + rank + ' · ✦ ' + translate(feature.name) + '</strong><small>' + translate(feature.description) + '</small><small class="rank-reward-state">LOCKED</small></span></article>'
      );
    }
    $('#rank-up-unlocks').innerHTML = milestoneCards.length
      ? '<strong class="slot-level-reveal-heading">RANK REWARDS</strong>' + milestoneCards.join('')
      : '<small>No new rank rewards in this range.</small>';

    $('#rank-up-queue').textContent = count > 1 ? count + ' Save Rank increases · one confirmation' : 'Save Rank increased';

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    animateRankSequence(from, to);
    if (!reducedMotion()) {
      const card = modal.querySelector('.rank-up-card');
      card.classList.remove('rank-up-enter');
      void card.offsetWidth;
      card.classList.add('rank-up-enter');
    }
  }

  function enqueue(currentRank) {
    const state = getState();
    const rank = Math.max(1, Math.floor(Number(currentRank) || 1));
    if (lastObservedSaveRank === null) lastObservedSaveRank = rank;
    if (rank > lastObservedSaveRank) {
      state.pendingSaveRankReveals = enqueueSaveRankReveals(
        state.pendingSaveRankReveals, lastObservedSaveRank, rank
      );
      lastObservedSaveRank = rank;
      queueWrite = queueWrite.then(() => persist());
    } else {
      state.pendingSaveRankReveals = normalizePendingSaveRankReveals(state.pendingSaveRankReveals);
    }
    void showNextSaveRankReveal();
  }

  function renderSaveRank() {
    const state = getState();
    const rankState = state?.saveRank || { rank: 1, exp: 0, lifetimeExp: 0 };
    const rank = Math.max(1, Number(rankState.rank) || 1);
    const threshold = rank >= MAX_SAVE_RANK ? SAVE_RANK_GEM_CONVERSION_RATE : saveRankThreshold(rank);
    enqueue(rank);

    const exp = Math.max(0, Number(rankState.exp) || 0);
    const percent = Math.min(100, exp / threshold * 100);
    const progressModel = {
      rank, exp, threshold, percent,
      levelLabel:translate('SR {rank}', { rank }),
      expLabel:translate('{current} / {target} EXP', { current:format(exp), target:format(threshold) }),
      nextLabel:format(Math.max(0, threshold-exp))+' '+translate(rank>=MAX_SAVE_RANK?'EXP to +1 Gem':'EXP to SR {rank}',{rank:rank+1}),
      lifetimeLabel:format(rankState.lifetimeExp||0)
    };
    if (typeof onProgress === 'function') onProgress(progressModel);
    else {
      const level=$('#save-rank-level'),progress=$('#save-rank-progress-fill'),expLabel=$('#save-rank-exp'),next=$('#save-rank-next'),total=$('#save-rank-lifetime');
      if(level){level.textContent=progressModel.levelLabel;fitCounterText(level);}
      if(progress)progress.style.width=percent.toFixed(2)+'%';
      if(expLabel){expLabel.textContent=progressModel.expLabel;fitCounterText(expLabel);}
      if(next){next.textContent=progressModel.nextLabel;fitCounterText(next);}
      if(total){total.textContent=progressModel.lifetimeLabel;fitCounterText(total);}
    }
    const worlds = $('#open-worlds');
    if (worlds) worlds.classList.remove('hidden');
    const unlocks = $('#save-rank-unlocks');
    const screen = document.querySelector?.('.save-rank-screen');
    if (screen) screen.classList.toggle('is-reduced-motion', reducedMotion());
    if (unlocks) {
      const roadmapModel = buildSaveRankRoadmapModel({ rank, translate });
      if (typeof onRoadmap === 'function') onRoadmap(roadmapModel);
      else {
        const roadmapMarkup = buildSaveRankRoadmap({ rank, exp, worldState: state?.worldState, format, translate });
        if (unlocks !== lastRoadmapElement || roadmapMarkup !== lastRoadmapMarkup || unlocks.childElementCount === 0) {
          unlocks.innerHTML = roadmapMarkup;
          lastRoadmapElement = unlocks;
          lastRoadmapMarkup = roadmapMarkup;
        }
      }
      const roadmapLabel = translate('Save Rank roadmap, current rank {rank}', { rank });
      if (unlocks.getAttribute('aria-label') !== roadmapLabel) unlocks.setAttribute('aria-label', roadmapLabel);
    }
    bindRoadmap();
  }

  return {
    renderSaveRank,
    showNextSaveRankReveal,
    closeRankDetails: () => { const detail = $('#save-rank-detail'); if (detail) detail.hidden = true; },
    renderSaveSlotProgression: () => {},
    showNextSaveSlotReveal: showNextSaveRankReveal
  };
}
