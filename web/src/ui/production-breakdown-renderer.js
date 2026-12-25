import { WORLDS } from '../core/worlds.js';
import { getProductionHistorySummary } from '../core/production-history.js';
import { getEconomicProgress } from '../core/economy-progression.js';
import { getSaveRankBonuses } from '../core/progression.js';
import { GENERATORS } from '../data/game-data.js';
import { toCurrencyBigInt, toScaledBigInt, multiplyScaled, formatScaledRate, RATE_SCALE } from '../core/bigint-currency.js';
export function createProductionBreakdownRenderer({ $, getState, getProductionBreakdown, getTeamBonuses, getSeasonalProductionMultiplier = () => 1, formatRate }) {
  function renderProductionBreakdown() {
    const target = $('#production-breakdown');
    if (!target) return;

    const state = getState();
    const currency = (WORLDS.find(world => world.id === state.worldState?.activeWorldId) || WORLDS[0]).shortCurrency;
    const rows = getProductionBreakdown(state);
    const baseTotalScaled = rows.reduce((sum, item) => sum + BigInt(item.rateScaled || '0'), 0n);
    const seasonalBoost = Math.max(1, Math.min(10, Number(getSeasonalProductionMultiplier()) || 1));
    const boostScale = BigInt(Math.round(seasonalBoost * 100));
    const applyCelebrationBoost = value => value * boostScale / 100n;
    const totalScaled = applyCelebrationBoost(baseTotalScaled);
    const team = getTeamBonuses ? getTeamBonuses(state) : { incomeMultiplier: 1, tapMultiplier: 1 };
    const economic = getEconomicProgress(state);
    const rankBonuses = getSaveRankBonuses(state);
    const prestige = Math.max(0, Number(state.prestigeMultiplier) || 1);
    const coreIncome = 1 + Math.max(0, Number(state.permanentIncomeLevel) || 0) * 0.2;
    const gemIncome = 1 + Math.max(0, Number(state.gemUpgrades?.income) || 0) * 0.08;
    const teamIncome = Math.max(0, Number(team.incomeMultiplier) || 1);
    const coreTap = 1 + Math.max(0, Number(state.permanentClickLevel) || 0) * 0.25;
    const gemTap = 1 + Math.max(0, Number(state.gemUpgrades?.tap) || 0) * 0.1;
    let tapPowerScaled = toCurrencyBigInt(state.perClick, 1n) * RATE_SCALE;
    for (const factor of [economic.scale, prestige, coreTap, gemTap, Number(team.tapMultiplier) || 1, rankBonuses.tapMultiplier]) tapPowerScaled = multiplyScaled(tapPowerScaled, toScaledBigInt(factor), RATE_SCALE);
    if (tapPowerScaled < RATE_SCALE) tapPowerScaled = RATE_SCALE;
    const tapPower = formatScaledRate(tapPowerScaled);
    const generatorCount = (state.generatorCounts || []).reduce((sum, count) => sum + Math.max(0, Number(count) || 0), 0);

    if (!rows.length || totalScaled <= 0n) {
      target.innerHTML = '<div class="production-insights"><article><small>CURRENT AUTOMATION</small><strong>0 '+currency+'/s</strong></article><article><small>TAP POWER</small><strong>'+formatRate(tapPower)+' TP</strong></article><article><small>GENERATORS</small><strong>0</strong></article></div><p class="breakdown-empty">No automated production yet. Buy a generator or hire an automation specialist to see where your '+currency+' come from.</p>';
      return;
    }

    const sourceRows = rows.map(item => {
      const baseRate = BigInt(item.rateScaled || '0');
      const share = Number(baseRate * 10000n / baseTotalScaled) / 100;
      const owned = item.id === 'team-automation' ? 'Automated taps' : item.owned + ' owned';
      const generatorIndex = GENERATORS.findIndex(generator => generator.id === item.id);
      const upgradeLevel = generatorIndex >= 0 ? Math.max(0, Number(state.generatorUpgradeLevels?.[generatorIndex]) || 0) : 0;
      const upgradeDetail = generatorIndex >= 0 ? ' · Lv ' + upgradeLevel + ' · ×' + Math.pow(1.65, upgradeLevel).toFixed(2) + ' upgrade' : '';
      return '<article class="production-row"><div class="production-row-head"><strong>' +
        item.name + '</strong><span>+' + formatRate(applyCelebrationBoost(baseRate).toString(), true) +
        ' '+currency+'/s</span></div><div class="production-track"><span style="width:' +
        share.toFixed(2) + '%"></span></div><small>' + owned + upgradeDetail + ' · ' +
        share.toFixed(1) + '% of automation</small></article>';
    }).join('');

    const multipliers = [
      ['Economic stage · '+economic.stage.name, economic.scale],
      ['Prestige', prestige],
      ['Core income', coreIncome],
      ['Gem upgrades', gemIncome],
      ['Team income', teamIncome],
      ['Save Rank income', rankBonuses.incomeMultiplier],
      ['Automatic tap · Core', coreTap],
      ['Automatic tap · Gems', gemTap],
      ['Automatic tap · Team', Number(team.tapMultiplier) || 1],
      ['Automatic tap · Save Rank', rankBonuses.tapMultiplier],
      ['Celebration boost', seasonalBoost]
    ];
    target.innerHTML =
      '<div class="production-insights"><article><small>CURRENT AUTOMATION</small><strong>'+formatRate(totalScaled.toString(), true)+' '+currency+'/s</strong></article><article><small>TAP POWER</small><strong>'+formatRate(tapPower)+' TP</strong></article><article><small>GENERATORS</small><strong>'+formatRate(generatorCount)+'</strong></article></div>' +
      '<div class="production-source-list">'+sourceRows+'</div>' +
      '<details class="production-formula" open><summary>Production multipliers <span>How your rate is scaled</span></summary><div class="production-multiplier-list">'+multipliers.map(([label,value])=>'<div><span>'+label+'</span><strong>×'+value.toFixed(2)+'</strong></div>').join('')+'</div><p>Generator output uses your economic stage, Prestige, Core income, Gem income, team income and Save Rank income bonuses. Automatic taps also use the separate Core, Gem, Team and Save Rank tap multipliers. Team bonuses include hired employee and active-character perks.</p></details>';
  }


  function renderProductionHistory() {
    const target = $('#production-history');
    if (!target) return;
    const { history, trackedHours, trackedDays } = getProductionHistorySummary(getState());
    const compact = value => {
      const amount = BigInt(value || '0');
      if (amount < 1000n) return amount.toString();
      const units = [['Vgn',10n**63n],['Nod',10n**60n],['Ocd',10n**57n],['Spd',10n**54n],['Sxd',10n**51n],['Qid',10n**48n],['Qad',10n**45n],['Td',10n**42n],['Dd',10n**39n],['Ud',10n**36n],['Dc',10n**33n],['No',10n**30n],['Oc',10n**27n],['Sp',10n**24n],['Sx',10n**21n],['Qi',10n**18n],['Qa',10n**15n],['T',10n**12n],['B',10n**9n],['M',10n**6n],['K',10n**3n]];
      const unit = units.find(([,size]) => amount >= size);
      return unit ? (Number(amount / unit[1]) / 100).toFixed(2).replace(/\\.?0+$/,'') + unit[0] : amount.toString();
    };
    const hours = history.hours.slice(-12).reverse();
    const days = history.days.slice(-7).reverse();
    const rows = (items, label) => items.length ? items.map(item =>
      '<article class="production-history-row"><div><strong>'+item.key+'</strong><small>'+label+' · peak '+formatRate(item.peakRate, true)+' TP/s</small></div><strong>'+compact(item.generated)+' TP</strong></article>'
    ).join('') : '<p class="breakdown-empty">History starts recording from this update. No completed periods yet.</p>';
    const best = history.bestRate === '0' ? 'Not recorded yet' : formatRate(history.bestRate, true)+' TP/s';
    target.innerHTML =
      '<div class="production-insights"><article><small>BEST PRODUCTION RATE</small><strong>'+best+'</strong></article><article><small>TRACKED HOURS</small><strong>'+trackedHours+' / 48</strong></article><article><small>TRACKED DAYS</small><strong>'+trackedDays+' / 30</strong></article></div>' +
      '<div class="production-history-columns"><section><h3>Recent hours</h3>'+rows(hours,'Hourly total')+'</section><section><h3>Recent days</h3>'+rows(days,'Daily total')+'</section></div>' +
      '<p class="team-footnote">History begins with this version. Records are kept locally in your save, with a rolling limit of 48 hours and 30 days.</p>';
  }

  return { renderProductionBreakdown, renderProductionHistory };
}
