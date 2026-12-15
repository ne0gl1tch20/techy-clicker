import { saveRankThreshold, saveSlotLevelThreshold, normalizeSaveSlotProgression, SLOT_PROGRESSION_PERKS } from '../core/progression.js';
import {
  enqueueSaveRankReveals,
  consumeNextSaveRankReveal,
  normalizePendingSaveRankReveals
} from '../core/save-rank-reveals.js';

export function createSaveRankController({
  $, document, getState, getSettings, format, translate, persist
}) {
  let lastObservedSaveRank = null;
  let activeReveal = false;
  let activeRevealThrough = null;
  let queueWrite = Promise.resolve();
  let activeSlotReveal = false;
  let slotRevealPending = false;
  let activeSlotRevealThrough = null;

  async function showNextSaveRankReveal() {
    if (activeReveal) return;
    // A new rank must be safely stored before its reveal is allowed to appear.
    try { await queueWrite; } catch {
      // Retry a transient storage failure on the next render instead of stranding the queue.
      try { await persist(); queueWrite = Promise.resolve(); } catch { return; }
    }
    if (activeReveal) return;

    const state = getState();
    const queued = normalizePendingSaveRankReveals(state?.pendingSaveRankReveals);
    state.pendingSaveRankReveals = queued;
    if (!queued.length) return;

    const rank = queued[0];
    let modal = $('#save-rank-up-modal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', '<div id="save-rank-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="rank-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PROGRESSION UNLOCKED</span><div class="rank-up-emblem">SR</div><h2 id="rank-up-title">SAVE RANK UP</h2><strong id="rank-up-value"></strong><p id="rank-up-description">Your progress carries forward. Keep building your network.</p><div id="rank-up-unlocks" class="slot-level-reveal-perks"></div><button type="button" class="buy-button" id="rank-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="rank-up-queue"></small></section></div>');
      modal = $('#save-rank-up-modal');
      $('#rank-up-continue').addEventListener('click', async () => {
        const button = $('#rank-up-continue');
        if (button.disabled || !activeReveal) return;
        button.disabled = true;
        const currentState = getState();
        const before = normalizePendingSaveRankReveals(currentState.pendingSaveRankReveals);
        const throughRank = activeRevealThrough;
        if (throughRank === null || throughRank === undefined || !before.length) {
          activeReveal = false;
          activeRevealThrough = null;
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          button.disabled = false;
          return;
        }
        // Consume the complete range represented by this summary. Ranks added
        // while the popup is open remain queued for the next summary.
        currentState.pendingSaveRankReveals = before.filter(rank => rank > throughRank);
        try {
          await persist();
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          activeReveal = false;
          activeRevealThrough = null;
          button.disabled = false;
          await showNextSaveRankReveal();
        } catch (error) {
          // Keep the same reveal pending if saving fails. A retry cannot lose a rank.
          currentState.pendingSaveRankReveals = before;
          button.disabled = false;
          const description = $('#rank-up-description');
          if (description) description.textContent = 'Could not save this progression update. Please tap CONTINUE to retry.';
        }
      });
    }

    // Re-check after asynchronous persistence in case another render changed the queue.
    const latestQueue = normalizePendingSaveRankReveals(getState()?.pendingSaveRankReveals);
    if (activeReveal || !latestQueue.length) return;
    activeReveal = true;
    const fromRank = Math.max(1, latestQueue[0] - 1);
    const throughRank = latestQueue[latestQueue.length - 1];
    const rankUps = latestQueue.length;
    activeRevealThrough = throughRank;
    const unlocks = [];
    if (fromRank < 10 && throughRank >= 10) unlocks.push('<article><strong>SR 10 · Worlds + Candy World</strong><small>Worlds destination and Candy World unlocked permanently.</small></article>');
    if (fromRank < 20 && throughRank >= 20) unlocks.push('<article><strong>SR 20 · Cosmic World</strong><small>Cosmic World unlocked permanently.</small></article>');
    $('#rank-up-value').textContent = rankUps > 1
      ? 'SAVE RANK ' + fromRank + ' → ' + throughRank
      : 'SAVE RANK ' + throughRank;
    $('#rank-up-description').textContent = rankUps > 1
      ? 'You gained ' + rankUps + ' Save Ranks. All progression and EXP overflow are preserved.'
      : throughRank === 10
        ? 'Worlds and Candy World are now unlocked.'
        : throughRank === 20
          ? 'Cosmic World is now unlocked.'
          : 'Your Save Rank increased. EXP overflow is preserved.';
    const unlockList = $('#rank-up-unlocks');
    if (unlockList) unlockList.innerHTML = rankUps > 1
      ? '<strong class="slot-level-reveal-heading">UNLOCKS & PERKS</strong>' + (unlocks.length ? unlocks.join('') : '<small>No new milestone unlocks in this rank range.</small>')
      : '';
    $('#rank-up-queue').textContent = rankUps > 1 ? rankUps + ' rank-ups summarized' : '';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    if (!getSettings()?.reducedMotion) {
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


  async function showNextSaveSlotReveal() {
    if (activeSlotReveal || slotRevealPending) return;
    const state = getState();
    const progression = normalizeSaveSlotProgression(state?.slotProgression);
    state.slotProgression = progression;
    if (!progression.pendingReveals.length) return;
    slotRevealPending = true;
    try {
      // The level and its queued reveal must be durable before the animation appears.
      await persist();
    } catch {
      slotRevealPending = false;
      return;
    }
    const latest = normalizeSaveSlotProgression(getState()?.slotProgression);
    getState().slotProgression = latest;
    if (!latest.pendingReveals.length || activeSlotReveal) {
      slotRevealPending = false;
      return;
    }
    let modal = $('#slot-level-up-modal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', '<div id="slot-level-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="slot-level-up-title" aria-hidden="true"><section class="rank-up-card slot-level-up-card"><span class="kicker" id="slot-level-up-kicker"></span><div class="rank-up-emblem">LV</div><h2 id="slot-level-up-title"></h2><strong id="slot-level-up-value"></strong><p id="slot-level-up-description"></p><div id="slot-level-up-perks" class="slot-level-reveal-perks"></div><button type="button" class="buy-button" id="slot-level-up-continue"><b id="slot-level-up-close-label"></b></button><small class="rank-up-queue" id="slot-level-up-queue"></small></section></div>');
      modal = $('#slot-level-up-modal');
      $('#slot-level-up-continue').addEventListener('click', async () => {
        const button = $('#slot-level-up-continue');
        if (button.disabled || !activeSlotReveal) return;
        button.disabled = true;
        const current = getState();
        const before = normalizeSaveSlotProgression(current.slotProgression);
        const level = activeSlotRevealThrough;
        if (level === null || level === undefined) {
          activeSlotReveal = false;
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          button.disabled = false;
          slotRevealPending = false;
          return;
        }
        current.slotProgression = { ...before, pendingReveals: before.pendingReveals.filter(pendingLevel => pendingLevel > level) };
        try {
          await persist();
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          activeSlotReveal = false;
          activeSlotRevealThrough = null;
          button.disabled = false;
          slotRevealPending = false;
          await showNextSaveSlotReveal();
        } catch {
          current.slotProgression = before;
          button.disabled = false;
          const description = $('#slot-level-up-description');
          if (description) description.textContent = translate('Could not save this progression update. Tap to close to retry.');
        }
      });
    }
    const queue = normalizeSaveSlotProgression(getState()?.slotProgression).pendingReveals;
    if (!queue.length) {
      slotRevealPending = false;
      return;
    }
    const fromLevel = Math.max(1, queue[0] - 1);
    const level = queue[queue.length - 1];
    activeSlotRevealThrough = level;
    const perks = SLOT_PROGRESSION_PERKS.filter(perk => perk.level > fromLevel && perk.level <= level);
    $('#slot-level-up-kicker').textContent = translate('SAVE SLOT PROGRESSION');
    $('#slot-level-up-title').textContent = translate('LEVEL UP');
    $('#slot-level-up-close-label').textContent = translate('TAP TO CLOSE');
    activeSlotReveal = true;
    slotRevealPending = false;
    $('#slot-level-up-value').textContent = translate('Level {level}', { level: fromLevel }) + ' → ' + translate('Level {level}', { level });
    $('#slot-level-up-description').textContent = translate('Your save slot reached level {level}. Its progress is stored independently from Save Rank.', { level });
    $('#slot-level-up-perks').innerHTML = perks.length
      ? '<strong class="slot-level-reveal-heading">' + translate('Perks') + '</strong>' + perks.map(perk => '<article><strong>' + translate('Level {level}', { level: perk.level }) + ' · ' + translate(perk.name) + '</strong><small>' + translate(perk.description) + '</small></article>').join('')
      : '<small>' + translate('No new perk at this level. Keep earning EXP for the next milestone.') + '</small>';
    $('#slot-level-up-queue').textContent = '';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    if (!getSettings()?.reducedMotion) {
      const card = modal.querySelector('.rank-up-card');
      card.classList.remove('rank-up-enter');
      void card.offsetWidth;
      card.classList.add('rank-up-enter');
    }
  }

  function renderSaveSlotProgression() {
    const state = getState();
    const progression = normalizeSaveSlotProgression(state?.slotProgression);
    state.slotProgression = progression;
    const level = progression.level;
    const threshold = saveSlotLevelThreshold(level);
    const percent = Math.min(100, progression.exp / threshold * 100);
    const setText = (selector, value) => { const element = $(selector); if (element) element.textContent = value; };
    setText('#slot-level', translate('Level {level}', { level }));
    const bar = $('#slot-level-progress-fill');
    if (bar) bar.style.width = percent.toFixed(2) + '%';
    setText('#slot-level-exp', translate('{current} / {target} EXP', { current: format(progression.exp), target: format(threshold) }));
    setText('#slot-level-next', translate('{amount} EXP to Level {level}', { amount: format(Math.max(0, threshold - progression.exp)), level: level + 1 }));
    setText('#slot-level-lifetime', format(progression.lifetimeExp));
    const perkList = $('#slot-level-perks');
    if (perkList) {
      const unlocked = SLOT_PROGRESSION_PERKS.filter(perk => perk.level <= level);
      const next = SLOT_PROGRESSION_PERKS.find(perk => perk.level > level);
      perkList.innerHTML = unlocked.map(perk => '<article class="slot-perk-card"><strong>' + translate(perk.name) + '</strong><small>' + translate(perk.description) + '</small><span>' + translate('Unlocked at Level {level}', { level: perk.level }) + '</span></article>').join('') +
        (next ? '<article class="slot-perk-card slot-perk-next"><strong>' + translate('Next: {name}', { name: translate(next.name) }) + '</strong><small>' + translate(next.description) + '</small><span>' + translate('Unlocks at Level {level}', { level: next.level }) + '</span></article>' : '');
    }
    void showNextSaveSlotReveal();
  }

  function renderSaveRank() {
    const state = getState();
    renderSaveSlotProgression();
    const rankState = state?.saveRank || { rank: 1, exp: 0, lifetimeExp: 0 };
    const rank = Math.max(1, Number(rankState.rank) || 1);
    const threshold = saveRankThreshold(rank);
    enqueue(rank);

    const exp = Math.max(0, Number(rankState.exp) || 0);
    const percent = Math.min(100, exp / threshold * 100);
    const level = $('#save-rank-level');
    const progress = $('#save-rank-progress-fill');
    const expLabel = $('#save-rank-exp');
    const next = $('#save-rank-next');

    if (level) level.textContent = translate('SR {rank}', { rank });
    if (progress) progress.style.width = percent.toFixed(2) + '%';
    if (expLabel) expLabel.textContent = translate('{current} / {target} EXP', {
      current: format(exp), target: format(threshold)
    });
    if (next) next.textContent = format(Math.max(0, threshold - exp)) + ' ' +
      translate('EXP to SR {rank}', { rank: rank + 1 });

    const total = $('#save-rank-lifetime');
    if (total) total.textContent = format(rankState.lifetimeExp || 0);
    const worlds = $('#open-worlds');
    if (worlds) worlds.classList.toggle('hidden', rank < 10);
    const unlocks = $('#save-rank-unlocks');
    if (unlocks) {
      unlocks.innerHTML =
        '<article class="world-card ' + (rank >= 10 ? 'world-unlocked' : 'world-locked') +
        '"><strong>' + translate('SR 10 · Worlds + Candy World') + '</strong><small>' +
        (rank >= 10 ? translate('UNLOCKED') : translate('Reach Save Rank 10 to unlock')) +
        '</small></article><article class="world-card ' +
        (rank >= 20 ? 'world-unlocked' : 'world-locked') +
        '"><strong>' + translate('SR 20 · Cosmic World') + '</strong><small>' +
        (rank >= 20 ? translate('UNLOCKED') : translate('Reach Save Rank 20 to unlock')) +
        '</small></article>';
    }
  }

  return { renderSaveRank, showNextSaveRankReveal, renderSaveSlotProgression, showNextSaveSlotReveal };
}
