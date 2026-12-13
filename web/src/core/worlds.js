// World access is permanent once earned. Prestige boosts production globally,
// so changing worlds never strands a player with a weaker production multiplier.
export const WORLDS = Object.freeze([
  Object.freeze({ id: 'home', name: 'Techy World', rank: 1, theme: 'techy', description: 'The original network hub and home of your growing operation.' }),
  Object.freeze({ id: 'candy', name: 'Candy World', rank: 10, theme: 'candy', description: 'A bright world of sweets, colorful production and new discoveries.' }),
  Object.freeze({ id: 'cosmic', name: 'Cosmic World', rank: 20, theme: 'cosmic', description: 'A distant cosmic frontier wrapped in starlight and deep-space energy.' })
]);

export const PRESTIGE_WORLD_BONUS = 0.5;

export function getWorldProductionMultiplier(state = {}) {
  const prestigeCount = Math.max(0, Math.floor(Number(state.prestige) || 0));
  return 1 + prestigeCount * PRESTIGE_WORLD_BONUS;
}

export function normalizeWorldState(value = {}, saveRank = 1) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const rank = Math.max(1, Math.floor(Number(saveRank) || 1));
  const stored = Array.isArray(source.unlocked) ? source.unlocked.filter(id => WORLDS.some(world => world.id === id)) : [];
  // Rank milestones grant permanent access; stored unlocks survive every prestige.
  const unlocked = [...new Set(['home', ...stored, ...WORLDS.filter(world => rank >= world.rank).map(world => world.id)])];
  const activeWorldId = unlocked.includes(source.activeWorldId) ? source.activeWorldId : 'home';
  return { unlocked, activeWorldId };
}

export function setActiveWorld(state, worldId) {
  const rank = state?.saveRank?.rank || 1;
  const worldState = normalizeWorldState(state?.worldState, rank);
  if (!worldState.unlocked.includes(worldId)) return { ok: false, reason: 'world-locked' };
  worldState.activeWorldId = worldId;
  state.worldState = worldState;
  return { ok: true, world: WORLDS.find(world => world.id === worldId) };
}
