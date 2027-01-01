import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import de from '../locales/de.json'
import en from '../locales/en.json'

// The same files as the Rust side (rust-i18n), so placeholders use its `%{name}`.
const i18n = i18next.createInstance()

void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en } },
  // Replaced by the locale UserHop resolved, as soon as the settings arrive.
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { prefix: '%{', suffix: '}', escapeValue: false },
  initAsync: false,
})

export default i18n
