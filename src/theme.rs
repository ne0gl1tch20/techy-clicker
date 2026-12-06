use macroquad::prelude::*;
use serde::Deserialize;
use crate::updater;

#[derive(Deserialize)]
struct ThemeFile {
    font: Option<String>,
    background_texture: Option<String>,
    panel_texture: Option<String>,
    button_texture: Option<String>,
}
#[derive(Deserialize)]
struct ThemeColors {
    background: String, panel: String, panel_edge: String, accent: String,
    accent_alt: String, button: String, button_edge: String, text: String,
    muted: String, success: String,
}
#[derive(Deserialize)]
struct ThemeConfig { #[serde(flatten)] paths: ThemeFile, colors: ThemeColors }

pub struct Theme {
    pub background: Color, pub panel: Color, pub panel_edge: Color,
    pub accent: Color, pub accent_alt: Color, pub button: Color,
    pub button_edge: Color, pub text: Color, pub muted: Color,
    pub success: Color, pub font: Option<Font>,
    pub background_texture: Option<Texture2D>,
    pub panel_texture: Option<Texture2D>,
    pub button_texture: Option<Texture2D>,
}

impl Default for Theme {
    fn default() -> Self {
        Self {
            background: Color::from_rgba(8, 13, 24, 255),
            panel: Color::from_rgba(17, 28, 48, 255),
            panel_edge: Color::from_rgba(38, 61, 97, 255),
            accent: Color::from_rgba(108, 215, 255, 255),
            accent_alt: Color::from_rgba(167, 139, 250, 255),
            button: Color::from_rgba(25, 77, 120, 255),
            button_edge: Color::from_rgba(108, 215, 255, 255),
            text: Color::from_rgba(243, 247, 255, 255),
            muted: Color::from_rgba(145, 164, 194, 255),
            success: Color::from_rgba(110, 231, 183, 255),
            font: None, background_texture: None, panel_texture: None, button_texture: None,
        }
    }
}

impl Theme {
    pub async fn load() -> Self {
        let Some(config_bytes) = read_resource("ui/theme.json").await else { return Self::default(); };
        let Ok(config) = serde_json::from_slice::<ThemeConfig>(&config_bytes) else { return Self::default(); };
        let mut theme = Self {
            background: parse_color(&config.colors.background),
            panel: parse_color(&config.colors.panel),
            panel_edge: parse_color(&config.colors.panel_edge),
            accent: parse_color(&config.colors.accent),
            accent_alt: parse_color(&config.colors.accent_alt),
            button: parse_color(&config.colors.button),
            button_edge: parse_color(&config.colors.button_edge),
            text: parse_color(&config.colors.text),
            muted: parse_color(&config.colors.muted),
            success: parse_color(&config.colors.success),
            ..Self::default()
        };
        if let Some(path) = config.paths.font {
            if let Some(bytes) = read_resource(&path).await { theme.font = load_ttf_font_from_bytes(&bytes).ok(); }
        }
        if let Some(path) = config.paths.background_texture {
            theme.background_texture = load_resource_texture(&path).await;
        }
        if let Some(path) = config.paths.panel_texture {
            theme.panel_texture = load_resource_texture(&path).await;
        }
        if let Some(path) = config.paths.button_texture {
            theme.button_texture = load_resource_texture(&path).await;
        }
        theme
    }

    pub fn text(&self, value: &str, x: f32, y: f32, size: u16, color: Color) {
        draw_text_ex(value, x, y, TextParams { font: self.font.as_ref(), font_size: size, color, ..Default::default() });
    }
}

async fn read_resource(path: &str) -> Option<Vec<u8>> {
    if let Some(bytes) = updater::load_resource_bytes(path) { return Some(bytes); }
    macroquad::file::load_file(path).await.ok()
}

async fn load_resource_texture(path: &str) -> Option<Texture2D> {
    let bytes = read_resource(path).await?;
    let format = match std::path::Path::new(path).extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "png" => ImageFormat::Png,
        "jpg" | "jpeg" => ImageFormat::Jpeg,
        _ => return None,
    };
    Some(Texture2D::from_file_with_format(&bytes, Some(format)))
}

fn parse_color(value: &str) -> Color {
    let value = value.trim_start_matches('#');
    if value.len() != 6 { return WHITE; }
    let red = u8::from_str_radix(&value[0..2], 16).unwrap_or(255);
    let green = u8::from_str_radix(&value[2..4], 16).unwrap_or(255);
    let blue = u8::from_str_radix(&value[4..6], 16).unwrap_or(255);
    Color::from_rgba(red, green, blue, 255)
}
