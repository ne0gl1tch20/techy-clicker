/** Pure rules for game-state changes that currently have a player-facing notification. */
function localDayKey(timestamp) {
  const date = new Date(timestamp);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function nextLocalMidnight(timestamp) {
  const date = new Date(timestamp);
  date.setHours(24, 0, 0, 0);
  return date.getTime();
}
export function evaluateNotificationRules({ eventView, state, now = Date.now(), translate = value => value } = {}) {
  const candidates = [];
  if (eventView?.enabled && Array.isArray(eventView.tasks)) {
    candidates.push(...eventView.tasks
      .filter(task => task && task.complete && !task.claimed && typeof task.id === 'string')
      .map(task => ({
        type: 'event',
        title: translate('Event reward ready'),
        body: translate('{task} is complete. Open Events to review and claim its Gem reward.', { task: task.title || task.id }),
        dedupeKey: 'beta-reward:' + task.id,
        priority: 'high',
        action: { page: 'events' }
      })));
  }
  const today = localDayKey(now);
  if (state?.lastDailyDay === today) {
    const deliverAt = nextLocalMidnight(now);
    const tomorrow = localDayKey(deliverAt);
    candidates.push({
      id: 'daily-objective-ready-' + tomorrow,
      type: 'reminder',
      title: translate('Daily reward ready'),
      body: translate('A new daily check-in reward is ready. Open Objectives to claim it.'),
      createdAt: now,
      deliverAt,
      expiresAt: deliverAt + 24 * 60 * 60_000,
      dedupeKey: 'daily-objective-ready:' + tomorrow,
      priority: 'normal',
      action: { page: 'objectives' }
    });
  }
  return candidates;
}
