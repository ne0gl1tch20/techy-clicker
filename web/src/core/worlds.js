import { GENERATORS } from '../data/generators.js';
import { currencyStateValue, toCurrencyBigInt } from './bigint-currency.js';
// World access is permanent once earned. Each world owns its production economy,
// while prestige, Gems, Save Rank and permanent upgrades remain global.
const defineWorld = world => Object.freeze({
  ...world,
  mapPosition: Object.freeze({ ...world.mapPosition }),
  ambient: Object.freeze({ ...world.ambient }),
  travelTheme: Object.freeze({ ...world.travelTheme }),
  ...(world.requiredPrestiges ? { requiredPrestiges: Object.freeze(world.requiredPrestiges.map(item => Object.freeze({ ...item }))) } : {})
});

export const WORLDS = Object.freeze([
  defineWorld({ id: 'home', name: 'Techy World', currency: 'Tech Points', shortCurrency: 'TP', currencyIcon: 'tech-points', rank: 1, theme: 'techy', ambient: { top:0x173d59, bottom:0x071522, accent:0x62d9df, particle:0x9be8f2 }, travelTheme: { color:0x2a7890, land:0x55b5a9, glow:0x73e7ed, ring:0x9cecf2 }, mapPosition: { x: 145, y: 225 }, description: 'The original network hub and home of your growing operation.' }),
  defineWorld({ id: 'candy', name: 'Candy World', currency: 'Candy Points', shortCurrency: 'CP', currencyIcon: 'candy-points', requiredPrestige: 15, requiredInWorld: 'home', requiredPrestiges: [{ worldId: 'home', required: 15 }], requiredSaveRank: 10, rank: 2, theme: 'candy', ambient: { top:0x8d4e86, bottom:0x281b49, accent:0xffb7d5, particle:0xffd5eb }, travelTheme: { color:0xa94d82, land:0xf3a7b9, glow:0xffc0e0, ring:0xffd4e8 }, mapPosition: { x: 350, y: 125 }, description: 'A bright world of sweets, colorful production and new discoveries.' }),
  defineWorld({ id: 'cosmic', name: 'Cosmic World', currency: 'Cosmic Points', shortCurrency: 'Cosmic', currencyIcon: 'cosmic-points', requiredPrestige: 25, requiredInWorld: 'candy', requiredPrestiges: [{ worldId: 'home', required: 15 }, { worldId: 'candy', required: 25 }], requiredSaveRank: 20, rank: 3, theme: 'cosmic', ambient: { top:0x443d91, bottom:0x090d2b, accent:0x9b9aff, particle:0xd1d0ff }, travelTheme: { color:0x403b83, land:0x8c78c9, glow:0xbca5ff, ring:0xe0c6ff }, mapPosition: { x: 555, y: 235 }, description: 'A distant cosmic frontier wrapped in starlight and deep-space energy.' }),
  defineWorld({ id: 'ocean', name: 'Ocean World', currency: 'Aqua Points', shortCurrency: 'AP', currencyIcon: 'aqua-points', requiredPrestige: 30, requiredInWorld: 'cosmic', requiredPrestiges: [{ worldId: 'cosmic', required: 30 }], rank: 4, theme: 'ocean', ambient: { top:0x236b8c, bottom:0x071d34, accent:0x55cfe6, particle:0x9cecff }, travelTheme: { color:0x1b6885, land:0x2a9bb8, glow:0x62ddf4, ring:0xa4f4ff }, mapPosition: { x: 760, y: 125 }, description: 'A deep-blue world of rolling tides, hidden reefs and powerful currents.' }),
  defineWorld({ id: 'nature', name: 'Nature World', currency: 'Nature Points', shortCurrency: 'NP', currencyIcon: 'nature-points', requiredPrestige: 40, requiredInWorld: 'ocean', requiredPrestiges: [{ worldId: 'ocean', required: 40 }], rank: 5, theme: 'nature', ambient: { top:0x3b7651, bottom:0x102c20, accent:0x88d77f, particle:0xc5f5a2 }, travelTheme: { color:0x2d6942, land:0x67a85e, glow:0xa2ed83, ring:0xd1ffc0 }, mapPosition: { x: 965, y: 235 }, description: 'A thriving world of ancient forests, wild growth and living energy.' }),
  defineWorld({ id: 'volcanic', name: 'Volcanic World', currency: 'Magma Points', shortCurrency: 'MP', currencyIcon: 'magma-points', requiredPrestige: 50, requiredInWorld: 'nature', requiredPrestiges: [{ worldId: 'nature', required: 50 }], rank: 6, theme: 'volcanic', ambient: { top:0x8a4539, bottom:0x220d18, accent:0xff8050, particle:0xffbd7a }, travelTheme: { color:0x703226, land:0xd75b39, glow:0xff8a4f, ring:0xffc18a }, mapPosition: { x: 1170, y: 125 }, description: 'A blazing frontier of molten rivers, towering peaks and raw heat.' }),
  defineWorld({ id: 'ancient', name: 'Ancient World', currency: 'Relic Points', shortCurrency: 'RP', currencyIcon: 'relic-points', requiredPrestige: 60, requiredInWorld: 'volcanic', requiredPrestiges: [{ worldId: 'volcanic', required: 60 }], rank: 7, theme: 'ancient', ambient: { top:0x77644b, bottom:0x211b20, accent:0xd9bb78, particle:0xf0dda8 }, travelTheme: { color:0x5d4b36, land:0xa18a5c, glow:0xe3c57d, ring:0xffe8ad }, mapPosition: { x: 1375, y: 235 }, description: 'A forgotten civilization preserved in monumental ruins and lost relics.' }),
  defineWorld({ id: 'sky', name: 'Sky World', currency: 'Cloud Points', shortCurrency: 'CLP', currencyIcon: 'cloud-points', requiredPrestige: 70, requiredInWorld: 'ancient', requiredPrestiges: [{ worldId: 'ancient', required: 70 }], rank: 8, theme: 'sky', ambient: { top:0x78a9d4, bottom:0x1c315a, accent:0xc4e8ff, particle:0xe5f7ff }, travelTheme: { color:0x587aa8, land:0x94c8ee, glow:0xc4e8ff, ring:0xe5f7ff }, mapPosition: { x: 1580, y: 125 }, description: 'A bright world above the clouds, filled with floating islands and open skies.' })
]);

export const PRESTIGE_WORLD_BONUS = 0.5;

// These fields are saved independently for each world. Global lifetime stats,
// Gems, team, Save Rank, Prestige and permanent upgrades are deliberately excluded.
export const WORLD_ECONOMY_KEYS = Object.freeze([
  'points', 'perClick', 'perSecond', 'passiveProgress', 'productionRateScaled',
  'productionRemainder', 'upgradeCost', 'upgradeLevel', 'generatorCounts', 'generatorUpgradeLevels'
]);

export const EMPTY_WORLD_ECONOMY = Object.freeze({
  points: 0, perClick: 1, perSecond: 0, passiveProgress: 0,
  productionRateScaled: '0', productionRemainder: '0',
  upgradeCost: 10, upgradeLevel: 0, generatorCounts: Array(GENERATORS.length).fill(0), generatorUpgradeLevels: Array(GENERATORS.length).fill(0)
});

function cloneTeam(source = {}) {
  const employees = Array.isArray(source.employees) ? [...new Set(source.employees.filter(id => typeof id === 'string'))].slice(0, 8) : [];
  const resting = Array.isArray(source.resting) ? [...new Set(source.resting.filter(id => typeof id === 'string' && !employees.includes(id)))].slice(0, 8) : [];
  const levels = Object.fromEntries(Object.entries(source.levels || {}).filter(([id, value]) => typeof id === 'string' && Number.isFinite(Number(value)) && Number(value) >= 0).slice(0, 64).map(([id, value]) => [id, Math.min(20, Math.floor(Number(value)))]));
  const presets = Array.isArray(source.presets) ? source.presets
    .filter(item => item && typeof item.id === 'string' && typeof item.name === 'string')
    .slice(0, 12)
    .map(item => ({
      id: item.id,
      name: item.name.trim().slice(0, 32),
      employees: Array.isArray(item.employees) ? [...new Set(item.employees.filter(id => typeof id === 'string'))].slice(0, 8) : [],
      resting: Array.isArray(item.resting) ? [...new Set(item.resting.filter(id => typeof id === 'string'))].slice(0, 8) : []
    }))
    .filter(item => item.name) : [];
  return { slots: Math.max(2, Math.min(8, Math.max(Math.floor(Number(source.slots) || 2), employees.length))), employees, resting, levels, presets };
}

function cloneEconomy(source = {}) {
  return {
    points: source.points ?? EMPTY_WORLD_ECONOMY.points,
    perClick: currencyStateValue(toCurrencyBigInt(source.perClick, 1n) || 1n),
    perSecond: Math.max(0, Number(source.perSecond) || 0),
    passiveProgress: Math.max(0, Number(source.passiveProgress) || 0),
    productionRateScaled: typeof source.productionRateScaled === 'string' && /^\d+$/.test(source.productionRateScaled) ? source.productionRateScaled : '0',
    productionRemainder: typeof source.productionRemainder === 'string' && /^\d+$/.test(source.productionRemainder) ? source.productionRemainder : '0',
    upgradeCost: currencyStateValue(toCurrencyBigInt(source.upgradeCost, 10n) || 10n),
    upgradeLevel: Math.max(0, Math.floor(Number(source.upgradeLevel) || 0)),
    generatorCounts: Array.from({ length: GENERATORS.length }, (_, index) => Math.max(0, Math.floor(Number(source.generatorCounts?.[index]) || 0))),
    generatorUpgradeLevels: Array.from({ length: GENERATORS.length }, (_, index) => Math.min(100, Math.max(0, Math.floor(Number(source.generatorUpgradeLevels?.[index]) || 0))))
  };
}

export function getWorldProductionMultiplier(state = {}) {
  const prestigeCount = Math.max(0, Math.floor(Number(state.prestige) || 0));
  return 1 + prestigeCount * PRESTIGE_WORLD_BONUS;
}

export function getWorldPrestige(state = {}, worldId = 'home') {
  return Math.max(0, Math.floor(Number(state?.worldState?.prestigeCounts?.[worldId]) || 0));
}

export function getWorldUnlockProgress(worldState = {}, world, saveRank = 1) {
  const currentSaveRank = Math.max(1, Math.floor(Number(saveRank) || 1));
  if (!world || !world.requiredPrestige) return {
    current: 0, required: 0, sourceWorld: null, requirements: [],
    currentSaveRank, requiredSaveRank: 1, prestigeUnlocked: true, saveRankUnlocked: true, unlocked: true
  };
  const requirements = (world.requiredPrestiges || [{ worldId: world.requiredInWorld, required: world.requiredPrestige }]).map(item => ({
    worldId: item.worldId,
    required: item.required,
    current: Math.max(0, Math.floor(Number(worldState?.prestigeCounts?.[item.worldId]) || 0)),
    unlocked: Math.max(0, Math.floor(Number(worldState?.prestigeCounts?.[item.worldId]) || 0)) >= item.required
  }));
  const prestigeUnlocked = requirements.every(item => item.unlocked);
  const saveRankUnlocked = currentSaveRank >= (world.requiredSaveRank || 1);
  const primary = requirements[requirements.length - 1] || { current: 0, required: 0, worldId: null };
  return {
    current: primary.current, required: primary.required, sourceWorld: primary.worldId, requirements,
    currentSaveRank, requiredSaveRank: world.requiredSaveRank || 1,
    prestigeUnlocked, saveRankUnlocked, unlocked: prestigeUnlocked && saveRankUnlocked
  };
}
export function normalizeWorldState(value = {}, legacyHomePrestige = 0, saveRank = 1) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const stored = Array.isArray(source.unlocked) ? source.unlocked.filter(id => WORLDS.some(world => world.id === id)) : [];
  const rawCounts = source.prestigeCounts && typeof source.prestigeCounts === 'object' && !Array.isArray(source.prestigeCounts) ? source.prestigeCounts : {};
  const prestigeCounts = Object.fromEntries(WORLDS.map(world => [world.id, Math.max(0, Math.floor(Number(rawCounts[world.id]) || 0))]));
  if (source.prestigeCounts === undefined) prestigeCounts.home = Math.max(prestigeCounts.home, Math.max(0, Math.floor(Number(legacyHomePrestige) || 0)));
  const unlocked = [...new Set(['home', ...stored, ...WORLDS.filter(world => getWorldUnlockProgress({ prestigeCounts }, world, saveRank).unlocked).map(world => world.id)])];
  const activeWorldId = unlocked.includes(source.activeWorldId) ? source.activeWorldId : 'home';
  const rawEconomies = source.economies && typeof source.economies === 'object' && !Array.isArray(source.economies) ? source.economies : {};
  const economies = Object.fromEntries(WORLDS.map(world => [world.id, cloneEconomy(rawEconomies[world.id])]));
  const rawTeams = source.teams && typeof source.teams === 'object' && !Array.isArray(source.teams) ? source.teams : {};
  const teams = Object.fromEntries(WORLDS.map(world => [world.id, cloneTeam(rawTeams[world.id])]));
  return { unlocked, activeWorldId, prestigeCounts, economies, teams };
}

export function setActiveWorld(state, worldId) {
  const worldState = normalizeWorldState(state?.worldState, state?.prestige, state?.saveRank?.rank);
  if (!worldState.unlocked.includes(worldId)) return { ok: false, reason: 'world-locked' };
  if (worldState.activeWorldId === worldId) return { ok: true, world: WORLDS.find(world => world.id === worldId), changed: false };

  const currentId = worldState.activeWorldId;
  worldState.economies[currentId] = cloneEconomy(state);
  worldState.teams[currentId] = cloneTeam(state.team);
  const destination = cloneEconomy(worldState.economies[worldId]);
  for (const key of WORLD_ECONOMY_KEYS) {
    state[key] = key === 'generatorCounts' ? [...destination[key]] : destination[key];
  }
  worldState.economies[worldId] = destination;
  state.team = cloneTeam(worldState.teams[worldId]);
  worldState.activeWorldId = worldId;
  state.worldState = worldState;
  if (state.collection) state.collection.activeCharacterId = state.collection.activeCharacterIds?.[worldId] || null;
  return { ok: true, world: WORLDS.find(world => world.id === worldId), changed: true };
}
