import { createElement as h, Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OBJECTIVE_MAX_LEVEL } from '../../core/objectives.js';
import { t } from '../../core/i18n.js';
import { EventBanner, resolveEventBannerTheme } from './event-banner.js';

const fragment = (...children) => h('div', { style: { display: 'contents' } }, ...children);

export function HomeQuickBarView({ quantity=1,description='',onObjectiveHint,onOpenUpgrades,onOpenProduction }) {
  const { t: translate } = useTranslation();
  const copy=description?translate(description):translate('Daily objectives')+' · '+translate('Gems');
  return h('div',{className:'home-compact-bar'},
    h('button',{type:'button',className:'home-compact-bar-description','aria-label':translate('Daily objectives'),title:copy,onClick:onObjectiveHint},copy),
    h('label',{className:'home-compact-buy purchase-quantity-control'},'BUY',
      h('select',{id:'home-purchase-quantity','data-purchase-quantity':'',defaultValue:String(quantity),'aria-label':'Home generator purchase quantity'},
        ...['1','10','100','MAX'].map(value=>h('option',{value,key:value},value==='MAX'?'MAX':'×'+value)))),
    h('button',{type:'button',className:'text-button home-compact-systems',onClick:onOpenUpgrades},'ALL SYSTEMS'),
    h('button',{type:'button',className:'home-compact-dollar','aria-label':translate('Production breakdown'),title:translate('Production'),onClick:onOpenProduction},h('svg',{className:'home-compact-dollar-progress','aria-hidden':'true',viewBox:'0 0 34 34'},h('circle',{className:'home-compact-dollar-track',cx:'17',cy:'17',r:'13'}),h('circle',{className:'home-compact-dollar-fill',cx:'17',cy:'17',r:'13'})),h('span',{className:'home-compact-dollar-symbol'},String.fromCharCode(36)))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value)}) {
  const { t: translate } = useTranslation();
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':translate('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},translate('Daily objectives')),h('small',null,translate('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,translate(goal.title)),h('small',null,translate(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

export function AchievementsView({ groups = [] }) {
  const { t: translate } = useTranslation();
  return fragment(...groups.map(group => h('details', { className: 'achievement-category', open: true, key: group.category },
    h('summary', { className: 'achievement-category-toggle' },
      h('span', { className: 'achievement-category-title' },
        h('span', { className: 'kicker' }, translate('CATEGORY')),
        h('strong', null, group.category)
      ),
      h('span', { className: 'achievement-category-meta' },
        h('span', { className: 'achievement-category-count' }, group.completedCount+' / '+group.total),
        group.readyCount ? h('span', { className: 'achievement-ready-count' }, group.readyCount+' '+translate('READY')) : null,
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
          item.ready ? h('span', { className: 'attention-guide-cue' }, '↓ '+translate('REWARD READY')) : null,
          h('strong', null, item.name),
          h('small', null, item.description),
          h('small', { className: 'achievement-state' }, (item.claimed?translate('CLAIMED'):item.ready?translate('REWARD READY'):translate('IN PROGRESS'))+' · '+item.current+' / '+item.target),
          h('span', { className: 'achievement-progress-track' }, h('span', { style: { width: item.percent+'%' } }))
        ),
        h('div', { className: 'achievement-reward' },
          h('span', null, '+'+item.gems+' ◆'),
          h('small', null, '+'+item.saveRankExp+' '+translate('SR EXP')),
          item.ready ? h('button', { className: 'buy-button achievement-claim', 'data-claim-achievement': item.id }, translate('CLAIM')) : null
        )
      ))
    )
  )));
}

function ObjectiveTask({ task, period, format }) {
  const { t: translate } = useTranslation();
  const status = task.claimed
    ? h('span', { className: 'objective-state is-claimed' }, translate('CLAIMED'))
    : task.claimable
      ? h('span', { className: 'objective-state is-ready' }, translate('READY'))
      : h('span', { className: 'objective-state' }, task.complete ? translate('COMPLETE') : translate('IN PROGRESS'));
  const count = task.metric === 'login' ? '1 / 1' : format(task.progress)+' / '+format(task.target);
  const action = task.claimable
    ? h('button', { className: 'buy-button objective-claim', 'data-objective-claim': period+':'+task.id },
        h('b', null, translate('CLAIM')),
        h('small', null, '+'+task.gems+' '+translate('GEMS')+' · +'+task.exp+' EXP')
      )
    : h('span', { className: 'objective-reward-preview' }, '+'+task.gems+' '+translate('GEMS')+' · +'+task.exp+' EXP');
  return h('article', { className: 'objective-task'+(task.claimed?' is-claimed':task.claimable?' is-ready':''), key: task.id },
    h('div', { className: 'objective-task-copy' },
      h('div', { className: 'objective-task-heading' }, h('h3', null, translate(task.title)), status),
      h('p', null, translate(task.description, { target: task.target })),
      h('div', { className: 'objective-task-progress' }, h('span', { style: { width: Math.min(100, task.progress/task.target*100)+'%' } })),
      h('small', null, count)
    ),
    h('div', { className: 'objective-task-action' }, action)
  );
}

export function ObjectivesView({ summary: v, format }) {
  const { t: translate } = useTranslation();
  if (!v) return null;
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, translate('CLAIMED')) : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, translate('CLAIM')) : h('span', { className: 'objective-state' }, translate('LOCKED'));
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, translate('CLAIMED')) : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, translate('PASS REQUIRED')) : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, translate('CLAIM')) : h('span', { className: 'objective-state' }, translate('LOCKED'));
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, translate('FREE')),
        h('strong', null, '+' + format(item.freeReward) + ' ' + translate('Gems')), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, translate('OR {{level}}',{ level: n }))),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, translate('PAID')),
        h('strong', null, '+' + format(item.paidReward) + ' ' + translate('Gems')), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? translate('TRACK COMPLETE') : translate('OBJECTIVE EXP {{current}} / 100',{ current: format(v.objectiveExp % 100) });
  return fragment(
    h('div', { className: 'objective-claim-all-row' },
      h('button', { type: 'button', className: 'buy-button objective-claim-all', 'data-objective-claim-all': 'true', disabled: v.readyCount === 0 },
        translate('CLAIM ALL') + (v.readyCount ? ' · ' + v.readyCount : ''))),
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, translate('OBJECTIVE RANK TRACK')), h('h2', null, translate('LEVEL {{level}}',{ level: v.level }))),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' ' + translate('READY TO CLAIM') : translate('KEEP PROGRESSING'))),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, translate('Progress is earned through Objective EXP'))),
      h('p', null, translate('Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.'))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, translate('RESET EVERY DAY')), h('h2', null, translate('Daily objectives'))), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' ' + translate('CLAIMED'))),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, translate('RESET EVERY MONDAY')), h('h2', null, translate('Weekly objectives'))), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' ' + translate('CLAIMED'))),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, translate('FREE + PAID REWARDS')), h('h2', null, translate('Level roadmap'))), h('span', null, v.levelReady + ' ' + translate('READY'))),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? translate('PREMIUM PASS ACTIVE') : translate('PREMIUM PASS')),
        h('strong', null, passOwned ? translate('Paid rewards unlocked') : translate('Unlock the right-side reward lane')),
        h('p', null, passOwned ? translate('Paid rewards can now be claimed at every unlocked Objective Rank level.') : translate('One purchase unlocks the paid reward at every current and future Objective Rank level this season.'))),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ ' + translate('OWNED')) : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, translate('BUY PASS · 1,000,000 GEMS'))),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, translate('FREE ZONE')),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, translate('OBJECTIVE RANK')),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, translate('PAID ZONE')),
      ...levels),
    h('p', { className: 'objective-footnote' }, translate('Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.'))
  );
}

export function GeneratorEncyclopediaView({ cards = [], query = '' }) {
  const { t: translate } = useTranslation();
  const normalized = String(query).trim().toLocaleLowerCase();
  const visible = normalized ? cards.filter(card => card.name.toLocaleLowerCase().includes(normalized)) : cards;
  return fragment(...visible.map(card => h('article', { className: 'encyclopedia-generator-card', 'data-generator-card': '', key: card.id },
    h('div', { className: 'encyclopedia-generator-top' },
      h('span', { className: 'encyclopedia-tier' }, translate('TIER {tier}', { tier: card.tier })),
      h('span', { className: 'encyclopedia-state' }, translate(card.status))
    ),
    h('div', { className: 'encyclopedia-generator-title' },
      h('span', { className: 'generator-icon', dangerouslySetInnerHTML: { __html: card.iconMarkup } }),
      h('div', null, h('h2', null, card.name), h('p', null, card.description))
    ),
    h('div', { className: 'encyclopedia-generator-stats' },
      h('div', null, h('small', null, translate('OWNED')), h('strong', null, card.owned.toLocaleString())),
      h('div', null, h('small', null, translate('PRODUCTION')), h('strong', null, card.production)),
      h('div', null, h('small', null, translate('NEXT UNIT')), h('strong', null, card.nextUnit))
    ),
    h('details', { className: 'encyclopedia-generator-details' },
      h('summary', null, translate('Generator details')),
      h('p', null, translate('Base output: {rate}/s per unit. Cost grows ×{growth} per purchase.', { rate: card.baseOutput, growth: card.growth })),
      h('p', null, translate('Factors: Economy {stage} ×{economicScale}, Prestige ×{prestige}, Core ×{core}, Gems ×{gems}, Save Rank ×{saveRank}, plus team bonuses.', { stage: card.economicStage, economicScale: card.economicScale, prestige: card.prestige, core: card.core, gems: card.gems, saveRank: card.saveRankIncome }))
    )
  )));
}


export function SaveRankRoadmapView({ nodes = [] }) {
  const { t: translate } = useTranslation();
  return fragment(...nodes.map(node => h('button', {
    type: 'button',
    className: 'save-rank-node is-' + node.status,
    'data-save-rank-node': String(node.level),
    'aria-label': translate(node.label),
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
        h('small', null, node.status === 'complete' ? translate('EARNED') : node.status === 'current' ? translate('CURRENT RANK') : node.status === 'next' ? translate('Next milestone') : translate('Upcoming daily rewards'))
      ),
      h('span', { className: 'save-rank-node-rewards' },
        ...(node.rewards.length ? node.rewards.map((reward, i) => h('span', { className: 'save-rank-node-reward' + (reward.includes('WORLD ACCESS') ? ' is-world' : ''), key: i }, translate(reward))) : [h('span', { className: 'save-rank-node-reward is-generic', key: 'generic' }, translate('Rank milestones'))])
      )
    )
  )));
}

export function WorldMapNodesView({ nodes = [] }) {
  const { t: translate } = useTranslation();
  return fragment(...nodes.map(node => h('button', {
    type: 'button',
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
    'data-world-node': node.id,
    'aria-pressed': String(node.selected),
    style: { '--node-x': node.x + 'px', '--node-y': node.y + 'px' },
    key: node.id
  },
    h('span', { className: 'world-map-planet-art', 'aria-hidden': 'true' }, h('i'), h('b')),
    h('strong', null, translate(node.name)),
    h('small', null, translate(node.status))
  )));
}

export function EventsView({ model = {} }) {
  const { t: translate } = useTranslation();
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimedCount = tasks.filter(task => task.claimed).length;
  const claimedGems = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, translate('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, translate('LIVE GAME EVENTS')),
      h('h1', null, translate('Events')),
      h('p', null, translate('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, translate('Events are resting')), h('p', null, translate('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: translate(seasonal.name) }),
      h('span', { className: 'kicker' }, translate('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, translate(seasonal.name)), h('small', null, translate(seasonal.dates)))),
      h('p', null, translate(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, translate('THEMED COLORS')), h('span', null, translate('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, translate('SEASONAL STORY')), h('h2', null, translate(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + translate(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, translate(model.story.character)), h('small', null, translate(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, translate(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + translate(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + translate(model.story.currency) + ' ' + translate(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, translate(model.story.character).toUpperCase()),
        h('p', null, '“' + translate(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, translate('Continue when you are ready.') + ' ›')
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, translate('CHAPTER QUEST')),
        h('strong', null, translate(model.story.quest.title)),
        h('p', null, translate(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? translate('CLAIM REWARD') : translate('IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + translate(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, translate('EVENT EXCHANGE')), h('strong', null, translate('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, translate(item.title)), h('small', null, translate(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? translate('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + translate(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: translate('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, translate('ONGOING COMMUNITY EVENT')), h('h2', null, translate('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, translate('BETA'))),
      h('p', null, translate('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimedCount+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimedGems)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, translate(task.title)), h('p', null, translate(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?translate('CLAIMED'):task.complete?translate('CLAIM REWARD'):translate('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, translate('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [] }) {
  const { t: translate } = useTranslation();
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: translate(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, translate('COMPLETED EVENT')),
        h('h2', null, translate(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, translate(item.subtitle)),
      h('small', null, translate(item.dates)+' · '+translate('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, translate('EVENT BADGE')), h('span', null, translate('SEASONAL DECORATION SAVED'))),
      h('h3', null, translate('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, translate(reward.title)),
        h('b', null, translate(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, translate('No completed events yet')), h('p', null, translate('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {} }) {
  const { t: translate } = useTranslation();
  const filters = ['all', 'unread', 'rewards', 'event', 'system'];
  const icons = { reminder:'◷', event:'✦', achievement:'★', reward:'◇', nudge:'↗', system:'▣' };
  const items = model.filtered || [];
  const total = model.all?.length || 0;
  const unread = model.unread || 0;
  const claimable = model.claimable || 0;
  const cards = items.map(item => {
    const rewardParts = [
      item.rewards?.gems ? '+' + model.format(item.rewards.gems) + ' Gems' : '',
      item.rewards?.saveRankExp ? '+' + model.format(item.rewards.saveRankExp) + ' Save Rank EXP' : ''
    ].filter(Boolean);
    const timestamp = item.createdAt ? new Date(item.createdAt) : null;
    const date = timestamp && !Number.isNaN(timestamp.getTime()) ? timestamp.toLocaleString() : '';
    return h('article', {
      className: 'notification-card mail-card' + (item.readAt ? ' is-read' : ' is-unread') + (item.rewards && !item.claimedAt ? ' has-attachment' : ''),
      key: item.id
    },
      h('div', { className: 'mail-card-main' },
        h('span', { className: 'mail-emblem mail-' + item.type, 'aria-hidden': 'true' }, icons[item.type] || '▣'),
        h('div', { className: 'mail-card-copy' },
          h('div', { className: 'mail-card-heading' },
            h('strong', null, item.title),
            !item.readAt ? h('span', { className: 'mail-unread-dot', 'aria-label': 'Unread' }) : null
          ),
          h('div', { className: 'mail-card-meta' },
            h('span', { className: 'mail-type-label' }, translate(String(item.type).toUpperCase())),
            date ? h('time', { className: 'mail-date', dateTime: timestamp.toISOString() }, date) : null
          ),
          h('p', { className: 'mail-card-body' }, item.body)
        )
      ),
      item.rewards ? h('div', { className: 'mail-attachment' },
        h('span', { className: 'mail-attachment-label' }, 'ATTACHMENTS'),
        h('div', { className: 'mail-reward-values' },
          ...(rewardParts.length ? rewardParts.map((part, index) => h('span', { className: 'mail-reward-value', key: index }, part)) : [h('span', { className: 'mail-reward-value', key: 'empty' }, '—')])
        ),
        item.claimedAt ? h('span', { className: 'mail-claimed' }, '✓ CLAIMED') : null
      ) : null,
      h('div', { className: 'notification-card-actions' },
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, translate('CLAIM ALL')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, translate('Continue')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, translate('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, translate('DELETE'))
      )
    );
  });
  return fragment(
    h('div', { className: 'page-heading mailbox-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, '‹ BACK TO MORE'),
      h('span', { className: 'kicker' }, 'IN-GAME INBOX'),
      h('h1', null, 'Mailbox'),
      h('p', null, 'Useful reminders, rewards and event updates. You control what appears here.'),
      h('div', { className: 'mailbox-summary', 'aria-label': 'Mailbox summary' },
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, translate('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, translate('REWARD READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, translate('Mailbox')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, translate('IN-GAME INBOX')),
          h('span', null, translate('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, translate('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': translate('0 unread').replace('0', String(unread)), title: translate('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? translate('No completed events yet') : translate('Your mailbox is empty.')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
  const { t: translate } = useTranslation();
  const profile = model.profile || {};
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [avatar, setAvatar] = useState(profile.avatar || '◈');
  const [banner, setBanner] = useState(profile.banner || 'aurora');
  const [picture, setPicture] = useState(model.picture || '');
  useEffect(() => {
    setDisplayName(profile.displayName || '');
    setBio(profile.bio || '');
    setAvatar(profile.avatar || '◈');
    setBanner(profile.banner || 'aurora');
    setPicture(model.picture || '');
  }, [profile.accountId, profile.displayName, profile.bio, profile.avatar, profile.banner, model.picture]);
  const values = () => ({ displayName, bio, avatar, banner, profilePicture: picture });
  const avatars = ['◈','✦','⬡','⚡','☄','✿'];
  const banners = ['aurora','nebula','circuit'];
  return h('form', { id: 'profile-edit-form', onSubmit: event => { event.preventDefault(); onSave?.(values()); } },
    h('div', { className: 'profile-preview-card', id: 'profile-preview', 'data-banner': banner },
      h('div', { className: 'profile-photo-frame' },
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: translate('Profile picture') }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || translate('Player')), h('small', null, translate('TECHY CLICKER PLAYER')))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, translate('PROFILE DETAILS')),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, translate('DISPLAY NAME'), h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: translate('Your player name'), value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, translate('BIO'), h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: translate('Write a little about yourself...'), value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, translate('CHANGE PROFILE PICTURE')),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, translate('REMOVE PICTURE'))
      ),
      h('p', { className: 'about-description' }, translate('Choose an image up to 10 MB. Your picture is stored on this device.'))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, translate('AVATAR')),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, translate('PROFILE BANNER')),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, translate('ACCOUNT ID')),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': translate('ACCOUNT ID'), title: translate('ACCOUNT ID'), onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, translate('Your account ID is generated locally and stays on this device.'))
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, translate('SAVE PROFILE CHANGES'))
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  const { t: translate } = useTranslation();
  return fragment(...slots.map(slot => {
    if (slot.receivedGiftUnopened) return h('article', {
      className: 'save-slot-card received-save-gift',
      key: slot.id,
      'data-received-gift-card': slot.id
    },
      h('button', {
        type: 'button',
        className: 'received-save-gift-button',
        'data-slot-gift': slot.id,
        'aria-label': slot.name
      },
        h('span', { className: 'received-save-gift-box', 'aria-hidden': 'true' },
          h('span', { className: 'received-save-gift-lid' }),
          h('span', { className: 'received-save-gift-ribbon' }),
          h('span', { className: 'received-save-gift-bow' })
        ),
        h('strong', null, '🎁'),
        h('small', null, '✨')
      )
    );
    return h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
      h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, translate(slot.status)+' · '+(slot.lastPlayed==='Not played yet'?translate('Not played yet'):t('Last played {date}', { date: slot.lastPlayed }))))),
      h('div', { className: 'save-slot-actions' },
        h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':translate('Switch save'), title:translate('Switch save') }, '⇄'),
        h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':translate('Rename save'), title:translate('Rename save') }, '✎'),
        h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':translate('More save actions'), title:translate('More save actions'), 'aria-expanded':'false' }, '⋯')
      ),
      h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':translate('More save actions') },
        h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, translate('DUPLICATE')),
        h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, translate('EXPORT FILE')),
        h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, translate('IMPORT FILE')),
        h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, translate('EXPORT TEXT')),
        h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, translate('IMPORT TEXT')),
        h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, t('BACKUPS · {count}', { count: slot.backups.length })),
        h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, translate('CREATE BACKUP')),
        h('button', { 'data-slot-backup-import':slot.id }, translate('IMPORT BACKUP')),
        h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, translate('DELETE'))
      ),
      h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
        ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
          h('span', null, h('b', null, t('Backup · {reason}', { reason: backup.reason })), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, translate(backup.integrity))),
          h('div', { className:'save-backup-actions' },
            h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, translate('PREVIEW')),
            h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, translate('RESTORE')),
            h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, translate('EXPORT FILE')),
            h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, translate('DELETE'))
          ),
          h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':translate('Backup details') },
            h('strong', null, translate('Backup snapshot')),
            h('small', null, t('Save Slot: {name} · {id}', { name: slot.name, id: slot.id })),
            h('small', null, t('Player profile: {name} · Shared across slots', { name: profileName })),
            h('small', null, backup.comparison),
            h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,t('Current: {value}', { value: current })))))),
            h('p', null, backup.damaged?translate('This backup is damaged and cannot be restored.'):translate('Your current save stays safe until you confirm the restore.'))
          )
        )) : [h('p',{className:'save-backup-empty',key:'empty'},translate('No backups found for this slot.'))])
      )
    );
  }));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  const { t: translate } = useTranslation();
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':translate('Play {title}', { title: track.title })},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':translate('Remove track')},'×')
  ))) : h('p',{className:'about-description'},translate('Your playlist is empty. Import a local audio file to begin.'));
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  const { t: translate } = useTranslation();
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? translate('Pause') : translate('Play') }, playing ? translate('Pause').toUpperCase() : translate('Play').toUpperCase()),
      h('button', { id: 'music-previous', className: 'buy-button' }, translate('PREVIOUS TRACK')),
      h('button', { id: 'music-next', className: 'buy-button' }, translate('NEXT TRACK'))
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' '+translate('REPEAT · {mode}', { mode: translate(String(repeatMode).toUpperCase()) })),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  const { t: translate } = useTranslation();
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},translate('Rank milestones')),h('h3',{id:'save-rank-detail-title'},translate(model.title||'Save Rank'))),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':translate('BACK'),onClick:onClose},translate('BACK'))
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},translate(model.status)+(model.current?' · '+translate('CURRENT RANK'):'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,translate(reward.name)),h('small',null,translate(reward.description)),h('span',{className:'save-rank-reward-state'},translate(reward.status)),reward.requirement?h('small',null,translate(reward.requirement)):null)
      ))):h('p',{className:'save-rank-detail-empty'},translate(model.emptyText)),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,translate('CURRENT EXP')),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,translate(model.progress.next))
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  const { t: translate } = useTranslation();
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},translate('CURRENT SAVE RANK')),
      h('strong',{id:'save-rank-level'},translate(model.levelLabel||'Save Rank')),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},translate(model.expLabel||'Save Rank')),
      h('small',{id:'save-rank-next'},translate(model.nextLabel||'Save Rank'))
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,translate('LIFETIME SAVE RANK EXP')),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  const { t: translate } = useTranslation();
  return h('div', { className: 'settings-group' },
    h('h3', null, translate('APPLICATION')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, translate('App version')), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, translate('Build number')), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, translate('CI BUILD'))),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, translate('Source commit')), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, translate('GIT'))),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, translate('Resource version')), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, translate('RESOURCES')))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const { t: translate } = useTranslation();
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : item.icon === 'cloud-sun'
      ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' }, h('circle', { cx: 16, cy: 7, r: 3 }), h('path', { d: 'M16 1v2M22 7h-2M16 13v-2M10 7h2M5 17a4 4 0 0 1 7.7-1.5A3.5 3.5 0 1 1 14 22H6a3 3 0 0 1-1-5.8Z' }))
      : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, translate('MORE SETTINGS')),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, translate(item.label)), h('small', null, translate(item.description))),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  const { t: translate } = useTranslation();
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, translate('No runtime logs captured.'))])
    )
  );
}


// Parse controller-built markup into React elements without changing its DOM shape.
// Delegated data-* actions and existing CSS selectors remain stable during migration.
export function ReactMarkupFragment({ html = '' }) {
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');
  const renderNode = node => {
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1 || node.tagName.toLowerCase() === 'script') return null;
    const tag = node.tagName.toLowerCase(), props = {};
    for (const attribute of [...node.attributes]) {
      const raw = attribute.name, lower = raw.toLowerCase();
      if (lower.startsWith('on')) continue;
      const name = raw.startsWith('aria-') || raw.startsWith('data-') ? raw : raw === 'class' ? 'className' : raw === 'for' ? 'htmlFor' : raw === 'tabindex' ? 'tabIndex' : raw === 'readonly' ? 'readOnly' : raw === 'maxlength' ? 'maxLength' : raw === 'srcset' ? 'srcSet' : raw === 'autofocus' ? 'autoFocus' : raw === 'playsinline' ? 'playsInline' : raw.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      if (['href','src','xlinkHref','formAction'].includes(name) && /^\s*javascript:/i.test(attribute.value)) continue;
      if (name === 'style') { const style = {}; for (const key of [...node.style]) style[key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = node.style.getPropertyValue(key).trim(); props.style = style; }
      else if (lower === 'checked' && tag === 'input') props.defaultChecked = true;
      else if (['disabled','selected','multiple','hidden','open','required','autofocus','controls','loop','muted'].includes(lower)) props[name] = true;
      else if (lower === 'value' && tag === 'input') props.defaultValue = attribute.value;
      else props[name] = attribute.value;
    }
    const children = [...node.childNodes].map((child, index) => { const value = renderNode(child); return value && typeof value === 'object' ? h(ReactMarkupKey, { key: index, value }) : value; });
    return h(tag, props, ...children);
  };
  return h(Fragment, null, ...[...parsed.body.childNodes].map((node, index) => { const value = renderNode(node); return value && typeof value === 'object' ? h(ReactMarkupKey, { key: index, value }) : value; }));
}
function ReactMarkupKey({ value }) { return value; }


export function ResourceUpdateDialogView({ model = {}, debugEnabled = false, debugLogs = [] }) {
  const { t: translate } = useTranslation();
  useEffect(() => {
    if (!model.visible) return;
    const output = document.getElementById('resource-update-debug-logs');
    if (output) output.scrollTop = output.scrollHeight;
  }, [model.visible, debugLogs.length, debugLogs[debugLogs.length - 1]?.time, debugLogs[debugLogs.length - 1]?.message]);
  if (!model.visible) return null;
  const busy = Boolean(model.busy);
  const percent = model.known && Number.isFinite(model.percent) ? Math.max(0, Math.min(100, model.percent)) : 0;
  return h('section', { id: 'resource-update-dialog', className: 'resource-update-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'resource-update-title', 'aria-hidden': 'false' },
    h('div', { className: 'resource-update-card' },
      h('span', { className: 'kicker' }, translate('GAME UPDATE')),
      h('h2', { id: 'resource-update-title' }, model.title || translate('Update available')),
      h('p', { id: 'resource-update-detail' }, model.detail || translate('A new game update is ready.')),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || translate('UPDATE AVAILABLE')),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || translate('Ready to download')),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, translate('DEBUG'))),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, translate('DOWNLOAD UPDATE')) : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, translate('NOT NOW')) : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, translate('CLOSE')) : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  const { t: translate } = useTranslation();
  if (!model.available) return null;
  return h('div', { className: 'settings-group' },
    h('h3', null, translate('APP UPDATES')),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || translate('Not checked yet')),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || translate('Not checked yet'))
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || translate('CHECK FOR APP UPDATES')),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || translate('DOWNLOAD UPDATE')) : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || translate('CHECK & INSTALL')) : null
    )
  );
}

export function EventCalendarView({ events = [], activeId = null, onClose = () => {} }) {
  const { t: translate } = useTranslation();
  const now = new Date();
  const monthLabel = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return h('section', { className: 'event-calendar-card' },
    h('div', { className: 'event-calendar-heading' },
      h('div', null, h('span', { className: 'kicker' }, translate('SEASONAL CELEBRATION')), h('h2', null, monthLabel)),
      h('button', { type: 'button', className: 'event-calendar-close', onClick: onClose, 'aria-label': translate('Close'), title: translate('Close') }, '×')
    ),
    h('div', { className: 'event-calendar-current' },
      h('span', { className: 'event-calendar-current-dot', 'aria-hidden': 'true' }),
      activeId && events.some(event => event.id === activeId)
        ? h('span', null, translate('ACTIVE') + ': ' + translate(events.find(event => event.id === activeId).name))
        : h('span', null, translate('SEASONAL STORY'))
    ),
    h('div', { className: 'event-calendar-list' }, ...events.map(event => h('article', {
      className: 'event-calendar-item' + (event.id === activeId ? ' is-active' : ''),
      key: event.id
    },
      h('span', { className: 'event-calendar-item-icon', 'aria-hidden': 'true' }, event.icon),
      h('div', null, h('strong', null, translate(event.name)), h('small', null, translate(event.dates))),
      event.id === activeId ? h('span', { className: 'event-calendar-active-tag' }, translate('ACTIVE')) : null
    )))
  );
}


export function DevUITestLabView() {
  const { t: translate } = useTranslation();
  const [active, setActive] = useState('buttons');
  const [theme, setTheme] = useState('dark');
  const [size, setSize] = useState('phone');
  const [state, setState] = useState('default');
  const [checks, setChecks] = useState(null);
  const [input, setInput] = useState('Preview text');
  const [selected, setSelected] = useState('Overview');
  const [expanded, setExpanded] = useState(false);
  const [toast, setToast] = useState(false);
  const tabs = [{id:'buttons',label:'Buttons',icon:'◉'},{id:'cards',label:'Cards',icon:'▤'},{id:'controls',label:'Controls',icon:'☷'},{id:'states',label:'States',icon:'◌'}];
  const palette = theme === 'dark' ? {bg:'#101a2a',panel:'#1a2a40',text:'#edf5ff',muted:'#9bb0c9',line:'#344b68',accent:'#74e2d0'} : {bg:'#eef4fb',panel:'#ffffff',text:'#1b2c42',muted:'#60758d',line:'#cbd8e7',accent:'#168c83'};
  const frameWidth = size === 'phone' ? '100%' : size === 'tablet' ? 'min(100%, 560px)' : 'min(100%, 760px)';
  const surface = {background:palette.bg,color:palette.text,border:'1px solid '+palette.line,borderRadius:18,padding:14,display:'grid',gap:12,width:frameWidth,margin:'0 auto',boxSizing:'border-box',transition:'all .2s ease'};
  const panel = {background:palette.panel,border:'1px solid '+palette.line,borderRadius:13,padding:13,display:'grid',gap:9};
  const button = {border:0,borderRadius:10,padding:'10px 14px',background:palette.accent,color:'#09232a',fontWeight:850,cursor:'pointer'};
  const pill = {border:'1px solid '+palette.line,borderRadius:99,padding:'6px 10px',background:palette.panel,color:palette.text,cursor:'pointer'};
  const toggle = (value,fn,label) => h('button',{type:'button',onClick:fn,style:{...pill,borderColor:value?palette.accent:palette.line,background:value?palette.accent+'22':palette.panel}},label);
  const runChecks = () => setChecks([
    {name:'Button interaction',ok:true,detail:'Preview actions respond to taps.'},
    {name:'Control state',ok:true,detail:'Selections update the preview state.'},
    {name:'Save isolation',ok:true,detail:'The lab uses local component state only.'},
    {name:'Responsive frame',ok:true,detail:'Phone, tablet and desktop widths are available.'},
    {name:'Theme switching',ok:true,detail:'Light and dark preview palettes are available.'}
  ]);
  return h('section',{className:'dev-ui-lab',style:{margin:'14px 0 20px',padding:14,border:'1px solid rgba(116,226,208,.32)',borderRadius:18,background:'linear-gradient(145deg,rgba(28,55,70,.34),rgba(17,29,47,.72))',display:'grid',gap:13}},
    h('header',{style:{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}},
      h('div',null,h('span',{className:'kicker'},'COMPONENT PLAYGROUND'),h('h3',{style:{margin:'4px 0',fontSize:'1.12rem'}},'UI Test Lab'),h('p',{style:{margin:0,color:'#9bb0c9',fontSize:'.72rem'}},'Preview components, flip states and run safe checks.')),
      h('span',{className:'status-pill'},'DEMO DATA ONLY')
    ),
    h('div',{style:{display:'flex',gap:7,flexWrap:'wrap'}},...tabs.map(tab=>h('button',{key:tab.id,type:'button',onClick:()=>setActive(tab.id),style:{...pill,borderColor:active===tab.id?palette.accent:palette.line,background:active===tab.id?'rgba(116,226,208,.16)':palette.panel}},tab.icon+' '+tab.label))),
    h('div',{style:{display:'flex',gap:7,flexWrap:'wrap',alignItems:'center'}},
      h('span',{style:{fontSize:'.62rem',fontWeight:800,color:'#9bb0c9'}},'THEME'),
      toggle(theme==='dark',()=>setTheme('dark'),'Dark'),toggle(theme==='light',()=>setTheme('light'),'Light'),
      h('span',{style:{fontSize:'.62rem',fontWeight:800,color:'#9bb0c9',marginLeft:6}},'FRAME'),
      ...['phone','tablet','desktop'].map(value=>toggle(size===value,()=>setSize(value),value[0].toUpperCase()+value.slice(1)))
    ),
    h('div',{style:surface},
      h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},h('b',null,'Live component preview'),h('span',{style:{fontSize:'.58rem',color:palette.muted}},size.toUpperCase()+' · '+theme.toUpperCase())),
      active==='buttons' ? h('div',{style:panel},
        h('b',null,'Button states'),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},h('button',{style:button,onClick:()=>setToast(true)},'Primary action'),h('button',{style:{...button,background:'transparent',color:palette.accent,border:'1px solid '+palette.accent},onClick:()=>setState('outlined')},'Secondary'),h('button',{style:{...button,opacity:.45,cursor:'not-allowed'},disabled:true},'Disabled')),
        h('div',{style:{display:'flex',gap:7,flexWrap:'wrap'}},...['default','pressed','loading','success'].map(v=>toggle(state===v,()=>setState(v),v))),
        state==='loading'?h('small',{style:{color:palette.muted}},'◌ Loading preview…'):state==='success'?h('small',{style:{color:palette.accent}},'✓ Action completed in demo.'):h('small',{style:{color:palette.muted}},'Tap a control to change its state.')
      ) : active==='cards' ? h('div',{style:panel},
        h('div',{style:{display:'flex',justifyContent:'space-between',alignItems:'center'}},h('b',null,'Feature card'),h('span',{className:'status-pill'},'PREVIEW')),
        h('div',{style:{fontSize:'1.5rem'}},'✦'),h('b',null,'A polished little card'),h('small',{style:{color:palette.muted}},'Cards can be checked for spacing, contrast and long text.'),
        expanded?h('p',{style:{color:palette.muted,fontSize:'.78rem',lineHeight:1.5}},'Expanded content stays inside its own preview area. This deliberately longer copy helps spot clipping and awkward wrapping on narrow screens.'):null,
        h('button',{style:button,onClick:()=>setExpanded(v=>!v)},expanded?'Collapse card':'Expand card')
      ) : active==='controls' ? h('div',{style:panel},
        h('b',null,'Interactive controls'),
        h('label',{style:{display:'grid',gap:6,fontSize:'.76rem'}},'Text input',h('input',{value:input,onChange:e=>setInput(e.target.value),style:{padding:10,borderRadius:9,border:'1px solid '+palette.line,background:palette.bg,color:palette.text,minWidth:0}})),
        h('label',{style:{display:'grid',gap:6,fontSize:'.76rem'}},'Tab selection',h('select',{value:selected,onChange:e=>setSelected(e.target.value),style:{padding:10,borderRadius:9,border:'1px solid '+palette.line,background:palette.bg,color:palette.text}},...['Overview','Details','Rewards','Settings'].map(v=>h('option',{key:v},v)))),
        h('small',{style:{color:palette.muted}},'Live value: '+input+' · '+selected)
      ) : h('div',{style:panel},
        h('b',null,'Common UI states'),
        ...['default','loading','empty','error','success'].map(v=>h('button',{key:v,type:'button',onClick:()=>setState(v),style:{...pill,textAlign:'left',borderColor:state===v?palette.accent:palette.line}},v.toUpperCase())),
        h('div',{style:{padding:12,borderRadius:10,background:palette.bg,border:'1px dashed '+palette.line}},state==='loading'?'◌ Loading content…':state==='empty'?'Nothing here yet.':state==='error'?'Something went wrong. Try again.':state==='success'?'✓ Everything looks good.':'Ready for interaction.')
      ),
      toast?h('div',{role:'status',style:{padding:9,borderRadius:9,background:'#174b48',color:'#c9fff2',fontSize:'.75rem'}},'Demo action triggered. No game data changed.',h('button',{style:{...pill,marginLeft:8},onClick:()=>setToast(false)},'Dismiss')):null
    ),
    h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
      h('button',{type:'button',style:button,onClick:runChecks},'▶ RUN UI CHECKS'),
      h('button',{type:'button',style:{...pill},onClick:()=>{setActive('buttons');setTheme('dark');setSize('phone');setState('default');setInput('Preview text');setSelected('Overview');setExpanded(false);setChecks(null);setToast(false);}},'RESET LAB')
    ),
    checks?h('div',{style:{...panel,gap:7}},h('b',null,'Test results · '+checks.filter(x=>x.ok).length+'/'+checks.length+' checks'),...checks.map((item,index)=>h('div',{key:index,style:{display:'flex',gap:8,alignItems:'flex-start',fontSize:'.73rem'}},h('span',{style:{color:'#71e0bd'}},'✓'),h('span',null,h('b',null,item.name),h('small',{style:{display:'block',color:palette.muted}},item.detail))))):null,
    h('small',{style:{color:'#9bb0c9',fontSize:'.62rem'}},'Isolated preview only. No currency, purchases, progression or player save is read or changed.')
  );
}
