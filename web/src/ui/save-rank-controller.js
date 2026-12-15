import { saveRankThreshold, getSaveRankPerks, SAVE_RANK_PERKS } from '../core/progression.js';
import {
  enqueueSaveRankReveals,
  normalizePendingSaveRankReveals
} from '../core/save-rank-reveals.js';

export function createSaveRankController({
  $, document, getState, getSettings, format, translate, persist
}) {
  let lastObservedSaveRank = null;
  let activeReveal = false;
  let activeRevealThrough = null;
  let queueWrite = Promise.resolve();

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
      document.body.insertAdjacentHTML('beforeend', '<div id="save-rank-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="rank-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PERMANENT PROGRESSION</span><div class="rank-up-emblem">SR</div><h2 id="rank-up-title">SAVE RANK UP</h2><strong id="rank-up-value"></strong><p id="rank-up-description"></p><div id="rank-up-unlocks" class="slot-level-reveal-perks"></div><button type="button" class="buy-button" id="rank-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="rank-up-queue"></small></section></div>');
      modal = $('#save-rank-up-modal');
      $('#rank-up-continue').addEventListener('click', async () => {
        const button = $('#rank-up-continue');
        if (button.disabled || !activeReveal) return;
        button.disabled = true;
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
      ? 'You gained ' + count + ' Save Ranks. All EXP overflow is preserved.'
      : to === 10
        ? 'Worlds and Candy World are now unlocked.'
        : to === 20
          ? 'Cosmic World is now unlocked.'
          : 'Your Save Rank increased. EXP overflow is preserved.';

    const unlocked = SAVE_RANK_PERKS.filter(perk => perk.rank > from && perk.rank <= to);
    const milestoneCards = unlocked.map(perk =>
      '<article><strong>SR ' + perk.rank + ' · ' + translate(perk.name) + '</strong><small>' + translate(perk.description) + '</small></article>'
    );
    if (from < 10 && to >= 10) milestoneCards.push('<article><strong>SR 10 · Worlds + Candy World</strong><small>Worlds destination and Candy World unlocked permanently.</small></article>');
    if (from < 20 && to >= 20) milestoneCards.push('<article><strong>SR 20 · Cosmic World</strong><small>Cosmic World unlocked permanently.</small></article>');
    $('#rank-up-unlocks').innerHTML = milestoneCards.length
      ? '<strong class="slot-level-reveal-heading">RANK REWARDS</strong>' + milestoneCards.join('')
      : '<small>No new rank rewards in this range.</small>';
    $('#rank-up-queue').textContent = count > 1 ? count + ' Save Rank increases · one confirmation' : 'Save Rank increased';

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

  function renderSaveRank() {
    const state = getState();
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
      const perkCards = SAVE_RANK_PERKS.map(perk =>
        '<article class="world-card ' + (rank >= perk.rank ? 'world-unlocked' : 'world-locked') + '"><strong>SR ' + perk.rank + ' · ' + translate(perk.name) + '</strong><small>' + translate(perk.description) + ' · ' + (rank >= perk.rank ? translate('UNLOCKED') : translate('Reach Save Rank {rank} to unlock', { rank: perk.rank })) + '</small></article>'
      );
      perkCards.push('<article class="world-card ' + (rank >= 10 ? 'world-unlocked' : 'world-locked') + '"><strong>SR 10 · Worlds + Candy World</strong><small>' + (rank >= 10 ? translate('UNLOCKED') : translate('Reach Save Rank 10 to unlock')) + '</small></article>');
      perkCards.push('<article class="world-card ' + (rank >= 20 ? 'world-unlocked' : 'world-locked') + '"><strong>SR 20 · Cosmic World</strong><small>' + (rank >= 20 ? translate('UNLOCKED') : translate('Reach Save Rank 20 to unlock')) + '</small></article>');
      unlocks.innerHTML = perkCards.join('');
    }
  }

  return {
    renderSaveRank,
    showNextSaveRankReveal,
    renderSaveSlotProgression: () => {},
    showNextSaveSlotReveal: showNextSaveRankReveal
  };
}
