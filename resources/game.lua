Game = {}
Game.generators = {
 {name="Auto Tapper",base_cost=25,base_rate=0.5,growth=1.18},
 {name="Mini Server",base_cost=180,base_rate=4,growth=1.22},
 {name="Cloud Cluster",base_cost=1200,base_rate=22,growth=1.25}
}
function Game.new() return {points=0,per_click=1,per_second=0,passive_progress=0,upgrade_cost=10,upgrade_level=0,generator_counts={0,0,0},prestige=0,prestige_cost=1000000,prestige_multiplier=1} end
function Game.recalculate_rate(s) local rate=0;for i,d in ipairs(Game.generators) do rate=rate+s.generator_counts[i]*d.base_rate end;s.per_second=math.floor(rate*s.prestige_multiplier) end
function Game.click(s) s.points=s.points+math.floor(s.per_click*s.prestige_multiplier) end
function Game.tick(s,dt) s.passive_progress=s.passive_progress+s.per_second*dt;local earned=math.floor(s.passive_progress);if earned>0 then s.points=s.points+earned;s.passive_progress=s.passive_progress-earned end end
function Game.buy_upgrade(s) if s.points<s.upgrade_cost then return false end;s.points=s.points-s.upgrade_cost;s.upgrade_level=s.upgrade_level+1;s.per_click=s.per_click*2;s.upgrade_cost=math.floor(s.upgrade_cost*2.35);return true end
function Game.generator_cost(i,n) local d=Game.generators[i];if not d then return 0 end;return math.floor(d.base_cost*(d.growth^n)) end
function Game.buy_generator(s,i) local d=Game.generators[i];if not d then return false end;local n=s.generator_counts[i];local cost=Game.generator_cost(i,n);if s.points<cost then return false end;s.points=s.points-cost;s.generator_counts[i]=n+1;Game.recalculate_rate(s);return true end
function Game.prestige(s) if s.points<s.prestige_cost then return false end;s.prestige=s.prestige+1;s.prestige_multiplier=1+s.prestige*0.25;s.points=0;s.per_click=1;s.upgrade_cost=10;s.upgrade_level=0;s.generator_counts={0,0,0};s.passive_progress=0;Game.recalculate_rate(s);return true end
