//! What the settings window can ask of UserHop. Every change returns the new view.

use serde::Serialize;
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_global_shortcut::Shortcut;
use tauri_plugin_opener::OpenerExt;
use ts_rs::TS;

use crate::accounts::Account;
use crate::language::{self, LanguageSetting, Locale};
use crate::settings::Settings;
use crate::shortcuts::{self, ShortcutError};
use crate::state::{AppState, Inner};
use crate::{actions, autostart, registration, store, system_shortcuts, tray, window};

/// System Settings → Touch ID & Password.
const TOUCH_ID_SETTINGS: &str = "x-apple.systempreferences:com.apple.Touch-ID-Settings.extension";

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SettingsView {
    pub locale: Locale,
    pub language: LanguageSetting,
    pub autostart: bool,
    pub targets: Vec<TargetView>,
    /// Accounts that are no target yet, with the shortcut they would get.
    pub addable: Vec<AddableAccount>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TargetView {
    pub uid: u32,
    /// The account's full name, or the last one known once it is gone.
    pub full_name: String,
    /// None once the account was removed from this Mac.
    pub account: Option<Account>,
    pub shortcut: Option<String>,
}

#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AddableAccount {
    pub account: Account,
    pub suggestion: Option<String>,
}

#[derive(Debug, Serialize, TS, thiserror::Error)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum CommandError {
    #[error("this is no shortcut")]
    InvalidShortcut,
    #[error("the shortcut needs a modifier")]
    ModifierRequired,
    #[error("target {uid} already has this shortcut")]
    TakenByTarget { uid: u32 },
    #[error("macOS uses this shortcut")]
    TakenBySystem,
    #[error("another app uses this shortcut")]
    Unavailable,
    #[error("the account does not exist or is no target")]
    UnknownAccount,
    #[error("launch at login: {message}")]
    Autostart { message: String },
    #[error("saving the settings: {message}")]
    Storage { message: String },
    #[error("opening System Settings: {message}")]
    SystemSettings { message: String },
}

impl From<ShortcutError> for CommandError {
    fn from(error: ShortcutError) -> Self {
        match error {
            ShortcutError::Invalid => CommandError::InvalidShortcut,
            ShortcutError::ModifierRequired => CommandError::ModifierRequired,
        }
    }
}

type CommandResult = Result<SettingsView, CommandError>;

#[tauri::command]
pub fn get_settings<R: Runtime>(app: AppHandle<R>, state: State<'_, AppState>) -> SettingsView {
    actions::refresh_accounts(&app);
    view(&state.lock())
}

#[tauri::command]
pub fn add_target<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AppState>,
    uid: u32,
) -> CommandResult {
    actions::refresh_accounts(&app);
    commit(&app, &state, |inner| {
        let full_name = inner
            .account(uid)
            .ok_or(CommandError::UnknownAccount)?
            .full_name
            .clone();
        let system = system_shortcuts::load();
        let suggestion = shortcuts::candidates(&full_name)
            .find(|candidate| {
                is_free(&inner.settings, uid, *candidate, &system)
                    && registration::try_register(&app, *candidate)
            })
            .map(shortcuts::canonical);
        inner.settings.add(uid, &full_name, suggestion);
        Ok(())
    })
}

#[tauri::command]
pub fn remove_target<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AppState>,
    uid: u32,
) -> CommandResult {
    commit(&app, &state, |inner| {
        inner.settings.remove(uid);
        Ok(())
    })
}

#[tauri::command]
pub fn reorder_targets<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AppState>,
    uids: Vec<u32>,
) -> CommandResult {
    commit(&app, &state, |inner| {
        inner
            .settings
            .reorder(&uids)
            .map_err(|_| CommandError::UnknownAccount)
    })
}

/// Sets the shortcut of a target, or clears it with `None`. Also ends a pause.
#[tauri::command]
pub fn set_shortcut<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AppState>,
    uid: u32,
    shortcut: Option<String>,
) -> CommandResult {
    commit(&app, &state, |inner| {
        inner.shortcuts_paused = false;
        let shortcut = match shortcut {
            None => None,
            Some(input) => Some(claim(&app, &inner.settings, uid, &input)?),
        };
        if !inner.settings.set_shortcut(uid, shortcut) {
            return Err(CommandError::UnknownAccount);
        }
        Ok(())
    })
}

#[tauri::command]
pub fn set_language<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, AppState>,
    language: LanguageSetting,
) -> CommandResult {
    let result = commit(&app, &state, |inner| {
        inner.settings.language = language;
        Ok(())
    });
    let saved = state.lock().settings.language;
    apply_language(saved);
    window::retitle(&app);
    tray::refresh(&app);
    result
}

#[tauri::command]
pub fn set_autostart(state: State<'_, AppState>, enabled: bool) -> CommandResult {
    autostart::set(enabled).map_err(|error| CommandError::Autostart {
        message: error.to_string(),
    })?;
    Ok(view(&state.lock()))
}

/// Stops the shortcuts from switching while the window records a new one.
#[tauri::command]
pub fn pause_shortcuts<R: Runtime>(app: AppHandle<R>, state: State<'_, AppState>, paused: bool) {
    let mut inner = state.lock();
    inner.shortcuts_paused = paused;
    registration::sync(&app, &inner.settings, paused);
}

#[tauri::command]
pub fn open_touch_id_settings<R: Runtime>(app: AppHandle<R>) -> Result<(), CommandError> {
    app.opener()
        .open_url(TOUCH_ID_SETTINGS, None::<&str>)
        .map_err(|error| CommandError::SystemSettings {
            message: error.to_string(),
        })
}

pub fn apply_language(setting: LanguageSetting) {
    let system = language::system_locale();
    rust_i18n::set_locale(language::resolve(setting, system.as_deref()).code());
}

/// Applies a change, saves it and brings registrations and menu up to date. A change
/// that fails, or cannot be saved, leaves the settings as they were.
fn commit<R: Runtime>(
    app: &AppHandle<R>,
    state: &State<'_, AppState>,
    change: impl FnOnce(&mut Inner) -> Result<(), CommandError>,
) -> CommandResult {
    let view = {
        let mut inner = state.lock();
        let before = inner.settings.clone();
        let changed = change(&mut inner).and_then(|()| {
            store::save(app, &inner.settings).map_err(|message| CommandError::Storage { message })
        });
        if let Err(error) = changed {
            inner.settings = before;
            registration::sync(app, &inner.settings, inner.shortcuts_paused);
            return Err(error);
        }
        registration::sync(app, &inner.settings, inner.shortcuts_paused);
        view(&inner)
    };
    tray::refresh(app);
    Ok(view)
}

/// Checks a recorded shortcut and registers it; its canonical spelling if it is free.
fn claim<R: Runtime>(
    app: &AppHandle<R>,
    settings: &Settings,
    uid: u32,
    input: &str,
) -> Result<String, CommandError> {
    let shortcut = shortcuts::parse(input)?;
    let canonical = shortcuts::canonical(shortcut);
    if let Some(owner) = settings.owner_of(&canonical, uid) {
        return Err(CommandError::TakenByTarget { uid: owner });
    }
    if system_shortcuts::load().contains(&shortcut) {
        return Err(CommandError::TakenBySystem);
    }
    if !registration::try_register(app, shortcut) {
        return Err(CommandError::Unavailable);
    }
    Ok(canonical)
}

fn is_free(settings: &Settings, uid: u32, shortcut: Shortcut, system: &[Shortcut]) -> bool {
    settings
        .owner_of(&shortcuts::canonical(shortcut), uid)
        .is_none()
        && !system.contains(&shortcut)
}

fn view(inner: &Inner) -> SettingsView {
    let system = system_shortcuts::load();
    let targets = inner
        .settings
        .targets
        .iter()
        .map(|target| {
            let account = inner.account(target.uid).cloned();
            TargetView {
                uid: target.uid,
                full_name: account.as_ref().map_or_else(
                    || target.full_name.clone(),
                    |account| account.full_name.clone(),
                ),
                account,
                shortcut: target.shortcut.clone(),
            }
        })
        .collect();
    let addable = inner
        .accounts
        .iter()
        .filter(|account| inner.settings.target(account.uid).is_none())
        .map(|account| AddableAccount {
            account: account.clone(),
            suggestion: shortcuts::candidates(&account.full_name)
                .find(|candidate| is_free(&inner.settings, account.uid, *candidate, &system))
                .map(shortcuts::canonical),
        })
        .collect();
    SettingsView {
        locale: current_locale(inner.settings.language),
        language: inner.settings.language,
        autostart: autostart::is_enabled(),
        targets,
        addable,
    }
}

fn current_locale(setting: LanguageSetting) -> Locale {
    language::resolve(setting, language::system_locale().as_deref())
}
