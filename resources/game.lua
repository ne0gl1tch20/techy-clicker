-- Techy Clicker gameplay. This file is downloaded and can evolve independently of the app.
Game = {}

Game.generators = {
    { name = "Auto Tapper", base_cost = 25, base_rate = 0.5, growth = 1.18 },
    { name = "Mini Server", base_cost = 180, base_rate = 4, growth = 1.22 },
    { name = "Cloud Cluster", base_cost = 1200, base_rate = 22, growth = 1.25 }
}

function Game.new()
    return {
        points = 0,
        per_click = 1,
        per_second = 0,
        passive_progress = 0,
        upgrade_cost = 10,
        upgrade_level = 0,
        generator_counts = { 0, 0, 0 },
        prestige = 0,
        prestige_cost = 1000000,
        prestige_multiplier = 1
    }
end

function Game.recalculate_rate(state)
    local rate = 0
    for index, definition in ipairs(Game.generators) do
        rate = rate + state.generator_counts[index] * definition.base_rate
    end
    state.per_second = math.floor(rate * state.prestige_multiplier)
end

function Game.click(state)
    state.points = state.points + math.floor(state.per_click * state.prestige_multiplier)
end

function Game.tick(state, delta_seconds)
    state.passive_progress = state.passive_progress + state.per_second * delta_seconds
    local earned = math.floor(state.passive_progress)
    if earned > 0 then
        state.points = state.points + earned
        state.passive_progress = state.passive_progress - earned
    end
end

function Game.buy_upgrade(state)
    if state.points < state.upgrade_cost then return false end
    state.points = state.points - state.upgrade_cost
    state.upgrade_level = state.upgrade_level + 1
    state.per_click = state.per_click * 2
    state.upgrade_cost = math.floor(state.upgrade_cost * 2.35)
    return true
end

function Game.generator_cost(index, owned)
    local definition = Game.generators[index]
    if not definition then return 0 end
    return math.floor(definition.base_cost * (definition.growth ^ owned))
end

function Game.buy_generator(state, index)
    local definition = Game.generators[index]
    if not definition then return false end
    local owned = state.generator_counts[index]
    local cost = Game.generator_cost(index, owned)
    if state.points < cost then return false end
    state.points = state.points - cost
    state.generator_counts[index] = owned + 1
    Game.recalculate_rate(state)
    return true
end

function Game.prestige(state)
    if state.points < state.prestige_cost then return false end
    state.prestige = state.prestige + 1
    state.prestige_multiplier = 1 + state.prestige * 0.25
    state.points = 0
    state.per_click = 1
    state.upgrade_cost = 10
    state.upgrade_level = 0
    state.generator_counts = { 0, 0, 0 }
    state.passive_progress = 0
    Game.recalculate_rate(state)
    return true
end
