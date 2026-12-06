-- Gameplay lives in Lua so balance changes can ship as resource updates.
Game = {}

function Game.new()
    return {
        points = 0,
        per_click = 1,
        upgrade_cost = 10,
        upgrade_level = 0
    }
end

function Game.click(state)
    state.points = state.points + state.per_click
end

function Game.buy_upgrade(state)
    if state.points < state.upgrade_cost then
        return false
    end

    state.points = state.points - state.upgrade_cost
    state.upgrade_level = state.upgrade_level + 1
    state.per_click = state.per_click * 2
    state.upgrade_cost = math.floor(state.upgrade_cost * 2.5)
    return true
end
