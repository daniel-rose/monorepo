//! Registering the targets' shortcuts with macOS.

use tauri::{AppHandle, Runtime};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

use crate::settings::Settings;
use crate::shortcuts;

/// Replaces all registrations with the targets' shortcuts, unless paused.
pub fn sync<R: Runtime>(app: &AppHandle<R>, settings: &Settings, paused: bool) {
    let global_shortcut = app.global_shortcut();
    if let Err(error) = global_shortcut.unregister_all() {
        eprintln!("userhop: could not unregister the shortcuts: {error}");
    }
    if paused {
        return;
    }
    for target in &settings.targets {
        let Some(shortcut) = target.shortcut.as_deref() else {
            continue;
        };
        let registered = shortcuts::parse(shortcut)
            .map_err(|error| format!("{error:?}"))
            .and_then(|shortcut| {
                global_shortcut
                    .register(shortcut)
                    .map_err(|error| error.to_string())
            });
        if let Err(error) = registered {
            eprintln!(
                "userhop: could not register {shortcut} for {}: {error}",
                target.uid
            );
        }
    }
}

/// Whether macOS lets UserHop have the shortcut; it stays registered if so.
pub fn try_register<R: Runtime>(app: &AppHandle<R>, shortcut: Shortcut) -> bool {
    let global_shortcut = app.global_shortcut();
    global_shortcut.is_registered(shortcut) || global_shortcut.register(shortcut).is_ok()
}

/// The canonical spelling of a pressed shortcut, to find its target.
pub fn pressed(shortcut: &Shortcut) -> String {
    shortcuts::canonical(*shortcut)
}
