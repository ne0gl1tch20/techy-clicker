mod game;
mod theme;
mod updater;

use game::{Game,SaveData};
use macroquad::prelude::*;
use macroquad::audio::{load_sound_from_bytes, play_sound_once};
use std::{sync::{atomic::{AtomicBool,Ordering},mpsc::{self,Receiver}},thread};
static IGNORE_RELEASE:AtomicBool=AtomicBool::new(false);
use theme::Theme;

#[derive(Clone,Copy,PartialEq,Eq)]
enum Screen{Welcome,Checking,Main,Error}
#[derive(Clone,Copy,PartialEq,Eq)]
enum Tab{Home,Shop,Stats,Achievements,Settings}
impl Tab{
    fn label(self)->&'static str{match self{Self::Home=>"HOME",Self::Shop=>"SHOP",Self::Stats=>"STATS",Self::Achievements=>"AWARDS",Self::Settings=>"SETTINGS"}}
    fn all()->[Tab;5]{[Self::Home,Self::Shop,Self::Stats,Self::Achievements,Self::Settings]}
}
struct Toast{message:String,life:f32}
fn window_conf()->Conf{Conf{window_title:"Techy Clicker".to_owned(),window_width:480,window_height:800,high_dpi:true,..Default::default()}}

#[macroquad::main(window_conf)]
async fn main(){
    macroquad::file::set_pc_assets_folder("resources");
    let mut theme=Theme::load().await;
    let mut screen=Screen::Welcome;
    let mut receiver:Option<Receiver<Result<bool,String>>>=None;
    let mut status="Tap to begin".to_owned();
    let mut game:Option<Game>=None;
    let mut tab=Tab::Home;
    let mut scroll=0.0_f32;
    let mut toast:Option<Toast>=None;
    let mut click_flash=0.0_f32;
    let mut save_timer=0.0_f32;
    let mut sound_enabled=true;
    let mut haptic_enabled=true;
    let mut pointer_y=0.0_f32;
    let mut dragging=false;
    let mut drag_distance=0.0_f32;
    let mut transition_alpha=0.0_f32;
    let click_sound=load_sound_from_bytes(&click_wav()).await.ok();
    let mut reduce_motion=false;
    let mut particles=true;
    #[cfg(debug_assertions)] let mut dev_menu=false;

    loop{
        let dt=get_frame_time().min(0.05);
        let w=ui_width();let h=ui_height();let nav_y=h-76.0;
        clear_background(theme.background);
        if let Some(texture)=&theme.background_texture{draw_texture_ex(texture,0.0,0.0,WHITE,DrawTextureParams{dest_size:Some(vec2(screen_width(),screen_height())),..Default::default()});}
        if particles{draw_decoration(&theme,reduce_motion);}
        if let Some(t)=&mut toast{t.life=(t.life-dt).max(0.0);if t.life<=0.0{toast=None;}}
        click_flash=(click_flash-dt).max(0.0);
        transition_alpha=(transition_alpha-dt*3.2).max(0.0);

        match screen{
            Screen::Welcome=>{
                draw_text(&theme,"TECHY CLICKER",w*0.5-122.0,104.0,32,theme.text);
                draw_text(&theme,"BUILD YOUR LITTLE TECH EMPIRE",w*0.5-142.0,135.0,14,theme.muted);
                card(&theme,w*0.5-155.0,285.0,310.0,220.0);
                draw_text(&theme,"YOUR NEXT RUN",w*0.5-83.0,340.0,19,theme.accent);
                draw_text(&theme,"Tap. Upgrade. Automate.",w*0.5-108.0,378.0,16,theme.text);
                draw_text(&theme,"A tiny tech empire starts here.",w*0.5-126.0,408.0,12,theme.muted);
                button(&theme,w*0.5-116.0,438.0,232.0,58.0,"TAP TO BEGIN",true);
                if clicked(w*0.5-116.0,438.0,232.0,58.0){
                    let(tx,rx)=mpsc::channel();receiver=Some(rx);status="Checking for resource updates...".into();screen=Screen::Checking;
                    thread::spawn(move||{let result=updater::ensure_resources().map_err(|e|e.to_string());let _=tx.send(result);});
                }
            }
            Screen::Checking=>{
                draw_text(&theme,"TECHY CLICKER",w*0.5-122.0,104.0,32,theme.text);
                card(&theme,w*0.5-155.0,320.0,310.0,150.0);
                draw_text(&theme,"RESOURCE CHECK",w*0.5-95.0,370.0,21,theme.accent);
                draw_text(&theme,&status,w*0.5-128.0,410.0,13,theme.muted);
                if let Some(rx)=&receiver{if let Ok(result)=rx.try_recv(){match result{
                    Ok(_)=>{
                        theme=Theme::load().await;
                        let source=match updater::load_resource_bytes("game.lua"){Some(b)=>Ok(b),None=>macroquad::file::load_file("game.lua").await};
                        match source{
                            Ok(bytes)=>match Game::load_source(std::str::from_utf8(&bytes).unwrap_or("")){
                                Ok(mut loaded)=>{if let Some(save)=load_save(){let offline=unix_now().saturating_sub(save.last_saved_unix).min(8*60*60);if loaded.restore(&save).is_ok(){loaded.tick(offline as f32);}}
                                    game=Some(loaded);screen=Screen::Main;toast=Some(Toast{message:"Welcome back. Your empire is ready.".into(),life:2.8});}
                                Err(e)=>{status=format!("Lua error: {e}");screen=Screen::Error;}
                            },
                            Err(e)=>{status=format!("Could not load game rules: {e}");screen=Screen::Error;}
                        }
                    },
                    Err(e)=>{status=e;screen=Screen::Error;}
                }}}
            }
            Screen::Error=>{
                draw_text(&theme,"TECHY CLICKER",w*0.5-122.0,104.0,32,theme.text);
                card(&theme,25.0,300.0,w-50.0,220.0);
                draw_text(&theme,"COULD NOT START",48.0,350.0,21,RED);
                wrapped(&theme,&status,48.0,390.0,w-96.0,14);
                button(&theme,48.0,455.0,w-96.0,52.0,"RETRY",true);
                if clicked(48.0,455.0,w-96.0,52.0){screen=Screen::Welcome;status="Tap to begin".into();}
            }
            Screen::Main=>{
                let Some(active)=game.as_mut() else{screen=Screen::Welcome;continue};
                active.tick(dt);
                save_timer+=dt;
                if save_timer>=10.0{save_game(active);save_timer=0.0;}
                let (points,per_click,per_second,upgrade_cost,counts,prestige,prestige_cost,cores,perm_click,perm_income,lifetime,taps,streak)=active.snapshot();
                let total_generators:u64=counts.iter().sum();
                let header_h=104.0;
                draw_text(&theme,"TECHY CLICKER",18.0,36.0,23,theme.text);
                draw_text(&theme,match tab{Tab::Home=>"YOUR EMPIRE",Tab::Shop=>"BUILD & UPGRADE",Tab::Stats=>"LIVE STATISTICS",Tab::Achievements=>"MILESTONES",Tab::Settings=>"PREFERENCES"},20.0,68.0,12,theme.accent);
                let prestige_label=format!("CORE  {}",cores);
                let pw=measure_text(&prestige_label,theme.font.as_ref(),(11.0*ui_scale()) as u16,1.0).width/ui_scale();
                draw_text(&theme,&prestige_label,w-pw-18.0,37.0,11,theme.accent_alt);
                let content_top=header_h+5.0;
                let mut content_bottom=nav_y-10.0;
                if is_mouse_button_pressed(MouseButton::Left){pointer_y=mouse_position().1;drag_distance=0.0;dragging=false;}
                if is_mouse_button_down(MouseButton::Left){let current_y=mouse_position().1;let delta=current_y-pointer_y;drag_distance+=delta.abs();if drag_distance>10.0{dragging=true;scroll=(scroll-delta/ui_scale()).max(0.0);}pointer_y=current_y;}
                if is_mouse_button_released(MouseButton::Left){if dragging{IGNORE_RELEASE.store(true,Ordering::Relaxed);}dragging=false;}
                let scroll_input=mouse_wheel().1;
                if scroll_input.abs()>0.01{scroll=(scroll-scroll_input*38.0).max(0.0);}
                let sy=scroll;
                let content_w=(w-32.0).min(520.0);let left=(w-content_w)*0.5;let right=left+content_w;
                let mut max_content=content_top;
                match tab{
                    Tab::Home=>{
                        let y=content_top+8.0-sy;
                        card(&theme,left,y,content_w,132.0);
                        draw_text(&theme,"AVAILABLE TECH POINTS",left+16.0,y+27.0,12,theme.muted);
                        draw_text(&theme,&format_number(points),left+16.0,y+72.0,38,theme.text);
                        draw_text(&theme,&format!("+{} / TAP",format_number(per_click)),left+16.0,y+105.0,12,theme.accent);
                        let rate=format!("{}/SEC",format_number(per_second.floor() as u64));
                        let rw=measure_text(&rate,theme.font.as_ref(),(11.0*ui_scale()) as u16,1.0).width/ui_scale();
                        draw_text(&theme,&rate,right-rw-15.0,y+105.0,11,theme.success);
                        let daily_y=y+144.0;
                        card(&theme,left,daily_y,content_w,76.0);
                        draw_text(&theme,"DAILY DROP",left+14.0,daily_y+25.0,13,theme.accent_alt);
                        draw_text(&theme,&format!("{} day streak  ·  next reward {}",streak,100*(streak+1)),left+14.0,daily_y+49.0,10,theme.muted);
                        let daily_ready=active.daily_claim_ready(unix_now());
                        let daily_label=if daily_ready{"CLAIM"}else{"CLAIMED"};
                        button(&theme,right-104.0,daily_y+16.0,90.0,44.0,daily_label,daily_ready);
                        let click_y=daily_y+91.0;
                        let pulse=if reduce_motion{1.0}else{1.0+0.025*(get_time() as f32*3.0).sin()};
                        draw_circle(w*0.5*ui_scale(),(click_y+37.0)*ui_scale(),43.0*ui_scale()*pulse,Color::new(theme.accent.r,theme.accent.g,theme.accent.b,0.08));
                        button(&theme,left,click_y,content_w,76.0,"GENERATE TECH POINTS",true);
                        if click_flash>0.0{let a=(click_flash/0.55).clamp(0.0,1.0);draw_text(&theme,&format!("+{}",format_number(per_click)),w*0.5-25.0,click_y-5.0-(1.0-a)*24.0,18,Color::new(theme.success.r,theme.success.g,theme.success.b,a));}
                        draw_text(&theme,"Tap to keep the servers humming",left+3.0,click_y+96.0,11,theme.muted);
                        let upgrade_y=click_y+111.0;
                        card(&theme,left,upgrade_y,content_w,78.0);
                        draw_text(&theme,"CLICK POWER",left+14.0,upgrade_y+28.0,14,theme.text);
                        draw_text(&theme, &format!("Level {}  ·  doubles tap power",active.export_save().upgrade_level),left+14.0,upgrade_y+52.0,10,theme.muted);
                        button(&theme,right-124.0,upgrade_y+17.0,110.0,44.0,&format!("{} TP",format_number(upgrade_cost)),points>=upgrade_cost);
                        let prest_y=upgrade_y+91.0;
                        card(&theme,left,prest_y,content_w,70.0);
                        draw_text(&theme,"PRESTIGE",left+14.0,prest_y+28.0,14,theme.accent_alt);
                        draw_text(&theme,&format!("{} prestige  ·  +25% multiplier each",prestige),left+14.0,prest_y+50.0,9,theme.muted);
                        button(&theme,right-116.0,prest_y+14.0,102.0,42.0,"RESET",points>=prestige_cost);
                        max_content=prest_y+80.0+sy;
                        if clicked(right-104.0,daily_y+16.0,90.0,44.0)&&daily_ready{
                            if let Ok(reward)=active.claim_daily(unix_now()){if reward>0{toast=Some(Toast{message:format!("Daily drop +{} TP",format_number(reward)),life:2.5});if sound_enabled{if let Some(s)=&click_sound{play_sound_once(s);}}if haptic_enabled{haptic_tick();}save_game(active);}}
                        }else if clicked(left,click_y,content_w,76.0){let _=active.click();click_flash=0.55;toast=Some(Toast{message:format!("+{} TECH POINTS",format_number(per_click)),life:0.8});if sound_enabled{if let Some(s)=&click_sound{play_sound_once(s);}}save_game(active);}
                        else if clicked(right-124.0,upgrade_y+17.0,110.0,44.0){if active.buy_upgrade().unwrap_or(false){toast=Some(Toast{message:"Click power upgraded!".into(),life:2.0});save_game(active);}else{toast=Some(Toast{message:"Not enough Tech Points".into(),life:1.6});}}
                        else if clicked(right-116.0,prest_y+14.0,102.0,42.0){if active.prestige().unwrap_or(false){toast=Some(Toast{message:"Prestige complete. +1 Core!".into(),life:2.5});save_game(active);}else{toast=Some(Toast{message:"Prestige needs more points".into(),life:1.6});}}
                    }
                    Tab::Shop=>{
                        let mut y=content_top+8.0-sy;
                        draw_text(&theme,"CORE UPGRADES",left+2.0,y+13.0,14,theme.accent);y+=28.0;
                        card(&theme,left,y,content_w,88.0);
                        draw_text(&theme,"PERMANENT CLICK",left+13.0,y+25.0,12,theme.text);
                        draw_text(&theme,&format!("+25% tap power  ·  Lv. {}",perm_click),left+13.0,y+49.0,9,theme.muted);
                        let c1=1+perm_click*2;
                        button(&theme,right-103.0,y+20.0,90.0,48.0,&format!("{c1} CORE"),cores>=c1);
                        y+=98.0;
                        card(&theme,left,y,content_w,88.0);
                        draw_text(&theme,"PERMANENT INCOME",left+13.0,y+25.0,12,theme.text);
                        draw_text(&theme,&format!("+20% production  ·  Lv. {}",perm_income),left+13.0,y+49.0,9,theme.muted);
                        let c2=1+perm_income*2;
                        button(&theme,right-103.0,y+20.0,90.0,48.0,&format!("{c2} CORE"),cores>=c2);
                        y+=112.0;
                        draw_text(&theme,"GENERATOR ARRAY",left+2.0,y+12.0,14,theme.accent);y+=25.0;
                        let names=["AUTO TAPPER","MINI SERVER","CLOUD CLUSTER","DATA CENTER","QUANTUM CORE","AI FACTORY"];
                        let desc=["A tiny worker that keeps tapping","Reliable stream of tech points","Scale production with cloud power","A building full of compute power","Unreasonably fast calculations","An autonomous production network"];
                        let base=[25.0_f64,180.0,1200.0,8500.0,65000.0,520000.0];
                        let growth=[1.18_f64,1.22,1.25,1.27,1.29,1.31];
                        let rates=[0.5_f64,4.0,22.0,125.0,720.0,4200.0];
                        for i in 0..6{
                            let cost=(base[i]*growth[i].powf(counts[i] as f64)).floor().min(u64::MAX as f64) as u64;
                            card(&theme,left,y,content_w,78.0);
                            draw_text(&theme,names[i],left+13.0,y+22.0,12,theme.text);
                            draw_text(&theme,desc[i],left+13.0,y+40.0,9,theme.muted);
                            draw_text(&theme,&format!("{} owned  ·  +{} / sec",counts[i],format_number((rates[i]*counts[i] as f64) as u64)),left+13.0,y+61.0,9,theme.accent);
                            button(&theme,right-105.0,y+17.0,92.0,44.0,&format!("{} TP",format_number(cost)),points>=cost);
                            y+=87.0;
                        }
                        max_content=y+sy+10.0;
                        if clicked(right-103.0,content_top+8.0-sy+48.0,90.0,48.0){if active.buy_permanent_upgrade("click").unwrap_or(false){toast=Some(Toast{message:"Permanent tap upgrade unlocked".into(),life:2.0});save_game(active);}else{toast=Some(Toast{message:"Not enough Cores".into(),life:1.5});}}
                        else if clicked(right-103.0,content_top+8.0-sy+146.0,90.0,48.0){if active.buy_permanent_upgrade("income").unwrap_or(false){toast=Some(Toast{message:"Permanent income upgrade unlocked".into(),life:2.0});save_game(active);}else{toast=Some(Toast{message:"Not enough Cores".into(),life:1.5});}}
                        else{
                            let gen_start=content_top+8.0-sy+28.0+98.0+112.0+25.0;
                            for i in 0..6{let gy=gen_start+i as f32*87.0;if clicked(right-105.0,gy+17.0,92.0,44.0){if active.buy_generator(i+1).unwrap_or(false){toast=Some(Toast{message:format!("{} purchased",names[i]),life:1.8});save_game(active);}else{toast=Some(Toast{message:"Not enough Tech Points".into(),life:1.5});}break;}}
                        }
                    }
                    Tab::Stats=>{
                        let y=content_top+8.0-sy;
                        let items=[("LIFETIME TECH POINTS",format_number(lifetime)),("TOTAL TAPS",format_number(taps)),("PASSIVE PRODUCTION",format!("{} / sec",format_number(per_second.floor() as u64))),("GENERATORS OWNED",total_generators.to_string()),("PRESTIGE LEVEL",prestige.to_string()),("PRESTIGE CORES",cores.to_string()),("TAP POWER",format_number(per_click)),("DAILY STREAK",format!("{} days",streak))];
                        for (i,(label,value)) in items.iter().enumerate(){let cy=y+i as f32*72.0;card(&theme,left,cy,content_w,62.0);draw_text(&theme,label,left+14.0,cy+24.0,10,theme.muted);let vw=measure_text(value,theme.font.as_ref(),(17.0*ui_scale()) as u16,1.0).width/ui_scale();draw_text(&theme,value,right-vw-14.0,cy+43.0,17,theme.text);}
                        max_content=y+items.len() as f32*72.0+sy;
                    }
                    Tab::Achievements=>{
                        let y=content_top+8.0-sy;
                        let total=counts.iter().sum::<u64>();
                        let milestones=[
                            ("FIRST BOOT","Earn your first 100 lifetime TP",lifetime>=100),
                            ("CLICK HAPPY","Tap 100 times",taps>=100),
                            ("AUTOMATION","Own 10 generators",total>=10),
                            ("DATA HOARDER","Earn 10,000 lifetime TP",lifetime>=10_000),
                            ("CLOUD NINE","Own a Cloud Cluster",counts[2]>=1),
                            ("BIG COMPUTE","Own a Data Center",counts[3]>=1),
                            ("QUANTUM LEAP","Own a Quantum Core",counts[4]>=1),
                            ("AI OVERLORD","Own an AI Factory",counts[5]>=1),
                            ("REBORN","Prestige once",prestige>=1),
                            ("CORE COLLECTOR","Earn 5 Prestige Cores",cores>=5),
                            ("TAP LEGEND","Tap 1,000 times",taps>=1000),
                            ("TECH TYCOON","Earn 1,000,000 lifetime TP",lifetime>=1_000_000)
                        ];
                        let unlocked=milestones.iter().filter(|m|m.2).count();
                        card(&theme,left,y,content_w,68.0);
                        draw_text(&theme,&format!("{unlocked} / {} UNLOCKED",milestones.len()),left+14.0,y+27.0,14,theme.accent);
                        draw_text(&theme,"Milestones unlock automatically as you play",left+14.0,y+49.0,9,theme.muted);
                        for (i,(name,desc,done)) in milestones.iter().enumerate(){let cy=y+80.0+i as f32*62.0;card(&theme,left,cy,content_w,54.0);draw_circle((left+18.0)*ui_scale(),(cy+27.0)*ui_scale(),5.0*ui_scale(),if *done{theme.success}else{theme.panel_edge});draw_text(&theme,name,left+31.0,cy+22.0,10,if *done{theme.success}else{theme.text});draw_text(&theme,desc,left+31.0,cy+41.0,8,theme.muted);}
                        max_content=y+80.0+milestones.len() as f32*62.0+sy;
                    }
                    Tab::Settings=>{
                        let y=content_top+8.0-sy;
                        card(&theme,left,y,content_w,76.0);
                        draw_text(&theme,"REDUCE MOTION",left+14.0,y+27.0,12,theme.text);
                        draw_text(&theme,"Disable pulsing and moving particles",left+14.0,y+49.0,9,theme.muted);
                        button(&theme,right-100.0,y+15.0,86.0,44.0,if reduce_motion{"ON"}else{"OFF"},true);
                        let y2=y+88.0;card(&theme,left,y2,content_w,76.0);
                        draw_text(&theme,"BACKGROUND PARTICLES",left+14.0,y2+27.0,11,theme.text);
                        draw_text(&theme,"Toggle ambient visual effects",left+14.0,y2+49.0,9,theme.muted);
                        button(&theme,right-100.0,y2+15.0,86.0,44.0,if particles{"ON"}else{"OFF"},true);
                        let y3=y2+88.0;card(&theme,left,y3,content_w,76.0);
                        draw_text(&theme,"SOUND EFFECTS",left+14.0,y3+27.0,12,theme.text);
                        draw_text(&theme,"Short feedback sound on taps and purchases",left+14.0,y3+49.0,8,theme.muted);
                        button(&theme,right-100.0,y3+15.0,86.0,44.0,if sound_enabled{"ON"}else{"OFF"},true);
                        let y4=y3+88.0;card(&theme,left,y4,content_w,76.0);
                        draw_text(&theme,"HAPTIC FEEDBACK",left+14.0,y4+27.0,12,theme.text);
                        draw_text(&theme,"Short vibration on taps and purchases",left+14.0,y4+49.0,8,theme.muted);
                        button(&theme,right-100.0,y4+15.0,86.0,44.0,if haptic_enabled{"ON"}else{"OFF"},true);
                        let y5=y4+88.0;card(&theme,left,y5,content_w,76.0);
                        draw_text(&theme,"SAVE DATA",left+14.0,y5+27.0,12,theme.text);
                        draw_text(&theme,"Stored locally. Autosaves every 10 seconds.",left+14.0,y5+49.0,8,theme.muted);
                        let y6=y5+88.0;card(&theme,left,y6,content_w,76.0);
                        draw_text(&theme,"RESOURCE UPDATES",left+14.0,y6+27.0,12,theme.text);
                        draw_text(&theme,"Checked when you start the game.",left+14.0,y6+49.0,9,theme.muted);
                        max_content=y6+90.0+sy;
                        if clicked(right-100.0,y+15.0,86.0,44.0){reduce_motion=!reduce_motion;}
                        else if clicked(right-100.0,y2+15.0,86.0,44.0){particles=!particles;}
                        else if clicked(right-100.0,y3+15.0,86.0,44.0){sound_enabled=!sound_enabled;}
                        else if clicked(right-100.0,y4+15.0,86.0,44.0){haptic_enabled=!haptic_enabled;}
                        else if clicked(left,y5,content_w,76.0){save_game(active);toast=Some(Toast{message:"Progress saved on this device".into(),life:2.0});}
                    }
                }
                // Fixed navigation stays reachable while each page scrolls underneath it.
                draw_rectangle(0.0,nav_y*ui_scale(),screen_width(),(h-nav_y)*ui_scale(),Color::new(0.025,0.045,0.075,0.98));
                draw_line(0.0,nav_y*ui_scale(),screen_width(),nav_y*ui_scale(),1.0*ui_scale(),theme.panel_edge);
                let nav_w=w/5.0;
                for (i,t) in Tab::all().iter().enumerate(){
                    let x=i as f32*nav_w;
                    let selected=*t==tab;
                    if selected{draw_rectangle((x+5.0)*ui_scale(),(nav_y+7.0)*ui_scale(),(nav_w-10.0)*ui_scale(),3.0*ui_scale(),theme.accent);}
                    let label=t.label();
                    let tw=measure_text(label,theme.font.as_ref(),(9.0*ui_scale()) as u16,1.0).width/ui_scale();
                    draw_text(&theme,label,x+(nav_w-tw)*0.5,nav_y+39.0,9,if selected{theme.accent}else{theme.muted});
                    let icon=match t{Tab::Home=>"⌂",Tab::Shop=>"$",Tab::Stats=>"▥",Tab::Achievements=>"★",Tab::Settings=>"⚙"};
                    let iw=measure_text(icon,theme.font.as_ref(),(18.0*ui_scale()) as u16,1.0).width/ui_scale();
                    draw_text(&theme,icon,x+(nav_w-iw)*0.5,nav_y+25.0,18,if selected{theme.accent}else{theme.muted});
                    if clicked(x,nav_y,nav_w,76.0){if tab!=*t{transition_alpha=0.28;}tab=*t;scroll=0.0;}
                }
                // Scroll stays within the active page's content range.
                let max_scroll=(max_content-(nav_y-12.0)).max(0.0);
                scroll=scroll.clamp(0.0,max_scroll+36.0);
                #[cfg(debug_assertions)]
                {
                    let bx=w-35.0;let by=86.0;
                    draw_circle(bx*ui_scale(),by*ui_scale(),22.0*ui_scale(),Color::new(0.10,0.68,0.91,0.96));
                    draw_text(&theme,"DEV",bx-13.0,by+5.0,11,WHITE);
                    if clicked(bx-24.0,by-24.0,48.0,48.0){dev_menu=!dev_menu;}
                    if dev_menu{
                        let px=w-220.0;card(&theme,px,118.0,202.0,150.0);
                        draw_text(&theme,"DEVELOPER TOOLS",px+12.0,142.0,12,theme.accent);
                        button(&theme,px+10.0,155.0,182.0,34.0,"+1,000 TP",true);
                        button(&theme,px+10.0,197.0,182.0,34.0,"RESET POINTS",true);
                        if clicked(px+10.0,155.0,182.0,34.0){active.debug_add_points(1000);save_game(active);toast=Some(Toast{message:"Added 1,000 TP".into(),life:1.5});}
                        else if clicked(px+10.0,197.0,182.0,34.0){active.debug_reset_points();save_game(active);toast=Some(Toast{message:"Points reset".into(),life:1.5});}
                    }
                }
                if let Some(t)=&toast{
                    let alpha=(t.life/0.35).clamp(0.0,1.0);
                    let tw=(w-44.0).min(390.0);let tx=(w-tw)*0.5;
                    draw_rectangle(tx*ui_scale(),(nav_y-54.0)*ui_scale(),tw*ui_scale(),40.0*ui_scale(),Color::new(theme.panel.r,theme.panel.g,theme.panel.b,0.94*alpha));
                    draw_rectangle_lines(tx*ui_scale(),(nav_y-54.0)*ui_scale(),tw*ui_scale(),40.0*ui_scale(),1.0*ui_scale(),Color::new(theme.accent.r,theme.accent.g,theme.accent.b,alpha));
                    draw_text(&theme,&t.message,tx+12.0,nav_y-29.0,10,Color::new(theme.text.r,theme.text.g,theme.text.b,alpha));
                }
                // Save periodically without blocking interaction.
                let mut save_tick=dt;
                if save_tick>0.0{save_tick=dt;}
                let _=save_tick;
            }
        }
        if transition_alpha>0.0{draw_rectangle(0.0,0.0,screen_width(),screen_height(),Color::new(0.02,0.035,0.06,transition_alpha));}
        IGNORE_RELEASE.store(false,Ordering::Relaxed);
        next_frame().await;
    }
}

#[cfg(target_os="android")]
fn haptic_tick(){
    use jni::{objects::{JObject,JValue},JavaVM};
    let context=ndk_context::android_context();
    let vm=unsafe{JavaVM::from_raw(context.vm() as *mut jni::sys::JavaVM)};
    if let Ok(vm)=vm{
        if let Ok(mut env)=vm.attach_current_thread(){
            let activity=unsafe{JObject::from_raw(context.context() as jni::sys::jobject)};
            if let Ok(name)=env.new_string("vibrator"){
                if let Ok(service)=env.call_method(&activity,"getSystemService","(Ljava/lang/String;)Landroid/os/Vibrator;",&[JValue::Object(&name)]).and_then(|v|v.l()){
                    if !service.is_null(){let _=env.call_method(&service,"vibrate","(J)V",&[JValue::Long(18)]);}
                }
            }
        }
    }
}
#[cfg(not(target_os="android"))]
fn haptic_tick(){}
fn click_wav()->Vec<u8>{
    let rate=22050_u32;
    let samples=(rate as f32*0.075) as usize;
    let mut data=Vec::with_capacity(44+samples*2);
    data.extend_from_slice(b"RIFF");
    data.extend_from_slice(&(36+samples as u32*2).to_le_bytes());
    data.extend_from_slice(b"WAVEfmt ");
    data.extend_from_slice(&16_u32.to_le_bytes());
    data.extend_from_slice(&1_u16.to_le_bytes());
    data.extend_from_slice(&1_u16.to_le_bytes());
    data.extend_from_slice(&rate.to_le_bytes());
    data.extend_from_slice(&(rate*2).to_le_bytes());
    data.extend_from_slice(&2_u16.to_le_bytes());
    data.extend_from_slice(&16_u16.to_le_bytes());
    data.extend_from_slice(b"data");
    data.extend_from_slice(&(samples as u32*2).to_le_bytes());
    for i in 0..samples{
        let t=i as f32/rate as f32;
        let envelope=1.0-i as f32/samples as f32;
        let sample=((t*880.0*std::f32::consts::TAU).sin()*envelope*0.18*i16::MAX as f32) as i16;
        data.extend_from_slice(&sample.to_le_bytes());
    }
    data
}
fn save_game(g:&Game){let mut save=g.export_save();save.last_saved_unix=unix_now();if let Ok(encoded)=serde_json::to_string(&save){if let Ok(mut storage)=quad_storage::STORAGE.lock(){storage.set("save",&encoded);}}}
fn load_save()->Option<SaveData>{let storage=quad_storage::STORAGE.lock().ok()?;let encoded=storage.get("save")?;serde_json::from_str(&encoded).ok()}
fn unix_now()->u64{std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d|d.as_secs()).unwrap_or(0)}
fn ui_scale()->f32{(screen_width()/390.0).min(screen_height()/844.0).max(0.5)}
fn ui_width()->f32{screen_width()/ui_scale()}
fn ui_height()->f32{screen_height()/ui_scale()}
fn draw_text(t:&Theme,value:&str,x:f32,y:f32,size:u16,color:Color){let s=ui_scale();t.text(value,x*s,y*s,((size as f32*s).round().max(1.0)) as u16,color);}
fn card(t:&Theme,x:f32,y:f32,w:f32,h:f32){let s=ui_scale();let pulse=0.5+0.5*(get_time() as f32*1.3).sin();draw_rectangle(x*s,y*s,w*s,h*s,t.panel);draw_rectangle_lines(x*s,y*s,w*s,h*s,1.0*s,t.panel_edge);draw_rectangle(x*s,y*s,3.0*s,h*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.48+0.12*pulse));}
fn button(t:&Theme,x:f32,y:f32,w:f32,h:f32,label:&str,enabled:bool){let s=ui_scale();let pulse=0.5+0.5*(get_time() as f32*2.2).sin();let base=if enabled{t.button}else{Color::new(t.panel_edge.r,t.panel_edge.g,t.panel_edge.b,0.65)};draw_rectangle(x*s,y*s,w*s,h*s,base);draw_rectangle_lines(x*s,y*s,w*s,h*s,(1.0+0.35*pulse)*s,if enabled{t.button_edge}else{t.panel_edge});if enabled&&!label.is_empty(){draw_rectangle(x*s,y*s,w*s,2.0*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.22+0.15*pulse));}let fs=(12.0*s).round().max(1.0) as u16;let tw=measure_text(label,t.font.as_ref(),fs,1.0).width;draw_text(t,label,x+(w*s-tw)*0.5/s,y+h*0.61,12,if enabled{t.text}else{t.muted});}
fn clicked(x:f32,y:f32,w:f32,h:f32)->bool{if !is_mouse_button_released(MouseButton::Left)||IGNORE_RELEASE.load(Ordering::Relaxed){return false;}let(mx,my)=mouse_position();let s=ui_scale();let(mx,my)=(mx/s,my/s);mx>=x&&mx<=x+w&&my>=y&&my<=y+h}
fn format_number(v:u64)->String{if v>=1_000_000_000_000{format!("{:.2}T",v as f64/1e12)}else if v>=1_000_000_000{format!("{:.2}B",v as f64/1e9)}else if v>=1_000_000{format!("{:.2}M",v as f64/1e6)}else if v>=1_000{format!("{:.2}K",v as f64/1e3)}else{v.to_string()}}
fn wrapped(t:&Theme,value:&str,x:f32,y:f32,max:f32,size:u16){let s=ui_scale();let fs=(size as f32*s).max(1.0) as u16;let mut line=String::new();let mut yy=y*s;for word in value.split_whitespace(){let candidate=if line.is_empty(){word.to_owned()}else{format!("{line} {word}")};if measure_text(&candidate,t.font.as_ref(),fs,1.0).width>max*s&&!line.is_empty(){t.text(&line,x*s,yy,fs,t.muted);line.clear();yy+=(size as f32+7.0)*s;}if !line.is_empty(){line.push(' ');}line.push_str(word);}if !line.is_empty(){t.text(&line,x*s,yy,fs,t.muted);}}
fn draw_decoration(t:&Theme,reduce:bool){let s=ui_scale();let w=ui_width();let h=ui_height();let time=if reduce{0.0}else{get_time() as f32};draw_circle((w-25.0)*s,(150.0+6.0*time.sin())*s,55.0*s,Color::new(t.accent_alt.r,t.accent_alt.g,t.accent_alt.b,0.06));draw_circle(18.0*s,(h-90.0+8.0*(time*0.6).cos())*s,72.0*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.04));if !reduce{for i in 0..14{let phase=time*0.22+i as f32*0.7;let x=(18.0+(i as f32*37.0)%w)*s;let y=(150.0+(phase.sin()+1.0)*270.0)*s;draw_circle(x,y,(1.0+(i%3) as f32*0.4)*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.15));}}}
