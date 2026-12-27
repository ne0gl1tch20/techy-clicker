import { createElement } from 'react';
import { useTranslation } from 'react-i18next';

const h = createElement;

// The controller supplies a display-only snapshot. This component never reads
// or mutates game state, save data, or production systems.
export function StatsDashboardView({ groups = [], memories = [], summary = [], footnote = '' }) {
  const { t: translate } = useTranslation();
  return h('div', { className: 'stats-dashboard stats-dashboard-react-view', role: 'region', 'aria-label': translate('Statistics overview') },
    h('section', { className: 'stats-museum-intro' },
      h('div', { className: 'stats-museum-intro-copy' },
        h('span', { className: 'kicker' }, translate('PROJECT HISTORY')),
        h('h2', null, translate('Statistics')),
        h('p', null, translate('Statistics and production history'))
      ),
      h('div', { className: 'stats-museum-summary' },
        ...summary.map(item => h('div', { className: 'stats-museum-summary-item', key: item.label },
          h('span', null, item.label),
          h('strong', null, item.value)
        ))
      )
    ),
    h('section', { className: 'stats-memory-gallery', 'aria-label': translate('PLAYER HISTORY') },
      h('div', { className: 'stats-museum-section-heading' },
        h('div', null,
          h('span', { className: 'kicker' }, translate('PLAYER HISTORY')),
          h('h2', null, translate('MILESTONES'))
        ),
        h('span', { className: 'stats-memory-count' }, String(memories.length))
      ),
      memories.length
        ? h('div', { className: 'stats-memory-grid' },
            ...memories.map((memory, index) => h('article', {
              className: 'stats-memory-exhibit',
              key: memory.id || memory.title
            },
              h('div', { className: 'stats-memory-exhibit-top' },
                h('span', { className: 'stats-memory-index' }, String(index + 1).padStart(2, '0')),
                h('span', { className: 'stats-memory-category' }, memory.category)
              ),
              h('h3', null, memory.title),
              h('p', null, memory.description)
            ))
          )
        : h('div', { className: 'stats-memory-empty' },
            h('span', { 'aria-hidden': 'true' }, '◇'),
            h('p', null, translate('No lifetime Gem total is recorded for this save.'))
          )
    ),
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
