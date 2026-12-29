import { createElement as h, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { icon } from '../icons.js';

const entries = [
  ['open-profile', 'user-round', 'My Profile', 'View and edit your player identity, picture and bio', 'profile'],
  ['open-objectives', 'cpu', 'Objectives', 'Daily and weekly goals, Gem rewards and a 28-day progression track', 'objectives'],
  [null, 'book-open', 'Generator Encyclopedia', 'Browse generator tiers, ownership and live production', 'generator-encyclopedia'],
  [null, 'database', 'Save Rank', "Your save's long-term level. Earn EXP through meaningful gameplay and reach thresholds to rank up.", 'save-rank'],
  ['open-worlds', 'cloud', 'Worlds', 'Explore planets, unlock new worlds and travel between their independent economies', 'worlds'],
  [null, 'sparkles', 'Wishes', 'Spend Gems to collect characters and discover perks', 'wishes'],
  [null, 'paw-print', 'Pets', 'Collect, equip and care for your companions.', 'pets'],
  [null, 'chart', 'Statistics', 'Lifetime progress and production breakdown', 'stats'],
  ['open-achievements', 'scale', 'Achievements', 'Track milestones and claim Gems + Save Rank EXP', 'achievements'],
  ['open-minigames', 'brain', 'Minigames', 'Play arcade challenges and earn Gems', 'minigames'],
  ['open-changelog', 'history', 'Changelog', 'Explore the complete project update history', 'changelog'],
  [null, 'archive', 'Encyclopedia', 'Understand game mechanics, progression, collection and world lore', 'tutorials'],
  ['open-events', 'calendar-days', 'Events', 'Explore seasonal celebrations and beta rewards', 'events'],
  ['open-notifications', 'mail', 'Mailbox', 'Read game updates, event letters and reward deliveries, then claim attached rewards', 'notifications'],
  ['open-settings', 'settings', 'Settings', 'Motion, effects, haptics and local save', 'settings']
];

export function MoreMenuView({ onNavigate, onProfile, onEvents, onSettings, saveRank = 1, isBrowser = false }) {
  const { t: translate } = useTranslation();
  return h(Fragment, null,
    h('h3', { key: 'heading' }, translate('GAME & APP')),
    isBrowser ? h('section', { key: 'browser-install', className: 'more-install-promo' },
      h('span', { className: 'more-install-promo-icon', 'aria-hidden': true }, '↗'),
      h('div', { className: 'more-install-promo-copy' },
        h('b', null, translate('Playing in Chrome?')),
        h('p', null, translate('Install the Android app for the full native experience, with dedicated app integration and updates.'))),
      h('a', { className: 'more-install-promo-link', href: 'https://github.com/ne0gl1tch20/techy-clicker/releases/latest', target: '_blank', rel: 'noopener noreferrer' }, translate('Get the app'))
    ) : null,
    ...entries.map(([id, iconName, title, description, page]) => h('button', {
      type: 'button', key: page, id: id || undefined,
      className: 'more-action' + (page === 'worlds' ? ' hidden' : '') + (page === 'pets' && saveRank < 5 ? ' is-locked' : ''),
      disabled: page === 'pets' && saveRank < 5,
      'data-nav': ['profile','events','settings'].includes(page) ? undefined : page,
      onClick: page === 'profile' ? onProfile : page === 'events' ? undefined : page === 'settings' ? onSettings : () => onNavigate(page)
    },
      h('span', { className: 'more-action-icon', dangerouslySetInnerHTML: { __html: icon(iconName, 20) } }),
      h('span', null, h('b', null, translate(title)), h('small', null, translate(page === 'pets' && saveRank < 5 ? 'Unlocks at Save Rank 5.' : description))),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}
