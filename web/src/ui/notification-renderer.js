// Mailbox and notification-center page renderer.
export function createNotificationRenderer({ $, getState, format, t, getNotifications, getFilter, setFilter }) {
  const renderNotificationCenter = () => {
    const state = getState();
    const activeMailFilter = getFilter();
    const list = $('#notification-list');
      const count = $('#notification-unread-count');
      if (!list) return;
      const all = getNotifications(state);
      const unread = all.filter(item => !item.readAt).length;
      const claimable = all.filter(item => item.rewards && !item.claimedAt).length;
      if (count) count.textContent = t('0 unread').replace('0', String(unread));
      const markAll = $('#mail-mark-all-read'); if (markAll) { markAll.title = t('0 unread'); markAll.setAttribute('aria-label', t('0 unread')); }
      const claimAll = $('#mail-claim-all');
      if (claimAll) { claimAll.disabled = claimable === 0; claimAll.textContent = t('CLAIM REWARD') + (claimable ? ' · ' + claimable : ''); }
      list.replaceChildren();
      const filterLabels = { all: t('Notifications'), unread: t('0 unread'), rewards: t('REWARD READY'), event: t('Events'), system: t('DATA & SYSTEM') };
      document.querySelectorAll('[data-mail-filter]').forEach(button => { button.textContent = filterLabels[button.dataset.mailFilter] || button.textContent; button.classList.toggle('is-active', button.dataset.mailFilter === activeMailFilter); });
      const filtered = activeMailFilter === 'all' ? all : all.filter(item => activeMailFilter === 'unread' ? !item.readAt : activeMailFilter === 'rewards' ? item.rewards && !item.claimedAt : item.type === activeMailFilter);
      if (!filtered.length) {
        const empty = document.createElement('p');
        empty.className = 'notification-empty';
        empty.textContent = all.length ? 'Nothing in this mailbox category.' : 'Your mailbox is empty. Game updates, event letters and reward deliveries will appear here.';
        list.append(empty);
        return;
      }
      const icons = { reminder:'◷', event:'✦', achievement:'★', reward:'◇', nudge:'↗', system:'▣' };
      for (const item of filtered) {
        const card = document.createElement('article');
        card.className = 'notification-card mail-card' + (item.readAt ? ' is-read' : ' is-unread') + (item.rewards && !item.claimedAt ? ' has-attachment' : '');
        const heading = document.createElement('div'); heading.className = 'notification-card-heading';
        const emblem = document.createElement('span'); emblem.className = 'mail-emblem mail-' + item.type; emblem.textContent = icons[item.type] || '▣';
        const title = document.createElement('strong'); title.textContent = item.title;
        const type = document.createElement('span'); type.textContent = item.type.toUpperCase();
        const subject = document.createElement('div'); subject.className = 'mail-subject'; subject.append(emblem, title);
        heading.append(subject, type);
        const meta = document.createElement('small'); meta.className = 'mail-date'; meta.textContent = new Date(item.createdAt).toLocaleString();
        const body = document.createElement('p'); body.textContent = item.body;
        card.append(heading, meta, body);
        if (item.rewards) {
          const attachment = document.createElement('div'); attachment.className = 'mail-attachment';
          attachment.textContent = 'ATTACHMENTS  ·  ' + (item.rewards.gems ? '+' + format(item.rewards.gems) + ' Gems' : '') + (item.rewards.saveRankExp ? (item.rewards.gems ? '  ·  ' : '') + '+' + format(item.rewards.saveRankExp) + ' Save Rank EXP' : '');
          card.append(attachment);
        }
        const actions = document.createElement('div'); actions.className = 'notification-card-actions';
        if (item.rewards && !item.claimedAt) {
          const claim = document.createElement('button'); claim.className = 'buy-button mail-claim'; claim.dataset.mailClaim = item.id; claim.textContent = 'CLAIM REWARDS'; actions.append(claim);
        } else if (item.rewards && item.claimedAt) {
          const claimed = document.createElement('span'); claimed.className = 'mail-claimed'; claimed.textContent = '✓ CLAIMED'; actions.append(claimed);
        }
        if (item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page)) {
          const open = document.createElement('button'); open.className = 'text-button'; open.dataset.notificationOpen = item.id; open.textContent = 'OPEN'; actions.append(open);
        }
        if (!item.readAt) {
          const read = document.createElement('button'); read.className = 'text-button'; read.dataset.notificationRead = item.id; read.textContent = 'MARK READ'; actions.append(read);
        }
        const dismiss = document.createElement('button'); dismiss.className = 'text-button'; dismiss.dataset.notificationDismiss = item.id; dismiss.textContent = 'DELETE'; actions.append(dismiss);
        card.append(actions); list.append(card);
      }
  };
  return { renderNotificationCenter };
}
