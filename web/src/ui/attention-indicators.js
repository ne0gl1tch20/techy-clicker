// Small navigation attention badges derived from existing event, achievement and notification state.
import { getVisibleEventContent } from '../core/events.js';
export function createAttentionIndicators({ $, getState, hasUnreadEventContent, getNotifications, translate = value => value }) {
function renderAttentionIndicators() {
  const state = getState();
  const moreNeedsAttention = Object.values(state?.achievementStates || {}).some(item => item?.status === 'claimable');
  const unreadEvents = hasUnreadEventContent(state, getVisibleEventContent(state));
  const unreadNotifications = getNotifications(state, { includeRead: false }).length;
  const setIndicator = (node, visible, activeLabel, inactiveLabel) => {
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
    node.setAttribute('aria-label', visible ? activeLabel : inactiveLabel);
    node.dataset.attention = visible ? 'true' : 'false';
  };
  const moreLabel = translate('More');
  const achievementsLabel = translate('Achievements, reward ready to claim');
  setIndicator(document.querySelector('.nav-item[data-page="more"]'), moreNeedsAttention, `${moreLabel}, ${achievementsLabel}`, moreLabel);
  setIndicator($('#open-achievements'), moreNeedsAttention, achievementsLabel, translate('Achievements'));
  setIndicator($('#open-events'), unreadEvents, `${translate('Events')}, unread new content`, translate('Events'));
  setIndicator($('#open-notifications'), unreadNotifications > 0, `${translate('Notifications')}, unread items`, translate('Notifications'));
}

  return { renderAttentionIndicators };
}
