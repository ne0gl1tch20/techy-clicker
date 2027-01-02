import { createElement as h, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { icon } from '../icons.js';

const entries = [
  ['open-profile', 'user-round', 'My Profile', 'View and edit your player identity, picture and bio', 'profile'],
  ['open-objectives', 'cpu', 'Objectives', 'Daily and weekly goals, Gem rewards and a 28-day progression track', 'objectives'],
  [null, 'book-open', 'Generator Encyclopedia', 'Browse generator tiers, ownership and live production', 'generator-encyclopedia'],
  [null, 'database', 'Save Rank', "Your save's long-term level. Earn EXP through meaningful gameplay and reach thresholds to rank up.", 'save-rank'],
  ['open-worlds', 'cloud', 'Worlds', 'Explore planets, unlock new worlds and travel between their independent economies', 'worlds'],
  [null, 'paw-print', 'Pets', 'Collect, equip and care for your companions.', 'pets'],
  [null, 'chart', 'Statistics', 'Lifetime progress and production breakdown', 'stats'],
  ['open-achievements', 'scale', 'Achievements', 'Track milestones and claim Gems + Save Rank EXP', 'achievements'],
  ['open-minigames', 'brain', 'Minigames', 'Play arcade challenges and earn Gems', 'minigames'],
  ['open-changelog', 'history', 'Changelog', 'Explore the complete project update history', 'changelog'],
  [null, 'archive', 'Encyclopedia', 'Understand game mechanics, progression, collection and world lore', 'tutorials'],
  ['open-weather', 'cloud-rain', 'Weather', 'Animated sky and seasonal atmosphere behind the game interface.', 'weather'],
  ['open-events', 'calendar-days', 'Events', 'Explore seasonal celebrations and beta rewards', 'events'],
  ['open-notifications', 'mail', 'Mailbox', 'Read game updates, event letters and reward deliveries, then claim attached rewards', 'notifications'],
  ['open-settings', 'settings', 'Settings', 'Motion, effects, haptics and local save', 'settings']
];

const attentionPageByMenuPage = {
  achievements: 'achievements',
  events: 'events',
  notifications: 'notifications'
};

export function MoreMenuView({
  onNavigate, onProfile, onEvents, onSettings, saveRank = 1, attention = {}
}) {
  const { t: translate } = useTranslation();
  return h(Fragment, null,
    h('h3', { key: 'heading' }, translate('GAME & APP')),
    ...entries.map(([id, iconName, title, description, page]) => {
      const attentionKey = attentionPageByMenuPage[page];
      const indicator = attentionKey ? attention[attentionKey] : null;
      const visible = Boolean(indicator?.visible);
      return h('button', {
        type: 'button', key: page, id: id || undefined,
        className: 'more-action' + (page === 'worlds' ? ' hidden' : '') + (page === 'pets' && saveRank < 5 ? ' is-locked' : ''),
        disabled: page === 'pets' && saveRank < 5,
        'data-nav': ['profile','events','settings'].includes(page) ? undefined : page,
        'data-attention': attentionKey ? String(visible) : undefined,
        'aria-label': indicator?.label,
        onClick: page === 'profile' ? onProfile : page === 'events' ? undefined : page === 'settings' ? onSettings : () => onNavigate(page)
      },
        h('span', { className: 'more-action-icon', dangerouslySetInnerHTML: { __html: icon(iconName, 20) } }),
        h('span', null, h('b', null, translate(title)), h('small', null, translate(page === 'pets' && saveRank < 5 ? 'Unlocks at Save Rank 5.' : description))),
        attentionKey ? h('span', {
          className: 'attention-indicator' + (visible ? '' : ' hidden'),
          'aria-hidden': 'true'
        }, '!') : null,
        h('span', { className: 'more-chevron' }, '›')
      );
    })
  );
}
