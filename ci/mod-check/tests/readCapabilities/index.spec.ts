import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import readCapabilities from '../../src/readCapabilities/index.ts'
import tempDir from '../helpers/tempDir/index.ts'
import type { TempDir } from '../types.ts'

describe('readCapabilities', () => {
  let dir: TempDir

  beforeEach(() => {
    dir = tempDir()
  })

  afterEach(() => {
    dir.remove()
  })

  it('is undefined without a file', () => {
    expect(readCapabilities(join(dir.path, 'capabilities.json'))).toBe(
      undefined
    )
  })

  it('reads a missing or malformed field as empty', () => {
    dir.write('capabilities.json', {
      hooks: ['session.start', 'session.start', 7],
      calls: 'env.get',
      hosts: { unread: ['hooks/register.ts (process)'] },
    })

    expect(readCapabilities(join(dir.path, 'capabilities.json'))).toEqual({
      hooks: ['session.start'],
      calls: [],
      envReads: [],
      hosts: { named: [], unread: ['hooks/register.ts (process)'] },
    })
  })
})
