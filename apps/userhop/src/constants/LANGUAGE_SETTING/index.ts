import type { LanguageSetting } from '../../bindings/LanguageSetting'

// The choices of the language menu, in menu order.
const LANGUAGE_SETTING = {
  system: 'system',
  de: 'de',
  en: 'en',
} as const satisfies Record<LanguageSetting, LanguageSetting>

export default LANGUAGE_SETTING
