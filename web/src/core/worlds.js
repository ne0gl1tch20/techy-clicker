// World access is permanent once earned. Each world owns its production economy,
// while prestige, Gems, Save Rank and permanent upgrades remain global.
export const WORLDS = Object.freeze([
  Object.freeze({ id: 'home', name: 'Techy World', currency: 'Tech Points', shortCurrency: 'TP', rank: 1, theme: 'techy', description: 'The original network hub and home of your growing operation.' }),
  Object.freeze({ id: 'candy', name: 'Candy World', currency: 'Candy Points', shortCurrency: 'CP', rank: 10, theme: 'candy', description: 'A bright world of sweets, colorful production and new discoveries.' }),
  Object.freeze({ id: 'cosmic', name: 'Cosmic World', currency: 'Cosmic Points', shortCurrency: 'Cosmic', rank: 20, theme: 'cosmic', description: 'A distant cosmic frontier wrapped in starlight and deep-space energy.' })
]);

export const PRESTIGE_WORLD_BONUS = 0.5;

// These fields are saved independently for each world. Global lifetime stats,
// Gems, team, Save Rank, Prestige and permanent upgrades are deliberately excluded.
export const WORLD_ECONOMY_KEYS = Object.freeze([
  'points', 'perClick', 'perSecond', 'passiveProgress', 'productionRateScaled',
  'productionRemainder', 'upgradeCost', 'upgradeLevel', 'generatorCounts'
]);

export const EMPTY_WORLD_ECONOMY = Object.freeze({
  points: 0, perClick: 1, perSecond: 0, passiveProgress: 0,
  productionRateScaled: '0', productionRemainder: '0',
  upgradeCost: 10, upgradeLevel: 0, generatorCounts: [0, 0, 0, 0, 0, 0]
});

function cloneEconomy(source = {}) {
  return {
    points: source.points ?? EMPTY_WORLD_ECONOMY.points,
    perClick: Math.max(1, Number(source.perClick) || 1),
    perSecond: Math.max(0, Number(source.perSecond) || 0),
    passiveProgress: Math.max(0, Number(source.passiveProgress) || 0),
    productionRateScaled: typeof source.productionRateScaled === 'string' && /^\\d+$/.test(source.productionRateScaled) ? source.productionRateScaled : '0',
    productionRemainder: typeof source.productionRemainder === 'string' && /^\\d+$/.test(source.productionRemainder) ? source.productionRemainder : '0',
    upgradeCost: Math.max(1, Number(source.upgradeCost) || 10),
    upgradeLevel: Math.max(0, Math.floor(Number(source.upgradeLevel) || 0)),
    generatorCounts: Array.from({ length: 6 }, (_, index) => Math.max(0, Math.floor(Number(source.generatorCounts?.[index]) || 0)))
  };
}

export function getWorldProductionMultiplier(state = {}) {
  const prestigeCount = Math.max(0, Math.floor(Number(state.prestige) || 0));
  return 1 + prestigeCount * PRESTIGE_WORLD_BONUS;
}

export function normalizeWorldState(value = {}, saveRank = 1) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const rank = Math.max(1, Math.floor(Number(saveRank) || 1));
  const stored = Array.isArray(source.unlocked) ? source.unlocked.filter(id => WORLDS.some(world => world.id === id)) : [];
  const unlocked = [...new Set(['home', ...stored, ...WORLDS.filter(world => rank >= world.rank).map(world => world.id)])];
  const activeWorldId = unlocked.includes(source.activeWorldId) ? source.activeWorldId : 'home';
  const rawEconomies = source.economies && typeof source.economies === 'object' && !Array.isArray(source.economies) ? source.economies : {};
  const economies = Object.fromEntries(WORLDS.map(world => [world.id, cloneEconomy(rawEconomies[world.id])]));
  return { unlocked, activeWorldId, economies };
}

export function setActiveWorld(state, worldId) {
  const rank = state?.saveRank?.rank || 1;
  const worldState = normalizeWorldState(state?.worldState, rank);
  if (!worldState.unlocked.includes(worldId)) return { ok: false, reason: 'world-locked' };
  if (worldState.activeWorldId === worldId) return { ok: true, world: WORLDS.find(world => world.id === worldId), changed: false };

  const currentId = worldState.activeWorldId;
  worldState.economies[currentId] = cloneEconomy(state);
  const destination = cloneEconomy(worldState.economies[worldId]);
  for (const key of WORLD_ECONOMY_KEYS) {
    state[key] = key === 'generatorCounts' ? [...destination[key]] : destination[key];
  }
  worldState.economies[worldId] = destination;
  worldState.activeWorldId = worldId;
  state.worldState = worldState;
  return { ok: true, world: WORLDS.find(world => world.id === worldId), changed: true };
}
