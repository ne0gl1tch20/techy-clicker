import { createElement as h, Fragment, useEffect, useState } from 'react';
import { OBJECTIVE_MAX_LEVEL } from '../../core/objectives.js';
import { EventBanner, resolveEventBannerTheme } from './event-banner.js';

const fragment = (...children) => h('div', { style: { display: 'contents' } }, ...children);

export function HomeQuickBarView({ quantity=1,description='',onObjectiveHint,onOpenUpgrades,onOpenProduction,t=value=>value }) {
  const copy=description?t(description):t('Daily objectives')+' · '+t('Gems');
  return h('div',{className:'home-compact-bar'},
    h('button',{type:'button',className:'home-compact-bar-description','aria-label':t('Open objectives'),title:copy,onClick:onObjectiveHint},copy),
    h('label',{className:'home-compact-buy purchase-quantity-control'},'BUY',
      h('select',{id:'home-purchase-quantity','data-purchase-quantity':'',defaultValue:String(quantity),'aria-label':'Home generator purchase quantity'},
        ...['1','10','100','MAX'].map(value=>h('option',{value,key:value},value==='MAX'?'MAX':'×'+value)))),
    h('button',{type:'button',className:'text-button home-compact-systems',onClick:onOpenUpgrades},'ALL SYSTEMS'),
    h('button',{type:'button',className:'home-compact-dollar','aria-label':t('Open production breakdown'),title:t('Production'),onClick:onOpenProduction},h('span',{className:'home-compact-dollar-progress','aria-hidden':'true'}),h('span',{className:'home-compact-dollar-symbol'},'$'))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
))
  );
}

export function WishCardGoalsView({summary,format=value=>String(value),t=value=>value}) {
  if(!summary)return null;
  return h('section',{className:'wish-card-goals','aria-label':t('Daily objectives')},
    h('div',{className:'wish-card-goals-heading'},
      h('div',null,h('span',{className:'kicker'},t('Daily objectives')),h('small',null,t('RESET EVERY DAY'))),
      h('span',{className:'wish-card-goals-count'},summary.claimedCount+' / 3')),
    h('div',{className:'wish-card-goals-grid'},...summary.goals.map(goal=>h('article',{className:'wish-card-goal'+(goal.claimed?' is-claimed':goal.claimable?' is-ready':''),key:goal.id},
      h('div',{className:'wish-card-goal-copy'},
        h('strong',null,t(goal.title)),h('small',null,t(goal.description)),
        h('span',{className:'wish-card-goal-progress'},format(goal.progress)+' / '+format(goal.target)),
        h('span',{className:'wish-card-goal-track'},h('i',{style:{width:goal.percent+'%'}}))),
      goal.claimed?h('span',{className:'wish-card-goal-claimed'},"✓"):
      goal.claimable?h('button',{type:'button',className:'buy-button wish-card-goal-claim','data-wish-card-goal-claim':goal.id},'+'+format(goal.gems)+' ◆'):
      h('span',{className:'wish-card-goal-reward'},'+'+format(goal.gems)+' ◆'))))
  );
}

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
  const levels = (v.roadmapLevels || []).map(item => {
    const n = item.level;
    const freeAction = item.freeClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : item.unlocked ? h('button', { className: 'text-button objective-level-claim', 'data-objective-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    const paidAction = item.paidClaimed ? h('span', { className: 'objective-state is-claimed' }, 'CLAIMED') : !v.objectives.passPurchased ? h('span', { className: 'objective-state' }, 'PASS REQUIRED') : item.unlocked ? h('button', { className: 'text-button objective-paid-level-claim', 'data-objective-paid-level-claim': n }, 'CLAIM') : h('span', { className: 'objective-state' }, 'LOCKED');
    return h('div', { className: 'objective-roadmap-row' + (item.unlocked ? ' is-unlocked' : ''), key: n },
      h('article', { className: 'objective-roadmap-reward objective-roadmap-free' + (item.freeClaimed ? ' is-claimed' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'FREE'),
        h('strong', null, '+' + format(item.freeReward) + ' Gems'), freeAction),
      h('div', { className: 'objective-roadmap-node' },
        h('span', { className: 'objective-roadmap-rail', 'aria-hidden': 'true' }),
        h('span', { className: 'objective-roadmap-dot' }, item.unlocked ? '✓' : String(n)),
        h('small', null, 'OR ' + n)),
      h('article', { className: 'objective-roadmap-reward objective-roadmap-paid' + (item.paidClaimed ? ' is-claimed' : '') + (!v.objectives.passPurchased ? ' is-pass-locked' : '') },
        h('span', { className: 'objective-roadmap-lane-label' }, 'PAID'),
        h('strong', null, '+' + format(item.paidReward) + ' Gems'), paidAction));
  });
  const passOwned = Boolean(v.objectives.passPurchased);
  const expLabel = v.objectiveExp >= OBJECTIVE_MAX_LEVEL * 100 ? 'TRACK COMPLETE' : format(v.objectiveExp % 100) + ' / 100 OBJECTIVE EXP';
  return fragment(
    h('section', { className: 'objective-season-card' },
      h('div', { className: 'objective-season-top' },
        h('div', null, h('span', { className: 'kicker' }, 'OBJECTIVE RANK TRACK'), h('h2', null, 'LEVEL ' + v.level)),
        h('span', { className: 'objective-ready-count' }, v.readyCount ? v.readyCount + ' READY TO CLAIM' : 'KEEP PROGRESSING')),
      h('div', { className: 'objective-track' }, h('span', { style: { width: v.levelExp + '%' } })),
      h('div', { className: 'objective-season-meta' }, h('span', null, expLabel), h('span', null, 'Progress is earned through Objective EXP')),
      h('p', null, 'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.')),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY DAY'), h('h2', null, 'Daily objectives')), h('span', null, v.daily.filter(item => item.claimed).length + ' / ' + v.daily.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.daily.map(task => h(ObjectiveTask, { task, period: 'daily', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'RESET EVERY MONDAY'), h('h2', null, 'Weekly objectives')), h('span', null, v.weekly.filter(item => item.claimed).length + ' / ' + v.weekly.length + ' claimed')),
    h('div', { className: 'objective-task-list' }, ...v.weekly.map(task => h(ObjectiveTask, { task, period: 'weekly', format, key: task.id }))),
    h('div', { className: 'objective-section-heading' }, h('div', null, h('span', { className: 'kicker' }, 'FREE + PAID REWARDS'), h('h2', null, 'Level roadmap')), h('span', null, v.levelReady + ' rewards ready')),
    h('section', { className: 'objective-pass-card' + (passOwned ? ' is-owned' : '') },
      h('div', null, h('span', { className: 'kicker' }, passOwned ? 'PREMIUM PASS ACTIVE' : 'PREMIUM PASS'),
        h('strong', null, passOwned ? 'Paid rewards unlocked' : 'Unlock the right-side reward lane'),
        h('p', null, passOwned ? 'Paid rewards can now be claimed at every unlocked Objective Rank level.' : 'One purchase unlocks the paid reward at every current and future Objective Rank level this season.')),
      passOwned ? h('span', { className: 'objective-pass-owned' }, '✓ OWNED') : h('button', { className: 'buy-button objective-pass-buy', 'data-objective-pass-buy': 'true' }, 'BUY PASS · 1,000,000 GEMS')),
    h('div', { className: 'objective-roadmap' },
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-free' }, 'FREE ZONE'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-center' }, 'OBJECTIVE RANK'),
      h('div', { className: 'objective-roadmap-head objective-roadmap-head-paid' }, 'PAID ZONE'),
      ...levels),
    h('p', { className: 'objective-footnote' }, 'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.')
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
      h('p', null, 'Base output before multipliers: '+card.baseOutput+' per unit. Cost growth: ×'+card.growth+' per purchase.'),
      h('p', null, 'Current production includes Economic stage '+card.economicStage+' ×'+card.economicScale+', Prestige ×'+card.prestige+', Core income ×'+card.core+', Gem income ×'+card.gems+', Save Rank income ×'+card.saveRankIncome+' and active team bonuses.')
    )
  )));
}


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
    className: 'world-map-node world-node-' + node.id + (node.unlocked ? ' is-unlocked' : ' is-locked') + (node.active ? ' is-current' : '') + (node.selected ? ' is-selected' : '') + (node.comingSoon ? ' is-coming-soon' : ''),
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

export function EventsView({ model = {}, t = value => value }) {
  const enabled = Boolean(model.enabled), seasonal = model.seasonal, tasks = model.tasks || [];
  const claimed = tasks.filter(task => task.claimed).reduce((sum, task) => sum + task.reward, 0);
  return fragment(
    h('div', { className: 'page-heading' },
      h('button', { className: 'text-button', 'data-nav': 'more' }, t('‹ BACK TO MORE')),
      h('span', { className: 'kicker' }, t('LIVE GAME EVENTS')),
      h('h1', null, t('Events')),
      h('p', null, t('Seasonal celebrations, visual effects and rewards for helping test Techy Clicker.'))
    ),
    !enabled ? h('div', { className: 'event-empty-card' }, h('span', null, '◌'), h('h2', null, t('Events are resting')), h('p', null, t('There are no live events right now. Seasonal events are activated by the game team.'))) : null,
    enabled && seasonal ? h('div', { className: 'seasonal-event-card event-card-has-banner' },
      h(EventBanner, { eventId: seasonal.id, label: t(seasonal.name) }),
      h('span', { className: 'kicker' }, t('SEASONAL CELEBRATION')),
      h('div', { className: 'seasonal-event-hero' }, h('span', null, seasonal.icon), h('div', null, h('h2', null, t(seasonal.name)), h('small', null, t(seasonal.dates)))),
      h('p', null, t(seasonal.subtitle)),
      h('div', { className: 'event-feature-tags' }, h('span', null, t('THEMED COLORS')), h('span', null, t('AMBIENT EFFECTS')), h('span', null, '+10% PASSIVE PRODUCTION'))
    ) : null,
    enabled && model.story ? h('section', { className: 'event-story-card' },
      h('div', { className: 'event-story-heading' },
        h('div', null, h('span', { className: 'kicker' }, t('SEASONAL STORY')), h('h2', null, t(model.story.title))),
        h('span', { className: 'event-story-currency' }, model.story.currencyIcon + ' ' + t(model.story.currencyName))
      ),
      h('div', { className: 'event-story-character' },
        h('span', { className: 'event-story-avatar', 'aria-hidden': 'true' }, model.story.eventId === 'winter' ? '🎅' : model.story.eventId === 'halloween' ? '🏮' : model.story.eventId === 'summer' ? '🛟' : model.story.eventId === 'newyear' ? '🎆' : model.story.eventId === 'spring' ? '🌷' : model.story.eventId === 'valentine' ? '💗' : model.story.eventId === 'easter' ? '🐣' : model.story.eventId === 'anniversary' ? '🎂' : model.story.eventId === 'lunarnewyear' ? '🏮' : model.story.eventId === 'earthday' ? '🌍' : model.story.eventId === 'worldmusic' ? '🎵' : model.story.eventId === 'friendship' ? '🤝' : '🍂'),
        h('div', null, h('strong', null, t(model.story.character)), h('small', null, t(model.story.role)))
      ),
      h('div', { className: 'event-story-progress' }, h('span', null, 'CHAPTER ' + Math.min(model.story.chapterIndex + 1, model.story.chapterCount) + ' / ' + model.story.chapterCount), h('strong', null, t(model.story.chapterTitle))),
      model.story.completed ? h('div', { className: 'event-story-finale' }, h('strong', null, '✦ Story complete!'), h('p', null, 'You helped ' + t(model.story.character) + ' finish the seasonal adventure. Your event currency is yours to keep.'), h('b', null, model.story.currencyIcon + ' ' + t(model.story.currency) + ' ' + t(model.story.currencyName))) :
      !model.story.dialogueComplete ? h('div', { className: 'event-story-dialogue' },
        h('span', { className: 'kicker' }, t(model.story.character).toUpperCase()),
        h('p', null, '“' + t(model.story.dialogueLine) + '”'),
        h('small', null, (model.story.dialogueIndex + 1) + ' / ' + model.story.dialogueCount),
        h('button', { className: 'buy-button event-story-continue', 'data-event-story-continue': model.story.eventId }, t('CONTINUE ›'))
      ) : h('div', { className: 'event-story-quest' },
        h('span', { className: 'kicker' }, t('CHAPTER QUEST')),
        h('strong', null, t(model.story.quest.title)),
        h('p', null, t(model.story.quest.description)),
        h('div', { className: 'event-story-quest-track' }, h('span', { style: { width: model.story.quest.percent + '%' } })),
        h('div', { className: 'event-story-quest-meta' }, h('small', null, model.story.quest.progress.toLocaleString() + ' / ' + model.story.quest.target.toLocaleString()), h('b', null, '+' + model.story.quest.reward + ' ' + model.story.currencyIcon)),
        h('button', { className: 'buy-button event-story-claim', 'data-event-story-claim': model.story.eventId, disabled: !model.story.canClaim }, model.story.canClaim ? t('CLAIM CHAPTER REWARD') : t('QUEST IN PROGRESS'))
      ),
      model.story.badgeUnlocked ? h('div', { className: 'event-story-badge' }, '🏆 STORY BADGE UNLOCKED · ' + t(model.story.badgeName)) : null,
      h('section', { className: 'event-story-shop' },
        h('div', { className: 'event-story-shop-heading' }, h('div', null, h('span', { className: 'kicker' }, t('EVENT EXCHANGE')), h('strong', null, t('Seasonal Keepsakes')))),
        ...model.story.shop.map(item => h('article', { className: 'event-story-shop-item', key: item.id },
          h('span', { className: 'event-story-shop-icon' }, item.icon),
          h('div', { className: 'event-story-shop-copy' }, h('strong', null, t(item.title)), h('small', null, t(item.description))),
          h('button', { className: 'text-button event-story-shop-buy', 'data-event-shop-buy': model.story.eventId + ':' + item.id, disabled: item.owned || !item.canAfford }, item.owned ? t('OWNED') : item.currencyLabel || (item.cost + ' ' + model.story.currencyIcon))
        ))
      ),
      h('div', { className: 'event-story-wallet' }, model.story.currencyIcon + ' ' + model.story.currency.toLocaleString() + ' ' + t(model.story.currencyName) + ' collected')
    ) : null,
    enabled ? h('div', { className: 'beta-event-card event-card-has-banner' },
      h(EventBanner, { eventId: 'beta', label: t('Beta Testing Program') }),
      h('div', { className: 'beta-event-heading' }, h('div', null, h('span', { className: 'kicker' }, t('ONGOING COMMUNITY EVENT')), h('h2', null, t('Beta Testing Program'))), h('span', { className: 'beta-event-mark' }, t('BETA'))),
      h('p', null, t('Help put the game through its paces. Complete real in-game milestones and claim each Gem reward once.')),
      h('div', { className: 'beta-event-summary' }, claimed+' / '+tasks.length+' rewards claimed · '+Math.max(0, (model.betaRewardTotal || 0)-claimed)+' Gems remaining'),
      h('div', { className: 'beta-task-list' }, ...tasks.map(task => h('article', { className: 'beta-task'+(task.complete&&!task.claimed?' event-reward-ready event-guided-target':''), 'data-event-task-ready': String(task.complete&&!task.claimed), 'data-event-task-id': task.id, key: task.id },
        task.complete&&!task.claimed ? h('div', { className: 'event-attention-cue' }, '↓ REWARD READY · CLAIM YOUR EVENT REWARD') : null,
        h('div', { className: 'beta-task-top' }, h('div', null, h('strong', null, t(task.title)), h('p', null, t(task.description))), h('span', { className: 'beta-task-reward' }, '+'+task.reward+' ◆')),
        h('div', { className: 'beta-task-progress' }, h('span', { style: { width: task.percent+'%' } })),
        h('div', { className: 'beta-task-bottom' }, h('small', null, task.metric === 'playSeconds' ? Math.floor(task.progress/60)+' / 5 min' : Math.floor(task.progress).toLocaleString()+' / '+task.target.toLocaleString()), h('button', { className: 'buy-button', 'data-claim-beta': task.id, disabled: !task.complete || task.claimed }, task.claimed?t('CLAIMED'):task.complete?t('CLAIM REWARD'):t('IN PROGRESS')))
      ))),
      h('p', { className: 'about-description' }, t('Progress is saved on this device. Playtime counts only while the game is open and visible.'))
    ) : null
  );
}

export function EventArchiveView({ items = [], t = value => value }) {
  return items.length ? fragment(...items.map(item => h('article', { className: 'event-archive-entry event-card-has-banner event-archive-'+(item.theme || 'seasonal'), key: item.id || item.completedAt },
    h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name), label: t(item.name) }),
    h('div', { className: 'event-archive-heading' },
      h('span', { className: 'event-archive-icon' }, item.icon),
      h('div', null,
        h('span', { className: 'kicker' }, t('COMPLETED EVENT')),
        h('h2', null, t(item.name))
      )
    ),
    h('div', { className: 'event-archive-content' },
      h('p', null, t(item.subtitle)),
      h('small', null, t(item.dates)+' · '+t('Archived')+' '+new Date(item.completedAt).toLocaleDateString()),
      h('div', { className: 'event-archive-badges' }, h('span', null, t('EVENT BADGE')), h('span', null, t('SEASONAL DECORATION SAVED'))),
      h('h3', null, t('REWARD HISTORY')),
      h('ul', { className: 'event-archive-rewards' }, ...(item.rewards || []).map((reward, index) => h('li', { className: 'event-archive-reward event-archive-reward-'+reward.status, key: index },
        h('span', null, t(reward.title)),
        h('b', null, t(reward.status === 'claimed' ? 'CLAIMED' : reward.status === 'earned' ? 'EARNED · NOT CLAIMED' : 'MISSED')),
        h('small', null, Number(reward.progress || 0).toLocaleString()+' / '+Number(reward.target || 0).toLocaleString()+' · +'+Number(reward.reward || 0)+' Gems')
      )))
    )
  ))) : h('div', { className: 'event-archive-empty' }, h('span', null, '▣'), h('h2', null, t('No completed events yet')), h('p', null, t('When a seasonal event ends or changes, it will be saved here for you to revisit.')));
}

export function NotificationCenterView({ model = {}, t = value => value }) {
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
            h('span', { className: 'mail-type-label' }, t(String(item.type).toUpperCase())),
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
        item.rewards && !item.claimedAt ? h('button', { className: 'buy-button mail-claim', 'data-mail-claim': item.id }, t('CLAIM REWARDS')) : null,
        item.action?.page && ['home','shop','team','more','events','minigames','achievements','wishes'].includes(item.action.page) ? h('button', { className: 'text-button', 'data-notification-open': item.id }, t('OPEN')) : null,
        !item.readAt ? h('button', { className: 'text-button', 'data-notification-read': item.id }, t('MARK READ')) : null,
        h('button', { className: 'text-button mail-delete', 'data-notification-dismiss': item.id }, t('DELETE'))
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
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(unread)), h('span', null, t('UNREAD'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(claimable)), h('span', null, t('REWARDS READY'))),
        h('div', { className: 'mailbox-stat' }, h('strong', null, String(total)), h('span', null, t('MESSAGES')))
      )
    ),
    h('section', { className: 'mailbox-panel', 'aria-label': 'Mailbox messages' },
      h('div', { className: 'mail-toolbar' },
        h('div', { className: 'mail-toolbar-copy' },
          h('strong', null, t('YOUR INBOX')),
          h('span', null, t('0 unread').replace('0', String(unread)))
        ),
        h('div', { className: 'mail-toolbar-actions' },
          h('button', { className: 'buy-button', id: 'mail-claim-all', disabled: !claimable }, t('CLAIM ALL') + (claimable ? ' · ' + claimable : '')),
          h('button', { className: 'text-button mail-mark-all', id: 'mail-mark-all-read', 'aria-label': t('0 unread').replace('0', String(unread)), title: t('0 unread').replace('0', String(unread)), disabled: !unread }, '✓')
        )
      ),
      h('div', { className: 'mail-filters', role: 'group', 'aria-label': 'Mailbox filters' },
        ...filters.map(filter => h('button', { className: 'mail-filter' + (model.filter === filter ? ' is-active' : ''), 'data-mail-filter': filter, key: filter }, model.filterLabels?.[filter] || filter))
      ),
      h('div', { className: 'notification-list', id: 'notification-list', 'aria-live': 'polite' },
        ...(cards.length ? cards : [h('div', { className: 'notification-empty mailbox-empty', key: 'empty' },
          h('span', { className: 'mail-empty-icon', 'aria-hidden': 'true' }, total ? '✓' : '✉'),
          h('strong', null, total ? t('Nothing here yet') : t('Your mailbox is empty')),
          h('p', null, model.emptyText || 'Game updates, event letters and reward deliveries will appear here.')
        )])
      )
    )
  );
}

export function ProfileEditorView({ model = {}, onSave, onPicture, onCopy }) {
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
        picture ? h('img', { id: 'profile-photo-preview', src: picture, alt: 'Your profile picture' }) : null,
        !picture ? h('span', { id: 'profile-preview-avatar' }, avatar) : null
      ),
      h('div', null, h('strong', { id: 'profile-preview-name' }, displayName.trim() || 'Player'), h('small', null, 'TECHY CLICKER PLAYER'))
    ),
    h('div', { className: 'settings-group' },
      h('h3', null, 'PROFILE DETAILS'),
      h('label', { className: 'launcher-field', htmlFor: 'profile-display-name' }, 'DISPLAY NAME', h('input', { id: 'profile-display-name', maxLength: 24, required: true, placeholder: 'Your player name', value: displayName, onChange: event => setDisplayName(event.target.value) })),
      h('label', { className: 'launcher-field', htmlFor: 'profile-bio' }, 'BIO', h('textarea', { id: 'profile-bio', maxLength: 160, rows: 3, placeholder: 'Write a little about yourself...', value: bio, onChange: event => setBio(event.target.value) })),
      h('div', { className: 'profile-picture-tools' },
        h('label', { className: 'text-button profile-upload-label', htmlFor: 'profile-picture-input' }, 'CHANGE PROFILE PICTURE'),
        h('input', { id: 'profile-picture-input', type: 'file', accept: 'image/*', hidden: true, onChange: event => { const file = event.target.files?.[0]; if (file) onPicture?.(file, values()); event.target.value = ''; } }),
        h('button', { className: 'text-button', id: 'profile-picture-remove', type: 'button', onClick: () => setPicture('') }, 'REMOVE PICTURE')
      ),
      h('p', { className: 'about-description' }, 'Choose an image up to 10 MB. Your picture is stored on this device.')
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'AVATAR'),
      h('div', { className: 'launcher-choices', id: 'profile-avatar-choices' }, ...avatars.map(value => h('button', { type: 'button', 'data-profile-avatar': value, className: avatar === value ? 'selected' : '', 'aria-pressed': String(avatar === value), onClick: () => setAvatar(value), key: value }, value)))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'PROFILE BANNER'),
      h('div', { className: 'launcher-choices launcher-banners' }, ...banners.map(value => h('button', { type: 'button', 'data-profile-banner': value, className: banner === value ? 'selected' : '', 'aria-pressed': String(banner === value), onClick: () => setBanner(value), key: value }, value.toUpperCase())))
    ),
    h('div', { className: 'settings-group' }, h('h3', null, 'ACCOUNT ID'),
      h('div', { className: 'account-id-inline' }, h('button', { type: 'button', className: 'account-id-copy', id: 'profile-account-id-copy', 'aria-label': 'Copy account ID', title: 'Copy account ID', onClick: onCopy }, '⧉'), h('p', { id: 'profile-account-id', className: 'about-description' }, profile.accountId || '')),
      h('p', { className: 'about-description' }, 'Your account ID is generated locally and stays on this device.')
    ),
    h('button', { className: 'buy-button launcher-start', type: 'submit' }, 'SAVE PROFILE CHANGES')
  );
}

export function SaveSlotsView({ slots = [], profileName = 'Player' }) {
  return fragment(...slots.map(slot => h('article', { className: 'save-slot-card'+(slot.active?' is-active':'')+(slot.supported?'':' is-unsupported'), key: slot.id },
    h('div', { className: 'save-slot-heading' }, h('div', null, h('b', null, slot.name), h('small', null, slot.status+' · '+(slot.lastPlayed==='Not played yet'?'Not played yet':'Last played '+slot.lastPlayed)))),
    h('div', { className: 'save-slot-actions' },
      h('button', { className: 'save-slot-icon-action', 'data-slot-switch': slot.id, disabled: slot.active||!slot.supported, 'aria-label':'Switch save', title:'Switch save' }, '⇄'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-rename': slot.id, 'aria-label':'Rename save', title:'Rename save' }, '✎'),
      h('button', { className: 'save-slot-icon-action', 'data-slot-more-toggle': slot.id, 'aria-label':'More save actions', title:'More', 'aria-expanded':'false' }, '⋯')
    ),
    h('div', { className: 'save-slot-more-menu hidden', role:'group', 'aria-label':'More save actions' },
      h('button', { 'data-slot-duplicate':slot.id, disabled:!slot.supported }, 'DUPLICATE'),
      h('button', { 'data-slot-export':slot.id, disabled:!slot.supported }, 'EXPORT FILE'),
      h('button', { 'data-slot-import':slot.id, disabled:!slot.supported }, 'IMPORT FILE'),
      h('button', { 'data-slot-export-text':slot.id, disabled:!slot.supported }, 'EXPORT TEXT'),
      h('button', { 'data-slot-import-text':slot.id, disabled:!slot.supported }, 'IMPORT TEXT'),
      h('button', { 'data-slot-backups':slot.id, 'aria-expanded':'false' }, 'BACKUPS · '+slot.backups.length),
      h('button', { 'data-slot-backup-create':slot.id, disabled:!slot.supported }, 'CREATE BACKUP'),
      h('button', { 'data-slot-backup-import':slot.id }, 'IMPORT BACKUP'),
      h('button', { 'data-slot-delete':slot.id, disabled:slot.active||slots.length===1 }, 'DELETE')
    ),
    h('div', { className:'save-backup-list hidden', 'data-slot-backups-panel':slot.id, role:'region', 'aria-label':slot.name+' backups' },
      ...(slot.backups.length ? slot.backups.map(backup => h('div', { className:'save-backup-row', key:backup.id },
        h('span', null, h('b', null, 'Backup · '+backup.reason), h('small', null, backup.created+' · '+backup.points+' TP'), h('small', { className:'save-backup-integrity', 'data-integrity':backup.integrity.toLowerCase() }, backup.integrity)),
        h('div', { className:'save-backup-actions' },
          h('button', { className:'text-button', 'data-backup-preview':String(backup.id), 'aria-expanded':'false', 'aria-controls':'backup-preview-'+backup.id }, 'PREVIEW'),
          h('button', { 'data-backup-restore':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.restorable }, 'RESTORE'),
          h('button', { 'data-backup-export':String(backup.id), 'data-backup-slot':slot.id, disabled:!backup.exportable }, 'EXPORT'),
          h('button', { 'data-backup-delete':String(backup.id), 'data-backup-slot':slot.id }, 'DELETE')
        ),
        h('div', { className:'save-backup-preview hidden', id:'backup-preview-'+backup.id, role:'region', 'aria-label':'Backup details' },
          h('strong', null, 'Backup snapshot'),
          h('small', null, 'Save Slot: '+slot.name+' · '+slot.id),
          h('small', null, 'Player profile: '+profileName+' · Shared across save slots'),
          h('small', null, backup.comparison),
          h('dl', null, ...backup.rows.map(([label,value,current])=>h('div',{key:label},h('dt',null,label),h('dd',null,value,h('small',null,'Current: '+current))))),
          h('p', null, backup.damaged?'This backup is damaged and cannot be restored.':'Your current save remains untouched until you confirm a restore.')
        )
      )) : [h('p',{className:'save-backup-empty',key:'empty'},'No backups found for this slot.')])
    )
  )));
}

export function MusicTrackListView({ tracks = [], activeTrackId = null, playing = false }) {
  return tracks.length ? fragment(...tracks.map((track,index)=>h('div',{className:'music-track'+(track.id===activeTrackId?' is-active':''), 'data-track':track.id, key:track.id},
    h('button',{className:'music-track-play','data-play-track':track.id,'aria-label':'Play '+track.title},track.id===activeTrackId&&playing?'Ⅱ':'▶'),
    h('span',{className:'music-track-meta'},h('b',null,track.title),h('small',null,track.artist+(track.album?' · '+track.album:'')+' · '+(track.duration?Math.floor(track.duration/60)+':'+String(Math.floor(track.duration%60)).padStart(2,'0'):track.durationLabel))),
    h('button',{className:'music-track-up','data-move-up':track.id,disabled:index===0},'↑'),
    h('button',{className:'music-track-down','data-move-down':track.id,disabled:index===tracks.length-1},'↓'),
    h('button',{'data-remove-track':track.id,'aria-label':'Remove track'},'×')
  ))) : h('p',{className:'about-description'},'Your playlist is empty. Import a local audio file to begin.');
}

export function MusicControlsView({ playing = false, repeatMode = 'all', shuffle = false }) {
  return fragment(
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-play', className: 'buy-button', 'aria-label': playing ? 'Pause' : 'Play' }, playing ? 'PAUSE' : 'PLAY'),
      h('button', { id: 'music-previous', className: 'buy-button' }, 'PREVIOUS TRACK'),
      h('button', { id: 'music-next', className: 'buy-button' }, 'NEXT TRACK')
    ),
    h('div', { className: 'music-controls' },
      h('button', { id: 'music-repeat', className: 'music-toggle' }, h('span', { 'data-icon': 'repeat' }), ' REPEAT · ' + String(repeatMode).toUpperCase()),
      h('button', { id: 'music-shuffle', className: 'music-toggle' + (shuffle ? ' selected' : '') }, h('span', { 'data-icon': 'shuffle' }), ' SHUFFLE')
    )
  );
}

export function SaveRankDetailView({ model = {}, onClose }) {
  return fragment(
    h('div', { className:'save-rank-detail-heading' },
      h('div', null, h('span',{className:'kicker'},'Rank milestones'),h('h3',{id:'save-rank-detail-title'},model.title||'Save Rank')),
      h('button',{type:'button',className:'text-button',id:'save-rank-detail-close','aria-label':'Back from milestone details',onClick:onClose},'BACK')
    ),
    h('div',{id:'save-rank-detail-content'},
      h('p',{className:'save-rank-detail-status'},model.status+(model.current?' · CURRENT RANK':'')),
      model.rewards?.length?h('div',{className:'save-rank-detail-rewards'},...model.rewards.map((reward,index)=>h('article',{className:'save-rank-detail-reward'+(reward.world?' is-world':'')+(reward.feature?' is-feature':''),key:index},
        h('span',{className:'save-rank-detail-icon','aria-hidden':'true'},reward.world?'◉':reward.feature?'★':'✦'),
        h('div',null,h('strong',null,reward.name),h('small',null,reward.description),h('span',{className:'save-rank-reward-state'},reward.status),reward.requirement?h('small',null,reward.requirement):null)
      ))):h('p',{className:'save-rank-detail-empty'},model.emptyText),
      model.progress?h('div',{className:'save-rank-detail-progress'},
        h('div',null,h('span',null,'CURRENT EXP'),h('strong',null,model.progress.current+' / '+model.progress.target)),
        h('div',{className:'save-rank-track'},h('span',{style:{width:model.progress.percent.toFixed(2)+'%'}})),
        h('small',null,model.progress.next)
      ):null
    )
  );
}

export function SaveRankProgressView({ model = {} }) {
  return fragment(
    h('div',{className:'save-rank-card'},
      h('span',{className:'kicker'},'CURRENT SAVE RANK'),
      h('strong',{id:'save-rank-level'},model.levelLabel||'Save Rank'),
      h('div',{className:'save-rank-track'},h('span',{id:'save-rank-progress-fill',style:{width:(model.percent||0).toFixed(2)+'%'}})),
      h('strong',{id:'save-rank-exp'},model.expLabel||'Save Rank'),
      h('small',{id:'save-rank-next'},model.nextLabel||'Save Rank')
    ),
    h('div',{className:'stats-grid'},h('div',{className:'stat-card'},h('span',null,'LIFETIME SAVE RANK EXP'),h('strong',{id:'save-rank-lifetime'},model.lifetimeLabel||'0')))
  );
}


export function AboutVersionsView({ appVersion, channel, buildNumber, commitLabel, commitUrl, resourceVersion }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APPLICATION'),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'App version'), h('small', { id: 'about-app-version' }, appVersion)), h('span', { className: 'status-pill', id: 'about-channel' }, channel)),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Build number'), h('small', { id: 'about-build-number' }, buildNumber)), h('span', { className: 'status-pill' }, 'CI BUILD')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Source commit'), h('small', null, h('a', { id: 'about-commit', href: commitUrl, target: '_blank', rel: 'noopener noreferrer' }, commitLabel))), h('span', { className: 'status-pill' }, 'GIT')),
    h('div', { className: 'setting-row' }, h('span', null, h('b', null, 'Resource version'), h('small', { id: 'about-resource-version' }, resourceVersion)), h('span', { className: 'status-pill' }, 'RESOURCES'))
  );
}


export function SettingsCategoryMenuView({ definitions = [], onSelect }) {
  const categoryIcon = item => item.icon === 'bell'
    ? h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9' }),
        h('path', { d: 'M10 21h4' }))
    : h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('ellipse', { cx: 12, cy: 5, rx: 8, ry: 3 }),
        h('path', { d: 'M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' }));
  return h('div', null,
    h('h3', null, 'MORE SETTINGS'),
    ...definitions.map(item => h('button', {
      type: 'button',
      className: 'more-action settings-category-action',
      'aria-controls': 'settings-category-' + item.id,
      onClick: () => onSelect?.(item.id),
      key: item.id
    },
      h('span', { className: 'more-action-icon settings-category-inline-icon' }, categoryIcon(item)),
      h('span', null, h('b', null, item.label), h('small', null, item.description)),
      h('span', { className: 'more-chevron' }, '›')
    ))
  );
}


export function DeveloperLogsView({ entries = [] }) {
  return h('div', null,
    h('span', { id: 'dev-log-count' }, entries.length ? '· ' + entries.length : '· 0'),
    h('div', { id: 'dev-log-list', className: 'dev-log-list' },
      ...(entries.length ? entries.map((entry, index) => h('div', { className: 'dev-log-entry ' + entry.level, key: index },
        h('span', null, entry.time + ' · ' + String(entry.level).toUpperCase()),
        h('code', null, entry.message)
      )) : [h('p', { className: 'dev-empty', key: 'empty' }, 'No runtime logs captured.')])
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
      h('span', { className: 'kicker' }, 'GAME UPDATE'),
      h('h2', { id: 'resource-update-title' }, model.title || 'Update available'),
      h('p', { id: 'resource-update-detail' }, model.detail || 'A new game update is ready.'),
      h('div', { id: 'resource-update-progress-wrap', className: 'resource-update-progress-wrap' + (model.showProgress ? '' : ' hidden') },
        h('div', { className: 'resource-update-progress-head' }, h('strong', { id: 'resource-update-progress-label' }, model.label || 'UPDATE AVAILABLE'),
          h('span', { id: 'resource-update-live', className: 'resource-update-live' + (busy ? '' : ' hidden') }, h('i', { id: 'resource-update-spinner', className: 'resource-update-spinner' + (busy ? '' : ' hidden'), 'aria-hidden': 'true' }), ' LIVE')),
        h('div', { id: 'resource-update-progress', className: 'resource-update-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': model.known ? String(percent) : undefined, 'aria-busy': String(busy) },
          h('span', { id: 'resource-update-fill', className: busy && !model.known ? 'is-indeterminate' : '', style: { width: percent + '%' } }))
      ),
      h('p', { id: 'resource-update-detail-line', className: 'resource-update-detail-line' }, model.status || model.detail || 'Ready to download'),
      h('div', { id: 'resource-update-debug', className: 'resource-update-debug' + (debugEnabled ? '' : ' hidden') },
        h('div', { className: 'resource-update-debug-title' }, 'LIVE DIAGNOSTICS ', h('span', null, 'DEBUG')),
        h('div', { id: 'resource-update-debug-logs', 'aria-live': 'polite' }, ...debugLogs.map((entry, index) => h('div', { key: index }, '[' + entry.time + '] ' + entry.level + ' ' + entry.message)))
      ),
      h('div', { className: 'resource-update-actions' },
        model.showDownload ? h('button', { id: 'resource-update-download', className: 'buy-button', onClick: model.onDownload }, 'DOWNLOAD UPDATE') : null,
        model.showLater ? h('button', { id: 'resource-update-later', className: 'text-button', onClick: model.onLater }, 'NOT NOW') : null,
        model.showClose ? h('button', { id: 'resource-update-close', className: 'text-button', onClick: model.onClose }, 'CLOSE') : null
      )
    )
  );
}


export function AboutAppUpdateView({ model = {}, onCheck, onDownload, onInstall }) {
  return h('div', { className: 'settings-group' },
    h('h3', null, 'APP UPDATES'),
    h('div', { className: 'about-status', id: 'apk-update-status', role: 'status' }, model.status || 'Not checked yet'),
    h('div', { id: 'apk-update-progress', className: model.progressVisible ? '' : 'hidden' },
      h('div', { className: 'progress-track' }, h('span', { id: 'apk-progress-fill', className: model.progressPercent === null ? 'indeterminate' : '', style: { width: (model.progressPercent ?? 0) + '%' } })),
      h('p', { id: 'apk-progress-meta', className: 'progress-meta' }, model.progressMeta || 'Not checked yet')
    ),
    h('div', { className: 'apk-update-actions' },
      h('button', { className: 'buy-button about-wide-button', id: 'check-apk-update', disabled: Boolean(model.checkDisabled), onClick: onCheck }, model.checkLabel || 'CHECK FOR APP UPDATES'),
      model.showDownload ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-download', disabled: Boolean(model.downloadDisabled), onClick: onDownload }, model.downloadLabel || 'DOWNLOAD UPDATE') : null,
      model.showInstall ? h('button', { className: 'buy-button about-wide-button', id: 'apk-update-install', disabled: Boolean(model.installDisabled), onClick: onInstall }, model.installLabel || 'CHECK & INSTALL') : null
    )
  );
}
