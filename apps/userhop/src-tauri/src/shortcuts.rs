//! Shortcuts of targets: what counts as one, and which one to suggest for a new target.

use tauri_plugin_global_shortcut::{Modifiers, Shortcut};

/// A shortcut needs one of these; Shift alone would take over normal typing.
const REQUIRED_MODIFIERS: Modifiers = Modifiers::CONTROL
    .union(Modifiers::ALT)
    .union(Modifiers::SUPER);
/// Suggestions are ⌃⌥⌘ plus a key, a combination apps rarely use.
const SUGGESTED_MODIFIERS: &str = "control+alt+super";
const FALLBACK_KEYS: [&str; 9] = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

#[derive(Debug, PartialEq, Eq)]
pub enum ShortcutError {
    Invalid,
    ModifierRequired,
}

/// Parses a shortcut such as `Control+Alt+Super+KeyF` and checks it has a modifier.
pub fn parse(input: &str) -> Result<Shortcut, ShortcutError> {
    let shortcut: Shortcut = input.parse().map_err(|_| ShortcutError::Invalid)?;
    if !shortcut.mods.intersects(REQUIRED_MODIFIERS) {
        return Err(ShortcutError::ModifierRequired);
    }
    Ok(shortcut)
}

/// The one spelling a shortcut is stored in, e.g. `control+alt+super+KeyF`.
pub fn canonical(shortcut: Shortcut) -> String {
    shortcut.into_string()
}

/// Shortcuts to suggest for an account, best first: ⌃⌥⌘ and the initial of its full
/// name, then ⌃⌥⌘1 to ⌃⌥⌘9.
pub fn candidates(full_name: &str) -> impl Iterator<Item = Shortcut> {
    let initial = full_name
        .chars()
        .next()
        .filter(char::is_ascii_alphabetic)
        .map(|letter| letter.to_ascii_uppercase().to_string());
    initial
        .into_iter()
        .chain(FALLBACK_KEYS.iter().map(ToString::to_string))
        .filter_map(|key| format!("{SUGGESTED_MODIFIERS}+{key}").parse().ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_canonicalises() {
        let shortcut = parse("Control+Alt+Super+KeyF").unwrap();
        assert_eq!(canonical(shortcut), "control+alt+super+KeyF");
        assert_eq!(
            canonical(parse("super+alt+control+f").unwrap()),
            "control+alt+super+KeyF"
        );
    }

    #[test]
    fn requires_a_modifier_other_than_shift() {
        assert_eq!(parse("KeyF"), Err(ShortcutError::ModifierRequired));
        assert_eq!(parse("Shift+KeyF"), Err(ShortcutError::ModifierRequired));
        assert!(parse("Shift+Alt+KeyF").is_ok());
    }

    #[test]
    fn rejects_what_is_no_shortcut() {
        assert_eq!(parse("Control+"), Err(ShortcutError::Invalid));
        assert_eq!(parse("Control+Banana"), Err(ShortcutError::Invalid));
    }

    #[test]
    fn suggests_the_initial_first_then_digits() {
        let suggested: Vec<_> = candidates("felix Muster").map(canonical).take(3).collect();
        assert_eq!(
            suggested,
            [
                "control+alt+super+KeyF",
                "control+alt+super+Digit1",
                "control+alt+super+Digit2"
            ]
        );
    }

    #[test]
    fn suggests_digits_when_the_initial_is_no_ascii_letter() {
        let first = candidates("Ölaf").map(canonical).next();
        assert_eq!(first.as_deref(), Some("control+alt+super+Digit1"));
        assert_eq!(candidates("").count(), FALLBACK_KEYS.len());
    }
}
