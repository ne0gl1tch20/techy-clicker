// Mailbox view-model adapter. Notification state and reward delivery remain in core.
export function createNotificationRenderer({ getState, format, t, getNotifications, getFilter, onModel }) {
  const renderNotificationCenter = () => {
    const all = getNotifications(getState());
    const filter = getFilter();
    const unread = all.filter(item => !item.readAt).length;
    const claimable = all.filter(item => item.rewards && !item.claimedAt).length;
    const filtered = filter === 'all' ? all : all.filter(item =>
      filter === 'unread' ? !item.readAt :
      filter === 'rewards' ? item.rewards && !item.claimedAt :
      item.type === filter
    );
    onModel?.({
      all, filtered, filter, unread, claimable,
      filterLabels: {
        all: t('Notifications'), unread: t('0 unread').replace('0', String(unread)),
        rewards: t('REWARD READY'), event: t('Events'), system: t('DATA & SYSTEM')
      },
      emptyText: all.length ? 'Nothing in this mailbox category.' : 'Your mailbox is empty. Game updates, event letters and reward deliveries will appear here.',
      format
    });
  };
  return { renderNotificationCenter };
}
