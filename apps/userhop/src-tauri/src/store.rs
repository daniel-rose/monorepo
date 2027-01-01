//! Where the settings live: a JSON file in the account's Application Support folder.

use tauri::{AppHandle, Runtime};
use tauri_plugin_store::StoreExt;

use crate::settings::Settings;

const STORE_FILE: &str = "settings.json";
const SETTINGS_KEY: &str = "settings";

/// The saved settings, and whether there were none yet (the first launch).
pub fn load<R: Runtime>(app: &AppHandle<R>) -> (Settings, bool) {
    let saved = app
        .store(STORE_FILE)
        .ok()
        .and_then(|store| store.get(SETTINGS_KEY));
    match saved {
        Some(value) => (serde_json::from_value(value).unwrap_or_default(), false),
        None => (Settings::default(), true),
    }
}

pub fn save<R: Runtime>(app: &AppHandle<R>, settings: &Settings) -> Result<(), String> {
    let store = app.store(STORE_FILE).map_err(|error| error.to_string())?;
    let value = serde_json::to_value(settings).map_err(|error| error.to_string())?;
    store.set(SETTINGS_KEY, value);
    store.save().map_err(|error| error.to_string())
}
