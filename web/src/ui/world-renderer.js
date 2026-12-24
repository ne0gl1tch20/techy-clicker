import { createWorldMapController } from './world-map-controller.js';
import { icon } from './icons.js';

// World access rules and world economies remain owned by core/worlds.js.
export function createWorldRenderer({ $, document, getState, translate, worlds, normalizeWorldState, getWorldProductionMultiplier, onTravel, onNodes }) {
  let mapController = null;
  function applyWorldTheme() {
    const activeWorldId = getState()?.worldState?.activeWorldId || 'home';
    const activeWorld = worlds.find(world => world.id === activeWorldId) || worlds[0];
    document.documentElement.dataset.world = activeWorldId;
    // The save is loaded before applyWorldTheme() runs during startup. Set the
    // wallet SVG here so the first visible frame never flashes the generic CPU.
    const currencyIcon = $('.resource-points .resource-wallet-icon');
    if (currencyIcon) {
      currencyIcon.innerHTML = icon(activeWorld.currencyIcon || 'tech-points', 20);
      currencyIcon.removeAttribute('data-icon');
    }
  }
  function renderWorlds() {
    const state = getState();
    state.worldState = normalizeWorldState(state.worldState, state.prestige, state.saveRank?.rank);
    applyWorldTheme();
    const target = $('#worlds-list');
    if (!target) return;
    const activeWorld = worlds.find(world => world.id === state.worldState.activeWorldId) || worlds[0];
    const currencyIcon = $('.resource-points .resource-wallet-icon');
    if (currencyIcon) {
      currencyIcon.innerHTML = icon(activeWorld.currencyIcon || 'tech-points', 20);
      currencyIcon.removeAttribute('data-icon');
    }
    const balanceLabel = $('.balance-card .muted-label');
    if (balanceLabel) balanceLabel.textContent = activeWorld.currency.toUpperCase();
    const tapButton = $('#tap-button');
    if (tapButton) tapButton.setAttribute('aria-label', 'Generate ' + activeWorld.currency);
    const generatorHeadings = document.querySelectorAll('.shop-screen .section-heading h2');
    if (generatorHeadings[1]) generatorHeadings[1].textContent = activeWorld.currency + ' generators';
    if (!mapController) mapController = createWorldMapController({
      target, worlds, getState, translate, getWorldProductionMultiplier, onTravel, onNodes
    });
    mapController.render();
  }
  return { applyWorldTheme, renderWorlds, getMapController:()=>mapController };
}
