export const CORE_UPGRADES = [
  { id: 'core-tap', name: 'Neural Link', description: '+25% manual tap power per level.', maxLevel: 10, baseCost: 1, costGrowth: 2, effect: 'tap' },
  { id: 'core-income', name: 'Power Routing', description: '+20% passive production per level.', maxLevel: 10, baseCost: 1, costGrowth: 2, effect: 'income' },
  { id: 'core-efficiency', name: 'Efficient Compute', description: 'Reduce generator costs by 3% per level.', maxLevel: 10, baseCost: 2, costGrowth: 2, effect: 'discount' }
];
export const GEM_SHOP_ITEMS = [
  { id: 'overclock-chip', name: 'Overclock Chip', description: '+10% manual tap power per level.', effect: 'tap', icon: 'cpu', maxLevel: 5, costs: [25, 50, 100, 180, 300] },
  { id: 'quantum-relay', name: 'Quantum Relay', description: '+8% generator production per level.', effect: 'income', icon: 'zap', maxLevel: 5, costs: [40, 80, 150, 270, 450] },
  { id: 'market-lens', name: 'Market Lens', description: '-5% generator prices per level.', effect: 'discount', icon: 'scan-search', maxLevel: 5, costs: [35, 70, 130, 230, 380] }
];
