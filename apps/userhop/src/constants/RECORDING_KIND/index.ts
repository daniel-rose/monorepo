// What a key press means while a shortcut is being recorded.
const RECORDING_KIND = {
  /** Only modifiers so far. */
  pending: 'pending',
  /** Escape: stop without a change. */
  cancel: 'cancel',
  /** A key without ⌘, ⌥ or ⌃. */
  modifierRequired: 'modifierRequired',
  shortcut: 'shortcut',
} as const

export default RECORDING_KIND
