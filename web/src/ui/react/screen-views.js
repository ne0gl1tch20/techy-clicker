import { createElement as h } from 'react';
import { OBJECTIVE_MAX_LEVEL, OBJECTIVE_LEVEL_EXP, OBJECTIVE_TRACK_REWARDS } from '../../core/objectives.js';

const fragment = (...children) => h('div', { style: { display: 'contents' } }, ...children);

export function AchievementsView({ groups = [], t = value => value }) {
  return fragment(...groups.map(group => h('details', { className: 'achievement-category', open: true, key: group.category },
    h('summary', { className: 'achievement-category-toggle' },
      h('span', { className: 'achievement-category-title' },
        h('span', { className: 'kicker' }, t('CATEGORY')),
        h('strong', null, group.category)
      ),
      h('span', { className: 'achievement-category-meta' },
        h('span', { className: 'achievement-category-count' }, group.completedCount+' / '+group.total),
        group.readyCount ? h('span', { className: 'achievement-ready-count' }, group.readyCount+' '+t('READY')) : null,
        h('span', { className: 'achievement-category-chevron', 'aria-hidden': 'true' }, '⌄')
      )
    ),
    h('div', { className: 'achievement-category-entries' },
      ...group.entries.map(item => h('article', {
        id: 'achievement-'+item.id,
        'data-achievement-id': item.id,
        className: 'achievement-row'+(item.ready?' claimable':item.claimed?' unlocked':'')+(item.guided?' attention-guided-target':''),
        key: item.id
      },
        h('span', { className: 'achievement-mark' }, item.claimed?'✓':item.ready?'!':'·'),
        h('div', null,
          item.ready ? h('span', { className: 'attention-guide-cue' }, '↓ '+t('REWARD READY')) : null,
          h('strong', null, item.name),
          h('small', null, item.description),
          h('small', { className: 'achievement-state' }, (item.claimed?t('CLAIMED'):item.ready?t('REWARD READY'):t('IN PROGRESS'))+' · '+item.current+' / '+item.target),
          h('span', { className: 'achievement-progress-track' }, h('span', { style: { width: item.percent+'%' } }))
        ),
        h('div', { className: 'achievement-reward' },
          h('span', null, '+'+item.gems+' ◆'),
          h('small', null, '+'+item.saveRankExp+' '+t('SR EXP')),
          item.ready ? h('button', { className: 'buy-button achievement-claim', 'data-claim-achievement': item.id }, t('Claim')) : null
        )
      ))
    )
  )));
}

function ObjectiveTask({ task, period, format }) {
  const status = task.claimed
    ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED')
    : task.claimable
      ? h('span', { className: 'objective-state is-ready' }, 'READY')
      : h('span', { className: 'objective-state' }, task.complete ? 'COMPLETE' : 'IN PROGRESS');
  const count = task.metric === 'login' ? '1 / 1' : format(task.progress)+' / '+format(task.target);
  const action = task.claimable
    ? h('button', { className: 'buy-button objective-claim', 'data-objective-claim': period+':'+task.id },
        h('b', null, 'CLAIM'),
        h('small', null, '+'+task.gems+' GEMS · +'+task.exp+' EXP')
      )
    : h('span', { className: 'objective-reward-preview' }, '+'+task.gems+' GEMS · +'+task.exp+' EXP');
  return h('article', { className: 'objective-task'+(task.claimed?' is-claimed':task.claimable?' is-ready':''), key: task.id },
    h('div', { className: 'objective-task-copy' },
      h('div', { className: 'objective-task-heading' }, h('h3', null, task.title), status),
      h('p', null, task.description),
      h('div', { className: 'objective-task-progress' }, h('span', { style: { width: Math.min(100, task.progress/task.target*100)+'%' } })),
      h('small', null, count)
    ),
    h('div', { className: 'objective-task-action' }, action)
  );
}

export function ObjectivesView({ summary: v, format }) {
  if (!v) return null;
  const o = v.objectives;
  const date = value => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const days = Math.max(0, Math.ceil((v.seasonEndsAt-Date.now())/86400000));
  const levels = Array.from({ length: OBJECTIVE_MAX_LEVEL }, (_, index) => {
    const n = index+1, threshold = n*OBJECTIVE_LEVEL_EXP;
    const unlocked = o.exp >= threshold, claimed = o.claimedLevels.includes(String(n));
    const gems = OBJECTIVE_TRACK_REWARDS[index];
    const action = claimed
      ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED')
      : unlocked
        ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM +'+gems+' GEMS')
        : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('article', { className: 'objective-level'+(claimed?' is-claimed':unlocked?' is-unlocked':''), key: n },
      h('span', { className: 'objective-level-number' }, String(n).padStart(2,'0')),
      h('div', null, h('strong', null, 'Level '+n), h('small', null, threshold+' Objective EXP')),
      h('b', null, '+'+gems+' Gems'),
      action
    );
  });
  const percent = o.exp >= 1200 ? 100 : v.levelExp;
  const exp = o.exp >= 1200 ? 'TRACK COMPLETE' : format(v.levelExp)+' / 100 EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE TRACK'), h('h2', null, 'Level '+v.level+' ', h('small', null, '/ 12'))),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount+' READY TO CLAIM' : 'KEEP PROGRESSING')
      ),
      h('div', { className: 'objective-track' }, h('span', { style: { width: percent+'%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, exp), h('span', null, 'Ends '+date(v.seasonEndsAt)+' · '+days+' days left')),
      h('p', null, 'Earn Objective EXP from daily and weekly tasks. Every 100 EXP unlocks a Gem reward. Objective EXP is separate from Save Rank.')
    ),
    h('div', { className: 'objective-section-heading' },
      h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')),
      h('span', null, v.daily.filter(item => item.claimed).length+' / '+v.daily.length+' claimed')
    ),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' },
      h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')),
      h('span', null, v.weekly.filter(item => item.claimed).length+' / '+v.weekly.length+' claimed')
    ),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' },
      h('div', null, h('span', { className: 'kicker' }, 'GEM REWARDS'), h('h2', null, 'Season roadmap')),
      h('span', null, v.levelReady+' level rewards ready')
    ),
    h('div', { className: 'objective-roadmap' }, ...levels),
    h('p', { className: 'objective-footnote' }, 'Missed daily and weekly tasks simply reset. Unclaimed rewards expire when their period ends. The 28-day track then starts fresh; unused Objective EXP does not carry over.')
  );
}

export function GeneratorEncyclopediaView({ cards = [], query = '' }) {
  const normalized = String(query).trim().toLocaleLowerCase();
  const visible = normalized ? cards.filter(card => card.name.toLocaleLowerCase().includes(normalized)) : cards;
  return fragment(...visible.map(card => h('article', { className: 'encyclopedia-generator-card', 'data-generator-card': '', key: card.id },
    h('div', { className: 'encyclopedia-generator-top' },
      h('span', { className: 'encyclopedia-tier' }, 'TIER '+card.tier),
      h('span', { className: 'encyclopedia-state' }, card.status)
    ),
    h('div', { className: 'encyclopedia-generator-title' },
      h('span', { className: 'generator-icon', dangerouslySetInnerHTML: { __html: card.iconMarkup } }),
      h('div', null, h('h2', null, card.name), h('p', null, card.description))
    ),
    h('div', { className: 'encyclopedia-generator-stats' },
      h('div', null, h('small', null, 'OWNED'), h('strong', null, card.owned.toLocaleString())),
      h('div', null, h('small', null, 'PRODUCTION'), h('strong', null, card.production)),
      h('div', null, h('small', null, 'NEXT UNIT'), h('strong', null, card.nextUnit))
    ),
    h('details', { className: 'encyclopedia-generator-details' },
      h('summary', null, 'Generator details'),
      h('p', null, 'Base output: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+' and active team bonuses.')
    )
  )));
}
\n
export function SaveRankRoadmapView({ nodes = [] }) {
  return fragment(...nodes.map(node => h('button', {
    type: 'button',
    className: 'save-rank-node is-' + node.status,
    'data-save-rank-node': String(node.level),
    'aria-label': node.label,
    'aria-current': node.status === 'current' ? 'step' : undefined,
    style: { '--roadmap-index': node.level - 1 },
    key: node.level
  },
    h('span', { className: 'save-rank-node-rail', 'aria-hidden': 'true' },
      h('span', { className: 'save-rank-node-dot' }, node.status === 'complete' ? '✓' : node.level)
    ),
    h('span', { className: 'save-rank-node-card' },
      h('span', { className: 'save-rank-node-top' },
        h('strong', null, 'SR ' + node.level),
        h('small', null, node.status === 'complete' ? 'EARNED' : node.status === 'current' ? 'YOU ARE HERE' : node.status === 'next' ? 'NEXT RANK' : 'UPCOMING')
      ),
      h('span', { className: 'save-rank-node-rewards' },
        ...(node.rewards.length ? node.rewards.map((reward, i) => h('span', { className: 'save-rank-node-reward' + (reward.includes('WORLD ACCESS') ? ' is-world' : ''), key: i }, reward)) : [h('span', { className: 'save-rank-node-reward is-generic', key: 'generic' }, 'Rank milestone')])
      )
    )
  )));
}

export function WorldMapNodesView({ nodes = [] }) {
  return fragment(...nodes.map(node => h('button', {
    type: 'button',
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : ''),
    'data-world-node': node.id,
    'aria-pressed': String(node.selected),
    style: { '--node-x': node.x + 'px', '--node-y': node.y + 'px' },
    key: node.id
  },
    h('span', { className: 'world-map-planet-art', 'aria-hidden': 'true' }, h('i'), h('b')),
    h('strong', null, node.name),
    h('small', null, node.status)
  )));
}
