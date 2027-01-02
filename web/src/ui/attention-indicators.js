// Small navigation attention badges derived from existing event, achievement and notification state.
import { getVisibleEventContent } from '../core/events.js';

export function createAttentionIndicators({
  $, getState, getEventView, hasUnreadEventContent, getNotifications,
  onMoreMenuAttention, translate = value => value
}) {
  function renderAttentionIndicators() {
    const state = getState();
    const moreNeedsAttention = Object.values(state?.achievementStates || {}).some(item => item?.status === 'claimable');
    const unreadEvents = hasUnreadEventContent(state, getVisibleEventContent(state));
    const eventView = getEventView(state);
    const claimableEventRewards = Boolean(eventView?.enabled && eventView.tasks?.some(task => task.complete && !task.claimed));
    const eventsNeedAttention = unreadEvents || claimableEventRewards;
    const notifications = getNotifications(state, { includeRead: true });
    const notificationsNeedAttention = notifications.some(item => !item.readAt || (item.rewards && !item.claimedAt));

    // The bottom navigation is static HTML. More Menu actions are React-owned and
    // receive their indicator state as props so React remains their sole DOM owner.
    const setStaticIndicator = (node, visible, activeLabel, inactiveLabel) => {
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
    setStaticIndicator(
      document.querySelector('.nav-item[data-page="more"]'),
      moreNeedsAttention,
      `${moreLabel}, ${achievementsLabel}`,
      moreLabel
    );

    const eventsLabel = unreadEvents
      ? translate('Events, new content unread')
      : `${translate('Events')}, ${translate('REWARD READY')}`;

    onMoreMenuAttention?.({
      achievements: {
        visible: moreNeedsAttention,
        label: moreNeedsAttention ? achievementsLabel : translate('Achievements')
      },
      events: {
        visible: eventsNeedAttention,
        label: eventsNeedAttention ? eventsLabel : translate('Events')
      },
      notifications: {
        visible: notificationsNeedAttention,
        label: notificationsNeedAttention
          ? `${translate('Notifications')}, ${translate('REWARD READY')}`
          : translate('Notifications')
      }
    });
  }

  return { renderAttentionIndicators };
}
