const CHARACTERS_FOR_ACHIEVEMENT_5STAR = ['astra','sol','astraea','caelum','equinox','vestra','seraph','zenith','umbra','solstice','aurelia'];


import { CHARACTER_DATABASE } from './characters.js';

const countOwned = (state, rarity = null) => CHARACTER_DATABASE.filter(character =>
  (rarity === null || character.rarity === rarity) &&
  Number(state.collection?.characters?.[character.id]?.copies) > 0
).length;
const totalGenerators = state => (state.generatorCounts || []).reduce((sum, count) => sum + Math.max(0, Number(count) || 0), 0);
const activeTeamLevels = state => (state.team?.employees || []).reduce((sum, id) => sum + Math.max(0, Number(state.team?.levels?.[id]) || 0), 0);
const completedArcadeStages = state => Object.values(state.minigameRecords || {}).reduce((sum, record) =>
  sum + (Array.isArray(record?.completedStages) ? record.completedStages.length : 0), 0);
const milestone = (id, category, target, metric, current, gems, saveRankExp) => ({
  id, name: 'Achievement milestone {target}', nameValues: { target },
  description: 'Reach {target} {metric}.',
  descriptionValues: { target, metric },
  category, gems, saveRankExp,
  progress: state => ({ current: Math.max(0, Number(current(state)) || 0), target }),
  test: state => Math.max(0, Number(current(state)) || 0) >= target
});

export const ACHIEVEMENTS = [
  { id: 'first-tap', name: 'Hello, System', description: 'Generate your first Tech Point.', category: 'Clicking', gems: 5, saveRankExp: 10, progress: s => ({ current: Math.min(1, s.totalClicks || 0), target: 1 }), test: s => s.totalClicks >= 1 },
  { id: 'hundred-taps', name: 'Dedicated Operator', description: 'Tap 100 times.', category: 'Clicking', gems: 10, saveRankExp: 25, progress: s => ({ current: s.totalClicks || 0, target: 100 }), test: s => s.totalClicks >= 100 },
  { id: 'first-machine', name: 'Automation Online', description: 'Buy your first generator.', category: 'Production', gems: 8, saveRankExp: 20, progress: s => ({ current: s.generatorCounts.some(n => n > 0) ? 1 : 0, target: 1 }), test: s => s.generatorCounts.some(n => n > 0) },
  { id: 'ten-machines', name: 'Small Data Center', description: 'Own 10 generators in total.', category: 'Production', gems: 20, saveRankExp: 50, progress: s => ({ current: totalGenerators(s), target: 10 }), test: s => totalGenerators(s) >= 10 },
  { id: 'ten-thousand', name: 'Five Digits', description: 'Earn 10,000 lifetime Tech Points.', category: 'Earnings', gems: 30, saveRankExp: 75, progress: s => ({ current: s.lifetimePoints || 0, target: 10000 }), test: s => s.lifetimePoints >= 10000 },
  { id: 'first-prestige', name: 'Beyond the Reset', description: 'Prestige for the first time.', category: 'Progression', gems: 50, saveRankExp: 100, progress: s => ({ current: Math.min(1, s.prestige || 0), target: 1 }), test: s => s.prestige >= 1 },
  { id: 'core-investor', name: 'Permanent Upgrade', description: 'Purchase a Core upgrade.', category: 'Upgrades', gems: 15, saveRankExp: 40, progress: s => ({ current: Math.min(1, s.permanentClickLevel + s.permanentIncomeLevel + s.permanentDiscountLevel), target: 1 }), test: s => s.permanentClickLevel + s.permanentIncomeLevel + s.permanentDiscountLevel > 0 },
  { id: 'first-wish', name: 'First Signal', description: 'Make your first Wish.', category: 'Wishes', gems: 10, saveRankExp: 25, progress: s => ({ current: Math.min(1, s.collection?.wish?.totalWishes || 0), target: 1 }), test: s => (s.collection?.wish?.totalWishes || 0) >= 1 },
  { id: 'ten-wishes', name: 'Constellation Search', description: 'Make 10 Wishes.', category: 'Wishes', gems: 20, saveRankExp: 50, progress: s => ({ current: s.collection?.wish?.totalWishes || 0, target: 10 }), test: s => (s.collection?.wish?.totalWishes || 0) >= 10 },
  { id: 'first-five-star', name: 'Brightest Signal', description: 'Collect a 5-star character.', category: 'Wishes', gems: 35, saveRankExp: 90, progress: s => ({ current: countOwned(s, 5) > 0 ? 1 : 0, target: 1 }), test: s => countOwned(s, 5) > 0 },

  ...[
    [1000, 15, 35], [10000, 35, 80], [100000, 80, 180]
  ].map(([target, gems, exp]) => milestone('tap-milestone-' + target, 'Clicking', target, 'Achievement metric: total taps', s => s.totalClicks, gems, exp)),
  ...[
    [100000, 25, 60], [1000000, 60, 140], [10000000, 120, 280]
  ].map(([target, gems, exp]) => milestone('earnings-milestone-' + target, 'Earnings', target, 'Achievement metric: lifetime Tech Points', s => s.lifetimePoints, gems, exp)),
  ...[
    [10, 20, 50], [100, 50, 120], [1000, 100, 250]
  ].map(([target, gems, exp]) => milestone('production-milestone-' + target, 'Production', target, 'Achievement metric: TP per second', s => s.perSecond, gems, exp)),
  ...[
    [25, 20, 50], [50, 45, 110], [100, 90, 220]
  ].map(([target, gems, exp]) => milestone('generator-milestone-' + target, 'Production', target, 'Achievement metric: generators', totalGenerators, gems, exp)),
  ...[
    [10, 20, 50], [25, 45, 110], [50, 90, 220]
  ].map(([target, gems, exp]) => milestone('tap-upgrade-milestone-' + target, 'Upgrades', target, 'Achievement metric: tap upgrades', s => s.upgradeLevel, gems, exp)),
  ...[
    [3, 25, 60], [6, 60, 140], [8, 100, 240]
  ].map(([target, gems, exp]) => milestone('team-roster-milestone-' + target, 'Team', target, 'Achievement metric: active teammates', s => s.team?.employees?.length, gems, exp)),
  ...[
    [10, 25, 60], [30, 60, 140], [60, 110, 260]
  ].map(([target, gems, exp]) => milestone('team-level-milestone-' + target, 'Team', target, 'Achievement metric: combined team levels', activeTeamLevels, gems, exp)),
  ...[
    [50, 25, 60], [100, 55, 130], [250, 100, 240]
  ].map(([target, gems, exp]) => milestone('wish-milestone-' + target, 'Wishes', target, 'Achievement metric: Wishes', s => s.collection?.wish?.totalWishes, gems, exp)),
  ...[
    [10, 25, 60], [25, 55, 130], [50, 100, 240]
  ].map(([target, gems, exp]) => milestone('collection-milestone-' + target, 'Collection', target, 'Achievement metric: unique characters', countOwned, gems, exp)),
  milestone('four-star-collection-10', 'Collection', 10, 'Achievement metric: 4-star characters', s => countOwned(s, 4), 55, 130),
  milestone('five-star-collection-5', 'Collection', 5, 'Achievement metric: 5-star characters', s => countOwned(s, 5), 90, 220),
  ...[
    [5, 30, 70], [15, 70, 160], [30, 130, 300]
  ].map(([target, gems, exp]) => milestone('arcade-milestone-' + target, 'Challenges', target, 'Achievement metric: arcade stages', completedArcadeStages, gems, exp)),
  ...[
    [100, 15, 35], [500, 30, 75], [2000, 60, 150], [10000, 120, 300]
  ].map(([target, gems, exp]) => milestone('gem-earnings-' + target, 'Earnings', target, 'Achievement metric: lifetime Gems earned', s => s.lifetimeGemsEarned, gems, exp)),
  ...[
    [5, 60, 140], [10, 120, 280]
  ].map(([target, gems, exp]) => milestone('prestige-milestone-' + target, 'Progression', target, 'Prestiges', s => s.prestige, gems, exp)),
  ...[
    [5, 40, 100], [10, 80, 180], [20, 150, 350]
  ].map(([target, gems, exp]) => milestone('save-rank-milestone-' + target, 'Progression', target, 'Save Rank', s => s.saveRank?.rank, gems, exp))
];
