use mlua::{Lua, Table};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SaveData {
    pub points: u64,
    pub per_click: u64,
    pub upgrade_cost: u64,
    pub upgrade_level: u64,
    pub generator_counts: [u64; 3],
    pub prestige: u64,
    pub last_saved_unix: u64,
}
impl Default for SaveData {
    fn default() -> Self {
        Self { points: 0, per_click: 1, upgrade_cost: 10, upgrade_level: 0, generator_counts: [0; 3], prestige: 0, last_saved_unix: 0 }
    }
}

pub struct Game { lua: Lua, state: Table }
impl Game {
    pub fn load_source(source: &str) -> mlua::Result<Self> {
        let lua = Lua::new();
        lua.load(source).set_name("game.lua").exec()?;
        let module: Table = lua.globals().get("Game")?;
        let constructor: mlua::Function = module.get("new")?;
        let state: Table = constructor.call(())?;
        Ok(Self { lua, state })
    }

    pub fn restore(&mut self, save: &SaveData) -> mlua::Result<()> {
        self.state.set("points", save.points)?;
        self.state.set("per_click", save.per_click)?;
        self.state.set("upgrade_cost", save.upgrade_cost)?;
        self.state.set("upgrade_level", save.upgrade_level)?;
        self.state.set("prestige", save.prestige)?;
        self.state.set("prestige_multiplier", 1.0 + save.prestige as f64 * 0.25)?;
        let counts: Table = self.state.get("generator_counts")?;
        for (index, count) in save.generator_counts.iter().enumerate() { counts.set(index + 1, *count)?; }
        self.recalculate_rate()
    }

    pub fn export_save(&self) -> SaveData {
        let counts: Table = self.state.get("generator_counts").expect("generator_counts table");
        SaveData {
            points: self.state.get("points").unwrap_or(0),
            per_click: self.state.get("per_click").unwrap_or(1),
            upgrade_cost: self.state.get("upgrade_cost").unwrap_or(10),
            upgrade_level: self.state.get("upgrade_level").unwrap_or(0),
            generator_counts: [counts.get(1).unwrap_or(0), counts.get(2).unwrap_or(0), counts.get(3).unwrap_or(0)],
            prestige: self.state.get("prestige").unwrap_or(0),
            last_saved_unix: 0,
        }
    }

    #[cfg(debug_assertions)]
    pub fn debug_add_points(&mut self, amount: u64) {
        let points: u64 = self.state.get("points").unwrap_or(0);
        let safe_total = points.saturating_add(amount).min(1_000_000_000_000_000);
        let _ = self.state.set("points", safe_total as i64);
    }

    #[cfg(debug_assertions)]
    pub fn debug_reset_points(&mut self) {
        let _ = self.state.set("points", 0_i64);
    }

    pub fn click(&mut self) -> mlua::Result<()> {
        let module: Table = self.lua.globals().get("Game")?;
        let click: mlua::Function = module.get("click")?;
        click.call::<()>(&self.state)
    }

    pub fn tick(&mut self, delta_seconds: f32) {
        if let Ok(module) = self.lua.globals().get::<Table>("Game") {
            if let Ok(tick) = module.get::<mlua::Function>("tick") {
                let _ = tick.call::<()>((&self.state, delta_seconds as f64));
            }
        }
    }

    pub fn buy_upgrade(&mut self) -> mlua::Result<bool> {
        let module: Table = self.lua.globals().get("Game")?;
        let buy: mlua::Function = module.get("buy_upgrade")?;
        buy.call(&self.state)
    }

    pub fn buy_generator(&mut self, index: usize) -> mlua::Result<bool> {
        let module: Table = self.lua.globals().get("Game")?;
        let buy: mlua::Function = module.get("buy_generator")?;
        buy.call((&self.state, index))
    }

    pub fn prestige(&mut self) -> mlua::Result<bool> {
        let module: Table = self.lua.globals().get("Game")?;
        let prestige: mlua::Function = module.get("prestige")?;
        prestige.call(&self.state)
    }

    pub fn snapshot(&self) -> (u64, u64, f64, u64, [u64; 3], u64, u64) {
        let counts: Table = self.state.get("generator_counts").expect("generator_counts table");
        (
            self.state.get("points").unwrap_or(0),
            self.state.get("per_click").unwrap_or(1),
            self.state.get("per_second").unwrap_or(0.0),
            self.state.get("upgrade_cost").unwrap_or(10),
            [counts.get(1).unwrap_or(0), counts.get(2).unwrap_or(0), counts.get(3).unwrap_or(0)],
            self.state.get("prestige").unwrap_or(0),
            self.state.get("prestige_cost").unwrap_or(1_000_000),
        )
    }

    fn recalculate_rate(&mut self) -> mlua::Result<()> {
        let module: Table = self.lua.globals().get("Game")?;
        let recalculate: mlua::Function = module.get("recalculate_rate")?;
        recalculate.call::<()>(&self.state)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game() -> Game { Game::load_source(include_str!("../resources/game.lua")).unwrap() }

    #[cfg(debug_assertions)]
    #[test]
    fn developer_points_are_added_without_integer_overflow() {
        let mut game = game();
        game.debug_add_points(1_000);
        assert_eq!(game.snapshot().0, 1_000);
        game.debug_reset_points();
        assert_eq!(game.snapshot().0, 0);
    }

    #[test]
    fn fractional_generator_income_accumulates() {
        let mut game = game();
        let save = SaveData { points: 25, ..SaveData::default() };
        game.restore(&save).unwrap();
        assert!(game.buy_generator(1).unwrap());
        assert_eq!(game.snapshot().2, 0.5);
        game.tick(2.0);
        assert_eq!(game.snapshot().0, 1);
    }

    #[test]
    fn prestige_multiplier_is_restored() {
        let mut game = game();
        let save = SaveData { prestige: 2, generator_counts: [2, 0, 0], ..SaveData::default() };
        game.restore(&save).unwrap();
        assert_eq!(game.snapshot().2, 1.5);
    }
}
