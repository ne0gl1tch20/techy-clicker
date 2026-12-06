-- Incremental gameplay is data-driven and can be updated independently of the Rust client.
Game = {}

function Game.new()
    return {
        points = 0,
        per_click = 1,
        per_second = 0,
        passive_progress = 0,
        upgrade_cost = 10,
        upgrade_level = 0
    }
end

function Game.click(state)
    state.points = state.points + state.per_click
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
    if state.points < state.upgrade_cost then
        return false
    end

    state.points = state.points - state.upgrade_cost
    state.upgrade_level = state.upgrade_level + 1
    state.per_click = state.per_click * 2
    state.per_second = state.per_second + state.per_click
    state.upgrade_cost = math.floor(state.upgrade_cost * 2.5)
    return true
end
