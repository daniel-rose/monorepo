//! Switching to another account through the private login.framework, the way the
//! user menu in Control Center does (see docs/adr/0001).

use core_foundation::array::CFArray;
use core_foundation::base::TCFType;
use core_foundation::dictionary::{CFDictionary, CFDictionaryRef};
use core_foundation::string::CFString;
use libloading::{Library, Symbol};

use crate::accounts::{ATTR_RECORD_NAME, ATTR_UNIQUE_ID, Account};

const LOGIN_FRAMEWORK: &str = "/System/Library/PrivateFrameworks/login.framework/Versions/A/login";
const SWITCH_TO_USER: &[u8] = b"SACSwitchToUser\0";
const SUCCESS: i32 = 0;

/// `int SACSwitchToUser(CFDictionaryRef inUserAttributes)`: takes the account's
/// directory attributes and hands them to loginwindow's Fast User Switching.
type SwitchToUser = unsafe extern "C" fn(CFDictionaryRef) -> i32;

#[derive(Debug, thiserror::Error)]
pub enum SwitchError {
    #[error("login.framework could not be loaded: {0}")]
    Framework(libloading::Error),
    #[error("login.framework has no SACSwitchToUser: {0}")]
    Function(libloading::Error),
    #[error("SACSwitchToUser returned {0}")]
    Refused(i32),
}

/// Hands the screen to the account; macOS then asks for its password or Touch ID.
pub fn switch_to(account: &Account) -> Result<(), SwitchError> {
    let attributes = directory_attributes(account);
    // SAFETY: login.framework is a system library whose initialisers have no
    // preconditions; the symbol is looked up by name and called with the signature
    // the function checks for (a CFDictionary), which outlives the call.
    unsafe {
        let library = Library::new(LOGIN_FRAMEWORK).map_err(SwitchError::Framework)?;
        let switch_to_user: Symbol<SwitchToUser> =
            library.get(SWITCH_TO_USER).map_err(SwitchError::Function)?;
        match switch_to_user(attributes.as_concrete_TypeRef()) {
            SUCCESS => Ok(()),
            code => Err(SwitchError::Refused(code)),
        }
    }
}

fn directory_attributes(account: &Account) -> CFDictionary<CFString, CFArray<CFString>> {
    let values = |value: &str| CFArray::from_CFTypes(&[CFString::new(value)]);
    CFDictionary::from_CFType_pairs(&[
        (CFString::new(ATTR_RECORD_NAME), values(&account.name)),
        (
            CFString::new(ATTR_UNIQUE_ID),
            values(&account.uid.to_string()),
        ),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn describes_the_account_by_short_name_and_id() {
        let account = Account {
            uid: 501,
            name: "felixmuster".into(),
            full_name: "Felix Muster".into(),
        };
        let attributes = directory_attributes(&account);
        let first = |key: &str| {
            attributes
                .find(CFString::new(key))
                .and_then(|values| values.get(0).map(|value| value.to_string()))
        };
        assert_eq!(attributes.len(), 2);
        assert_eq!(first(ATTR_RECORD_NAME).as_deref(), Some("felixmuster"));
        assert_eq!(first(ATTR_UNIQUE_ID).as_deref(), Some("501"));
    }
}
