//! What UserHop does when a menu item is clicked or a shortcut is pressed.

use std::thread;

use rust_i18n::t;
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_global_shortcut::Shortcut;
use tauri_plugin_notification::NotificationExt;

use crate::menu::MenuAction;
use crate::state::AppState;
use crate::{accounts, registration, switcher, tray, updates, window};

const NOTIFICATION_TITLE: &str = "UserHop";

pub fn run<R: Runtime>(app: &AppHandle<R>, action: MenuAction) {
    match action {
        MenuAction::Switch(uid) => switch_to(app, uid),
        MenuAction::Setup | MenuAction::Settings => window::open_settings(app),
        MenuAction::InstallUpdate => updates::install(app),
        MenuAction::Quit => app.exit(0),
    }
}

pub fn on_shortcut<R: Runtime>(app: &AppHandle<R>, shortcut: &Shortcut) {
    let pressed = registration::pressed(shortcut);
    let uid = {
        let state = app.state::<AppState>();
        let inner = state.lock();
        if inner.shortcuts_paused {
            return;
        }
        inner
            .settings
            .targets
            .iter()
            .find(|target| target.shortcut.as_deref() == Some(pressed.as_str()))
            .map(|target| target.uid)
    };
    if let Some(uid) = uid {
        switch_to(app, uid);
    }
}

/// Switches in the background: reading the accounts and the switch itself block.
fn switch_to<R: Runtime>(app: &AppHandle<R>, uid: u32) {
    let app = app.clone();
    thread::spawn(move || {
        let known_name = {
            let state = app.state::<AppState>();
            let inner = state.lock();
            inner.account(uid).map(|account| account.full_name.clone())
        };
        refresh_accounts(&app);
        let account = app.state::<AppState>().lock().account(uid).cloned();
        let name = known_name.unwrap_or_else(|| uid.to_string());
        match account {
            None => notify(&app, &t!("notification.accountGone", name = name)),
            Some(account) => {
                if let Err(error) = switcher::switch_to(&account) {
                    eprintln!("userhop: could not switch to {}: {error}", account.name);
                    notify(
                        &app,
                        &t!("notification.switchFailed", name = account.full_name),
                    );
                }
            }
        }
    });
}

/// Reads the accounts again; the menu follows if one was added or removed.
pub fn refresh_accounts<R: Runtime>(app: &AppHandle<R>) {
    let Ok(accounts) = accounts::others() else {
        return;
    };
    let changed = {
        let state = app.state::<AppState>();
        let mut inner = state.lock();
        let changed = inner.accounts != accounts;
        inner.accounts = accounts;
        changed
    };
    if changed {
        tray::refresh(app);
    }
}

fn notify<R: Runtime>(app: &AppHandle<R>, body: &str) {
    let shown = app
        .notification()
        .builder()
        .title(NOTIFICATION_TITLE)
        .body(body)
        .show();
    if let Err(error) = shown {
        eprintln!("userhop: could not show a notification: {error}");
    }
}
