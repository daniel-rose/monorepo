// KeyboardEvent.code of the modifier keys themselves: pressing one alone starts a
// shortcut, it does not end the recording.
const MODIFIER_CODE = [
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
  'Fn',
] as const

export default MODIFIER_CODE
