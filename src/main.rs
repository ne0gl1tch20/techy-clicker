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
    let mut click_feedback_timer = 0.0_f32;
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
                click_feedback_timer = (click_feedback_timer - get_frame_time()).max(0.0);
                save_timer += get_frame_time();
                if save_timer >= 10.0 { save_game(active); save_timer = 0.0; }
                let (points, per_click, per_second, upgrade_cost, counts, prestige, prestige_cost) = active.snapshot();
                let w = ui_width();
                let h = ui_height();
                let content_w = (w - 40.0).min(520.0);
                let left = (w - content_w) * 0.5;
                let right = left + content_w;
                let click_y = 316.0;
                let upgrade_y = 416.0;
                let generators_y = 520.0;

                // Balance card: the most important information gets the strongest hierarchy.
                draw_panel(&theme, left, 145.0, content_w, 154.0);
                draw_text(&theme, "AVAILABLE TECH POINTS", left + 20.0, 177.0, 14, theme.muted);
                draw_text(&theme, &format_number(points), left + 20.0, 232.0, 43, theme.text);
                draw_text(&theme, &format!("+{} per tap", format_number(per_click)), left + 20.0, 270.0, 15, theme.accent);
                let rate_label = format!("{} / SEC", format_number(per_second.floor() as u64));
                let rate_width = measure_text(&rate_label, theme.font.as_ref(), (13.0 * ui_scale()) as u16, 1.0).width / ui_scale();
                draw_text(&theme, &rate_label, right - rate_width - 18.0, 270.0, 13, theme.success);
                draw_text(&theme, &format!("PRESTIGE  {}", prestige), right - 116.0, 177.0, 12, theme.accent_alt);

                // Main action is deliberately large and easy to hit with a thumb.
                let pulse = 1.0 + 0.025 * (get_time() as f32 * 3.0).sin();
                draw_circle(w * 0.5 * ui_scale(), (click_y + 42.0) * ui_scale_y(), 49.0 * ui_scale() * pulse,
                    Color::new(theme.accent.r, theme.accent.g, theme.accent.b, 0.07));
                draw_button(&theme, left, click_y, content_w, 84.0, "GENERATE TECH POINTS");
                if click_feedback_timer > 0.0 {
                    let alpha = (click_feedback_timer / 0.85).clamp(0.0, 1.0);
                    let lift = (1.0 - alpha) * 22.0;
                    let feedback = format!("+{}", format_number(per_click));
                    let width = measure_text(&feedback, theme.font.as_ref(), (20.0 * ui_scale()) as u16, 1.0).width / ui_scale();
                    draw_text(&theme, &feedback, w * 0.5 - width * 0.5, click_y - 8.0 - lift, 20,
                        Color::new(theme.success.r, theme.success.g, theme.success.b, alpha));
                }
                draw_text(&theme, "TAP TO BUILD YOUR EMPIRE", w * 0.5 - 104.0, click_y + 108.0, 12, theme.muted);

                // Upgrade card.
                draw_panel(&theme, left, upgrade_y, content_w, 78.0);
                draw_text(&theme, "CLICK POWER", left + 16.0, upgrade_y + 27.0, 16, theme.text);
                draw_text(&theme, "Double points earned per tap", left + 16.0, upgrade_y + 51.0, 11, theme.muted);
                let upgrade_button_w = 132.0_f32.min(content_w * 0.40);
                draw_button(&theme, right - upgrade_button_w - 10.0, upgrade_y + 17.0, upgrade_button_w, 44.0, &format!("{} TP", format_number(upgrade_cost)));

                // Generator list with readable descriptions and large purchase targets.
                draw_text(&theme, "GENERATOR ARRAY", left + 2.0, generators_y, 15, theme.accent);
                draw_text(&theme, "PASSIVE PRODUCTION", right - 145.0, generators_y, 10, theme.muted);
                let labels = ["AUTO TAPPER", "MINI SERVER", "CLOUD CLUSTER"];
                let descriptions = ["A tiny worker that keeps tapping", "A reliable stream of tech points", "Scale production with cloud power"];
                let bases = [25_u64, 180, 1200];
                let growth = [1.18_f64, 1.22, 1.25];
                let rates = [0.5_f64, 4.0, 22.0];
                for i in 0..3 {
                    let cost = (bases[i] as f64 * growth[i].powf(counts[i] as f64)).floor().min(u64::MAX as f64) as u64;
                    let y = generators_y + 17.0 + i as f32 * 70.0;
                    draw_panel(&theme, left, y, content_w, 62.0);
                    draw_text(&theme, labels[i], left + 13.0, y + 19.0, 13, theme.text);
                    draw_text(&theme, descriptions[i], left + 13.0, y + 36.0, 9, theme.muted);
                    draw_text(&theme, &format!("{} owned  ·  +{} / sec", counts[i], rates[i] * counts[i] as f64), left + 13.0, y + 53.0, 9, theme.accent);
                    let buy_w = 116.0_f32.min(content_w * 0.36);
                    draw_button(&theme, right - buy_w - 8.0, y + 11.0, buy_w, 40.0, &format!("{} TP", format_number(cost)));
                }
                let prestige_y = (generators_y + 17.0 + 3.0 * 70.0 + 7.0).min(h - 74.0);
                draw_button(&theme, left, prestige_y, content_w, 54.0, &format!("PRESTIGE  ·  {} TP", format_number(prestige_cost)));

                #[cfg(debug_assertions)]
                {
                    let bubble_x = w - 45.0;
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
                        let panel_x = w - 226.0;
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
                    let bubble_x = w - 45.0;
                    let panel_x = w - 226.0;
                    button_hit(bubble_x - 27.0, 85.0, 54.0, 54.0)
                        || (dev_menu_open && button_hit(panel_x, 145.0, 202.0, 190.0))
                };
                #[cfg(not(debug_assertions))]
                let dev_control_clicked = false;

                if is_mouse_button_pressed(MouseButton::Left) && !dev_control_clicked {
                    if button_hit(left, click_y, content_w, 84.0) { let _ = active.click(); click_feedback_timer = 0.85; save_game(active); }
                    else if button_hit(right - upgrade_button_w - 10.0, upgrade_y + 17.0, upgrade_button_w, 44.0) { let _ = active.buy_upgrade(); save_game(active); }
                    else {
                        let mut handled = false;
                        for i in 0..3 {
                            let y = generators_y + 17.0 + i as f32 * 70.0;
                            let buy_w = 116.0_f32.min(content_w * 0.36);
                            if button_hit(right - buy_w - 8.0, y + 11.0, buy_w, 40.0) {
                                let _ = active.buy_generator(i + 1);
                                save_game(active);
                                handled = true;
                                break;
                            }
                        }
                        if !handled && button_hit(left, prestige_y, content_w, 54.0) { let _ = active.prestige(); save_game(active); }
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
fn draw_decoration(t: &Theme) {
    let s=ui_scale(); let w=ui_width(); let time=get_time() as f32;
    draw_circle((w-28.0)*s,(150.0+7.0*time.sin())*s,58.0*s,Color::new(t.accent_alt.r,t.accent_alt.g,t.accent_alt.b,0.07));
    draw_circle(18.0*s,(ui_height()-100.0+10.0*(time*0.65).cos())*s,78.0*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.045));
    draw_circle_lines((w-28.0)*s,150.0*s,58.0*s,1.5*s,t.panel_edge);
    for i in 0..16 {
        let phase=time*0.25+i as f32*0.73;
        let x=(18.0+(i as f32*37.0)%w)*s;
        let y=(180.0+(phase.sin()+1.0)*260.0)*s;
        draw_circle(x,y,(1.0+(i%3) as f32*0.45)*s,Color::new(t.accent.r,t.accent.g,t.accent.b,0.16));
    }
}
fn ui_scale() -> f32 { (screen_width() / 390.0).min(screen_height() / 844.0).max(0.5) }
fn ui_scale_y() -> f32 { ui_scale() }
fn ui_width() -> f32 { screen_width() / ui_scale() }
fn ui_height() -> f32 { screen_height() / ui_scale() }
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
