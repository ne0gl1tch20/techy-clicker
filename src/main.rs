mod game;
mod theme;
mod updater;

use game::{Game, SaveData};
use macroquad::prelude::*;
use std::sync::mpsc::{self, Receiver};
use std::thread;
use theme::Theme;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Screen { Welcome, Checking, Main, Error }

fn window_conf() -> Conf {
    Conf { window_title: "Techy Clicker".to_owned(), window_width: 480, window_height: 800, high_dpi: true, ..Default::default() }
}

#[macroquad::main(window_conf)]
async fn main() {
    macroquad::file::set_pc_assets_folder("resources");
    let mut theme = Theme::load().await;
    let mut screen = Screen::Welcome;
    let mut update_receiver: Option<Receiver<Result<bool, String>>> = None;
    let mut status = "Tap to begin".to_owned();
    let mut game: Option<Game> = None;
    let mut save_timer = 0.0_f32;
    #[cfg(debug_assertions)]
    let mut dev_menu_open = false;

    loop {
        clear_background(theme.background);
        if let Some(texture) = &theme.background_texture {
            draw_texture_ex(texture, 0.0, 0.0, WHITE, DrawTextureParams { dest_size: Some(vec2(screen_width(), screen_height())), ..Default::default() });
        }
        let cx = ui_width() * 0.5;
        draw_decoration(&theme);
        draw_text(&theme, "TECHY CLICKER", cx - 122.0, 88.0, 32, theme.text);
        draw_text(&theme, "BUILD YOUR LITTLE TECH EMPIRE", cx - 142.0, 119.0, 15, theme.muted);
        match screen {
            Screen::Welcome => {
                draw_panel(&theme, cx - 150.0, 290.0, 300.0, 205.0);
                draw_text(&theme, "A NEW RUN AWAITS", cx - 100.0, 340.0, 20, theme.accent);
                draw_text(&theme, "Tap in. Generate. Automate.", cx - 119.0, 376.0, 16, theme.text);
                draw_button(&theme, cx - 115.0, 405.0, 230.0, 62.0, "TAP TO BEGIN");
                if is_mouse_button_pressed(MouseButton::Left) && button_hit(cx - 115.0, 405.0, 230.0, 62.0) {
                    let (sender, receiver) = mpsc::channel();
                    update_receiver = Some(receiver);
                    status = "Checking for updates...".to_owned();
                    screen = Screen::Checking;
                    thread::spawn(move || { let result = updater::ensure_resources().map_err(|error| error.to_string()); let _ = sender.send(result); });
                }
            }
            Screen::Checking => {
                draw_panel(&theme, cx - 150.0, 315.0, 300.0, 150.0);
                draw_text(&theme, "RESOURCE CHECK", cx - 95.0, 365.0, 22, theme.accent);
                draw_text(&theme, &status, cx - 125.0, 405.0, 16, theme.muted);
                if let Some(receiver) = &update_receiver {
                    if let Ok(result) = receiver.try_recv() {
                        match result {
                            Ok(_) => {
                                theme = Theme::load().await;
                                let source_result = match updater::load_resource_bytes("game.lua") {
                                    Some(source) => Ok(source),
                                    None => macroquad::file::load_file("game.lua").await,
                                };
                                match source_result {
                                Ok(source) => match Game::load_source(std::str::from_utf8(&source).unwrap_or("")) {
                                    Ok(mut loaded) => {
                                        if let Some(save) = load_save() {
                                            let offline = unix_now().saturating_sub(save.last_saved_unix).min(8 * 60 * 60);
                                            if loaded.restore(&save).is_ok() { loaded.tick(offline as f32); }
                                        }
                                        game = Some(loaded);
                                        screen = Screen::Main;
                                    }
                                    Err(error) => { status = format!("Lua error: {error}"); screen = Screen::Error; }
                                },
                                Err(error) => { status = format!("Could not load game rules: {error}"); screen = Screen::Error; }
                                }
                            },
                            Err(error) => { status = error; screen = Screen::Error; }
                        }
                    }
                }
            }
            Screen::Main => if let Some(active) = &mut game {
                active.tick(get_frame_time());
                save_timer += get_frame_time();
                if save_timer >= 10.0 { save_game(active); save_timer = 0.0; }
                let (points, per_click, per_second, upgrade_cost, counts, prestige, prestige_cost) = active.snapshot();
                draw_panel(&theme, 24.0, 150.0, ui_width() - 48.0, 175.0);
                draw_text(&theme, "TECH POINTS", 48.0, 188.0, 16, theme.muted);
                draw_text(&theme, &format_number(points), 48.0, 246.0, 48, theme.text);
                draw_text(&theme, &format!("+{} / tap", per_click), 48.0, 280.0, 17, theme.accent);
                draw_text(&theme, &format!("+{} / sec", per_second), 230.0, 280.0, 17, theme.success);
                draw_text(&theme, &format!("PRESTIGE {}", prestige), 48.0, 307.0, 13, theme.accent_alt);
                draw_button(&theme, 24.0, 345.0, ui_width() - 48.0, 62.0, "GENERATE TECH POINTS");
                draw_button(&theme, 24.0, 420.0, ui_width() - 48.0, 54.0, &format!("CLICK UPGRADE  ·  {}", format_number(upgrade_cost)));
                let labels = ["AUTO TAPPER", "MINI SERVER", "CLOUD CLUSTER"];
                let bases = [25_u64, 180, 1200];
                let growth = [1.18_f64, 1.22, 1.25];
                for i in 0..3 {
                    let cost = (bases[i] as f64 * growth[i].powf(counts[i] as f64)).floor() as u64;
                    let y = 490.0 + i as f32 * 62.0;
                    draw_panel(&theme, 24.0, y, ui_width() - 48.0, 54.0);
                    draw_text(&theme, labels[i], 40.0, y + 22.0, 15, theme.text);
                    draw_text(&theme, &format!("{} owned", counts[i]), 40.0, y + 42.0, 12, theme.muted);
                    draw_button(&theme, ui_width() - 145.0, y + 7.0, 105.0, 40.0, &format!("{} TP", format_number(cost)));
                }
                draw_button(&theme, 24.0, 690.0, ui_width() - 48.0, 48.0, &format!("PRESTIGE  ·  {}", format_number(prestige_cost)));
                #[cfg(debug_assertions)]
                {
                    let bubble_x = screen_width() - 62.0;
                    let scale = ui_scale();
                    let pulse = 1.0 + 0.06 * (get_time() as f32 * 3.0).sin();
                    draw_circle(bubble_x * scale, 112.0 * ui_scale_y(), 25.0 * scale * pulse, Color::new(0.12, 0.72, 0.95, 0.95));
                    draw_circle_lines(bubble_x * scale, 112.0 * ui_scale_y(), 25.0 * scale * pulse, 2.0 * scale, WHITE);
                    let dev_label = "DEV";
                    let dev_width = measure_text(dev_label, None, (13.0 * scale) as u16, 1.0).width;
                    draw_text(&theme, dev_label, bubble_x - dev_width / (2.0 * scale), 117.0, 13, WHITE);
                    if is_mouse_button_pressed(MouseButton::Left) && button_hit(bubble_x - 27.0, 85.0, 54.0, 54.0) {
                        dev_menu_open = !dev_menu_open;
                    }
                    if dev_menu_open {
                        let panel_x = ui_width() - 226.0;
                        draw_rectangle(panel_x * scale, 145.0 * ui_scale_y(), 202.0 * scale, 190.0 * ui_scale_y(), Color::new(0.035, 0.055, 0.09, 0.97));
                        draw_rectangle_lines(panel_x * scale, 145.0 * ui_scale_y(), 202.0 * scale, 190.0 * ui_scale_y(), 2.0 * scale, theme.accent);
                        draw_text(&theme, "DEVELOPER MENU", panel_x + 14.0, 173.0, 16, theme.accent);
                        draw_button(&theme, panel_x + 12.0, 187.0, 178.0, 38.0, "+1,000 TECH POINTS");
                        draw_button(&theme, panel_x + 12.0, 234.0, 178.0, 38.0, "RESET POINTS");
                        draw_button(&theme, panel_x + 12.0, 281.0, 178.0, 38.0, "CLOSE");
                        if is_mouse_button_pressed(MouseButton::Left) {
                            if button_hit(panel_x + 12.0, 187.0, 178.0, 38.0) {
                                active.debug_add_points(1_000);
                                save_game(active);
                            } else if button_hit(panel_x + 12.0, 234.0, 178.0, 38.0) {
                                active.debug_reset_points();
                                save_game(active);
                            } else if button_hit(panel_x + 12.0, 281.0, 178.0, 38.0) {
                                dev_menu_open = false;
                            }
                        }
                    }
                }
                #[cfg(debug_assertions)]
                let dev_control_clicked = {
                    let bubble_x = screen_width() - 62.0;
                    let panel_x = ui_width() - 226.0;
                    button_hit(bubble_x - 27.0, 85.0, 54.0, 54.0)
                        || (dev_menu_open && button_hit(panel_x, 145.0, 202.0, 190.0))
                };
                #[cfg(not(debug_assertions))]
                let dev_control_clicked = false;
                if is_mouse_button_pressed(MouseButton::Left) && !dev_control_clicked {
                    if button_hit(24.0, 345.0, ui_width() - 48.0, 62.0) { let _ = active.click(); save_game(active); }
                    else if button_hit(24.0, 420.0, ui_width() - 48.0, 54.0) { let _ = active.buy_upgrade(); save_game(active); }
                    else {
                        let mut handled = false;
                        for i in 0..3 { let y = 490.0 + i as f32 * 62.0; if button_hit(ui_width() - 145.0, y + 7.0, 105.0, 40.0) { let _ = active.buy_generator(i + 1); save_game(active); handled = true; break; } }
                        if !handled && button_hit(24.0, 690.0, ui_width() - 48.0, 48.0) { let _ = active.prestige(); save_game(active); }
                    }
                }
            },
            Screen::Error => {
                draw_panel(&theme, 25.0, 300.0, screen_width() - 50.0, 200.0);
                draw_text(&theme, "COULD NOT START", 55.0, 350.0, 22, RED);
                draw_wrapped(&theme, &status, 55.0, 390.0, screen_width() - 110.0, 16);
                draw_button(&theme, 55.0, 455.0, screen_width() - 110.0, 52.0, "RETRY");
                if is_mouse_button_pressed(MouseButton::Left) && button_hit(55.0, 455.0, screen_width() - 110.0, 52.0) { screen = Screen::Welcome; status = "Tap to begin".to_owned(); }
            }
        }
        next_frame().await;
    }
}

fn save_game(game: &Game) {
    let mut save = game.export_save();
    save.last_saved_unix = unix_now();
    if let Ok(encoded) = serde_json::to_string(&save) {
        if let Ok(mut storage) = quad_storage::STORAGE.lock() {
            storage.set("save", &encoded);
        }
    }
}
fn load_save() -> Option<SaveData> {
    let storage = quad_storage::STORAGE.lock().ok()?;
    let encoded = storage.get("save")?;
    serde_json::from_str(&encoded).ok()
}
fn unix_now() -> u64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0) }
fn draw_decoration(t: &Theme) { draw_circle(ui_width()-30.0,145.0,62.0,Color::new(t.accent_alt.r,t.accent_alt.g,t.accent_alt.b,0.08)); draw_circle(18.0,620.0,92.0,Color::new(t.accent.r,t.accent.g,t.accent.b,0.05)); draw_circle_lines(ui_width()-30.0,145.0,62.0,2.0,t.panel_edge); }
fn ui_scale() -> f32 { (screen_width() / 480.0).max(0.75) }
fn ui_scale_y() -> f32 { (screen_height() / 800.0).max(0.85) }
fn ui_width() -> f32 { screen_width() / ui_scale() }
fn draw_text(t:&Theme,value:&str,x:f32,y:f32,size:u16,color:Color) {
    let scale = ui_scale();
    t.text(value, x*scale, y*ui_scale_y(), ((size as f32)*scale).round().max(1.0) as u16, color);
}
fn draw_panel(t:&Theme,x:f32,y:f32,w:f32,h:f32) {
    let s=ui_scale();
    let sy=ui_scale_y();
    if let Some(texture)=&t.panel_texture { draw_texture_ex(texture,x*s,y*sy,WHITE,DrawTextureParams{dest_size:Some(vec2(w*s,h*sy)),..Default::default()}); }
    else { draw_rectangle(x*s,y*sy,w*s,h*sy,t.panel); }
    draw_rectangle_lines(x*s,y*sy,w*s,h*sy,1.5*s,t.panel_edge);
    draw_rectangle(x*s,y*sy,4.0*s,h*sy,t.accent);
}
fn draw_button(t:&Theme,x:f32,y:f32,w:f32,h:f32,label:&str) {
    let s=ui_scale(); let sy=ui_scale_y();
    let pulse=0.5+0.5*(get_time() as f32*2.2).sin();
    draw_rectangle(x*s-2.0*s,y*sy-2.0*sy,(w+4.0)*s,(h+4.0)*sy,Color::new(t.accent.r,t.accent.g,t.accent.b,0.035+0.035*pulse));
    if let Some(texture)=&t.button_texture { draw_texture_ex(texture,x*s,y*sy,WHITE,DrawTextureParams{dest_size:Some(vec2(w*s,h*sy)),..Default::default()}); }
    else { draw_rectangle(x*s,y*sy,w*s,h*sy,t.button); }
    draw_rectangle_lines(x*s,y*sy,w*s,h*sy,(1.5+0.35*pulse)*s,t.button_edge);
    let font_size=((18.0*s).round().max(1.0)) as u16;
    let tw=measure_text(label,t.font.as_ref(),font_size,1.0).width;
    t.text(label,x*s+(w*s-tw)*0.5,y*sy+h*sy*0.62,font_size,t.text);
}
fn button_hit(x:f32,y:f32,w:f32,h:f32)->bool { let (mx,my)=mouse_position(); let s=ui_scale(); let (mx,my)=(mx/s,my/ui_scale_y()); mx>=x && mx<=x+w && my>=y && my<=y+h }
fn format_number(v:u64)->String { if v>=1_000_000_000 {format!("{:.2}B",v as f64/1_000_000_000.0)} else if v>=1_000_000 {format!("{:.2}M",v as f64/1_000_000.0)} else if v>=1_000 {format!("{:.2}K",v as f64/1_000.0)} else {v.to_string()} }
fn draw_wrapped(t:&Theme,v:&str,x:f32,y:f32,max:f32,size:u16) {
    let s=ui_scale(); let sy=ui_scale_y(); let scaled_size=((size as f32*s).round().max(1.0)) as u16;
    let mut line=String::new(); let mut yy=y*sy;
    for word in v.split_whitespace() {
        let c=if line.is_empty(){word.to_owned()}else{format!("{line} {word}")};
        if measure_text(&c,t.font.as_ref(),scaled_size,1.0).width>max*s && !line.is_empty(){t.text(&line,x*s,yy,scaled_size,t.muted);line.clear();yy+=(size as f32+7.0)*sy;}
        if !line.is_empty(){line.push(' ');} line.push_str(word);
    }
    if !line.is_empty(){t.text(&line,x*s,yy,scaled_size,t.muted);}
}
