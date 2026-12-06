use mlua::{Lua, Table};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SaveData {
    #[serde(default)] pub points: u64,
    #[serde(default = "default_one")] pub per_click: u64,
    #[serde(default = "default_ten")] pub upgrade_cost: u64,
    #[serde(default)] pub upgrade_level: u64,
    #[serde(default)] pub generator_counts: Vec<u64>,
    #[serde(default)] pub prestige: u64,
    #[serde(default)] pub last_saved_unix: u64,
    #[serde(default)] pub cores: u64,
    #[serde(default)] pub permanent_click_level: u64,
    #[serde(default)] pub permanent_income_level: u64,
    #[serde(default)] pub lifetime_points: u64,
    #[serde(default)] pub total_clicks: u64,
    #[serde(default)] pub last_daily_claim: u64,
    #[serde(default)] pub daily_streak: u64,
}
fn default_one() -> u64 { 1 }
fn default_ten() -> u64 { 10 }
impl Default for SaveData {
    fn default() -> Self {
        Self { points:0, per_click:1, upgrade_cost:10, upgrade_level:0, generator_counts:vec![0;6], prestige:0, last_saved_unix:0, cores:0, permanent_click_level:0, permanent_income_level:0, lifetime_points:0, total_clicks:0, last_daily_claim:0, daily_streak:0 }
    }
}

pub type GameSnapshot = (u64,u64,f64,u64,[u64;6],u64,u64,u64,u64,u64,u64,u64,u64);

pub struct Game { lua: Lua, state: Table }
impl Game {
    pub fn load_source(source: &str) -> mlua::Result<Self> {
        let lua=Lua::new();
        lua.load(source).set_name("game.lua").exec()?;
        let module:Table=lua.globals().get("Game")?;
        let constructor:mlua::Function=module.get("new")?;
        let state:Table=constructor.call(())?;
        Ok(Self{lua,state})
    }
    fn function(&self,name:&str)->mlua::Result<mlua::Function>{
        let module:Table=self.lua.globals().get("Game")?;
        module.get(name)
    }
    pub fn restore(&mut self,save:&SaveData)->mlua::Result<()> {
        for (key,value) in [
            ("points",save.points),("per_click",save.per_click),("upgrade_cost",save.upgrade_cost),
            ("upgrade_level",save.upgrade_level),("prestige",save.prestige),("cores",save.cores),
            ("permanent_click_level",save.permanent_click_level),("permanent_income_level",save.permanent_income_level),
            ("lifetime_points",save.lifetime_points),("total_clicks",save.total_clicks),
            ("last_daily_claim",save.last_daily_claim),("daily_streak",save.daily_streak)
        ] { self.state.set(key,value)?; }
        self.state.set("prestige_multiplier",1.0+save.prestige as f64*0.25)?;
        let counts:Table=self.state.get("generator_counts")?;
        for (i,count) in save.generator_counts.iter().take(6).enumerate(){counts.set(i+1,*count)?;}
        self.recalculate_rate()
    }
    pub fn export_save(&self)->SaveData {
        let counts:Table=self.state.get("generator_counts").expect("generator_counts table");
        SaveData {
            points:self.state.get("points").unwrap_or(0),per_click:self.state.get("per_click").unwrap_or(1),
            upgrade_cost:self.state.get("upgrade_cost").unwrap_or(10),upgrade_level:self.state.get("upgrade_level").unwrap_or(0),
            generator_counts:(1..=6).map(|i|counts.get(i).unwrap_or(0)).collect(),
            prestige:self.state.get("prestige").unwrap_or(0),last_saved_unix:0,
            cores:self.state.get("cores").unwrap_or(0),permanent_click_level:self.state.get("permanent_click_level").unwrap_or(0),
            permanent_income_level:self.state.get("permanent_income_level").unwrap_or(0),
            lifetime_points:self.state.get("lifetime_points").unwrap_or(0),total_clicks:self.state.get("total_clicks").unwrap_or(0),
            last_daily_claim:self.state.get("last_daily_claim").unwrap_or(0),daily_streak:self.state.get("daily_streak").unwrap_or(0)
        }
    }
    #[cfg(debug_assertions)]
    pub fn debug_add_points(&mut self,amount:u64){
        let points:u64=self.state.get("points").unwrap_or(0);
        let safe=points.saturating_add(amount).min(1_000_000_000_000_000);
        let _=self.state.set("points",safe as i64);
    }
    #[cfg(debug_assertions)]
    pub fn debug_reset_points(&mut self){let _=self.state.set("points",0_i64);}
    pub fn click(&mut self)->mlua::Result<()>{self.function("click")?.call::<()>(&self.state)}
    pub fn tick(&mut self,dt:f32){if let Ok(f)=self.function("tick"){let _=f.call::<()>((&self.state,dt as f64));}}
    pub fn buy_upgrade(&mut self)->mlua::Result<bool>{self.function("buy_upgrade")?.call(&self.state)}
    pub fn buy_generator(&mut self,index:usize)->mlua::Result<bool>{self.function("buy_generator")?.call((&self.state,index))}
    pub fn buy_permanent_upgrade(&mut self,kind:&str)->mlua::Result<bool>{self.function("buy_permanent_upgrade")?.call((&self.state,kind))}
    pub fn claim_daily(&mut self,now:u64)->mlua::Result<u64>{self.function("claim_daily")?.call((&self.state,now))}
    pub fn prestige(&mut self)->mlua::Result<bool>{self.function("prestige")?.call(&self.state)}
    pub fn snapshot(&self)->GameSnapshot{
        let c:Table=self.state.get("generator_counts").expect("generator_counts table");
        (self.state.get("points").unwrap_or(0),self.state.get("per_click").unwrap_or(1),
        self.state.get("per_second").unwrap_or(0.0),self.state.get("upgrade_cost").unwrap_or(10),
        std::array::from_fn(|i|c.get(i+1).unwrap_or(0)),self.state.get("prestige").unwrap_or(0),
        self.state.get("prestige_cost").unwrap_or(1_000_000),self.state.get("cores").unwrap_or(0),
        self.state.get("permanent_click_level").unwrap_or(0),self.state.get("permanent_income_level").unwrap_or(0),
        self.state.get("lifetime_points").unwrap_or(0),self.state.get("total_clicks").unwrap_or(0),
        self.state.get("daily_streak").unwrap_or(0))
    }
    pub fn daily_claim_ready(&self,now:u64)->bool{
        let last:u64=self.state.get("last_daily_claim").unwrap_or(0);
        last==0 || now.saturating_sub(last)>=86400
    }
    fn recalculate_rate(&mut self)->mlua::Result<()>{self.function("recalculate_rate")?.call::<()>(&self.state)}
}

#[cfg(test)]
mod tests {
    use super::*;
    fn game()->Game{Game::load_source(include_str!("../resources/game.lua")).unwrap()}
    #[cfg(debug_assertions)]
    #[test] fn developer_points_are_added_without_integer_overflow(){let mut g=game();g.debug_add_points(1000);assert_eq!(g.snapshot().0,1000);g.debug_reset_points();assert_eq!(g.snapshot().0,0);}
    #[test] fn fractional_generator_income_accumulates(){let mut g=game();let s=SaveData{points:25,..SaveData::default()};g.restore(&s).unwrap();assert!(g.buy_generator(1).unwrap());assert_eq!(g.snapshot().2,0.5);g.tick(2.0);assert_eq!(g.snapshot().0,1);}
    #[test] fn prestige_multiplier_is_restored(){let mut g=game();let s=SaveData{prestige:2,generator_counts:vec![2,0,0],..SaveData::default()};g.restore(&s).unwrap();assert_eq!(g.snapshot().2,1.5);}
    #[test] fn old_three_generator_saves_restore_safely(){let mut g=game();let s=SaveData{generator_counts:vec![1,2,3],..SaveData::default()};g.restore(&s).unwrap();assert_eq!(g.snapshot().4,[1,2,3,0,0,0]);}
    #[test] fn daily_reward_has_a_cooldown(){let mut g=game();assert_eq!(g.claim_daily(100_000).unwrap(),100);assert_eq!(g.claim_daily(100_001).unwrap(),0);}
}
