#![allow(clippy::too_many_arguments, clippy::collapsible_if)]

use crate::{game::{Game, SaveData}, theme::Theme, updater};
use macroquad::{audio::{load_sound_from_bytes, play_sound_once}, prelude::*};
use std::{sync::{atomic::{AtomicBool, AtomicU32, Ordering}, mpsc}, thread};

static TOUCH_DRAGGED: AtomicBool = AtomicBool::new(false);
static VIEW_BOTTOM: AtomicU32 = AtomicU32::new(0);

const DESIGN_W: f32 = 390.0;
const NAV_H: f32 = 72.0;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab { Home, Shop, Stats, Achievements, Settings }
impl Tab {
    const ALL: [Tab; 5] = [Self::Home, Self::Shop, Self::Stats, Self::Achievements, Self::Settings];
    fn label(self) -> &'static str { match self { Self::Home=>"HOME", Self::Shop=>"SHOP", Self::Stats=>"STATS", Self::Achievements=>"AWARDS", Self::Settings=>"SETTINGS" } }
    fn title(self) -> &'static str { match self { Self::Home=>"YOUR EMPIRE", Self::Shop=>"BUILD & UPGRADE", Self::Stats=>"LIVE STATISTICS", Self::Achievements=>"MILESTONES", Self::Settings=>"PREFERENCES" } }
}

#[derive(Clone)]
enum Screen { Welcome, Checking, Main, Error(String) }
struct Toast { text: String, remaining: f32 }
struct App {
    theme: Theme, screen: Screen, game: Option<Game>, tab: Tab, scroll: f32,
    toast: Option<Toast>, status_rx: Option<mpsc::Receiver<Result<(), String>>>,
    reduce_motion: bool, particles: bool, sound: bool, haptics: bool,
    click_flash: f32, save_timer: f32, touch_y: Option<f32>, drag_distance: f32,
    #[cfg(debug_assertions)] dev_open: bool,
}

pub async fn run() {
    macroquad::file::set_pc_assets_folder("resources");
    let theme = Theme::load().await;
    let mut app = App {
        theme, screen: Screen::Welcome, game: None, tab: Tab::Home, scroll: 0.0,
        toast: None, status_rx: None, reduce_motion: false, particles: true,
        sound: true, haptics: true, click_flash: 0.0, save_timer: 0.0,
        touch_y: None, drag_distance: 0.0,
        #[cfg(debug_assertions)] dev_open: false,
    };
    let click_sound = load_sound_from_bytes(&click_wav()).await.ok();

    loop {
        let dt = get_frame_time().clamp(0.0, 0.05);
        let scale = ui_scale();
        let w = screen_width() / scale;
        let h = screen_height() / scale;
        VIEW_BOTTOM.store(h.to_bits(), Ordering::Relaxed);
        clear_background(app.theme.background);
        app.draw_background(w, h, scale);
        app.update_feedback(dt);

        match app.screen.clone() {
            Screen::Welcome => app.draw_welcome(w, h, scale),
            Screen::Checking => app.draw_checking(w, h, scale).await,
            Screen::Error(message) => app.draw_error(w, h, scale, message),
            Screen::Main => {
                if app.game.is_none() { app.screen = Screen::Welcome; }
                else {
                    app.update_game(dt);
                    app.draw_main(w, h, scale, click_sound.as_ref());
                }
            }
        }
        next_frame().await;
    }
}

impl App {
    fn draw_background(&self, w: f32, h: f32, s: f32) {
        if let Some(texture) = &self.theme.background_texture {
            draw_texture_ex(texture, 0.0, 0.0, WHITE, DrawTextureParams {
                dest_size: Some(vec2(screen_width(), screen_height())), ..Default::default()
            });
        }
        if self.particles && !self.reduce_motion {
            let time = get_time() as f32;
            draw_circle((w-22.0)*s, (150.0+6.0*time.sin())*s, 52.0*s,
                Color::new(self.theme.accent_alt.r,self.theme.accent_alt.g,self.theme.accent_alt.b,0.06));
            for i in 0..12 {
                let phase = time*0.2 + i as f32*0.71;
                let x = (18.0 + (i as f32*37.0)%w)*s;
                let y = (130.0 + (phase.sin()+1.0)*h*0.34)*s;
                draw_circle(x,y,(1.0+(i%3) as f32*0.4)*s,
                    Color::new(self.theme.accent.r,self.theme.accent.g,self.theme.accent.b,0.14));
            }
        }
    }

    fn update_feedback(&mut self, dt: f32) {
        self.click_flash = (self.click_flash-dt).max(0.0);
        if let Some(t) = &mut self.toast {
            t.remaining -= dt;
            if t.remaining <= 0.0 { self.toast = None; }
        }
    }

    fn draw_welcome(&mut self, w: f32, h: f32, s: f32) {
        text(&self.theme,"TECHY CLICKER",w*0.5-112.0, h*0.22, 28, self.theme.text,s);
        text(&self.theme,"BUILD YOUR LITTLE TECH EMPIRE",w*0.5-125.0,h*0.22+28.0,10,self.theme.muted,s);
        let y = h*0.42;
        card(&self.theme,20.0,y,w-40.0,196.0,s);
        text(&self.theme,"YOUR NEXT RUN",38.0,y+42.0,15,self.theme.accent,s);
        text(&self.theme,"Tap. Upgrade. Automate.",38.0,y+82.0,17,self.theme.text,s);
        text(&self.theme,"A tiny tech empire starts here.",38.0,y+108.0,11,self.theme.muted,s);
        let r=Rect::new(34.0,y+132.0,w-68.0,48.0);
        button(&self.theme,r,"TAP TO BEGIN",true,s);
        if tapped(r,s) { self.begin_resource_check(); }
    }

    fn begin_resource_check(&mut self) {
        let (tx,rx)=mpsc::channel();
        self.status_rx=Some(rx);
        self.screen=Screen::Checking;
        thread::spawn(move || { let result=updater::ensure_resources().map(|_|()).map_err(|e|e.to_string()); let _=tx.send(result); });
    }

    async fn draw_checking(&mut self,w:f32,h:f32,s:f32) {
        text(&self.theme,"TECHY CLICKER",w*0.5-112.0,h*0.25,28,self.theme.text,s);
        let r=Rect::new(20.0,h*0.42,w-40.0,132.0);
        card(&self.theme,r.x,r.y,r.w,r.h,s);
        text(&self.theme,"RESOURCE CHECK",r.x+18.0,r.y+42.0,16,self.theme.accent,s);
        text(&self.theme,"Checking your game files...",r.x+18.0,r.y+76.0,11,self.theme.muted,s);
        let pending = self.status_rx.as_ref().and_then(|rx| rx.try_recv().ok());
        if let Some(result) = pending {
                match result {
                    Ok(()) => {
                        self.theme = Theme::load().await;
                        let source=match updater::load_resource_bytes("game.lua") {
                            Some(bytes)=>Ok(bytes), None=>macroquad::file::load_file("game.lua").await
                        };
                        match source {
                            Ok(bytes)=>match Game::load_source(std::str::from_utf8(&bytes).unwrap_or("")) {
                                Ok(mut game)=>{
                                    if let Some(save)=load_save() {
                                        let offline=unix_now().saturating_sub(save.last_saved_unix).min(8*60*60);
                                        if game.restore(&save).is_ok(){game.tick(offline as f32);}
                                    }
                                    self.game=Some(game); self.screen=Screen::Main;
                                    self.toast("Welcome back. Your empire is ready.",2.8);
                                }
                                Err(e)=>self.screen=Screen::Error(format!("Game rules could not load: {e}")),
                            },
                            Err(e)=>self.screen=Screen::Error(format!("Game files could not load: {e}")),
                        }
                    }
                    Err(e)=>self.screen=Screen::Error(e),
                }
        }
    }

    fn draw_error(&mut self,w:f32,h:f32,s:f32,message:String) {
        text(&self.theme,"STARTUP ERROR",22.0,h*0.34,22,RED,s);
        card(&self.theme,20.0,h*0.40,w-40.0,170.0,s);
        wrapped(&self.theme,&message,36.0,h*0.40+38.0,w-72.0,12,s);
        let r=Rect::new(30.0,h*0.40+112.0,w-60.0,42.0);
        button(&self.theme,r,"RETRY",true,s);
        if tapped(r,s){self.screen=Screen::Welcome;}
    }

    fn update_game(&mut self,dt:f32) {
        if let Some(g)=self.game.as_mut(){g.tick(dt);}
        self.save_timer+=dt;
        if self.save_timer>=10.0 { if let Some(g)=self.game.as_ref(){save_game(g);} self.save_timer=0.0; }
    }

    fn draw_main(&mut self,w:f32,h:f32,s:f32,sound:Option<&macroquad::audio::Sound>) {
        let nav_y=h-NAV_H;
        VIEW_BOTTOM.store(nav_y.to_bits(), Ordering::Relaxed);
        let header_h=92.0;
        text(&self.theme,"TECHY CLICKER",18.0,31.0,21,self.theme.text,s);
        text(&self.theme,self.tab.title(),20.0,57.0,10,self.theme.accent,s);
        let (points,per_click,per_second,upgrade_cost,counts,prestige,prestige_cost,cores,perm_click,perm_income,lifetime,taps,streak)=self.game.as_ref().unwrap().snapshot();
        let core_label=format!("CORE {cores}");
        let core_width=measure_text(&core_label,self.theme.font.as_ref(),(10.0*s) as u16,1.0).width/s;
        text(&self.theme,&core_label,w-core_width-18.0,31.0,10,self.theme.accent_alt,s);

        let content_w=(w-32.0).min(520.0);
        let left=(w-content_w)*0.5;
        let right=left+content_w;
        let top=header_h+4.0;
        let scroll=self.scroll;
        match self.tab {
            Tab::Home => self.draw_home(left,right,content_w,top-scroll,nav_y,points,per_click,per_second,upgrade_cost,prestige,prestige_cost,streak,s,sound),
            Tab::Shop => self.draw_shop(left,right,content_w,top-scroll,nav_y,points,cores,perm_click,perm_income,counts,s),
            Tab::Stats => self.draw_stats(left,content_w,top-scroll,nav_y,points,per_second,counts,prestige,cores,lifetime,taps,per_click,streak,s),
            Tab::Achievements => self.draw_achievements(left,content_w,top-scroll,nav_y,counts,prestige,cores,lifetime,taps,s),
            Tab::Settings => self.draw_settings(left,right,content_w,top-scroll,nav_y,s),
        }
        VIEW_BOTTOM.store(h.to_bits(), Ordering::Relaxed);
        self.draw_navigation(w,nav_y,s);
        self.handle_scroll(nav_y,s);
        #[cfg(debug_assertions)] self.draw_dev_menu(w,s);
        self.draw_toast(w,nav_y,s);
        let _=(h,upgrade_cost,per_click);
        if is_key_pressed(KeyCode::Escape){save_game(self.game.as_ref().unwrap());}
        let _=sound;
    }

    fn draw_home(&mut self,l:f32,r:f32,cw:f32,mut y:f32,nav:f32,points:u64,per_click:u64,per_second:f64,upgrade_cost:u64,prestige:u64,prestige_cost:u64,streak:u64,s:f32,sound:Option<&macroquad::audio::Sound>) {
        let g=self.game.as_ref().unwrap();
        let snap=g.export_save();
        self.panel(l,y,cw,126.0,nav,s);
        text(&self.theme,"AVAILABLE TECH POINTS",l+15.0,y+25.0,10,self.theme.muted,s);
        text(&self.theme,&format_number(points),l+15.0,y+68.0,34,self.theme.text,s);
        text(&self.theme,&format!("+{} / TAP",format_number(per_click)),l+15.0,y+101.0,11,self.theme.accent,s);
        text(&self.theme,&format!("{} / SEC",format_number(per_second.floor().max(0.0) as u64)),r-105.0,y+101.0,10,self.theme.success,s);
        y+=138.0;
        self.panel(l,y,cw,68.0,nav,s);
        text(&self.theme,"DAILY DROP",l+14.0,y+25.0,12,self.theme.accent_alt,s);
        text(&self.theme,&format!("{streak} day streak · next reward {}",100*(streak+1)),l+14.0,y+48.0,9,self.theme.muted,s);
        let ready=g.daily_claim_ready(unix_now());
        let daily=Rect::new(r-100.0,y+13.0,86.0,42.0);
        button(&self.theme,daily,if ready{"CLAIM"}else{"CLAIMED"},ready,s);
        if visible(daily,nav) && tapped(daily,s) && ready {
            if let Ok(reward)=self.game.as_mut().unwrap().claim_daily(unix_now()) {
                self.toast(&format!("Daily drop +{} TP",format_number(reward)),2.4);
                if self.sound { if let Some(snd)=sound {play_sound_once(snd);} }
                if self.haptics {haptic_tick();}
                save_game(self.game.as_ref().unwrap());
            }
        }
        y+=80.0;
        let click=Rect::new(l,y,cw,70.0);
        button(&self.theme,click,"GENERATE TECH POINTS",true,s);
        if visible(click,nav) && tapped(click,s) {
            let _=self.game.as_mut().unwrap().click();
            self.click_flash=0.45;
            self.toast(&format!("+{} TECH POINTS",format_number(per_click)),0.8);
            if self.haptics { haptic_tick(); }
            save_game(self.game.as_ref().unwrap());
        }
        if self.click_flash>0.0 { text(&self.theme,&format!("+{}",format_number(per_click)),l+cw*0.5-24.0,y-8.0,15,self.theme.success,s); }
        y+=82.0;
        self.panel(l,y,cw,74.0,nav,s);
        text(&self.theme,"CLICK POWER",l+14.0,y+27.0,12,self.theme.text,s);
        text(&self.theme,&format!("Level {} · doubles tap power",snap.upgrade_level),l+14.0,y+50.0,9,self.theme.muted,s);
        let up=Rect::new(r-120.0,y+15.0,106.0,44.0);
        button(&self.theme,up,&format!("{} TP",format_number(upgrade_cost)),points>=upgrade_cost,s);
        if visible(up,nav)&&tapped(up,s) {
            if self.game.as_mut().unwrap().buy_upgrade().unwrap_or(false){self.toast("Click power upgraded!",1.8);save_game(self.game.as_ref().unwrap());}
        }
        y+=86.0;
        self.panel(l,y,cw,72.0,nav,s);
        text(&self.theme,"PRESTIGE",l+14.0,y+27.0,12,self.theme.accent_alt,s);
        text(&self.theme,&format!("{prestige} prestige · +25% multiplier each"),l+14.0,y+49.0,8,self.theme.muted,s);
        let pr=Rect::new(r-112.0,y+14.0,98.0,44.0);
        button(&self.theme,pr,"RESET",points>=prestige_cost,s);
        if visible(pr,nav)&&tapped(pr,s) {
            if self.game.as_mut().unwrap().prestige().unwrap_or(false){self.toast("Prestige complete. +1 Core!",2.2);save_game(self.game.as_ref().unwrap());}
        }
        self.set_scroll_limit(y+84.0,nav);
    }

    fn draw_shop(&mut self,l:f32,r:f32,cw:f32,mut y:f32,nav:f32,points:u64,cores:u64,perm_click:u64,perm_income:u64,counts:[u64;6],s:f32) {
        text(&self.theme,"CORE UPGRADES",l+2.0,y+14.0,12,self.theme.accent,s); y+=24.0;
        for (kind,label,desc,level,cost) in [("click","PERMANENT CLICK","+25% tap power",perm_click,1+perm_click*2),("income","PERMANENT INCOME","+20% production",perm_income,1+perm_income*2)] {
            self.panel(l,y,cw,78.0,nav,s);
            text(&self.theme,label,l+13.0,y+25.0,11,self.theme.text,s);
            text(&self.theme,&format!("{desc} · Lv. {level}"),l+13.0,y+49.0,9,self.theme.muted,s);
            let b=Rect::new(r-104.0,y+15.0,90.0,48.0);
            button(&self.theme,b,&format!("{cost} CORE"),cores>=cost,s);
            if visible(b,nav)&&tapped(b,s) {
                if self.game.as_mut().unwrap().buy_permanent_upgrade(kind).unwrap_or(false){self.toast("Permanent upgrade unlocked",1.8);save_game(self.game.as_ref().unwrap());}
            }
            y+=88.0;
        }
        text(&self.theme,"GENERATOR ARRAY",l+2.0,y+12.0,12,self.theme.accent,s); y+=23.0;
        let names=["AUTO TAPPER","MINI SERVER","CLOUD CLUSTER","DATA CENTER","QUANTUM CORE","AI FACTORY"];
        let desc=["A tiny worker that keeps tapping","Reliable stream of tech points","Scale production with cloud power","A building full of compute power","Unreasonably fast calculations","An autonomous production network"];
        let base=[25.0_f64,180.0,1200.0,8500.0,65000.0,520000.0];
        let growth=[1.18_f64,1.22,1.25,1.27,1.29,1.31];
        for i in 0..6 {
            let cost=(base[i]*growth[i].powf(counts[i] as f64)).floor().min(u64::MAX as f64) as u64;
            self.panel(l,y,cw,76.0,nav,s);
            text(&self.theme,names[i],l+13.0,y+21.0,11,self.theme.text,s);
            text(&self.theme,desc[i],l+13.0,y+39.0,8,self.theme.muted,s);
            text(&self.theme,&format!("{} owned",counts[i]),l+13.0,y+60.0,8,self.theme.accent,s);
            let b=Rect::new(r-105.0,y+15.0,91.0,44.0);
            button(&self.theme,b,&format!("{} TP",format_number(cost)),points>=cost,s);
            if visible(b,nav)&&tapped(b,s) {
                if self.game.as_mut().unwrap().buy_generator(i+1).unwrap_or(false){self.toast(&format!("{} purchased",names[i]),1.7);save_game(self.game.as_ref().unwrap());}
                else{self.toast("Not enough Tech Points",1.4);}
            }
            y+=85.0;
        }
        self.set_scroll_limit(y+8.0,nav);
    }

    fn draw_stats(&mut self,l:f32,cw:f32,mut y:f32,nav:f32,points:u64,rate:f64,counts:[u64;6],prestige:u64,cores:u64,lifetime:u64,taps:u64,click:u64,streak:u64,s:f32) {
        let r=l+cw;
        let items=[("CURRENT TECH POINTS",format_number(points)),("LIFETIME TECH POINTS",format_number(lifetime)),("TOTAL TAPS",format_number(taps)),("PASSIVE PRODUCTION",format!("{} / sec",format_number(rate.floor().max(0.0) as u64))),("GENERATORS OWNED",counts.iter().sum::<u64>().to_string()),("PRESTIGE LEVEL",prestige.to_string()),("PRESTIGE CORES",cores.to_string()),("TAP POWER",format_number(click)),("DAILY STREAK",format!("{streak} days"))];
        for (label,value) in items {
            self.panel(l,y,cw,60.0,nav,s);
            text(&self.theme,label,l+13.0,y+23.0,9,self.theme.muted,s);
            let width=measure_text(&value,self.theme.font.as_ref(),(15.0*s) as u16,1.0).width/s;
            text(&self.theme,&value,r-width-13.0,y+43.0,15,self.theme.text,s);
            y+=69.0;
        }
        self.set_scroll_limit(y,nav);
    }

    fn draw_achievements(&mut self,l:f32,cw:f32,mut y:f32,nav:f32,counts:[u64;6],prestige:u64,cores:u64,lifetime:u64,taps:u64,s:f32) {
        let total=counts.iter().sum::<u64>();
        let milestones=[
            ("FIRST BOOT","Earn 100 lifetime TP",lifetime>=100),("CLICK HAPPY","Tap 100 times",taps>=100),
            ("AUTOMATION","Own 10 generators",total>=10),("DATA HOARDER","Earn 10,000 lifetime TP",lifetime>=10_000),
            ("CLOUD NINE","Own a Cloud Cluster",counts[2]>=1),("BIG COMPUTE","Own a Data Center",counts[3]>=1),
            ("QUANTUM LEAP","Own a Quantum Core",counts[4]>=1),("AI OVERLORD","Own an AI Factory",counts[5]>=1),
            ("REBORN","Prestige once",prestige>=1),("CORE COLLECTOR","Earn 5 Prestige Cores",cores>=5),
            ("TAP LEGEND","Tap 1,000 times",taps>=1000),("TECH TYCOON","Earn 1M lifetime TP",lifetime>=1_000_000)];
        let unlocked=milestones.iter().filter(|m|m.2).count();
        self.panel(l,y,cw,62.0,nav,s);
        text(&self.theme,&format!("{unlocked} / {} UNLOCKED",milestones.len()),l+14.0,y+25.0,13,self.theme.accent,s);
        text(&self.theme,"Milestones unlock automatically",l+14.0,y+46.0,9,self.theme.muted,s);
        y+=72.0;
        for (name,desc,done) in milestones {
            self.panel(l,y,cw,52.0,nav,s);
            draw_circle((l+17.0)*s,(y+26.0)*s,5.0*s,if done{self.theme.success}else{self.theme.panel_edge});
            text(&self.theme,name,l+30.0,y+21.0,9,if done{self.theme.success}else{self.theme.text},s);
            text(&self.theme,desc,l+30.0,y+39.0,8,self.theme.muted,s);
            y+=59.0;
        }
        self.set_scroll_limit(y,nav);
    }

    fn draw_settings(&mut self,l:f32,r:f32,cw:f32,mut y:f32,nav:f32,s:f32) {
        let settings=[
            ("REDUCE MOTION","Disable pulsing and moving effects",self.reduce_motion),
            ("BACKGROUND PARTICLES","Toggle ambient visual effects",self.particles),
            ("SOUND EFFECTS","Tap and purchase feedback",self.sound),
            ("HAPTIC FEEDBACK","Short vibration on interactions",self.haptics)];
        for (index,(label,desc,value)) in settings.into_iter().enumerate() {
            self.panel(l,y,cw,70.0,nav,s);
            text(&self.theme,label,l+13.0,y+24.0,10,self.theme.text,s);
            text(&self.theme,desc,l+13.0,y+46.0,8,self.theme.muted,s);
            let b=Rect::new(r-88.0,y+13.0,74.0,44.0);
            button(&self.theme,b,if value{"ON"}else{"OFF"},true,s);
            if visible(b,nav)&&tapped(b,s) {
                match index {0=>self.reduce_motion=!self.reduce_motion,1=>self.particles=!self.particles,2=>self.sound=!self.sound,_=>self.haptics=!self.haptics}
            }
            y+=80.0;
        }
        self.panel(l,y,cw,70.0,nav,s);
        text(&self.theme,"SAVE DATA",l+13.0,y+24.0,10,self.theme.text,s);
        text(&self.theme,"Stored locally on this device",l+13.0,y+46.0,8,self.theme.muted,s);
        let save=Rect::new(l,y,cw,70.0);
        if visible(save,nav)&&tapped(save,s){save_game(self.game.as_ref().unwrap());self.toast("Progress saved on this device",1.8);}
        y+=80.0;
        self.panel(l,y,cw,70.0,nav,s);
        text(&self.theme,"RESOURCE UPDATES",l+13.0,y+24.0,10,self.theme.text,s);
        text(&self.theme,"Checked when the game starts",l+13.0,y+46.0,8,self.theme.muted,s);
        self.set_scroll_limit(y+80.0,nav);
    }

    fn panel(&self,x:f32,y:f32,w:f32,h:f32,nav:f32,s:f32) {
        if y<88.0 || y+h>nav { return; }
        card(&self.theme,x,y,w,h,s);
    }
    fn set_scroll_limit(&mut self,content_bottom:f32,nav:f32) {
        self.scroll=self.scroll.clamp(0.0,(content_bottom-(nav-10.0)).max(0.0));
    }

    fn draw_navigation(&mut self,w:f32,y:f32,s:f32) {
        draw_rectangle(0.0,y*s,screen_width(),NAV_H*s,Color::new(0.025,0.045,0.075,0.98));
        draw_line(0.0,y*s,screen_width(),y*s,1.0*s,self.theme.panel_edge);
        let nw=w/5.0;
        for (i,tab) in Tab::ALL.iter().enumerate() {
            let x=i as f32*nw;
            let selected=self.tab==*tab;
            if selected {draw_rectangle((x+5.0)*s,(y+6.0)*s,(nw-10.0)*s,3.0*s,self.theme.accent);}
            let icon=["⌂","▣","▥","★","⚙"][i];
            text(&self.theme,icon,x+nw*0.5-7.0,y+29.0,16,if selected{self.theme.accent}else{self.theme.muted},s);
            let label=tab.label();
            let tw=measure_text(label,self.theme.font.as_ref(),(8.0*s) as u16,1.0).width/s;
            text(&self.theme,label,x+(nw-tw)*0.5,y+49.0,8,if selected{self.theme.accent}else{self.theme.muted},s);
            let rect=Rect::new(x,y,nw,NAV_H);
            if tapped(rect,s) {self.tab=*tab;self.scroll=0.0;}
        }
    }

    fn handle_scroll(&mut self,nav:f32,s:f32) {
        let wheel=mouse_wheel().1;
        if wheel.abs()>0.01 {self.scroll=(self.scroll-wheel*36.0).max(0.0);}
        for touch in touches() {
            match touch.phase {
                TouchPhase::Started=>{self.touch_y=Some(touch.position.y/s);self.drag_distance=0.0;TOUCH_DRAGGED.store(false,Ordering::Relaxed);}
                TouchPhase::Stationary=>{},
                TouchPhase::Moved=>{
                    if let Some(last)=self.touch_y {
                        let current=touch.position.y/s;
                        let delta=last-current;
                        self.drag_distance+=delta.abs();
                        if self.drag_distance>5.0 {TOUCH_DRAGGED.store(true,Ordering::Relaxed);}
                        if self.drag_distance>5.0 && current < nav && last < nav {
                            self.scroll=(self.scroll+delta).max(0.0);
                        }
                        self.touch_y=Some(current);
                    }
                }
                TouchPhase::Ended|TouchPhase::Cancelled=>{self.touch_y=None;}
            }
        }
    }

    #[cfg(debug_assertions)]
    fn draw_dev_menu(&mut self,w:f32,s:f32) {
        let bubble=Rect::new(w-58.0,88.0,42.0,42.0);
        draw_circle((bubble.x+21.0)*s,(bubble.y+21.0)*s,21.0*s,Color::new(0.10,0.68,0.91,0.96));
        text(&self.theme,"DEV",bubble.x+9.0,bubble.y+27.0,10,WHITE,s);
        if tapped(bubble,s){self.dev_open=!self.dev_open;}
        if self.dev_open {
            let x=w-218.0;
            card(&self.theme,x,138.0,198.0,128.0,s);
            text(&self.theme,"DEVELOPER TOOLS",x+10.0,160.0,10,self.theme.accent,s);
            let add=Rect::new(x+9.0,174.0,180.0,36.0);
            let reset=Rect::new(x+9.0,218.0,180.0,36.0);
            button(&self.theme,add,"+1,000 TP",true,s);button(&self.theme,reset,"RESET POINTS",true,s);
            if tapped(add,s){self.game.as_mut().unwrap().debug_add_points(1000);save_game(self.game.as_ref().unwrap());self.toast("Added 1,000 TP",1.4);}
            if tapped(reset,s){self.game.as_mut().unwrap().debug_reset_points();save_game(self.game.as_ref().unwrap());self.toast("Points reset",1.4);}
        }
    }

    fn draw_toast(&self,w:f32,nav:f32,s:f32) {
        if let Some(t)=&self.toast {
            let width=(w-36.0).min(360.0);
            let x=(w-width)*0.5;
            draw_rectangle(x*s,(nav-52.0)*s,width*s,38.0*s,Color::new(self.theme.panel.r,self.theme.panel.g,self.theme.panel.b,0.96));
            draw_rectangle_lines(x*s,(nav-52.0)*s,width*s,38.0*s,1.0*s,self.theme.accent);
            text(&self.theme,&t.text,x+11.0,nav-28.0,9,self.theme.text,s);
        }
    }
    fn toast(&mut self,message:&str,seconds:f32){self.toast=Some(Toast{text:message.to_owned(),remaining:seconds});}
}

fn ui_scale()->f32 {
    let w=screen_width().max(1.0);
    let h=screen_height().max(1.0);
    (w/DESIGN_W).min(h/650.0).max(0.65)
}
fn text(t:&Theme,value:&str,x:f32,y:f32,size:u16,color:Color,s:f32) {
    let bottom=f32::from_bits(VIEW_BOTTOM.load(Ordering::Relaxed));
    if bottom>0.0 && y>bottom-6.0 { return; }
    t.text(value,x*s,y*s,((size as f32*s).round().max(1.0)) as u16,color);
}
fn card(t:&Theme,x:f32,y:f32,w:f32,h:f32,s:f32) {
    let bottom=f32::from_bits(VIEW_BOTTOM.load(Ordering::Relaxed));
    if bottom>0.0 && y+h>bottom { return; }
    draw_rectangle(x*s,y*s,w*s,h*s,t.panel);
    draw_rectangle_lines(x*s,y*s,w*s,h*s,1.0*s,t.panel_edge);
    draw_rectangle(x*s,y*s,3.0*s,h*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.48));
}
fn button(t:&Theme,r:Rect,label:&str,enabled:bool,s:f32) {
    let bottom=f32::from_bits(VIEW_BOTTOM.load(Ordering::Relaxed));
    if bottom>0.0 && r.y+r.h>bottom { return; }
    let base=if enabled{t.button}else{Color::new(t.panel_edge.r,t.panel_edge.g,t.panel_edge.b,0.65)};
    draw_rectangle(r.x*s,r.y*s,r.w*s,r.h*s,base);
    draw_rectangle_lines(r.x*s,r.y*s,r.w*s,r.h*s,1.0*s,if enabled{t.button_edge}else{t.panel_edge});
    let fs=(11.0*s).round().max(1.0) as u16;
    let tw=measure_text(label,t.font.as_ref(),fs,1.0).width/s;
    text(t,label,r.x+(r.w-tw)*0.5,r.y+r.h*0.62,11,if enabled{t.text}else{t.muted},s);
}
fn tapped(r:Rect,s:f32)->bool {
    if TOUCH_DRAGGED.load(Ordering::Relaxed) { return false; }
    if is_mouse_button_released(MouseButton::Left) {
        let (x,y)=mouse_position();
        if r.contains(vec2(x/s,y/s)){return true;}
    }
    touches().iter().any(|t|t.phase==TouchPhase::Ended && r.contains(t.position/s))
}
fn visible(r:Rect,nav:f32)->bool {r.y>=88.0 && r.y+r.h<=nav-4.0}
fn wrapped(t:&Theme,value:&str,x:f32,y:f32,max:f32,size:u16,s:f32) {
    let mut line=String::new();let mut yy=y;
    for word in value.split_whitespace() {
        let candidate=if line.is_empty(){word.to_owned()}else{format!("{line} {word}")};
        if measure_text(&candidate,t.font.as_ref(),(size as f32*s) as u16,1.0).width>max*s&&!line.is_empty() {
            text(t,&line,x,yy,size,t.muted,s);line.clear();yy+=size as f32+7.0;
        }
        if !line.is_empty(){line.push(' ');}line.push_str(word);
    }
    if !line.is_empty(){text(t,&line,x,yy,size,t.muted,s);}
}
fn format_number(v:u64)->String {
    if v>=1_000_000_000_000{format!("{:.2}T",v as f64/1e12)}
    else if v>=1_000_000_000{format!("{:.2}B",v as f64/1e9)}
    else if v>=1_000_000{format!("{:.2}M",v as f64/1e6)}
    else if v>=1_000{format!("{:.2}K",v as f64/1e3)}else{v.to_string()}
}
fn save_game(g:&Game) {
    let mut save=g.export_save();save.last_saved_unix=unix_now();
    if let Ok(encoded)=serde_json::to_string(&save) {
        if let Ok(mut storage)=quad_storage::STORAGE.lock(){storage.set("save",&encoded);}
    }
}
fn load_save()->Option<SaveData> {
    let storage=quad_storage::STORAGE.lock().ok()?;let encoded=storage.get("save")?;
    serde_json::from_str(&encoded).ok()
}
fn unix_now()->u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d|d.as_secs()).unwrap_or(0)
}
fn click_wav()->Vec<u8> {
    let rate=22050_u32;let samples=(rate as f32*0.075) as usize;
    let mut data=Vec::with_capacity(44+samples*2);
    data.extend_from_slice(b"RIFF");data.extend_from_slice(&(36+samples as u32*2).to_le_bytes());
    data.extend_from_slice(b"WAVEfmt ");data.extend_from_slice(&16_u32.to_le_bytes());
    data.extend_from_slice(&1_u16.to_le_bytes());data.extend_from_slice(&1_u16.to_le_bytes());
    data.extend_from_slice(&rate.to_le_bytes());data.extend_from_slice(&(rate*2).to_le_bytes());
    data.extend_from_slice(&2_u16.to_le_bytes());data.extend_from_slice(&16_u16.to_le_bytes());
    data.extend_from_slice(b"data");data.extend_from_slice(&(samples as u32*2).to_le_bytes());
    for i in 0..samples {
        let t=i as f32/rate as f32;let env=1.0-i as f32/samples as f32;
        let sample=((t*880.0*std::f32::consts::TAU).sin()*env*0.18*i16::MAX as f32) as i16;
        data.extend_from_slice(&sample.to_le_bytes());
    }
    data
}
#[cfg(target_os="android")]
fn haptic_tick() {
    use jni::{objects::{JObject,JValue},JavaVM};
    let context=ndk_context::android_context();
    let vm=unsafe{JavaVM::from_raw(context.vm() as *mut jni::sys::JavaVM)};
    if let Ok(vm)=vm {if let Ok(mut env)=vm.attach_current_thread() {
        let activity=unsafe{JObject::from_raw(context.context() as jni::sys::jobject)};
        if let Ok(name)=env.new_string("vibrator") {
            if let Ok(service)=env.call_method(&activity,"getSystemService","(Ljava/lang/String;)Landroid/os/Vibrator;",&[JValue::Object(&name)]).and_then(|v|v.l()) {
                if !service.is_null(){let _=env.call_method(&service,"vibrate","(J)V",&[JValue::Long(18)]);}
            }
        }
    }}
}
#[cfg(not(target_os="android"))]
fn haptic_tick() {}
