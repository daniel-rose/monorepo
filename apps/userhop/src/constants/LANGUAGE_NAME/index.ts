import type { Locale } from '../../bindings/Locale'

// A language is named in that language, whatever the window speaks.
const LANGUAGE_NAME = {
  de: 'Deutsch',
  en: 'English',
} as const satisfies Record<Locale, string>

export default LANGUAGE_NAME
