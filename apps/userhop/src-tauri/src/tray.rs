//! The menu bar icon and its menu.

use rust_i18n::t;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, Runtime};

use crate::actions;
use crate::menu::{self, MenuAction, SwitchEntry, SwitchItem};
use crate::state::AppState;

const TRAY_ID: &str = "userhop";
/// Black on transparent: macOS tints a template image for light and dark menu bars.
const TEMPLATE_ICON: &[u8] = include_bytes!("../icons/tray-template.png");
const SETTINGS_ACCELERATOR: &str = "super+Comma";
const QUIT_ACCELERATOR: &str = "super+KeyQ";

pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let menu = build_menu(app)?;
    TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(Image::from_bytes(TEMPLATE_ICON)?)
        .tooltip("UserHop")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| {
            if let Some(action) = MenuAction::from_id(event.id().as_ref()) {
                actions::run(app, action);
            }
        })
        .build(app)?;
    Ok(())
}

/// Rebuilds the menu after the targets, the language or an update changed.
pub fn refresh<R: Runtime>(app: &AppHandle<R>) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    match build_menu(app) {
        Ok(menu) => {
            if let Err(error) = tray.set_menu(Some(menu)) {
                eprintln!("userhop: could not replace the tray menu: {error}");
            }
        }
        Err(error) => eprintln!("userhop: could not build the tray menu: {error}"),
    }
}

fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    // Menu items are made on the main thread: never wait for it while holding the
    // state, which the main thread may be waiting for.
    let (entry, update_version) = {
        let state = app.state::<AppState>();
        let inner = state.lock();
        let entry = menu::switch_entry(&inner.settings.targets, &inner.accounts);
        (
            entry,
            inner.update.as_ref().map(|update| update.version.clone()),
        )
    };
    let menu = Menu::new(app)?;
    match entry {
        SwitchEntry::Setup => {
            menu.append(&item(app, MenuAction::Setup, &t!("tray.setup"), None)?)?;
        }
        SwitchEntry::Single(target) => {
            let label = t!("tray.switchTo", name = target.account.full_name);
            menu.append(&switch_item(app, &target, &label)?)?;
        }
        SwitchEntry::Several(targets) => {
            let submenu = Submenu::new(app, t!("tray.switchMenu"), true)?;
            for target in &targets {
                submenu.append(&switch_item(app, target, &target.account.full_name)?)?;
            }
            menu.append(&submenu)?;
        }
    }
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    if let Some(version) = update_version {
        let label = t!("tray.installUpdate", version = version);
        menu.append(&item(app, MenuAction::InstallUpdate, &label, None)?)?;
    }
    menu.append(&item(
        app,
        MenuAction::Settings,
        &t!("tray.settings"),
        Some(SETTINGS_ACCELERATOR),
    )?)?;
    menu.append(&item(
        app,
        MenuAction::Quit,
        &t!("tray.quit"),
        Some(QUIT_ACCELERATOR),
    )?)?;
    Ok(menu)
}

fn switch_item<R: Runtime>(
    app: &AppHandle<R>,
    target: &SwitchItem,
    label: &str,
) -> tauri::Result<MenuItem<R>> {
    item(
        app,
        MenuAction::Switch(target.account.uid),
        label,
        target.shortcut.as_deref(),
    )
}

fn item<R: Runtime>(
    app: &AppHandle<R>,
    action: MenuAction,
    label: &str,
    accelerator: Option<&str>,
) -> tauri::Result<MenuItem<R>> {
    MenuItem::with_id(app, action.id(), label, true, accelerator)
}
