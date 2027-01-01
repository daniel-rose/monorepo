//! The settings window. It exists only while open, so the app stays small in the
//! background.

use rust_i18n::t;
use tauri::{AppHandle, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};

const SETTINGS_WINDOW: &str = "settings";
const WIDTH: f64 = 560.0;
const HEIGHT: f64 = 640.0;
const MIN_WIDTH: f64 = 480.0;
const MIN_HEIGHT: f64 = 420.0;

pub fn open_settings<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    let built =
        WebviewWindowBuilder::new(app, SETTINGS_WINDOW, WebviewUrl::App("index.html".into()))
            .title(t!("settings.title"))
            .inner_size(WIDTH, HEIGHT)
            .min_inner_size(MIN_WIDTH, MIN_HEIGHT)
            .center()
            .build();
    match built {
        Ok(window) => {
            let _ = window.set_focus();
        }
        Err(error) => eprintln!("userhop: could not open the settings: {error}"),
    }
}

/// Gives an open settings window the title in the current language.
pub fn retitle<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW) {
        let _ = window.set_title(&t!("settings.title"));
    }
}
