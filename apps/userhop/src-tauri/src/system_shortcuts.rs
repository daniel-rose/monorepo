//! The keyboard shortcuts macOS itself uses (System Settings → Keyboard → Keyboard
//! Shortcuts), so UserHop does not suggest one of them. Best effort: macOS keeps only
//! the shortcuts there that the person has ever touched, and no API reports what other
//! apps use.

use std::path::PathBuf;

use plist::Value;
use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut};

const PREFERENCES: &str = "Library/Preferences/com.apple.symbolichotkeys.plist";
const HOT_KEYS: &str = "AppleSymbolicHotKeys";
const SHIFT_MASK: u64 = 1 << 17;
const CONTROL_MASK: u64 = 1 << 18;
const OPTION_MASK: u64 = 1 << 19;
const COMMAND_MASK: u64 = 1 << 20;

/// macOS virtual key codes (`kVK_*` in Carbon's Events.h) and their keys.
const KEY_CODES: [(u64, Code); 64] = [
    (0x00, Code::KeyA),
    (0x01, Code::KeyS),
    (0x02, Code::KeyD),
    (0x03, Code::KeyF),
    (0x04, Code::KeyH),
    (0x05, Code::KeyG),
    (0x06, Code::KeyZ),
    (0x07, Code::KeyX),
    (0x08, Code::KeyC),
    (0x09, Code::KeyV),
    (0x0B, Code::KeyB),
    (0x0C, Code::KeyQ),
    (0x0D, Code::KeyW),
    (0x0E, Code::KeyE),
    (0x0F, Code::KeyR),
    (0x10, Code::KeyY),
    (0x11, Code::KeyT),
    (0x12, Code::Digit1),
    (0x13, Code::Digit2),
    (0x14, Code::Digit3),
    (0x15, Code::Digit4),
    (0x16, Code::Digit6),
    (0x17, Code::Digit5),
    (0x18, Code::Equal),
    (0x19, Code::Digit9),
    (0x1A, Code::Digit7),
    (0x1B, Code::Minus),
    (0x1C, Code::Digit8),
    (0x1D, Code::Digit0),
    (0x1E, Code::BracketRight),
    (0x1F, Code::KeyO),
    (0x20, Code::KeyU),
    (0x21, Code::BracketLeft),
    (0x22, Code::KeyI),
    (0x23, Code::KeyP),
    (0x24, Code::Enter),
    (0x25, Code::KeyL),
    (0x26, Code::KeyJ),
    (0x27, Code::Quote),
    (0x28, Code::KeyK),
    (0x29, Code::Semicolon),
    (0x2A, Code::Backslash),
    (0x2B, Code::Comma),
    (0x2C, Code::Slash),
    (0x2D, Code::KeyN),
    (0x2E, Code::KeyM),
    (0x2F, Code::Period),
    (0x30, Code::Tab),
    (0x31, Code::Space),
    (0x32, Code::Backquote),
    (0x33, Code::Backspace),
    (0x35, Code::Escape),
    (0x60, Code::F5),
    (0x61, Code::F6),
    (0x62, Code::F7),
    (0x63, Code::F3),
    (0x64, Code::F8),
    (0x65, Code::F9),
    (0x67, Code::F11),
    (0x6D, Code::F10),
    (0x6F, Code::F12),
    (0x76, Code::F4),
    (0x78, Code::F2),
    (0x7A, Code::F1),
];

/// The enabled system shortcuts of the current account; empty if they cannot be read.
pub fn load() -> Vec<Shortcut> {
    let Some(home) = std::env::var_os("HOME") else {
        return Vec::new();
    };
    Value::from_file(PathBuf::from(home).join(PREFERENCES))
        .map(|preferences| parse(&preferences))
        .unwrap_or_default()
}

/// The enabled shortcuts in the symbolic hot keys preferences.
pub fn parse(preferences: &Value) -> Vec<Shortcut> {
    let Some(hot_keys) = preferences
        .as_dictionary()
        .and_then(|root| root.get(HOT_KEYS))
        .and_then(Value::as_dictionary)
    else {
        return Vec::new();
    };
    hot_keys
        .values()
        .filter_map(Value::as_dictionary)
        .filter(|entry| entry.get("enabled").is_some_and(is_true))
        .filter_map(|entry| {
            let parameters = entry
                .get("value")?
                .as_dictionary()?
                .get("parameters")?
                .as_array()?;
            let number = |index: usize| parameters.get(index)?.as_unsigned_integer();
            shortcut_of(number(1)?, number(2)?)
        })
        .collect()
}

fn is_true(value: &Value) -> bool {
    value.as_boolean().unwrap_or(false) || value.as_unsigned_integer().is_some_and(|n| n != 0)
}

fn shortcut_of(key_code: u64, modifier_mask: u64) -> Option<Shortcut> {
    let (_, key) = KEY_CODES.iter().find(|(code, _)| *code == key_code)?;
    let mut mods = Modifiers::empty();
    for (mask, modifier) in [
        (SHIFT_MASK, Modifiers::SHIFT),
        (CONTROL_MASK, Modifiers::CONTROL),
        (OPTION_MASK, Modifiers::ALT),
        (COMMAND_MASK, Modifiers::SUPER),
    ] {
        if modifier_mask & mask != 0 {
            mods |= modifier;
        }
    }
    Some(Shortcut::new(Some(mods), *key))
}

#[cfg(test)]
mod tests {
    use super::*;

    const PREFERENCES_XML: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>AppleSymbolicHotKeys</key>
  <dict>
    <key>28</key>
    <dict>
      <key>enabled</key><true/>
      <key>value</key>
      <dict>
        <key>parameters</key><array><integer>51</integer><integer>20</integer><integer>1179648</integer></array>
        <key>type</key><string>standard</string>
      </dict>
    </dict>
    <key>64</key>
    <dict>
      <key>enabled</key><false/>
      <key>value</key>
      <dict>
        <key>parameters</key><array><integer>32</integer><integer>49</integer><integer>1048576</integer></array>
      </dict>
    </dict>
    <key>60</key>
    <dict>
      <key>enabled</key><integer>1</integer>
      <key>value</key>
      <dict>
        <key>parameters</key><array><integer>32</integer><integer>49</integer><integer>262144</integer></array>
      </dict>
    </dict>
    <key>73</key>
    <dict>
      <key>enabled</key><true/>
    </dict>
    <key>99</key>
    <dict>
      <key>enabled</key><true/>
      <key>value</key>
      <dict>
        <key>parameters</key><array><integer>65535</integer><integer>65535</integer><integer>0</integer></array>
      </dict>
    </dict>
  </dict>
</dict>
</plist>"#;

    fn parsed() -> Vec<String> {
        let preferences = Value::from_reader_xml(PREFERENCES_XML.as_bytes()).unwrap();
        let mut shortcuts: Vec<_> = parse(&preferences)
            .into_iter()
            .map(Shortcut::into_string)
            .collect();
        shortcuts.sort();
        shortcuts
    }

    #[test]
    fn reads_the_enabled_shortcuts() {
        // 28: ⇧⌘3 (screenshot); 60: ⌃Space (previous input source).
        assert_eq!(parsed(), ["control+Space", "shift+super+Digit3"]);
    }

    #[test]
    fn reads_nothing_from_other_files() {
        assert!(parse(&Value::Boolean(true)).is_empty());
    }
}
