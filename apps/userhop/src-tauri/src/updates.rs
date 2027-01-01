//! Updates from the GitHub releases: looked for at launch and daily, installed only
//! when the person picks "Install Update" in the menu.

use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_updater::UpdaterExt;

use crate::state::AppState;
use crate::tray;

const CHECK_INTERVAL: Duration = Duration::from_secs(24 * 60 * 60);

/// Looks for updates in the background; not in debug builds, which have no release.
pub fn watch<R: Runtime>(app: &AppHandle<R>) {
    if cfg!(debug_assertions) {
        return;
    }
    let app = app.clone();
    thread::spawn(move || {
        loop {
            tauri::async_runtime::block_on(check(&app));
            thread::sleep(CHECK_INTERVAL);
        }
    });
}

async fn check<R: Runtime>(app: &AppHandle<R>) {
    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(error) => Err(error),
    };
    match found {
        Ok(update) => {
            let changed = {
                let state = app.state::<AppState>();
                let mut inner = state.lock();
                let changed = inner.update.as_ref().map(|u| &u.version)
                    != update.as_ref().map(|u| &u.version);
                inner.update = update;
                changed
            };
            if changed {
                tray::refresh(app);
            }
        }
        Err(error) => eprintln!("userhop: could not look for updates: {error}"),
    }
}

/// Downloads and installs the found update, then restarts UserHop.
pub fn install<R: Runtime>(app: &AppHandle<R>) {
    let Some(update) = app.state::<AppState>().lock().update.clone() else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        match update.download_and_install(|_, _| {}, || {}).await {
            Ok(()) => app.restart(),
            Err(error) => eprintln!("userhop: could not install the update: {error}"),
        }
    });
}
