import type { SettingsView } from '../../../src/bindings/SettingsView'

const FELIX = { uid: 501, name: 'felixmuster', fullName: 'Felix Muster' }
const ANNA = { uid: 503, name: 'annamuster', fullName: 'Anna Muster' }
const ALEX = { uid: 504, name: 'alexbecker', fullName: 'Alex Becker' }

/** A German window with Felix and Anna as targets and Alex left to add. */
const settingsView = (overrides: Partial<SettingsView> = {}): SettingsView => ({
  locale: 'de',
  language: 'system',
  autostart: true,
  targets: [
    {
      uid: FELIX.uid,
      fullName: FELIX.fullName,
      account: FELIX,
      shortcut: 'control+alt+super+KeyF',
    },
    {
      uid: ANNA.uid,
      fullName: ANNA.fullName,
      account: ANNA,
      shortcut: 'control+alt+super+KeyA',
    },
  ],
  addable: [{ account: ALEX, suggestion: 'control+alt+super+Digit1' }],
  ...overrides,
})

export default settingsView
