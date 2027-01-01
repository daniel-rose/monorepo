import { describe, expect, test } from 'vitest'
import { formatShortcut } from '../../../src/shortcut'

describe('formatShortcut', () => {
  test('shows modifiers in macOS order with the key last', () => {
    expect(formatShortcut('control+alt+super+KeyF')).toBe('⌃⌥⌘F')
    expect(formatShortcut('super+shift+alt+control+Digit1')).toBe('⌃⌥⇧⌘1')
  })

  test('accepts the spelling of a recorded shortcut', () => {
    expect(formatShortcut('Control+Alt+Super+KeyF')).toBe('⌃⌥⌘F')
  })

  test('shows keys by their symbol', () => {
    expect(formatShortcut('super+Comma')).toBe('⌘,')
    expect(formatShortcut('alt+Space')).toBe('⌥Space')
    expect(formatShortcut('control+ArrowUp')).toBe('⌃↑')
    expect(formatShortcut('control+F5')).toBe('⌃F5')
  })
})
