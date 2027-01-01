import { describe, expect, test } from 'vitest'
import { fromKeyboardEvent } from '../../../src/shortcut'

const press = (
  code: string,
  modifiers: Partial<
    Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>
  > = {}
) =>
  fromKeyboardEvent({
    code,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...modifiers,
  })

describe('fromKeyboardEvent', () => {
  test('spells a shortcut the way global-hotkey parses it', () => {
    expect(
      press('KeyF', { ctrlKey: true, altKey: true, metaKey: true })
    ).toEqual({ kind: 'shortcut', shortcut: 'Control+Alt+Super+KeyF' })
    expect(press('Digit1', { shiftKey: true, metaKey: true })).toEqual({
      kind: 'shortcut',
      shortcut: 'Shift+Super+Digit1',
    })
  })

  test('waits while only modifiers are down', () => {
    expect(press('MetaLeft', { metaKey: true })).toEqual({ kind: 'pending' })
    expect(press('ShiftRight', { shiftKey: true })).toEqual({
      kind: 'pending',
    })
  })

  test('cancels on Escape alone', () => {
    expect(press('Escape')).toEqual({ kind: 'cancel' })
  })

  test('needs ⌘, ⌥ or ⌃', () => {
    expect(press('KeyF')).toEqual({ kind: 'modifierRequired' })
    expect(press('KeyF', { shiftKey: true })).toEqual({
      kind: 'modifierRequired',
    })
    expect(press('Escape', { shiftKey: true })).toEqual({
      kind: 'modifierRequired',
    })
  })

  test('takes Escape with a modifier as a shortcut', () => {
    expect(press('Escape', { altKey: true })).toEqual({
      kind: 'shortcut',
      shortcut: 'Alt+Escape',
    })
  })
})
