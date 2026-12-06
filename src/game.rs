use mlua::{Lua, Table};

pub struct Game {
    lua: Lua,
    state: Table,
}

impl Game {
    pub fn load(path: &str) -> mlua::Result<Self> {
        let lua = Lua::new();
        let source = std::fs::read_to_string(path)
            .map_err(|error| mlua::Error::external(format!("Could not read {path}: {error}")))?;
        lua.load(&source).set_name("game.lua").exec()?;
        let module: Table = lua.globals().get("Game")?;
        let constructor: mlua::Function = module.get("new")?;
        let state: Table = constructor.call(())?;
        Ok(Self { lua, state })
    }

    pub fn click(&mut self) -> mlua::Result<()> {
        let module: Table = self.lua.globals().get("Game")?;
        let click: mlua::Function = module.get("click")?;
        click.call::<()>(&self.state)
    }

    pub fn tick(&mut self, delta_seconds: f32) {
        if let Ok(module) = self.lua.globals().get::<Table>("Game") {
            if let Ok(tick) = module.get::<mlua::Function>("tick") {
                let _ = tick.call::<()>((&self.state, delta_seconds));
            }
        }
    }

    pub fn buy_upgrade(&mut self) -> mlua::Result<bool> {
        let module: Table = self.lua.globals().get("Game")?;
        let buy: mlua::Function = module.get("buy_upgrade")?;
        buy.call(&self.state)
    }

    pub fn snapshot(&self) -> (u64, u64, u64, u64) {
        (
            self.state.get("points").unwrap_or(0),
            self.state.get("per_click").unwrap_or(1),
            self.state.get("per_second").unwrap_or(0),
            self.state.get("upgrade_cost").unwrap_or(10),
        )
    }
}
