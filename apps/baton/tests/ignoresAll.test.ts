import { describe, expect, it } from 'vitest'

import ignoresAll from '../mod/hooks/ignoresAll'

describe('ignoresAll', () => {
  it.each(['*\n', '  *  ', '# baton\n*\n!keep\n', '*'])(
    'finds the line "*" in %j',
    text => {
      expect(ignoresAll(text)).toBe(true)
    }
  )

  it.each(['', '\n', '# *\n', '*.md\n', 'notes.json\n'])(
    'finds none in %j',
    text => {
      expect(ignoresAll(text)).toBe(false)
    }
  )
})
