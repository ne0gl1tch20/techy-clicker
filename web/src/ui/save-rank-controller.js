import { saveRankThreshold, saveSlotLevelThreshold, normalizeSaveSlotProgression, SLOT_PROGRESSION_PERKS } from '../core/progression.js';
import {
  enqueueSaveRankReveals,
  normalizePendingSaveRankReveals
} from '../core/save-rank-reveals.js';

export function createSaveRankController({
  $, document, getState, getSettings, format, translate, persist
}) {
  let lastObservedSaveRank = null;
  let activeProgressionReveal = false;
  let activeSaveRankThrough = null;
  let activeSlotLevelThrough = null;
  let queueWrite = Promise.resolve();

  async function showNextProgressionReveal() {
    if (activeProgressionReveal) return;
    try { await queueWrite; } catch {
      try { await persist(); queueWrite = Promise.resolve(); } catch { return; }
    }

    let state = getState();
    let rankQueue = normalizePendingSaveRankReveals(state?.pendingSaveRankReveals);
    let slotProgression = normalizeSaveSlotProgression(state?.slotProgression);
    state.pendingSaveRankReveals = rankQueue;
    state.slotProgression = slotProgression;
    if (!rankQueue.length && !slotProgression.pendingReveals.length) return;

    // Make both queues durable before presenting the shared progression popup.
    if (slotProgression.pendingReveals.length) {
      try { await persist(); } catch { return; }
    }
    state = getState();
    rankQueue = normalizePendingSaveRankReveals(state?.pendingSaveRankReveals);
    slotProgression = normalizeSaveSlotProgression(state?.slotProgression);
    state.pendingSaveRankReveals = rankQueue;
    state.slotProgression = slotProgression;
    if (activeProgressionReveal || (!rankQueue.length && !slotProgression.pendingReveals.length)) return;

    let modal = $('#progression-up-modal');
    if (!modal) {
      document.body.insertAdjacentHTML('beforeend', '<div id="progression-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="progression-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PROGRESSION UNLOCKED</span><div class="rank-up-emblem">UP</div><h2 id="progression-up-title">PROGRESSION LEVEL UP</h2><div id="progression-rank-section"><strong id="rank-up-value"></strong><p id="rank-up-description"></p><div id="rank-up-unlocks" class="slot-level-reveal-perks"></div></div><div id="progression-slot-section"><strong id="slot-level-up-value"></strong><p id="slot-level-up-description"></p><div id="slot-level-up-perks" class="slot-level-reveal-perks"></div></div><button type="button" class="buy-button" id="progression-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="progression-up-queue"></small></section></div>');
      modal = $('#progression-up-modal');
      $('#progression-up-continue').addEventListener('click', async () => {
        const button = $('#progression-up-continue');
        if (button.disabled || !activeProgressionReveal) return;
        button.disabled = true;
        const current = getState();
        const beforeRanks = normalizePendingSaveRankReveals(current.pendingSaveRankReveals);
        const beforeSlots = normalizeSaveSlotProgression(current.slotProgression);
        const rankThrough = activeSaveRankThrough;
        const slotThrough = activeSlotLevelThrough;
        current.pendingSaveRankReveals = rankThrough === null
          ? beforeRanks
          : beforeRanks.filter(rank => rank > rankThrough);
        current.slotProgression = slotThrough === null
          ? beforeSlots
          : { ...beforeSlots, pendingReveals: beforeSlots.pendingReveals.filter(level => level > slotThrough) };
        try {
          await persist();
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          activeProgressionReveal = false;
          activeSaveRankThrough = null;
          activeSlotLevelThrough = null;
          button.disabled = false;
          await showNextProgressionReveal();
        } catch {
          current.pendingSaveRankReveals = beforeRanks;
          current.slotProgression = beforeSlots;
          button.disabled = false;
          const rankDescription = $('#rank-up-description');
          const slotDescription = $('#slot-level-up-description');
          if (rankDescription) rankDescription.textContent = 'Could not save this progression update. Tap CONTINUE to retry.';
          if (slotDescription) slotDescription.textContent = 'Could not save this progression update. Tap CONTINUE to retry.';
        }
      });
    }

    activeProgressionReveal = true;
    const hasRanks = rankQueue.length > 0;
    const hasSlots = slotProgression.pendingReveals.length > 0;
    const rankFrom = hasRanks ? Math.max(1, rankQueue[0] - 1) : null;
    const rankTo = hasRanks ? rankQueue[rankQueue.length - 1] : null;
    const rankCount = rankQueue.length;
    const slotFrom = hasSlots ? Math.max(1, slotProgression.pendingReveals[0] - 1) : null;
    const slotTo = hasSlots ? slotProgression.pendingReveals[slotProgression.pendingReveals.length - 1] : null;
    activeSaveRankThrough = rankTo;
    activeSlotLevelThrough = slotTo;

    const rankSection = $('#progression-rank-section');
    const slotSection = $('#progression-slot-section');
    if (rankSection) rankSection.classList.toggle('hidden', !hasRanks);
    if (slotSection) slotSection.classList.toggle('hidden', !hasSlots);
    if (hasRanks) {
      $('#rank-up-value').textContent = rankCount > 1
        ? 'SAVE RANK ' + rankFrom + ' → ' + rankTo
        : 'SAVE RANK ' + rankTo;
      $('#rank-up-description').textContent = rankCount > 1
        ? 'You gained ' + rankCount + ' Save Ranks. All progression and EXP overflow are preserved.'
        : rankTo === 10
          ? 'Worlds and Candy World are now unlocked.'
          : rankTo === 20
            ? 'Cosmic World is now unlocked.'
            : 'Your Save Rank increased. EXP overflow is preserved.';
      const unlocks = [];
      if (rankFrom < 10 && rankTo >= 10) unlocks.push('<article><strong>SR 10 · Worlds + Candy World</strong><small>Worlds destination and Candy World unlocked permanently.</small></article>');
      if (rankFrom < 20 && rankTo >= 20) unlocks.push('<article><strong>SR 20 · Cosmic World</strong><small>Cosmic World unlocked permanently.</small></article>');
      $('#rank-up-unlocks').innerHTML = rankCount > 1
        ? '<strong class="slot-level-reveal-heading">SAVE RANK UNLOCKS</strong>' + (unlocks.length ? unlocks.join('') : '<small>No new milestone unlocks in this rank range.</small>')
        : '';
    }
    if (hasSlots) {
      $('#slot-level-up-value').textContent = 'SAVE SLOT LEVEL ' + slotFrom + ' → ' + slotTo;
      $('#slot-level-up-description').textContent = 'Your save slot gained ' + (slotTo - slotFrom) + ' levels. Slot progression and perks are preserved.';
      const perks = SLOT_PROGRESSION_PERKS.filter(perk => perk.level > slotFrom && perk.level <= slotTo);
      $('#slot-level-up-perks').innerHTML = perks.length
        ? '<strong class="slot-level-reveal-heading">SAVE SLOT PERKS</strong>' + perks.map(perk => '<article><strong>Level ' + perk.level + ' · ' + translate(perk.name) + '</strong><small>' + translate(perk.description) + '</small></article>').join('')
        : '<small>No new save slot perks in this level range.</small>';
    }
    const total = rankCount + (hasSlots ? slotTo - slotFrom : 0);
    $('#progression-up-queue').textContent = hasRanks && hasSlots
      ? 'Both progression updates are ready. One confirmation clears both.'
      : hasRanks ? (rankCount > 1 ? rankCount + ' Save Rank increases' : 'Save Rank increased')
        : (slotTo - slotFrom) + ' Save Slot levels gained';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    if (!getSettings()?.reducedMotion) {
      const card = modal.querySelector('.rank-up-card');
      card.classList.remove('rank-up-enter');
      void card.offsetWidth;
      card.classList.add('rank-up-enter');
    }
  }

  async function showNextSaveRankReveal() {
    return showNextProgressionReveal();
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
    void showNextProgressionReveal();
  }


  async function showNextSaveSlotReveal() {
    return showNextProgressionReveal();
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
    void showNextProgressionReveal();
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
