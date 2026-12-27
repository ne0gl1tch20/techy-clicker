import { WORLDS } from '../core/worlds.js';
import { getEconomicProgress } from '../core/economy-progression.js';
import { getSaveRankBonuses } from '../core/progression.js';
import { t } from '../core/i18n.js';
export function createGeneratorEncyclopediaRenderer({ $, getState, generators, getProductionBreakdown, generatorCost, format, formatRate, icon, onSearch }) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function getGeneratorEncyclopediaModel() {
    const state = getState();
    const world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
    const contributions = new Map(getProductionBreakdown(state).filter(row => row.id !== 'team-automation').map(row => [row.id, row]));
    const prestige = Math.max(0,Number(state.prestigeMultiplier)||1);
    const core = 1+Math.max(0,Number(state.permanentIncomeLevel)||0)*.2;
    const gems = 1+Math.max(0,Number(state.gemUpgrades?.income)||0)*.08;
    const economic = getEconomicProgress(state);
    const rankIncome = getSaveRankBonuses(state).incomeMultiplier;
    return {
      count: generators.length,
      cards: generators.map((item,index) => {
        const owned = Math.max(0,Math.floor(Number(state.generatorCounts?.[index])||0));
        const row = contributions.get(item.id);
        return {
          id: item.id,
          tier: index + 1,
          name: t(item.name),
          description: t(item.description),
          iconMarkup: icon(item.icon, 22),
          owned,
          status: owned ? t('OWNED') : t('NOT OWNED'),
          production: '+'+formatRate(row?.rateScaled||'0',true)+' '+world.shortCurrency+'/s',
          nextUnit: format(generatorCost(index,owned,state))+' '+world.shortCurrency,
          baseOutput: formatRate(item.baseRate)+' '+world.shortCurrency+'/s',
          growth: Number(item.growth).toFixed(2),
          prestige: prestige.toFixed(2),
          core: core.toFixed(2),
          gems: gems.toFixed(2),
          economicStage: t(economic.stage.name),
          economicScale: economic.scale.toFixed(2),
          saveRankIncome: rankIncome.toFixed(2)
        };
      })
    };
  }
  function renderGeneratorEncyclopedia(targetOverride = null) {
    const target = targetOverride || $('#generator-encyclopedia-list'); if (!target) return;
    const state = getState(), world = WORLDS.find(item => item.id === state.worldState?.activeWorldId) || WORLDS[0];
    const contributions = new Map(getProductionBreakdown(state).filter(row => row.id !== 'team-automation').map(row => [row.id,row]));
    const prestige = Math.max(0,Number(state.prestigeMultiplier)||1), core = 1+Math.max(0,Number(state.permanentIncomeLevel)||0)*.2, gems = 1+Math.max(0,Number(state.gemUpgrades?.income)||0)*.08;
    const economic = getEconomicProgress(state), rankIncome = getSaveRankBonuses(state).incomeMultiplier;
    target.innerHTML = generators.map((item,index) => {
      const owned=Math.max(0,Math.floor(Number(state.generatorCounts?.[index])||0)), row=contributions.get(item.id);
      return '<article class="encyclopedia-generator-card" data-generator-card data-generator-name="'+escape(t(item.name).toLowerCase())+'"><div class="encyclopedia-generator-top"><span class="encyclopedia-tier">'+t('TIER {tier}', { tier: index+1 })+'</span><span class="encyclopedia-state">'+(owned?t('OWNED'):t('NOT OWNED'))+'</span></div><div class="encyclopedia-generator-title"><span class="generator-icon">'+icon(item.icon,22)+'</span><div><h2>'+escape(t(item.name))+'</h2><p>'+escape(t(item.description))+'</p></div></div><div class="encyclopedia-generator-stats"><div><small>'+t('OWNED')+'</small><strong>'+owned.toLocaleString()+'</strong></div><div><small>'+t('PRODUCTION')+'</small><strong>+'+formatRate(row?.rateScaled||'0',true)+' '+escape(world.shortCurrency)+'/s</strong></div><div><small>'+t('NEXT UNIT')+'</small><strong>'+format(generatorCost(index,owned,state))+' '+escape(world.shortCurrency)+'</strong></div></div><details class="encyclopedia-generator-details"><summary>'+t('Generator details')+'</summary><p>'+t('Base output: {rate}/s per unit. Cost grows ×{growth} per purchase.', { rate: formatRate(item.baseRate)+' '+world.shortCurrency, growth: Number(item.growth).toFixed(2) })+'</p><p>'+t('Factors: Economy {stage} ×{economicScale}, Prestige ×{prestige}, Core ×{core}, Gems ×{gems}, Save Rank ×{saveRank}, plus team bonuses.', { stage: t(economic.stage.name), economicScale: economic.scale.toFixed(2), prestige: prestige.toFixed(2), core: core.toFixed(2), gems: gems.toFixed(2), saveRank: rankIncome.toFixed(2) })+'</p></details></article>';
    }).join('');
    const query=String($('#generator-encyclopedia-search')?.value||'').trim().toLowerCase();
    target.querySelectorAll('[data-generator-card]').forEach(card=>{card.hidden=Boolean(query)&&!card.dataset.generatorName.includes(query)});
    const count=$('#generator-encyclopedia-count'); if(count)count.textContent=t('{count} TIERS', { count: generators.length });
  }
  const search=$('#generator-encyclopedia-search');
  if(search&&!search.dataset.bound){search.dataset.bound='true';search.addEventListener('input',()=>onSearch?onSearch():renderGeneratorEncyclopedia())}
  return {renderGeneratorEncyclopedia,getGeneratorEncyclopediaModel};
}
