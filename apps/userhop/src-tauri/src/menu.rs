//! What the tray menu offers, independent of how it is drawn.

use crate::accounts::Account;
use crate::settings::Target;

const SWITCH_PREFIX: &str = "switch:";
const SETUP: &str = "setup";
const SETTINGS: &str = "settings";
const INSTALL_UPDATE: &str = "install-update";
const QUIT: &str = "quit";

/// A target the menu can switch to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SwitchItem {
    pub account: Account,
    pub shortcut: Option<String>,
}

/// The top of the menu, which depends on how many targets there are.
#[derive(Debug, PartialEq, Eq)]
pub enum SwitchEntry {
    /// No target yet: an item that opens the settings.
    Setup,
    /// One target: "Switch to Felix Muster".
    Single(SwitchItem),
    /// Several targets: a "Switch To" submenu.
    Several(Vec<SwitchItem>),
}

/// The targets whose account still exists, in the person's order.
pub fn switch_entry(targets: &[Target], accounts: &[Account]) -> SwitchEntry {
    let mut items: Vec<SwitchItem> = targets
        .iter()
        .filter_map(|target| {
            let account = accounts.iter().find(|account| account.uid == target.uid)?;
            Some(SwitchItem {
                account: account.clone(),
                shortcut: target.shortcut.clone(),
            })
        })
        .collect();
    match items.len() {
        0 => SwitchEntry::Setup,
        1 => SwitchEntry::Single(items.remove(0)),
        _ => SwitchEntry::Several(items),
    }
}

/// What a click on a menu item does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MenuAction {
    Switch(u32),
    Setup,
    Settings,
    InstallUpdate,
    Quit,
}

impl MenuAction {
    pub fn id(self) -> String {
        match self {
            MenuAction::Switch(uid) => format!("{SWITCH_PREFIX}{uid}"),
            MenuAction::Setup => SETUP.into(),
            MenuAction::Settings => SETTINGS.into(),
            MenuAction::InstallUpdate => INSTALL_UPDATE.into(),
            MenuAction::Quit => QUIT.into(),
        }
    }

    pub fn from_id(id: &str) -> Option<Self> {
        if let Some(uid) = id.strip_prefix(SWITCH_PREFIX) {
            return uid.parse().ok().map(MenuAction::Switch);
        }
        match id {
            SETUP => Some(MenuAction::Setup),
            SETTINGS => Some(MenuAction::Settings),
            INSTALL_UPDATE => Some(MenuAction::InstallUpdate),
            QUIT => Some(MenuAction::Quit),
            _ => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn account(uid: u32, full_name: &str) -> Account {
        Account {
            uid,
            name: full_name.to_lowercase().replace(' ', ""),
            full_name: full_name.into(),
        }
    }

    fn target(uid: u32, shortcut: Option<&str>) -> Target {
        Target {
            uid,
            full_name: String::new(),
            shortcut: shortcut.map(Into::into),
        }
    }

    fn accounts() -> Vec<Account> {
        vec![account(501, "Felix Muster"), account(503, "Anna Muster")]
    }

    #[test]
    fn offers_setup_without_targets() {
        assert_eq!(switch_entry(&[], &accounts()), SwitchEntry::Setup);
    }

    #[test]
    fn offers_a_single_item_for_one_target() {
        let entry = switch_entry(&[target(501, Some("control+alt+super+KeyF"))], &accounts());
        assert_eq!(
            entry,
            SwitchEntry::Single(SwitchItem {
                account: account(501, "Felix Muster"),
                shortcut: Some("control+alt+super+KeyF".into()),
            })
        );
    }

    #[test]
    fn offers_a_submenu_in_the_persons_order() {
        let SwitchEntry::Several(items) =
            switch_entry(&[target(503, None), target(501, None)], &accounts())
        else {
            panic!("expected a submenu");
        };
        let uids: Vec<_> = items.iter().map(|item| item.account.uid).collect();
        assert_eq!(uids, [503, 501]);
    }

    #[test]
    fn leaves_out_targets_whose_account_is_gone() {
        let entry = switch_entry(&[target(501, None), target(777, None)], &accounts());
        assert!(matches!(entry, SwitchEntry::Single(item) if item.account.uid == 501));
        assert_eq!(
            switch_entry(&[target(777, None)], &accounts()),
            SwitchEntry::Setup
        );
    }

    #[test]
    fn round_trips_action_ids() {
        for action in [
            MenuAction::Switch(501),
            MenuAction::Setup,
            MenuAction::Settings,
            MenuAction::InstallUpdate,
            MenuAction::Quit,
        ] {
            assert_eq!(MenuAction::from_id(&action.id()), Some(action));
        }
        assert_eq!(MenuAction::from_id("switch:felix"), None);
        assert_eq!(MenuAction::from_id("about"), None);
    }
}
