export const GENERATORS = [
  { id: 'auto-tapper', name: 'Auto Tapper', description: 'A tiny worker that keeps tapping.', baseCost: 25, baseRate: 1, growth: 1.18, icon: 'mouse' },
  { id: 'mini-server', name: 'Mini Server', description: 'A reliable stream of tech points.', baseCost: 180, baseRate: 4, growth: 1.22, icon: 'server' },
  { id: 'cloud-cluster', name: 'Cloud Cluster', description: 'Scale production with cloud power.', baseCost: 1200, baseRate: 22, growth: 1.25, icon: 'cloud' },
  { id: 'data-center', name: 'Data Center', description: 'A whole building of compute power.', baseCost: 8500, baseRate: 125, growth: 1.27, icon: 'database' },
  { id: 'quantum-core', name: 'Quantum Core', description: 'Unreasonably fast calculations.', baseCost: 65000, baseRate: 720, growth: 1.29, icon: 'atom' },
  { id: 'ai-factory', name: 'AI Factory', description: 'An autonomous point-production network.', baseCost: 520000, baseRate: 4200, growth: 1.31, icon: 'brain' }
];

export const CHARACTER_DATABASE = Object.freeze([
{ id:'bitling', name:'Bitling', rarity:3, role:'Tap', description:'A compact companion that boosts manual tapping.', perk:'tap', bonus:0.03, portrait:'◈' },
  { id:'pixel', name:'Pixel', rarity:3, role:'Production', description:'A tiny helper that improves passive production.', perk:'income', bonus:0.03, portrait:'▦' },
  { id:'nova', name:'Nova', rarity:4, role:'Tap', description:'A focused signal that strengthens every tap.', perk:'tap', bonus:0.08, portrait:'✦' },
  { id:'echo', name:'Echo', rarity:4, role:'Production', description:'A resonant core that improves passive production.', perk:'income', bonus:0.08, portrait:'◎' },
  { id:'orbit', name:'Orbit', rarity:4, role:'Efficiency', description:'A precise orbit that reduces generator costs.', perk:'discount', bonus:0.04, portrait:'◉' },
  { id:'astra', name:'Astra', rarity:5, role:'Automation', description:'A stellar engine that adds automatic tapping.', perk:'auto', bonus:0.12, portrait:'✧' },
  { id:'sol', name:'Sol', rarity:5, role:'Production', description:'A radiant core that greatly improves passive production.', perk:'income', bonus:0.15, portrait:'☼' },
  { id:'tiko', name:'Tiko', rarity:3, role:'Tap', description:'A bright little spark that boosts manual tapping.', perk:'tap', bonus:0.04, portrait:'🐣' },
  { id:'mallow', name:'Mallow', rarity:3, role:'Production', description:'A soft-hearted helper that improves passive production.', perk:'income', bonus:0.04, portrait:'☁️' },
  { id:'vee', name:'Vee', rarity:3, role:'Efficiency', description:'A clever planner who trims generator costs.', perk:'discount', bonus:0.025, portrait:'🪴' },,
  { id:'circuit', name:'Circuit', rarity:3, role:'Automation', description:'Circuit channels automation energy into your company.', perk:'auto', bonus:0.06, portrait:'⌘' },
  { id:'byte', name:'Byte', rarity:3, role:'Tap', description:'Byte channels tap energy into your company.', perk:'tap', bonus:0.04, portrait:'▣' },
  { id:'lumen', name:'Lumen', rarity:3, role:'Production', description:'Lumen channels production energy into your company.', perk:'income', bonus:0.07, portrait:'☀' },
  { id:'cache', name:'Cache', rarity:3, role:'Efficiency', description:'Cache channels efficiency energy into your company.', perk:'discount', bonus:0.04, portrait:'▤' },
  { id:'glitch', name:'Glitch', rarity:3, role:'Tap', description:'Glitch channels tap energy into your company.', perk:'tap', bonus:0.05, portrait:'⌁' },
  { id:'kernel', name:'Kernel', rarity:3, role:'Production', description:'Kernel channels production energy into your company.', perk:'income', bonus:0.06, portrait:'◉' },
  { id:'vector', name:'Vector', rarity:3, role:'Automation', description:'Vector channels automation energy into your company.', perk:'auto', bonus:0.07, portrait:'➤' },
  { id:'cipher', name:'Cipher', rarity:3, role:'Efficiency', description:'Cipher channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'⌗' },
  { id:'pixelia', name:'Pixelia', rarity:3, role:'Tap', description:'Pixelia channels tap energy into your company.', perk:'tap', bonus:0.06, portrait:'▧' },
  { id:'sonnet', name:'Sonnet', rarity:3, role:'Production', description:'Sonnet channels production energy into your company.', perk:'income', bonus:0.07, portrait:'♫' },
  { id:'flux', name:'Flux', rarity:3, role:'Automation', description:'Flux channels automation energy into your company.', perk:'auto', bonus:0.08, portrait:'⟳' },
  { id:'prism', name:'Prism', rarity:3, role:'Efficiency', description:'Prism channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'◇' },
  { id:'rune', name:'Rune', rarity:3, role:'Tap', description:'Rune channels tap energy into your company.', perk:'tap', bonus:0.05, portrait:'ᚱ' },
  { id:'comet', name:'Comet', rarity:3, role:'Production', description:'Comet channels production energy into your company.', perk:'income', bonus:0.07, portrait:'☄' },
  { id:'vanta', name:'Vanta', rarity:3, role:'Automation', description:'Vanta channels automation energy into your company.', perk:'auto', bonus:0.08, portrait:'◐' },
  { id:'quartz', name:'Quartz', rarity:3, role:'Efficiency', description:'Quartz channels efficiency energy into your company.', perk:'discount', bonus:0.05, portrait:'◆' },
  { id:'helios', name:'Helios', rarity:3, role:'Production', description:'Helios channels production energy into your company.', perk:'income', bonus:0.1, portrait:'☼' },
  { id:'lyra', name:'Lyra', rarity:3, role:'Tap', description:'Lyra channels tap energy into your company.', perk:'tap', bonus:0.07, portrait:'♫' },
  { id:'mosaic', name:'Mosaic', rarity:3, role:'Efficiency', description:'Mosaic channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'▦' },
  { id:'zephyr', name:'Zephyr', rarity:3, role:'Automation', description:'Zephyr channels automation energy into your company.', perk:'auto', bonus:0.09, portrait:'〰' },
  { id:'ember', name:'Ember', rarity:3, role:'Tap', description:'Ember channels tap energy into your company.', perk:'tap', bonus:0.06, portrait:'✹' },
  { id:'ripple', name:'Ripple', rarity:3, role:'Production', description:'Ripple channels production energy into your company.', perk:'income', bonus:0.08, portrait:'≈' },
  { id:'onyx', name:'Onyx', rarity:3, role:'Efficiency', description:'Onyx channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'⬟' },
  { id:'aero', name:'Aero', rarity:3, role:'Automation', description:'Aero channels automation energy into your company.', perk:'auto', bonus:0.09, portrait:'➶' },
  { id:'sonar', name:'Sonar', rarity:3, role:'Tap', description:'Sonar channels tap energy into your company.', perk:'tap', bonus:0.07, portrait:'◉' },
  { id:'fable', name:'Fable', rarity:3, role:'Production', description:'Fable channels production energy into your company.', perk:'income', bonus:0.08, portrait:'❖' },
  { id:'novae', name:'Novae', rarity:3, role:'Automation', description:'Novae channels automation energy into your company.', perk:'auto', bonus:0.1, portrait:'✧' },
  { id:'ciphera', name:'Ciphera', rarity:3, role:'Efficiency', description:'Ciphera channels efficiency energy into your company.', perk:'discount', bonus:0.06, portrait:'⌘' },
  { id:'tess', name:'Tess', rarity:4, role:'Tap', description:'Tess channels tap energy into your company.', perk:'tap', bonus:0.08, portrait:'✦' },
  { id:'marble', name:'Marble', rarity:4, role:'Production', description:'Marble channels production energy into your company.', perk:'income', bonus:0.09, portrait:'◈' },
  { id:'kairo', name:'Kairo', rarity:4, role:'Automation', description:'Kairo channels automation energy into your company.', perk:'auto', bonus:0.1, portrait:'⟡' },
  { id:'sable', name:'Sable', rarity:4, role:'Efficiency', description:'Sable channels efficiency energy into your company.', perk:'discount', bonus:0.07, portrait:'◒' },
  { id:'aster', name:'Aster', rarity:4, role:'Tap', description:'Aster channels tap energy into your company.', perk:'tap', bonus:0.08, portrait:'✳' },
  { id:'solace', name:'Solace', rarity:4, role:'Production', description:'Solace channels production energy into your company.', perk:'income', bonus:0.09, portrait:'☾' },
  { id:'indigo', name:'Indigo', rarity:4, role:'Automation', description:'Indigo channels automation energy into your company.', perk:'auto', bonus:0.11, portrait:'◌' },
  { id:'coda', name:'Coda', rarity:4, role:'Efficiency', description:'Coda channels efficiency energy into your company.', perk:'discount', bonus:0.07, portrait:'♪' },
  { id:'riven', name:'Riven', rarity:4, role:'Tap', description:'Riven channels tap energy into your company.', perk:'tap', bonus:0.09, portrait:'⌁' },
  { id:'elara', name:'Elara', rarity:4, role:'Production', description:'Elara channels production energy into your company.', perk:'income', bonus:0.1, portrait:'✧' },
  { id:'orion', name:'Orion', rarity:4, role:'Automation', description:'Orion channels automation energy into your company.', perk:'auto', bonus:0.12, portrait:'✦' },
  { id:'vesper', name:'Vesper', rarity:4, role:'Efficiency', description:'Vesper channels efficiency energy into your company.', perk:'discount', bonus:0.08, portrait:'☽' },
  { id:'halcyon', name:'Halcyon', rarity:4, role:'Tap', description:'Halcyon channels tap energy into your company.', perk:'tap', bonus:0.1, portrait:'❋' },
  { id:'morrow', name:'Morrow', rarity:4, role:'Production', description:'Morrow channels production energy into your company.', perk:'income', bonus:0.11, portrait:'◉' },
  { id:'sylph', name:'Sylph', rarity:4, role:'Automation', description:'Sylph channels automation energy into your company.', perk:'auto', bonus:0.13, portrait:'〰' },
  { id:'topaz', name:'Topaz', rarity:4, role:'Efficiency', description:'Topaz channels efficiency energy into your company.', perk:'discount', bonus:0.09, portrait:'◆' },
  { id:'astraea', name:'Astraea', rarity:5, role:'Tap', description:'Astraea channels tap energy into your company.', perk:'tap', bonus:0.11, portrait:'✶' },
  { id:'caelum', name:'Caelum', rarity:5, role:'Production', description:'Caelum channels production energy into your company.', perk:'income', bonus:0.12, portrait:'☄' },
  { id:'equinox', name:'Equinox', rarity:5, role:'Automation', description:'Equinox channels automation energy into your company.', perk:'auto', bonus:0.14, portrait:'◐' },
  { id:'vestra', name:'Vestra', rarity:5, role:'Efficiency', description:'Vestra channels efficiency energy into your company.', perk:'discount', bonus:0.1, portrait:'◇' },
  { id:'seraph', name:'Seraph', rarity:5, role:'Tap', description:'Seraph channels tap energy into your company.', perk:'tap', bonus:0.12, portrait:'✧' },
  { id:'zenith', name:'Zenith', rarity:5, role:'Production', description:'Zenith channels production energy into your company.', perk:'income', bonus:0.13, portrait:'☼' },
  { id:'umbra', name:'Umbra', rarity:5, role:'Automation', description:'Umbra channels automation energy into your company.', perk:'auto', bonus:0.15, portrait:'◑' },
  { id:'solstice', name:'Solstice', rarity:5, role:'Efficiency', description:'Solstice channels efficiency energy into your company.', perk:'discount', bonus:0.11, portrait:'✹' },
  { id:'aurelia', name:'Aurelia', rarity:5, role:'Production', description:'Aurelia channels production energy into your company.', perk:'income', bonus:0.15, portrait:'✦' }
]);

export const CORE_UPGRADES = [
  { id: 'core-tap', name: 'Neural Link', description: '+25% manual tap power per level.', maxLevel: 10, baseCost: 1, costGrowth: 2, effect: 'tap' },
  { id: 'core-income', name: 'Power Routing', description: '+20% passive production per level.', maxLevel: 10, baseCost: 1, costGrowth: 2, effect: 'income' },
  { id: 'core-efficiency', name: 'Efficient Compute', description: 'Reduce generator costs by 3% per level.', maxLevel: 10, baseCost: 2, costGrowth: 2, effect: 'discount' }
];

const CHARACTERS_FOR_ACHIEVEMENT_5STAR = ['astra','sol','astraea','caelum','equinox','vestra','seraph','zenith','umbra','solstice','aurelia'];

export const ACHIEVEMENTS = [
  { id: 'first-tap', name: 'Hello, System', description: 'Generate your first Tech Point.', category: 'Clicking', gems: 5, saveRankExp: 10, progress: s => ({ current: Math.min(1, s.totalClicks || 0), target: 1 }), test: s => s.totalClicks >= 1 },
  { id: 'hundred-taps', name: 'Dedicated Operator', description: 'Tap 100 times.', category: 'Clicking', gems: 10, saveRankExp: 25, progress: s => ({ current: s.totalClicks || 0, target: 100 }), test: s => s.totalClicks >= 100 },
  { id: 'first-machine', name: 'Automation Online', description: 'Buy your first generator.', category: 'Production', gems: 8, saveRankExp: 20, progress: s => ({ current: s.generatorCounts.some(n => n > 0) ? 1 : 0, target: 1 }), test: s => s.generatorCounts.some(n => n > 0) },
  { id: 'ten-machines', name: 'Small Data Center', description: 'Own 10 generators in total.', category: 'Production', gems: 20, saveRankExp: 50, progress: s => ({ current: s.generatorCounts.reduce((a, n) => a + n, 0), target: 10 }), test: s => s.generatorCounts.reduce((a, n) => a + n, 0) >= 10 },
  { id: 'ten-thousand', name: 'Five Digits', description: 'Earn 10,000 lifetime Tech Points.', category: 'Earnings', gems: 30, saveRankExp: 75, progress: s => ({ current: s.lifetimePoints || 0, target: 10000 }), test: s => s.lifetimePoints >= 10000 },
  { id: 'first-prestige', name: 'Beyond the Reset', description: 'Prestige for the first time.', category: 'Progression', gems: 50, saveRankExp: 100, progress: s => ({ current: Math.min(1, s.prestige || 0), target: 1 }), test: s => s.prestige >= 1 },
  { id: 'core-investor', name: 'Permanent Upgrade', description: 'Purchase a Core upgrade.', category: 'Upgrades', gems: 15, saveRankExp: 40, progress: s => ({ current: Math.min(1, s.permanentClickLevel + s.permanentIncomeLevel + s.permanentDiscountLevel), target: 1 }), test: s => s.permanentClickLevel + s.permanentIncomeLevel + s.permanentDiscountLevel > 0 },
  { id: 'first-wish', name: 'First Signal', description: 'Make your first Wish.', category: 'Wishes', gems: 10, saveRankExp: 25, progress: s => ({ current: Math.min(1, s.collection?.wish?.totalWishes || 0), target: 1 }), test: s => (s.collection?.wish?.totalWishes || 0) >= 1 },
  { id: 'ten-wishes', name: 'Constellation Search', description: 'Make 10 Wishes.', category: 'Wishes', gems: 20, saveRankExp: 50, progress: s => ({ current: s.collection?.wish?.totalWishes || 0, target: 10 }), test: s => (s.collection?.wish?.totalWishes || 0) >= 10 },
  { id: 'first-five-star', name: 'Brightest Signal', description: 'Collect a 5-star character.', category: 'Wishes', gems: 35, saveRankExp: 90, progress: s => ({ current: Object.entries(s.collection?.characters || {}).some(([id, entry]) => CHARACTERS_FOR_ACHIEVEMENT_5STAR.includes(id) && entry?.copies > 0) ? 1 : 0, target: 1 }), test: s => Object.entries(s.collection?.characters || {}).some(([id, entry]) => CHARACTERS_FOR_ACHIEVEMENT_5STAR.includes(id) && entry?.copies > 0) }
];

export const GEM_SHOP_ITEMS = [
  { id: 'overclock-chip', name: 'Overclock Chip', description: '+10% manual tap power per level.', effect: 'tap', icon: 'cpu', maxLevel: 5, costs: [25, 50, 100, 180, 300] },
  { id: 'quantum-relay', name: 'Quantum Relay', description: '+8% generator production per level.', effect: 'income', icon: 'zap', maxLevel: 5, costs: [40, 80, 150, 270, 450] },
  { id: 'market-lens', name: 'Market Lens', description: '-5% generator prices per level.', effect: 'discount', icon: 'scan-search', maxLevel: 5, costs: [35, 70, 130, 230, 380] }
];

export const DEFAULT_SAVE = {
  version: 6, points: 0, gems: 0, gemUpgrades: {}, perClick: 1, perSecond: 0, passiveProgress: 0,
  upgradeCost: 10, upgradeLevel: 0, generatorCounts: [0, 0, 0, 0, 0, 0],
  prestige: 0, prestigeCost: 1000000, prestigeMultiplier: 1, cores: 0,
  permanentClickLevel: 0, permanentIncomeLevel: 0, permanentDiscountLevel: 0,
  lifetimePoints: 0, totalClicks: 0, lastDailyClaim: 0, dailyStreak: 0,
  achievements: [], achievementStates: {}, pendingSaveRankReveals: [], minigameRecords: {}, saveRank: { rank: 1, exp: 0, lifetimeExp: 0, tapProgress: 0, activeSeconds: 0, dailyAwards: { day: '', totals: {} }, awardKeys: [] },
  collection: { characters: {}, activeCharacterId: null, starterPackClaimed: false, wish: { pity5: 0, pity4: 0, totalWishes: 0 } },
  eventReadState: {}, notifications: [], notificationHistory: [],
  team: { slots: 2, employees: [], levels: {} }, lastSeen: Date.now()
};

export const DEFAULT_SETTINGS = { reducedMotion: false, particles: true, haptics: true, compact: true, amoled: false, language: 'auto', notificationPreferences: { enabled: true, reminders: true, nudges: true, quietHours: { enabled: false, start: '22:00', end: '08:00' }, maxPerDay: 3 } };
