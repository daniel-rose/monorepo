import { describe, expect, test } from 'vitest'
import { isCommandError } from '../../../src/errors'

describe('isCommandError', () => {
  test('recognises the errors of the commands', () => {
    expect(isCommandError({ kind: 'takenBySystem' })).toBe(true)
    expect(isCommandError({ kind: 'takenByTarget', uid: 501 })).toBe(true)
  })

  test('rejects anything else', () => {
    expect(isCommandError(new Error('boom'))).toBe(false)
    expect(isCommandError({ kind: 'somethingElse' })).toBe(false)
    expect(isCommandError('takenBySystem')).toBe(false)
    expect(isCommandError(null)).toBe(false)
  })
})
