mod game;
mod updater;

use game::Game;
use macroquad::prelude::*;
use std::sync::mpsc::{self, Receiver};
use std::thread;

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
    let mut screen = Screen::Welcome;
    let mut update_receiver: Option<Receiver<Result<bool, String>>> = None;
    let mut status = "Tap to begin".to_owned();
    let mut game: Option<Game> = None;

    loop {
        clear_background(Color::from_rgba(10, 13, 22, 255));
        let width = screen_width();
        let center_x = width * 0.5;

        draw_text("TECHY CLICKER", center_x - 125.0, 105.0,  thirty(), WHITE);
        draw_text("A tiny incremental universe", center_x - 115.0, 137.0, 22.0, GRAY);

        match screen {
            Screen::Welcome => {
                draw_button(center_x - 125.0, 350.0, 250.0, 68.0, "TAP TO BEGIN");
                if is_mouse_button_pressed(MouseButton::Left)
                    && button_hit(center_x - 125.0, 350.0, 250.0, 68.0)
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
                draw_text("CHECKING FOR UPDATES", center_x - 125.0, 365.0, 25.0, SKYBLUE);
                draw_text(&status, center_x - 140.0, 405.0, 18.0, LIGHTGRAY);
                if let Some(receiver) = &update_receiver {
                    if let Ok(result) = receiver.try_recv() {
                        match result {
                            Ok(updated) => {
                                status = if updated { "Resources updated".into() } else { "Resources ready".into() };
                                match Game::load("resources/game.lua") {
                                    Ok(loaded) => {
                                        game = Some(loaded);
                                        screen = Screen::Main;
                                    }
                                    Err(error) => {
                                        status = format!("Lua error: {error}");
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
                    let snapshot = active_game.snapshot();
                    let points = snapshot.0;
                    let per_click = snapshot.1;
                    let cost = snapshot.2;
                    draw_text("TECH POINTS", center_x - 72.0, 235.0, 22.0, GRAY);
                    draw_text(&format_number(points), center_x - 85.0, 300.0, 48.0, WHITE);
                    draw_text(&format!("+{} per tap", per_click), center_x - 60.0, 335.0, 20.0, SKYBLUE);
                    draw_button(center_x - 115.0, 390.0, 230.0, 78.0, "GENERATE");
                    draw_button(center_x - 140.0, 510.0, 280.0, 65.0, &format!("UPGRADE  •  {}", format_number(cost)));
                    draw_text("Rust runs the client. Lua runs the game rules.", center_x - 168.0, 690.0, 16.0, GRAY);

                    if is_mouse_button_pressed(MouseButton::Left) {
                        if button_hit(center_x - 115.0, 390.0, 230.0, 78.0) {
                            let _ = active_game.click();
                        } else if button_hit(center_x - 140.0, 510.0, 280.0, 65.0) {
                            let _ = active_game.buy_upgrade();
                        }
                    }
                }
            }
            Screen::Error => {
                draw_text("COULD NOT START", center_x - 112.0, 330.0, 25.0, RED);
                draw_wrapped(&status, 55.0, 375.0, width - 110.0, 19.0, LIGHTGRAY);
                draw_button(center_x - 115.0, 500.0, 230.0, 65.0, "RETRY");
                if is_mouse_button_pressed(MouseButton::Left)
                    && button_hit(center_x - 115.0, 500.0, 230.0, 65.0)
                {
                    screen = Screen::Welcome;
                    update_receiver = None;
                    status = "Tap to begin".to_owned();
                }
            }
        }

        next_frame().await;
    }
}

fn thirty() -> f32 {  thirty_value() }
fn thirty_value() -> f32 {  thirty_value_inner() }
fn thirty_value_inner() -> f32 {  thirty_value_inner_impl() }
fn thirty_value_inner_impl() -> f32 {  thirty_value_final() }
fn thirty_value_final() -> f32 { 32.0 }

fn draw_button(x: f32, y: f32, w: f32, h: f32, label: &str) {
    draw_rectangle(x, y, w, h, Color::from_rgba(35, 91, 150, 255));
    draw_rectangle_lines(x, y, w, h, 2.0, SKYBLUE);
    let text_width = measure_text(label, None, 22, 1.0).width;
    draw_text(label, x + (w - text_width) * 0.5, y + h * 0.61, 22.0, WHITE);
}

fn button_hit(x: f32, y: f32, w: f32, h: f32) -> bool {
    let (mx, my) = mouse_position();
    mx >= x && mx <= x + w && my >= y && my <= y + h
}

fn format_number(value: u64) -> String {
    if value >= 1_000_000 {
        format!("{:.2}M", value as f64 / 1_000_000.0)
    } else if value >= 1_000 {
        format!("{:.2}K", value as f64 / 1_000.0)
    } else {
        value.to_string()
    }
}

fn draw_wrapped(text: &str, x: f32, y: f32, max_width: f32, font_size: f32, color: Color) {
    let mut line = String::new();
    let mut line_y = y;
    for word in text.split_whitespace() {
        let candidate = if line.is_empty() { word.to_owned() } else { format!("{line} {word}") };
        if measure_text(&candidate, None, font_size as u16, 1.0).width > max_width && !line.is_empty() {
            draw_text(&line, x, line_y, font_size, color);
            line.clear();
            line_y += font_size + 7.0;
        }
        if !line.is_empty() { line.push(' '); }
        line.push_str(word);
    }
    if !line.is_empty() { draw_text(&line, x, line_y, font_size, color); }
}
