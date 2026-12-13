export function createProductionBreakdownRenderer({ $, getState, getProductionBreakdown, formatRate }) {
  function renderProductionBreakdown() {
    const target = $('#production-breakdown');
    if (!target) return;

    const rows = getProductionBreakdown(getState());
    const total = rows.reduce((sum, item) => sum + item.rate, 0);
    if (!rows.length || total <= 0) {
      target.innerHTML = '<p class="breakdown-empty">No production yet. Buy a generator or hire an automation specialist to see where your Tech Points come from.</p>';
      return;
    }

    target.innerHTML = rows.map(item => {
      const share = Math.max(0, Math.min(100, item.rate / total * 100));
      const owned = item.id === 'team-automation' ? 'Automated taps' : item.owned + ' owned';
      return '<article class="production-row"><div class="production-row-head"><strong>' +
        item.name + '</strong><span>+' + formatRate(item.rate) +
        ' / SEC</span></div><div class="production-track"><span style="width:' +
        share.toFixed(2) + '%"></span></div><small>' + owned + ' · ' +
        share.toFixed(1) + '% of production</small></article>';
    }).join('');
  }

  return { renderProductionBreakdown };
}
