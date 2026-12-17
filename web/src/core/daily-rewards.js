export const DAILY_GEM_REWARDS = Object.freeze([10, 15, 20, 25, 30, 40, 100]);
export const dailyGemReward = day => DAILY_GEM_REWARDS[Math.max(1, Math.min(7, Math.floor(Number(day) || 1))) - 1];
