import { describe, expect, it } from 'vitest'

import diffCapabilities from '../../src/diffCapabilities/index.ts'
import type { Capabilities } from '../../src/types.ts'

const CAPABILITIES: Capabilities = {
  hooks: ['session.start'],
  calls: ['env.get'],
  envReads: ['HOME'],
  hosts: { named: [], unread: [] },
}

describe('diffCapabilities', () => {
  it('is empty when the mod does what the file says', () => {
    expect(diffCapabilities(CAPABILITIES, CAPABILITIES)).toEqual([])
  })

  it('lists what the mod added and dropped, per field', () => {
    const actual: Capabilities = {
      ...CAPABILITIES,
      calls: ['fs.write'],
      hosts: { named: ['api.example.com'], unread: [] },
    }

    expect(diffCapabilities(CAPABILITIES, actual)).toEqual([
      { field: 'calls', added: ['fs.write'], removed: ['env.get'] },
      { field: 'hosts.named', added: ['api.example.com'], removed: [] },
    ])
  })
})
