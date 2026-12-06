import { describe, expect, it } from 'vitest'

import ignoresAll from '../mod/hooks/ignoresAll'

describe('ignoresAll', () => {
  it.each(['*\n', '*', '*   \n', '# baton\n*\n', 'notes.json\n*\n\n# end\n'])(
    'ignores everything with %j',
    text => {
      expect(ignoresAll(text)).toBe(true)
    }
  )

  it.each([
    '',
    '\n',
    '# *\n',
    '*.md\n',
    'notes.json\n',
    // Git reads leading spaces as part of the pattern.
    '  *  \n',
    // A later rule takes a file back.
    '*\n!notes.json\n',
  ])('does not with %j', text => {
    expect(ignoresAll(text)).toBe(false)
  })
})
