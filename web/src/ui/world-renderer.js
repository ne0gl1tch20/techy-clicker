// World cards and theme selection are presentation-only; access rules live in core/worlds.js.
export function createWorldRenderer({ $, document, getState, translate, worlds, normalizeWorldState, getWorldProductionMultiplier }) {
  function applyWorldTheme() {
    const activeWorldId = getState()?.worldState?.activeWorldId || 'home';
    document.documentElement.dataset.world = activeWorldId;
  }

  function renderWorlds() {
    const state = getState();
    state.worldState = normalizeWorldState(state.worldState, state.prestige);
    applyWorldTheme();
    const target = $('#worlds-list');
    if (!target) return;
    const globalBonus = Math.round((getWorldProductionMultiplier(state) - 1) * 100);
    const activeWorld = worlds.find(world => world.id === state.worldState.activeWorldId) || worlds[0];
    const balanceLabel = $('.balance-card .muted-label');
    if (balanceLabel) balanceLabel.textContent = activeWorld.currency.toUpperCase();
    const tapButton = $('#tap-button');
    if (tapButton) tapButton.setAttribute('aria-label', 'Generate ' + activeWorld.currency);
    const generatorHeadings = document.querySelectorAll('.shop-screen .section-heading h2');
    if (generatorHeadings[1]) generatorHeadings[1].textContent = activeWorld.currency + ' generators';
    target.innerHTML = worlds.map(world => {
      const unlocked = state.worldState.unlocked.includes(world.id);
      const active = state.worldState.activeWorldId === world.id;
      const requirement = world.requiredPrestige ? world.requiredPrestige + ' Prestige in ' + (world.requiredInWorld === 'home' ? 'Techy World' : 'Candy World') : '';
      const action = !unlocked
        ? '<span class="world-state">' + requirement + '</span>'
        : '<button class="world-teleport" data-world-teleport="' + world.id + '" ' + (active ? 'disabled' : '') + '>' + (active ? translate('CURRENT WORLD') : translate('TELEPORT')) + '</button>';
      return '<article class="world-card world-' + world.id + ' ' + (unlocked ? 'world-unlocked' : 'world-locked') + (active ? ' world-active' : '') + '"><div><span class="kicker">' + (unlocked ? (active ? translate('CURRENT WORLD') : translate('WORLD AVAILABLE')) : translate('LOCKED') + ' · ' + requirement) + '</span><h2>' + translate(world.name) + '</h2><p>' + translate(world.description) + '</p>' + (unlocked ? '<small class="world-bonus">' + world.currency.toUpperCase() + ' · SEPARATE ECONOMY · GLOBAL PRESTIGE BONUS +' + globalBonus + '%</small>' : '') + '</div>' + action + '</article>';
    }).join('');
  }

  return { applyWorldTheme, renderWorlds };
}
