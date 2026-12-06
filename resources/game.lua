Game = {}

Game.generators = {
    { name="Auto Tapper", description="A tiny worker that keeps tapping.", base_cost=25, base_rate=0.5, growth=1.18 },
    { name="Mini Server", description="A reliable stream of tech points.", base_cost=180, base_rate=4, growth=1.22 },
    { name="Cloud Cluster", description="Scale production with cloud power.", base_cost=1200, base_rate=22, growth=1.25 },
    { name="Data Center", description="A whole building of compute power.", base_cost=8500, base_rate=125, growth=1.27 },
    { name="Quantum Core", description="Unreasonably fast calculations.", base_cost=65000, base_rate=720, growth=1.29 },
    { name="AI Factory", description="An autonomous point-production network.", base_cost=520000, base_rate=4200, growth=1.31 }
}

function Game.new()
    return {
        points=0, per_click=1, per_second=0, passive_progress=0,
        upgrade_cost=10, upgrade_level=0, generator_counts={0,0,0,0,0,0},
        prestige=0, prestige_cost=1000000, prestige_multiplier=1,
        cores=0, permanent_click_level=0, permanent_income_level=0,
        lifetime_points=0, total_clicks=0, last_daily_claim=0, daily_streak=0
    }
end

function Game.recalculate_rate(s)
    local rate=0
    for i,d in ipairs(Game.generators) do rate=rate+(s.generator_counts[i] or 0)*d.base_rate end
    local permanent_bonus=1+s.permanent_income_level*0.20
    s.per_second=rate*s.prestige_multiplier*permanent_bonus
end

function Game.click(s)
    local earned=math.max(1, math.floor(s.per_click*s.prestige_multiplier*(1+s.permanent_click_level*0.25)))
    s.points=s.points+earned
    s.lifetime_points=s.lifetime_points+earned
    s.total_clicks=s.total_clicks+1
end

function Game.tick(s,dt)
    s.passive_progress=s.passive_progress+s.per_second*dt
    local earned=math.floor(s.passive_progress)
    if earned>0 then
        s.points=s.points+earned
        s.lifetime_points=s.lifetime_points+earned
        s.passive_progress=s.passive_progress-earned
    end
end

function Game.buy_upgrade(s)
    if s.points<s.upgrade_cost then return false end
    s.points=s.points-s.upgrade_cost
    s.upgrade_level=s.upgrade_level+1
    s.per_click=s.per_click*2
    s.upgrade_cost=math.floor(s.upgrade_cost*2.35)
    return true
end

function Game.generator_cost(i,n)
    local d=Game.generators[i]
    if not d then return 0 end
    return math.floor(d.base_cost*(d.growth^n))
end

function Game.buy_generator(s,i)
    local d=Game.generators[i]
    if not d then return false end
    local n=s.generator_counts[i] or 0
    local cost=Game.generator_cost(i,n)
    if s.points<cost then return false end
    s.points=s.points-cost
    s.generator_counts[i]=n+1
    Game.recalculate_rate(s)
    return true
end

function Game.permanent_cost(s,kind)
    if kind=="click" then return 1+s.permanent_click_level*2 end
    if kind=="income" then return 1+s.permanent_income_level*2 end
    return 0
end

function Game.buy_permanent_upgrade(s,kind)
    local cost=Game.permanent_cost(s,kind)
    if cost<=0 or s.cores<cost then return false end
    s.cores=s.cores-cost
    if kind=="click" then s.permanent_click_level=s.permanent_click_level+1
    elseif kind=="income" then s.permanent_income_level=s.permanent_income_level+1
    else return false end
    Game.recalculate_rate(s)
    return true
end

function Game.prestige(s)
    if s.points<s.prestige_cost then return false end
    s.prestige=s.prestige+1
    s.cores=s.cores+1
    s.prestige_multiplier=1+s.prestige*0.25
    s.points=0
    s.per_click=1
    s.upgrade_cost=10
    s.upgrade_level=0
    s.generator_counts={0,0,0,0,0,0}
    s.passive_progress=0
    Game.recalculate_rate(s)
    return true
end

function Game.claim_daily(s,now)
    local day=86400
    if s.last_daily_claim>0 and now-s.last_daily_claim<day then return 0 end
    if s.last_daily_claim>0 and now-s.last_daily_claim>day*2 then s.daily_streak=0 end
    s.daily_streak=math.min(7,s.daily_streak+1)
    local reward=100*s.daily_streak
    s.points=s.points+reward
    s.lifetime_points=s.lifetime_points+reward
    s.last_daily_claim=now
    return reward
end
