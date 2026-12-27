import { createElement as h, useState } from 'react';
import { useTranslation } from 'react-i18next';

const TOPICS = [
  ['Home', 'home'],
  ['Upgrades', 'shop'],
  ['Daily objectives', 'objectives'],
  ['Wish', 'wishes'],
  ['Teams', 'team'],
  ['Worlds', 'worlds'],
  ['Events', 'events'],
  ['Achievements', 'achievements'],
  ['Production', 'production'],
  ['Settings', 'settings']
];

const SCREEN_HELP = {
  home: 'Your Home base is where you tap, buy generators, and grow production.',
  shop: 'Upgrades strengthen generators, tap power, and production.',
  wishes: 'Spend Gems on Wishes to discover characters and grow your collection.',
  team: 'Hire and train teammates to earn production bonuses.',
  worlds: 'Explore unlocked worlds and use prestige to grow stronger.',
  events: 'Explore event stories, activities, rewards, and seasonal shops.'
};

export function NimmyHelpBarView({ page = 'home', onNavigate = () => {}, onClose = () => {} }) {
  const { t: translate } = useTranslation();
  const [showContext, setShowContext] = useState(false);
  const context = SCREEN_HELP[page] || 'Choose a topic and I\'ll help you out.';
  return h('section', { className: 'nimmy-help-bar', 'aria-label': translate('Help topics') },
    h('header', { className: 'nimmy-help-heading' },
      h('div', { className: 'nimmy-help-heading-copy' },
        h('strong', null, translate('Need a hand?')),
        h('small', null, translate('Choose a topic and I\'ll help you out.'))
      ),
      h('button', { type: 'button', className: 'nimmy-help-close', onClick: onClose, 'aria-label': translate('Close help') }, translate('Close'))
    ),
    h('button', { type: 'button', className: 'nimmy-help-context-toggle', onClick: () => setShowContext(value => !value), 'aria-expanded': showContext }, translate('Help for this screen')),
    showContext ? h('p', { className: 'nimmy-help-context', role: 'status' }, translate(context)) : null,
    h('div', { className: 'nimmy-help-scroll', role: 'group', 'aria-label': translate('Help topics') },
      ...TOPICS.map(([label, destination]) => h('button', {
        type: 'button', className: 'nimmy-help-topic', key: destination,
        onClick: () => onNavigate(destination)
      }, h('span', null, translate(label)), h('span', { 'aria-hidden': 'true' }, '›')))
    )
  );
}
