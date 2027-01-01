//! Which language UserHop speaks: the person's choice, or the system's.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The language chosen in the settings.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum LanguageSetting {
    #[default]
    System,
    De,
    En,
}

/// A language UserHop has texts for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Locale {
    De,
    En,
}

impl Locale {
    pub fn code(self) -> &'static str {
        match self {
            Locale::De => "de",
            Locale::En => "en",
        }
    }
}

/// The locale to speak; any system language but German falls back to English.
pub fn resolve(setting: LanguageSetting, system_locale: Option<&str>) -> Locale {
    match setting {
        LanguageSetting::De => Locale::De,
        LanguageSetting::En => Locale::En,
        LanguageSetting::System => match system_locale.map(primary_language) {
            Some(language) if language.eq_ignore_ascii_case("de") => Locale::De,
            _ => Locale::En,
        },
    }
}

/// The locale of the system, e.g. `de-DE`.
pub fn system_locale() -> Option<String> {
    sys_locale::get_locale()
}

fn primary_language(locale: &str) -> &str {
    locale.split(['-', '_']).next().unwrap_or(locale)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_chosen_language_wins_over_the_system() {
        assert_eq!(resolve(LanguageSetting::En, Some("de-DE")), Locale::En);
        assert_eq!(resolve(LanguageSetting::De, Some("en-US")), Locale::De);
    }

    #[test]
    fn system_follows_german_variants() {
        for locale in ["de", "de-DE", "de_AT", "DE-ch"] {
            assert_eq!(resolve(LanguageSetting::System, Some(locale)), Locale::De);
        }
    }

    #[test]
    fn system_falls_back_to_english() {
        assert_eq!(resolve(LanguageSetting::System, Some("fr-FR")), Locale::En);
        assert_eq!(resolve(LanguageSetting::System, Some("en-GB")), Locale::En);
        assert_eq!(resolve(LanguageSetting::System, None), Locale::En);
    }
}
