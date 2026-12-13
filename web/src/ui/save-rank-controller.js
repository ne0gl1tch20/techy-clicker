import { saveRankThreshold } from '../core/progression.js';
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
  let queueWrite = Promise.resolve();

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
      document.body.insertAdjacentHTML('beforeend', '<div id="save-rank-up-modal" class="rank-up-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="rank-up-title" aria-hidden="true"><section class="rank-up-card"><span class="kicker">PROGRESSION UNLOCKED</span><div class="rank-up-emblem">SR</div><h2 id="rank-up-title">SAVE RANK UP</h2><strong id="rank-up-value"></strong><p id="rank-up-description">Your progress carries forward. Keep building your network.</p><button type="button" class="buy-button" id="rank-up-continue"><b>CONTINUE</b></button><small class="rank-up-queue" id="rank-up-queue"></small></section></div>');
      modal = $('#save-rank-up-modal');
      $('#rank-up-continue').addEventListener('click', async () => {
        const button = $('#rank-up-continue');
        if (button.disabled || !activeReveal) return;
        button.disabled = true;
        const currentState = getState();
        const before = normalizePendingSaveRankReveals(currentState.pendingSaveRankReveals);
        const consumed = consumeNextSaveRankReveal(before);
        if (consumed.rank === null) {
          activeReveal = false;
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          button.disabled = false;
          return;
        }
        currentState.pendingSaveRankReveals = consumed.remaining;
        try {
          await persist();
          modal.classList.add('hidden');
          modal.setAttribute('aria-hidden', 'true');
          activeReveal = false;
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
    const nextRank = latestQueue[0];
    $('#rank-up-value').textContent = 'SAVE RANK ' + nextRank;
    $('#rank-up-description').textContent = nextRank === 10
      ? 'Worlds and Candy World are now unlocked.'
      : nextRank === 20
        ? 'Cosmic World is now unlocked.'
        : 'Your Save Rank increased. EXP overflow is preserved.';
    $('#rank-up-queue').textContent = latestQueue.length > 1
      ? '+' + (latestQueue.length - 1) + ' more rank-up' + (latestQueue.length === 2 ? '' : 's') + ' queued'
      : '';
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

  return { renderSaveRank, showNextSaveRankReveal };
}
