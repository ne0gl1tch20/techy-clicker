import { GENERATORS } from './generators.js';
export const DEFAULT_SAVE = {
  version: 18, objectives: null, dailySpins: null, purchaseQuantity: 1, points: 0, gems: 0, lifetimeGemsEarned: 0, gemUpgrades: {}, perClick: 1, perSecond: 0, passiveProgress: 0, productionRateScaled: '0', productionRemainder: '0',
  upgradeCost: 10, upgradeLevel: 0, generatorCounts: Array(GENERATORS.length).fill(0), generatorUpgradeLevels: Array(GENERATORS.length).fill(0),
  prestige: 0, prestigeCost: 1000000, prestigeMultiplier: 1, cores: 0, worldState: { unlocked: ['home'], activeWorldId: 'home', teams: { home: { slots: 2, employees: [], resting: [], levels: {} }, candy: { slots: 2, employees: [], resting: [], levels: {} }, cosmic: { slots: 2, employees: [], resting: [], levels: {} } } },
  permanentClickLevel: 0, permanentIncomeLevel: 0, permanentDiscountLevel: 0,
  lifetimePoints: 0, totalClicks: 0, lastDailyClaim: 0, dailyStreak: 0,
  achievements: [], achievementStates: {}, pendingSaveRankReveals: [], minigameRecords: {}, saveRank: { rank: 1, exp: 0, lifetimeExp: 0, tapProgress: 0, activeSeconds: 0, dailyAwards: { day: '', totals: {} }, awardKeys: [] },
  collection: { characters: {}, activeCharacterId: null, starterPackClaimed: false, wish: { pity5: 0, pity4: 0, totalWishes: 0 } },
  eventReadState: {}, notifications: [], notificationHistory: [],
  team: { slots: 4, slotSchema: 2, employees: [], levels: {} },
  pets: { owned: [], equippedByWorld: { home: [], candy: [], cosmic: [] }, slotsByWorld: { home: 4, candy: 4, cosmic: 4 }, levels: {}, experience: {}, pity: { standard: { pity5: 0, pity4: 0, total: 0 }, limited: { pity5: 0, pity4: 0, total: 0 } } }, lastSeen: Date.now()
};

export const DEFAULT_SETTINGS = { adaptivePerformance: true, reducedMotion: false, particles: true, haptics: true, compact: true, amoled: false, ambientEnabled: true, ambientTimeMode: 'device', ambientManualTime: '12:00', language: 'auto', notificationPreferences: { enabled: true, reminders: true, nudges: true, quietHours: { enabled: false, start: '22:00', end: '08:00' }, maxPerDay: 3 }, uiScale: 1, compactInterface: false };
