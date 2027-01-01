//! The macOS accounts of this Mac, read from the local directory with `dscl`.

use std::collections::HashMap;
use std::process::{Command, ExitStatus};

use serde::Serialize;
use ts_rs::TS;

/// macOS gives regular accounts IDs from 501 on; below are system and guest accounts.
const FIRST_REGULAR_UID: u32 = 500;
const DSCL: &str = "/usr/bin/dscl";
const SERVICE_ACCOUNT_PREFIX: char = '_';
const HIDDEN_VALUES: [&str; 3] = ["1", "yes", "true"];

pub const ATTR_RECORD_NAME: &str = "dsAttrTypeStandard:RecordName";
pub const ATTR_UNIQUE_ID: &str = "dsAttrTypeStandard:UniqueID";
const ATTR_REAL_NAME: &str = "dsAttrTypeStandard:RealName";
const ATTR_IS_HIDDEN: &str = "dsAttrTypeStandard:IsHidden";

/// A macOS account a person can log in to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Account {
    pub uid: u32,
    /// The short account name, e.g. `felixmuster`.
    pub name: String,
    /// The full name, e.g. `Felix Muster`.
    pub full_name: String,
}

#[derive(Debug, thiserror::Error)]
pub enum AccountsError {
    #[error("dscl could not run: {0}")]
    Spawn(#[from] std::io::Error),
    #[error("dscl ended with {0}")]
    Exit(ExitStatus),
    #[error("dscl printed no readable account list: {0}")]
    Parse(#[from] plist::Error),
}

/// Every regular, visible account, sorted by full name.
pub fn list() -> Result<Vec<Account>, AccountsError> {
    let output = Command::new(DSCL)
        .args([
            "-plist", ".", "-readall", "/Users", "UniqueID", "RealName", "IsHidden",
        ])
        .output()?;
    if !output.status.success() {
        return Err(AccountsError::Exit(output.status));
    }
    Ok(parse(&output.stdout)?)
}

/// The accounts in `dscl -plist … -readall /Users` output, without system, service and hidden ones.
pub fn parse(listing: &[u8]) -> Result<Vec<Account>, plist::Error> {
    let records: Vec<HashMap<String, Vec<String>>> = plist::from_bytes(listing)?;
    let mut accounts: Vec<Account> = records.iter().filter_map(account_from).collect();
    accounts.sort_by_key(|account| account.full_name.to_lowercase());
    Ok(accounts)
}

fn account_from(record: &HashMap<String, Vec<String>>) -> Option<Account> {
    let first = |key: &str| record.get(key).and_then(|values| values.first());
    let uid: u32 = first(ATTR_UNIQUE_ID)?.parse().ok()?;
    let name = first(ATTR_RECORD_NAME)?;
    let hidden = first(ATTR_IS_HIDDEN)
        .is_some_and(|value| HIDDEN_VALUES.contains(&value.to_lowercase().as_str()));
    if uid < FIRST_REGULAR_UID || name.starts_with(SERVICE_ACCOUNT_PREFIX) || hidden {
        return None;
    }
    Some(Account {
        uid,
        name: name.clone(),
        full_name: first(ATTR_REAL_NAME).unwrap_or(name).clone(),
    })
}

/// Every account but the one UserHop runs in: those it can switch to.
pub fn others() -> Result<Vec<Account>, AccountsError> {
    let current = current_uid();
    Ok(list()?
        .into_iter()
        .filter(|account| account.uid != current)
        .collect())
}

fn current_uid() -> u32 {
    // SAFETY: getuid has no preconditions and cannot fail.
    unsafe { libc::getuid() }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LISTING: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<array>
  <dict>
    <key>dsAttrTypeStandard:RealName</key><array><string>Accessory Update Daemon</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>_accessoryupdater</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>278</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:RealName</key><array><string>Unprivileged User</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>nobody</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>-2</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:RealName</key><array><string>Gast</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>Guest</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>201</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:RealName</key><array><string>Felix Muster</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>felixmuster</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>501</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:IsHidden</key><array><string>1</string></array>
    <key>dsAttrTypeStandard:RealName</key><array><string>Admin</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>admin</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>503</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:RealName</key><array><string>anna Muster</string></array>
    <key>dsAttrTypeStandard:RecordName</key><array><string>annamuster</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>502</string></array>
  </dict>
  <dict>
    <key>dsAttrTypeStandard:RecordName</key><array><string>noname</string></array>
    <key>dsAttrTypeStandard:UniqueID</key><array><string>504</string></array>
  </dict>
</array>
</plist>"#;

    #[test]
    fn keeps_regular_visible_accounts_sorted_by_full_name() {
        let accounts = parse(LISTING.as_bytes()).unwrap();
        let names: Vec<_> = accounts.iter().map(|a| a.full_name.as_str()).collect();
        assert_eq!(names, ["anna Muster", "Felix Muster", "noname"]);
    }

    #[test]
    fn falls_back_to_the_short_name_without_a_full_name() {
        let accounts = parse(LISTING.as_bytes()).unwrap();
        let noname = accounts.iter().find(|a| a.uid == 504).unwrap();
        assert_eq!(noname.full_name, "noname");
    }

    #[test]
    fn rejects_output_that_is_no_plist() {
        assert!(parse(b"not a plist").is_err());
    }
}
