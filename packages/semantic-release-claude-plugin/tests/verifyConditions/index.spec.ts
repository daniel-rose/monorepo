import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import ERROR_CODE from '../../src/constants/ERROR_CODE'
import verifyConditions from '../../src/verifyConditions'
import pluginFixture from '../helpers/pluginFixture'
import type { PluginFixture } from '../types'

const MANIFEST = 'mod/.claude-plugin/plugin.json'
const MARKETPLACE = 'marketplace.json'

describe('verifyConditions', () => {
  let fixture: PluginFixture

  beforeEach(async () => {
    fixture = await pluginFixture()
  })

  afterEach(async () => {
    await fixture.remove()
  })

  const verify = (pluginConfig: Record<string, unknown>) =>
    verifyConditions(pluginConfig, {
      cwd: fixture.cwd,
      logger: fixture.logger,
    })

  it('passes for a manifest with a name', async () => {
    await fixture.write(MANIFEST, { name: 'ctxmeter' })

    await verify({ pluginDir: 'mod' })

    expect(fixture.logger.messages).toEqual([
      'Verified the Claude Code plugin "%s" ctxmeter',
    ])
  })

  it('reads ./.claude-plugin/plugin.json without pluginDir', async () => {
    await fixture.write('.claude-plugin/plugin.json', { name: 'ctxmeter' })

    await expect(verify({})).resolves.toBeUndefined()
  })

  it('fails for a missing manifest', async () => {
    await expect(verify({ pluginDir: 'mod' })).rejects.toMatchObject({
      semanticRelease: true,
      code: ERROR_CODE.missingManifest,
    })
  })

  it('fails for a manifest that is not JSON', async () => {
    await fixture.write(MANIFEST, '{ name: ')

    await expect(verify({ pluginDir: 'mod' })).rejects.toMatchObject({
      code: ERROR_CODE.invalidManifest,
    })
  })

  it.each([[{}], [{ name: '' }], [{ name: 1 }], [['ctxmeter']]])(
    'fails for a manifest without a name: %j',
    async manifest => {
      await fixture.write(MANIFEST, manifest)

      await expect(verify({ pluginDir: 'mod' })).rejects.toMatchObject({
        code: ERROR_CODE.invalidManifest,
      })
    }
  )

  it.each([[''], [1], [null]])('fails for pluginDir %j', async pluginDir => {
    await expect(verify({ pluginDir })).rejects.toMatchObject({
      code: ERROR_CODE.invalidConfig,
    })
  })

  describe('with a marketplace', () => {
    beforeEach(async () => {
      await fixture.write(MANIFEST, { name: 'ctxmeter' })
    })

    it('passes for an entry without a version', async () => {
      await fixture.write(MARKETPLACE, {
        plugins: [{ name: 'other' }, { name: 'ctxmeter', source: './mod' }],
      })

      await expect(
        verify({ pluginDir: 'mod', marketplace: MARKETPLACE })
      ).resolves.toBeUndefined()
    })

    it('fails for an entry with a version', async () => {
      await fixture.write(MARKETPLACE, {
        plugins: [{ name: 'ctxmeter', version: '1.0.0' }],
      })

      await expect(
        verify({ pluginDir: 'mod', marketplace: MARKETPLACE })
      ).rejects.toMatchObject({ code: ERROR_CODE.marketplaceVersion })
    })

    it('fails when the marketplace does not list the plugin', async () => {
      await fixture.write(MARKETPLACE, { plugins: [{ name: 'other' }] })

      await expect(
        verify({ pluginDir: 'mod', marketplace: MARKETPLACE })
      ).rejects.toMatchObject({ code: ERROR_CODE.missingMarketplaceEntry })
    })

    it('fails for a marketplace without plugins', async () => {
      await fixture.write(MARKETPLACE, { name: 'daniel-rose' })

      await expect(
        verify({ pluginDir: 'mod', marketplace: MARKETPLACE })
      ).rejects.toMatchObject({ code: ERROR_CODE.invalidMarketplace })
    })

    it('fails for a missing marketplace', async () => {
      await expect(
        verify({ pluginDir: 'mod', marketplace: MARKETPLACE })
      ).rejects.toMatchObject({ code: ERROR_CODE.missingMarketplace })
    })
  })
})
