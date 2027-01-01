import { CANCEL_CODE, MODIFIER_CODE, RECORDING_KIND } from '../../constants'
import type { Recording } from '../../types'

type KeyPress = Pick<
  KeyboardEvent,
  'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'
>

const isModifierCode = (code: string) =>
  (MODIFIER_CODE as readonly string[]).includes(code)

/**
 * Turns a key press into a shortcut in global-hotkey's spelling, e.g.
 * `Control+Alt+Super+KeyF`. The physical key (`code`) counts, not the character,
 * so ⌥ combinations that type special characters still work.
 */
const fromKeyboardEvent = (event: KeyPress): Recording => {
  if (isModifierCode(event.code)) {
    return { kind: RECORDING_KIND.pending }
  }
  const hasRequiredModifier = event.ctrlKey || event.altKey || event.metaKey
  if (!hasRequiredModifier && !event.shiftKey && event.code === CANCEL_CODE) {
    return { kind: RECORDING_KIND.cancel }
  }
  if (!hasRequiredModifier) {
    return { kind: RECORDING_KIND.modifierRequired }
  }
  const parts = [
    event.ctrlKey && 'Control',
    event.altKey && 'Alt',
    event.shiftKey && 'Shift',
    event.metaKey && 'Super',
    event.code,
  ].filter(Boolean)
  return { kind: RECORDING_KIND.shortcut, shortcut: parts.join('+') }
}

export default fromKeyboardEvent
