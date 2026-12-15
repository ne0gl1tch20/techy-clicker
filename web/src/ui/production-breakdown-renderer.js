import { WORLDS } from '../core/worlds.js';
export function createProductionBreakdownRenderer({ $, getState, getProductionBreakdown, getTeamBonuses, formatRate }) {
  function renderProductionBreakdown() {
    const target = $('#production-breakdown');
    if (!target) return;

    const state = getState();
    const currency = (WORLDS.find(world => world.id === state.worldState?.activeWorldId) || WORLDS[0]).shortCurrency;
    const rows = getProductionBreakdown(state);
    const totalScaled = rows.reduce((sum, item) => sum + BigInt(item.rateScaled || '0'), 0n);
    const team = getTeamBonuses ? getTeamBonuses(state) : { incomeMultiplier: 1, tapMultiplier: 1 };
    const prestige = Math.max(0, Number(state.prestigeMultiplier) || 1);
    const coreIncome = 1 + Math.max(0, Number(state.permanentIncomeLevel) || 0) * 0.2;
    const gemIncome = 1 + Math.max(0, Number(state.gemUpgrades?.income) || 0) * 0.08;
    const teamIncome = Math.max(0, Number(team.incomeMultiplier) || 1);
    const coreTap = 1 + Math.max(0, Number(state.permanentClickLevel) || 0) * 0.25;
    const gemTap = 1 + Math.max(0, Number(state.gemUpgrades?.tap) || 0) * 0.1;
    const tapPower = Math.max(1, Math.floor((Number(state.perClick) || 1) * prestige * coreTap * gemTap * (Number(team.tapMultiplier) || 1)));
    const generatorCount = (state.generatorCounts || []).reduce((sum, count) => sum + Math.max(0, Number(count) || 0), 0);

    if (!rows.length || totalScaled <= 0n) {
      target.innerHTML = '<div class="production-insights"><article><small>CURRENT AUTOMATION</small><strong>0 '+currency+'/s</strong></article><article><small>TAP POWER</small><strong>'+formatRate(tapPower)+' TP</strong></article><article><small>GENERATORS</small><strong>0</strong></article></div><p class="breakdown-empty">No automated production yet. Buy a generator or hire an automation specialist to see where your '+currency+' come from.</p>';
      return;
    }

    const sourceRows = rows.map(item => {
      const share = Number(BigInt(item.rateScaled || '0') * 10000n / totalScaled) / 100;
      const owned = item.id === 'team-automation' ? 'Automated taps' : item.owned + ' owned';
      return '<article class="production-row"><div class="production-row-head"><strong>' +
        item.name + '</strong><span>+' + formatRate(item.rateScaled, true) +
        ' '+currency+'/s</span></div><div class="production-track"><span style="width:' +
        share.toFixed(2) + '%"></span></div><small>' + owned + ' · ' +
        share.toFixed(1) + '% of automation</small></article>';
    }).join('');

    const multipliers = [
      ['Prestige', prestige],
      ['Core income', coreIncome],
      ['Gem upgrades', gemIncome],
      ['Team income', teamIncome]
    ];
    target.innerHTML =
      '<div class="production-insights"><article><small>CURRENT AUTOMATION</small><strong>'+formatRate(totalScaled.toString(), true)+' '+currency+'/s</strong></article><article><small>TAP POWER</small><strong>'+formatRate(tapPower)+' TP</strong></article><article><small>GENERATORS</small><strong>'+formatRate(generatorCount)+'</strong></article></div>' +
      '<div class="production-source-list">'+sourceRows+'</div>' +
      '<details class="production-formula"><summary>Production multipliers <span>How your rate is scaled</span></summary><div class="production-multiplier-list">'+multipliers.map(([label,value])=>'<div><span>'+label+'</span><strong>×'+value.toFixed(2)+'</strong></div>').join('')+'</div><p>Generator output is scaled by Prestige, Core income upgrades, Gem income upgrades and team bonuses. Automatic taps are shown as their own production source.</p></details>';
  }

  return { renderProductionBreakdown };
}
