import { describe, expect, it } from 'vitest'

import capabilitiesOf from '../../src/capabilitiesOf/index.ts'
import validateReport from '../helpers/validateReport/index.ts'

describe('capabilitiesOf', () => {
  it('merges the modules into sorted lists without duplicates', () => {
    const report = validateReport('/mod', [
      {
        events: ['session.start', 'command.run'],
        calls: ['fs.write', 'env.get'],
        reads: ['HOME'],
      },
      {
        events: ['session.start'],
        calls: ['env.get'],
        reads: ['CLAUDE_CONFIG_DIR', 'HOME'],
      },
    ])

    expect(capabilitiesOf(report)).toEqual({
      hooks: ['command.run', 'session.start'],
      calls: ['env.get', 'fs.write'],
      envReads: ['CLAUDE_CONFIG_DIR', 'HOME'],
      hosts: { named: [], unread: [] },
    })
  })

  it('names the hosts and the code that may reach unnamed ones', () => {
    const report = validateReport('/mod', [], {
      hosts: {
        named: ['api.example.com'],
        unread: [
          { kind: 'modules', name: 'hooks/register.ts', reason: 'process' },
        ],
      },
    })

    expect(capabilitiesOf(report).hosts).toEqual({
      named: ['api.example.com'],
      unread: ['hooks/register.ts (process)'],
    })
  })
})
