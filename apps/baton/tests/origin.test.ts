import { describe, expect, it } from 'vitest'

import appendTyped from '../mod/hooks/appendTyped'
import isTypedSubmission from '../mod/hooks/isTypedSubmission'

describe('isTypedSubmission', () => {
  it.each(['composer', 'bridge'])('learns from %s', kind => {
    expect(isTypedSubmission({ origin: { kind } })).toBe(true)
  })

  it.each([
    'plugin',
    'sdk',
    'task-notification',
    'peer',
    'scheduled',
    'unclassified',
  ])('never from %s', kind => {
    expect(isTypedSubmission({ origin: { kind } })).toBe(false)
  })

  it('never from a prompt the person does not see as typed', () => {
    expect(
      isTypedSubmission({ origin: { kind: 'composer' }, isMeta: true })
    ).toBe(false)
  })

  it('never from a slash command', () => {
    expect(
      isTypedSubmission({
        origin: { kind: 'composer' },
        command: { name: 'baton', args: 'remember x' },
      })
    ).toBe(false)
  })

  it('never without an origin', () => {
    expect(isTypedSubmission({})).toBe(false)
  })
})

describe('appendTyped', () => {
  it('keeps the newest messages within the bound', () => {
    expect(appendTyped(['aaaa', 'bbbb'], 'cccc', 9)).toEqual(['bbbb', 'cccc'])
  })

  it('keeps the head of one message longer than the bound', () => {
    expect(appendTyped(['aa'], 'abcdefghij', 4)).toEqual(['abcd'])
  })
})
