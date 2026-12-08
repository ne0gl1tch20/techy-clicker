mod app;
mod game;
mod theme;
mod updater;

use macroquad::prelude::*;

fn window_conf() -> Conf {
    Conf {
        window_title: "Techy Clicker".to_owned(),
        window_width: 390,
        window_height: 844,
        high_dpi: true,
        window_resizable: false,
        ..Default::default()
    }
}

#[macroquad::main(window_conf)]
async fn main() {
    app::run().await;
}
