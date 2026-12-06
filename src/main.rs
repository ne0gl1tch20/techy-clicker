mod game;
mod theme;
mod updater;

use game::{Game, SaveData};
use macroquad::prelude::*;
use std::sync::mpsc::{self, Receiver};
use std::thread;
use theme::Theme;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Screen {
    Welcome,
    Checking,
    Main,
    Error,
}

fn window_conf() -> Conf {
    Conf {
        window_title: "Techy Clicker".to_owned(),
        window_width: 480,
        window_height: 800,
        high_dpi: true,
        ..Default::default()
    }
}

#[macroquad::main(window_conf)]
async fn main() {
    macroquad::file::set_pc_assets_folder("resources");
    let theme = Theme::load().await;
    let mut screen = Screen::Welcome;
    let mut update_receiver: Option<Receiver<Result<bool, String>>> = None;
    let mut status = "Tap to begin".to_owned();
    let mut game: Option<Game> = None;
    let mut save_timer = 0.0_f32;

    loop {
        clear_background(theme.background);
        let center_x = screen_width() * 0.5;
        draw_decoration(&theme);
        theme.text("TECHY CLICKER", center_x - 122.0, 88.0, 32, theme.text);
        theme.text("BUILD YOUR LITTLE TECH EMPIRE", center_x - 142.0, 119.0, 15, theme.muted);

        match screen {
            Screen::Welcome => {
                draw_panel(&theme, center_x - 150.0, 290.0, 300.0, 205.0);
                theme.text("A NEW RUN AWAITS", center_x - 100.0, 340.0, 20, theme.accent);
                theme.text("Tap in. Generate. Automate.", center_x - 119.0, 376.0, 16, theme.text);
                draw_button(&theme, center_x - 115.0, 405.0, 230.0, 62.0, "TAP TO BEGIN");
                if is_mouse_button_pressed(MouseButton::Left)
                    && button_hit(center_x - 115.0, 405.0, 230.0, 62.0)
                {
                    let (sender, receiver) = mpsc::channel();
                    update_receiver = Some(receiver);
                    status = "Checking for updates...".to_owned();
                    screen = Screen::Checking;
                    thread::spawn(move || {
                        let result = updater::ensure_resources().map_err(|error| error.to_string());
                        let _ = sender.send(result);
                    });
                }
            }
            Screen::Checking => {
                draw_panel(&theme, center_x - 150.0, 315.0, 300.0, 150.0);
                theme.text("RESOURCE CHECK", center_x - 95.0, 365.0, 22, theme.accent);
                theme.text(&status, center_x - 125.0, 405.0, 16, theme.muted);
                if let Some(receiver) = &update_receiver {
                    if let Ok(result) = receiver.try_recv() {
                        match result {
                            Ok(_) => {
                                match macroquad::file::load_file("game.lua").await {
                                    Ok(source) => match Game::load_source(std::str::from_utf8(&source).unwrap_or("")) {
                                        Ok(mut loaded) => {
                                            if let Ok(saved_bytes) = macroquad::file::load_file("save.json").await {
                                                if let Ok(mut save) = serde_json::from_slice::<SaveData>(&saved_bytes) {
                                                    let now = unix_now();
                                                    let offline = now.saturating_sub(save.last_saved_unix).min(8 * 60 * 60);
                                                    if loaded.restore(&save).is_ok() {
                                                        loaded.tick(offline as f32);
                                                    }
                                                }
                                            }
                                            game = Some(loaded);
                                            screen = Screen::Main;
                                        }
                                        Err(error) => {
                                            status = format!("Lua error: {error}");
                                            screen = Screen::Error;
                                        }
                                    },
                                    Err(error) => {
                                        status = format!("Could not load game rules: {error}");
                                        screen = Screen::Error;
                                    }
                                }
                            }
                            Err(error) => {
                                status = error;
                                screen = Screen::Error;
                            }
                        }
                    }
                }
            }
            Screen::Main => {
                if let Some(active_game) = &mut game {
                    active_game.tick(get_frame_time());
                    save_timer += get_frame_time();
                    if save_timer >= 10.0 {
                        save_game(active_game).await;
                        save_timer = 0.0;
                    }

                    let (points, per_click, per_second, upgrade_cost, counts, prestige, prestige_cost) = active_game.snapshot();
                    draw_panel(&theme, 24.0, 150.0, screen_width() - 48.0, 175.0);
                    theme.text("TECH POINTS", 48.0, 188.0, 16, theme.muted);
                    theme.text(&format_number(points), 48.0, 246.0, 48, theme.text);
                    theme.text(&format!("+{} / tap", per_click), 48.0, 280.0, 17, theme.accent);
                    theme.text(&format!("+{} / sec", per_second), 230.0, 280.0, 17, theme.success);
                    theme.text(&format!("PRESTIGE {}", prestige), 48.0, 307.0, 13, theme.accent_alt);

                    draw_button(&theme, 24.0, 345.0, screen_width() - 48.0, 62.0, "GENERATE TECH POINTS");
                    draw_button(&theme, 24.0, 420.0, screen_width() - 48.0, 54.0, &format!("CLICK UPGRADE  ·  {}", format_number(upgrade_cost)));

                    let labels = ["AUTO TAPPER", "MINI SERVER", "CLOUD CLUSTER"];
                    let base_costs = [25_u64, 180, 1200];
                    let growth = [1.18_f64, 1.22, 1.25];
                    for index in 0..3 {
                        let cost = (base_costs[index] as f64 * growth[index].powf(counts[index] as f64)).floor() as u64;
                        let y = 490.0 + index as f32 * 62.0;
                        draw_panel(&theme, 24.0, y, screen_width() - 48.0, 54.0);
                        theme.text(labels[index], 40.0, y + 22.0, 15, theme.text);
                        theme.text(&format!("{} owned", counts[index]), 40.0, y + 42.0, 12, theme.muted);
                        draw_button(&theme, screen_width() - 145.0, y + 7.0, 105.0, 40.0, &format!("{} TP", format_number(cost)));
                    }
                    draw_button(&theme, 24.0, 690.0, screen_width() - 48.0, 48.0, &format!("PRESTIGE  ·  {}", format_number(prestige_cost)));

                    if is_mouse_button_pressed(MouseButton::Left) {
                        if button_hit(24.0, 345.0, screen_width() - 48.0, 62.0) {
                            let _ = active_game.click();
                            save_game(active_game).await;
                        } else if button_hit(24.0, 420.0, screen_width() - 48.0, 54.0) {
                            let _ = active_game.buy_upgrade();
                            save_game(active_game).await;
                        } else {
                            let mut handled = false;
                            for index in 0..3 {
                                let y = 490.0 + index as f32 * 62.0;
                                if button_hit(screen_width() - 145.0, y + 7.0, 105.0, 40.0) {
                                    let _ = active_game.buy_generator(index + 1);
                                    save_game(active_game).await;
                                    handled = true;
                                    break;
                                }
                            }
                            if !handled && button_hit(24.0, 690.0, screen_width() - 48.0, 48.0) {
                                let _ = active_game.prestige();
                                save_game(active_game).await;
                            }
                        }
                    }
                }
            }
            Screen::Error => {
                draw_panel(&theme, 25.0, 300.0, screen_width() - 50.0, 200.0);
                theme.text("COULD NOT START", 55.0, 350.0, 22, RED);
                draw_wrapped(&theme, &status, 55.0, 390.0, screen_width() - 110.0, 16.0);
                draw_button(&theme, 55.0, 455.0, screen_width() - 110.0, 52.0, "RETRY");
                if is_mouse_button_pressed(MouseButton::Left)
                    && button_hit(55.0, 455.0, screen_width() - 110.0, 52.0)
                {
                    screen = Screen::Welcome;
                    status = "Tap to begin".to_owned();
                }
            }
        }

        next_frame().await;
    }
}

async fn save_game(game: &Game) {
    let mut save = game.export_save();
    save.last_saved_unix = unix_now();
    if let Ok(bytes) = serde_json::to_vec(&save) {
        let _ = macroquad::file::save_file("save.json", &bytes).await;
    }
}

fn unix_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn draw_decoration(theme: &Theme) {
    draw_circle(screen_width() - 30.0, 145.0, 62.0, Color::new(theme.accent_alt.r, theme.accent_alt.g, theme.accent_alt.b, 0.08));
    draw_circle(18.0, 620.0, 92.0, Color::new(theme.accent.r, theme.accent.g, theme.accent.b, 0.05));
    draw_circle_lines(screen_width() - 30.0, 145.0, 62.0, 2.0, theme.panel_edge);
}

fn draw_panel(theme: &Theme, x: f32, y: f32, w: f32, h: f32) {
    draw_rectangle(x, y, w, h, theme.panel);
    draw_rectangle_lines(x, y, w, h, 1.5, theme.panel_edge);
    draw_rectangle(x, y, 4.0, h, theme.accent);
}

fn draw_button(theme: &Theme, x: f32, y: f32, w: f32, h: f32, label: &str) {
    draw_rectangle(x, y, w, h, theme.button);
    draw_rectangle_lines(x, y, w, h, 1.5, theme.button_edge);
    let width = measure_text(label, theme.font.as_ref(), 18, 1.0).width;
    theme.text(label, x + (w - width) * 0.5, y + h * 0.62, 18, theme.text);
}

fn button_hit(x: f32, y: f32, w: f32, h: f32) -> bool {
    let (mx, my) = mouse_position();
    mx >= x && mx <= x + w && my >= y && my <= y + h
}

fn format_number(value: u64) -> String {
    if value >= 1_000_000_000 {
        format!("{:.2}B", value as f64 / 1_000_000_000.0)
    } else if value >= 1_000_000 {
        format!("{:.2}M", value as f64 / 1_000_000.0)
    } else if value >= 1_000 {
        format!("{:.2}K", value as f64 / 1_000.0)
    } else {
        value.to_string()
    }
}

fn draw_wrapped(theme: &Theme, value: &str, x: f32, y: f32, max_width: f32, size: u16) {
    let mut line = String::new();
    let mut line_y = y;
    for word in value.split_whitespace() {
        let candidate = if line.is_empty() { word.to_owned() } else { format!("{line} {word}") };
        if measure_text(&candidate, theme.font.as_ref(), size, 1.0).width > max_width && !line.is_empty() {
            theme.text(&line, x, line_y, size, theme.muted);
            line.clear();
            line_y += size as f32 + 7.0;
        }
        if !line.is_empty() { line.push(' '); }
        line.push_str(word);
    }
    if !line.is_empty() { theme.text(&line, x, line_y, size, theme.muted); }
}
