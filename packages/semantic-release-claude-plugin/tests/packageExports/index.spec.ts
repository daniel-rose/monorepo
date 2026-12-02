import { readFile, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import pluginFixture from '../helpers/pluginFixture'
import type { PluginFixture } from '../types'

const NAME = '@daniel-rose/semantic-release-claude-plugin'

// semantic-release loads a plugin by resolving its name with resolve-from,
// which is require.resolve: the package's exports must match the require
// conditions, not only "import".
describe('package exports', () => {
  let fixture: PluginFixture

  beforeEach(async () => {
    fixture = await pluginFixture()
  })

  afterEach(async () => {
    await fixture.remove()
  })

  it('resolve the entry point the way semantic-release loads plugins', async () => {
    const manifest = await readFile(
      new URL('../../package.json', import.meta.url),
      'utf8'
    )
    await fixture.write(`node_modules/${NAME}/package.json`, manifest)
    await fixture.write(`node_modules/${NAME}/dist/index.js`, '')

    const resolved = createRequire(join(fixture.cwd, 'index.js')).resolve(NAME)

    // require.resolve returns the real path (/private/var on macOS).
    expect(resolved).toBe(
      join(
        await realpath(fixture.cwd),
        'node_modules',
        NAME,
        'dist',
        'index.js'
      )
    )
  })
})
