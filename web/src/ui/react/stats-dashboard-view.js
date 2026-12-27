import { createElement } from 'react';
import { useTranslation } from 'react-i18next';

const h = createElement;

// The controller supplies a display-only snapshot. This component never reads
// or mutates the game state, save data, or production systems.
export function StatsDashboardView({ groups = [], footnote = '' }) {
  const { t: translate } = useTranslation();
  return h('div', { className: 'stats-dashboard stats-dashboard-react-view', role: 'region', 'aria-label': translate('Statistics overview') },
    ...groups.map(group => h('section', { className: 'stats-group', key: group.title },
      h('div', { className: 'section-heading' },
        h('div', null, h('span', { className: 'kicker' }, group.title))
      ),
      h('div', { className: 'stats-grid-inner' },
        ...group.items.map(([label, value]) => h('article', { className: 'stat-card', key: label },
          h('span', null, label),
          h('strong', null, value)
        ))
      )
    )),
    h('p', { className: 'team-footnote' }, footnote)
  );
}
