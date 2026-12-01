import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import ERROR_CODE from '../../src/constants/ERROR_CODE'
import prepare from '../../src/prepare'
import pluginFixture from '../helpers/pluginFixture'
import type { PluginFixture } from '../types'

const MANIFEST = 'mod/.claude-plugin/plugin.json'

describe('prepare', () => {
  let fixture: PluginFixture

  beforeEach(async () => {
    fixture = await pluginFixture()
  })

  afterEach(async () => {
    await fixture.remove()
  })

  const run = (version: string) =>
    prepare(
      { pluginDir: 'mod' },
      { cwd: fixture.cwd, logger: fixture.logger, nextRelease: { version } }
    )

  it('adds the version right after the name', async () => {
    await fixture.write(MANIFEST, {
      name: 'ctxmeter',
      description: 'A meter',
      network: { hosts: [] },
    })

    await run('1.2.0')

    expect(await fixture.read(MANIFEST)).toBe(
      [
        '{',
        '  "name": "ctxmeter",',
        '  "version": "1.2.0",',
        '  "description": "A meter",',
        '  "network": {',
        '    "hosts": []',
        '  }',
        '}',
        '',
      ].join('\n')
    )
  })

  it('replaces an earlier version', async () => {
    await fixture.write(MANIFEST, {
      name: 'ccprofile',
      description: 'Profiles',
      version: '3.1.0',
    })

    await run('3.2.0')

    expect(JSON.parse(await fixture.read(MANIFEST))).toStrictEqual({
      name: 'ccprofile',
      version: '3.2.0',
      description: 'Profiles',
    })
    expect(fixture.logger.messages).toHaveLength(1)
  })

  it('fails for a missing manifest and writes nothing', async () => {
    await expect(run('1.0.0')).rejects.toMatchObject({
      code: ERROR_CODE.missingManifest,
    })
    await expect(fixture.read(MANIFEST)).rejects.toThrow()
  })
})
