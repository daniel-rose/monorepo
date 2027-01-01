//! UserHop: a menu bar app that switches to another macOS account with one shortcut.

mod accounts;
mod actions;
mod autostart;
mod commands;
mod language;
mod menu;
mod registration;
mod settings;
mod shortcuts;
mod state;
mod store;
mod switcher;
mod system_shortcuts;
mod tray;
mod updates;
mod window;

use std::thread;
use std::time::Duration;

use tauri::{ActivationPolicy, App, Manager, RunEvent};
use tauri_plugin_global_shortcut::ShortcutState;

use crate::state::AppState;

// The texts, shared with the settings window (locales/*.json).
rust_i18n::i18n!("../locales", fallback = "en");

/// How often the accounts are read again, so a removed one leaves the menu.
const ACCOUNTS_REFRESH: Duration = Duration::from_secs(5 * 60);

fn main() {
    let app = tauri::Builder::default()
        // A second launch (e.g. from Finder) opens the settings of the running one.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            window::open_settings(app);
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        actions::on_shortcut(app, shortcut);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::add_target,
            commands::remove_target,
            commands::reorder_targets,
            commands::set_shortcut,
            commands::set_language,
            commands::set_autostart,
            commands::pause_shortcuts,
            commands::open_touch_id_settings,
        ])
        .setup(|app| {
            setup(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("UserHop could not start");

    app.run(|_, event| {
        // Closing the settings window must not end the menu bar app; only Quit does.
        if let RunEvent::ExitRequested {
            code: None, api, ..
        } = event
        {
            api.prevent_exit();
        }
    });
}

fn setup(app: &mut App) -> tauri::Result<()> {
    app.set_activation_policy(ActivationPolicy::Accessory);
    let handle = app.handle().clone();

    let (settings, first_launch) = store::load(&handle);
    commands::apply_language(settings.language);
    let accounts = accounts::others().unwrap_or_else(|error| {
        eprintln!("userhop: could not read the accounts: {error}");
        Vec::new()
    });
    let has_targets = !settings.targets.is_empty();
    registration::sync(&handle, &settings, false);
    if first_launch {
        if let Err(error) = autostart::set(true) {
            eprintln!("userhop: could not turn on launch at login: {error}");
        }
        if let Err(error) = store::save(&handle, &settings) {
            eprintln!("userhop: could not save the settings: {error}");
        }
    }
    app.manage(AppState::new(settings, accounts));
    tray::create(&handle)?;

    if !has_targets {
        window::open_settings(&handle);
    }
    updates::watch(&handle);
    thread::spawn(move || {
        loop {
            thread::sleep(ACCOUNTS_REFRESH);
            actions::refresh_accounts(&handle);
        }
    });
    Ok(())
}
