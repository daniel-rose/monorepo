//! What UserHop holds in memory while it runs.

use std::sync::{Mutex, MutexGuard};

use tauri_plugin_updater::Update;

use crate::accounts::Account;
use crate::settings::Settings;

pub struct Inner {
    pub settings: Settings,
    /// The accounts of this Mac but the current one, as last read.
    pub accounts: Vec<Account>,
    /// While a shortcut is being recorded, no shortcut switches.
    pub shortcuts_paused: bool,
    pub update: Option<Update>,
}

pub struct AppState(Mutex<Inner>);

impl AppState {
    pub fn new(settings: Settings, accounts: Vec<Account>) -> Self {
        AppState(Mutex::new(Inner {
            settings,
            accounts,
            shortcuts_paused: false,
            update: None,
        }))
    }

    pub fn lock(&self) -> MutexGuard<'_, Inner> {
        // A panic while holding the lock leaves plain data behind: keep using it.
        self.0
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

impl Inner {
    pub fn account(&self, uid: u32) -> Option<&Account> {
        self.accounts.iter().find(|account| account.uid == uid)
    }
}
