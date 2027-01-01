//! The settings an account keeps for UserHop, and the changes made to them.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::language::LanguageSetting;

/// An account to switch to, with the shortcut that switches to it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Target {
    pub uid: u32,
    /// The account's full name when it was added, shown once the account is gone.
    #[serde(default)]
    pub full_name: String,
    /// In canonical spelling, see `shortcuts::canonical`.
    pub shortcut: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(default)]
    pub language: LanguageSetting,
    /// In the order the person arranged them.
    #[serde(default)]
    pub targets: Vec<Target>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct NotAPermutation;

impl Settings {
    pub fn target(&self, uid: u32) -> Option<&Target> {
        self.targets.iter().find(|target| target.uid == uid)
    }

    /// The target, other than `except`, whose shortcut this is.
    pub fn owner_of(&self, shortcut: &str, except: u32) -> Option<u32> {
        self.targets
            .iter()
            .find(|target| target.uid != except && target.shortcut.as_deref() == Some(shortcut))
            .map(|target| target.uid)
    }

    /// Adds a target at the end; false if the account already is one.
    pub fn add(&mut self, uid: u32, full_name: &str, shortcut: Option<String>) -> bool {
        if self.target(uid).is_some() {
            return false;
        }
        self.targets.push(Target {
            uid,
            full_name: full_name.into(),
            shortcut,
        });
        true
    }

    pub fn remove(&mut self, uid: u32) {
        self.targets.retain(|target| target.uid != uid);
    }

    /// Puts the targets into the order of `uids`, which must name each target once.
    pub fn reorder(&mut self, uids: &[u32]) -> Result<(), NotAPermutation> {
        let mut sorted_new = uids.to_vec();
        let mut sorted_old: Vec<u32> = self.targets.iter().map(|target| target.uid).collect();
        sorted_new.sort_unstable();
        sorted_old.sort_unstable();
        if sorted_new != sorted_old {
            return Err(NotAPermutation);
        }
        self.targets
            .sort_by_key(|target| uids.iter().position(|uid| *uid == target.uid));
        Ok(())
    }

    /// Sets or clears a target's shortcut; false if there is no such target.
    pub fn set_shortcut(&mut self, uid: u32, shortcut: Option<String>) -> bool {
        match self.targets.iter_mut().find(|target| target.uid == uid) {
            Some(target) => {
                target.shortcut = shortcut;
                true
            }
            None => false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FELIX: u32 = 501;
    const ANNA: u32 = 503;
    const ALEX: u32 = 504;

    fn settings() -> Settings {
        let mut settings = Settings::default();
        settings.add(FELIX, "Felix Muster", Some("control+alt+super+KeyF".into()));
        settings.add(ANNA, "Anna Muster", Some("control+alt+super+KeyA".into()));
        settings.add(ALEX, "Alex Becker", None);
        settings
    }

    fn order(settings: &Settings) -> Vec<u32> {
        settings.targets.iter().map(|target| target.uid).collect()
    }

    #[test]
    fn adds_each_account_once_at_the_end() {
        let mut settings = settings();
        assert!(!settings.add(FELIX, "Felix", None));
        assert_eq!(order(&settings), [FELIX, ANNA, ALEX]);
    }

    #[test]
    fn finds_the_owner_of_a_shortcut_except_the_asking_target() {
        let settings = settings();
        assert_eq!(
            settings.owner_of("control+alt+super+KeyF", ANNA),
            Some(FELIX)
        );
        assert_eq!(settings.owner_of("control+alt+super+KeyF", FELIX), None);
        assert_eq!(settings.owner_of("control+alt+super+KeyZ", ANNA), None);
    }

    #[test]
    fn reorders_only_by_a_permutation() {
        let mut settings = settings();
        assert_eq!(settings.reorder(&[ALEX, FELIX, ANNA]), Ok(()));
        assert_eq!(order(&settings), [ALEX, FELIX, ANNA]);
        assert_eq!(settings.reorder(&[ALEX, FELIX]), Err(NotAPermutation));
        assert_eq!(
            settings.reorder(&[ALEX, FELIX, FELIX]),
            Err(NotAPermutation)
        );
        assert_eq!(order(&settings), [ALEX, FELIX, ANNA]);
    }

    #[test]
    fn sets_and_clears_shortcuts_of_existing_targets() {
        let mut settings = settings();
        assert!(settings.set_shortcut(ALEX, Some("control+alt+super+Digit1".into())));
        assert!(settings.set_shortcut(FELIX, None));
        assert!(!settings.set_shortcut(42, None));
        assert_eq!(settings.target(FELIX).unwrap().shortcut, None);
    }

    #[test]
    fn removes_a_target() {
        let mut settings = settings();
        settings.remove(ANNA);
        assert_eq!(order(&settings), [FELIX, ALEX]);
    }

    #[test]
    fn reads_settings_with_missing_fields() {
        let settings: Settings = serde_json::from_str("{}").unwrap();
        assert_eq!(settings, Settings::default());
    }
}
