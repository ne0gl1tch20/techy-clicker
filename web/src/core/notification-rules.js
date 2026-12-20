/** Pure rules for game-state changes that currently have a player-facing notification. */
export function evaluateNotificationRules({ eventView, translate = value => value } = {}) {
  if (!eventView?.enabled || !Array.isArray(eventView.tasks)) return [];
  return eventView.tasks.filter(task => task && task.complete && !task.claimed && typeof task.id === 'string').map(task => ({
    type: 'event',
    title: translate('Event reward ready'),
    body: translate('{task} is complete. Open Events to review and claim its Gem reward.', { task: task.title || task.id }),
    dedupeKey: 'beta-reward:' + task.id,
    priority: 'high',
    action: { page: 'events' }
  }));
}
