use mlua::{Lua, Table};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SaveData { pub points:u64, pub per_click:u64, pub upgrade_cost:u64, pub upgrade_level:u64, pub generator_counts:[u64;3], pub prestige:u64, pub last_saved_unix:u64 }
impl Default for SaveData { fn default()->Self { Self{points:0,per_click:1,upgrade_cost:10,upgrade_level:0,generator_counts:[0;3],prestige:0,last_saved_unix:0} } }
pub struct Game { lua:Lua, state:Table }
impl Game {
 pub fn load(path:&str)->mlua::Result<Self>{let source=std::fs::read_to_string(path).map_err(|e|mlua::Error::external(format!("Could not read {path}: {e}")))?;Self::load_source(&source)}
 pub fn load_source(source:&str)->mlua::Result<Self>{let lua=Lua::new();lua.load(source).set_name("game.lua").exec()?;let module:Table=lua.globals().get("Game")?;let constructor:mlua::Function=module.get("new")?;let state:Table=constructor.call(())?;Ok(Self{lua,state})}
 pub fn restore(&mut self,save:&SaveData)->mlua::Result<()>{self.state.set("points",save.points)?;self.state.set("per_click",save.per_click)?;self.state.set("upgrade_cost",save.upgrade_cost)?;self.state.set("upgrade_level",save.upgrade_level)?;self.state.set("prestige",save.prestige)?;let counts:Table=self.state.get("generator_counts")?;for(i,count)in save.generator_counts.iter().enumerate(){counts.set(i+1,*count)?;}self.recalculate_rate()}
 pub fn export_save(&self)->SaveData{let c:Table=self.state.get("generator_counts").expect("generator_counts table");SaveData{points:self.state.get("points").unwrap_or(0),per_click:self.state.get("per_click").unwrap_or(1),upgrade_cost:self.state.get("upgrade_cost").unwrap_or(10),upgrade_level:self.state.get("upgrade_level").unwrap_or(0),generator_counts:[c.get(1).unwrap_or(0),c.get(2).unwrap_or(0),c.get(3).unwrap_or(0)],prestige:self.state.get("prestige").unwrap_or(0),last_saved_unix:0}}
 pub fn click(&mut self)->mlua::Result<()>{let m:Table=self.lua.globals().get("Game")?;let f:mlua::Function=m.get("click")?;f.call::<()>(&self.state)}
 pub fn tick(&mut self,dt:f32){if let Ok(m)=self.lua.globals().get::<Table>("Game"){if let Ok(f)=m.get::<mlua::Function>("tick"){let _=f.call::<()>((&self.state,dt as f64));}}}
 pub fn buy_upgrade(&mut self)->mlua::Result<bool>{let m:Table=self.lua.globals().get("Game")?;let f:mlua::Function=m.get("buy_upgrade")?;f.call(&self.state)}
 pub fn buy_generator(&mut self,index:usize)->mlua::Result<bool>{let m:Table=self.lua.globals().get("Game")?;let f:mlua::Function=m.get("buy_generator")?;f.call((&self.state,index))}
 pub fn prestige(&mut self)->mlua::Result<bool>{let m:Table=self.lua.globals().get("Game")?;let f:mlua::Function=m.get("prestige")?;f.call(&self.state)}
 pub fn snapshot(&self)->(u64,u64,u64,u64,[u64;3],u64,u64){let c:Table=self.state.get("generator_counts").expect("generator_counts table");(self.state.get("points").unwrap_or(0),self.state.get("per_click").unwrap_or(1),self.state.get("per_second").unwrap_or(0),self.state.get("upgrade_cost").unwrap_or(10),[c.get(1).unwrap_or(0),c.get(2).unwrap_or(0),c.get(3).unwrap_or(0)],self.state.get("prestige").unwrap_or(0),self.state.get("prestige_cost").unwrap_or(1_000_000))}
 fn recalculate_rate(&mut self)->mlua::Result<()>{let m:Table=self.lua.globals().get("Game")?;let f:mlua::Function=m.get("recalculate_rate")?;f.call::<()>(&self.state)}
}
