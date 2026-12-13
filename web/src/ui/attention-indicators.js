// Small navigation attention badges derived from existing event, achievement and notification state.
export function createAttentionIndicators({ $, getState, getEventView, hasUnreadEventContent, getNotifications }) {
function getVisibleEventContent(state) {
  const view = getEventView(state);
  if (!view.enabled) return [];
  const items = [];
  if (view.seasonal) items.push({
    id: 'seasonal-' + view.seasonal.id,
    contentVersion: [view.seasonal.name, view.seasonal.subtitle, view.seasonal.dates].join('|')
  });
  items.push({ id: 'beta-program', contentVersion: 'beta-program-v1' });
  return items;
}
function renderAttentionIndicators() {
  const state = getState();
  const moreNeedsAttention = Object.values(state?.achievementStates || {}).some(item => item?.status === 'claimable');
  const unreadEvents = hasUnreadEventContent(state, getVisibleEventContent(state));
  const unreadNotifications = getNotifications(state, { includeRead: false }).length;
  const setIndicator = (node, visible, label) => {
    if (!node) return;
    let badge = node.querySelector('.attention-indicator');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'attention-indicator hidden';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '!';
      node.append(badge);
    }
    badge.classList.toggle('hidden', !visible);
    node.setAttribute('aria-label', visible ? label : label.replace(/, .*/, ''));
    node.dataset.attention = visible ? 'true' : 'false';
  };
  setIndicator(document.querySelector('.nav-item[data-page="more"]'), moreNeedsAttention, 'More, achievements need attention');
  setIndicator($('#open-achievements'), moreNeedsAttention, 'Achievements, reward ready to claim');
  setIndicator($('#open-events'), unreadEvents, 'Events, new content unread');
  setIndicator($('#open-notifications'), unreadNotifications > 0, 'Notifications, unread items');
}

  return { renderAttentionIndicators };
}
