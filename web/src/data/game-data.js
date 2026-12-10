export const GENERATORS = [
  { id: 'auto-tapper', name: 'Auto Tapper', description: 'A tiny worker that keeps tapping.', baseCost: 25, baseRate: 0.5, growth: 1.18, icon: 'mouse' },
  { id: 'mini-server', name: 'Mini Server', description: 'A reliable stream of tech points.', baseCost: 180, baseRate: 4, growth: 1.22, icon: 'server' },
  { id: 'cloud-cluster', name: 'Cloud Cluster', description: 'Scale production with cloud power.', baseCost: 1200, baseRate: 22, growth: 1.25, icon: 'cloud' },
  { id: 'data-center', name: 'Data Center', description: 'A whole building of compute power.', baseCost: 8500, baseRate: 125, growth: 1.27, icon: 'database' },
  { id: 'quantum-core', name: 'Quantum Core', description: 'Unreasonably fast calculations.', baseCost: 65000, baseRate: 720, growth: 1.29, icon: 'atom' },
  { id: 'ai-factory', name: 'AI Factory', description: 'An autonomous point-production network.', baseCost: 520000, baseRate: 4200, growth: 1.31, icon: 'brain' }
];

export const DEFAULT_SAVE = {
  version: 1, points: 0, perClick: 1, perSecond: 0, passiveProgress: 0,
  upgradeCost: 10, upgradeLevel: 0, generatorCounts: [0, 0, 0, 0, 0, 0],
  prestige: 0, prestigeCost: 1000000, prestigeMultiplier: 1, cores: 0,
  permanentClickLevel: 0, permanentIncomeLevel: 0, lifetimePoints: 0,
  totalClicks: 0, lastDailyClaim: 0, dailyStreak: 0, lastSeen: Date.now()
};

export const DEFAULT_SETTINGS = { reducedMotion: false, particles: true, haptics: true, compact: true };
