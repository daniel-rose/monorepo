import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import readMarketplace from '../../src/readMarketplace/index.ts'
import selectMods from '../../src/selectMods/index.ts'
import tempDir from '../helpers/tempDir/index.ts'
import type { TempDir } from '../types.ts'

const MARKETPLACE = '.claude-plugin/marketplace.json'

describe('readMarketplace', () => {
  let root: TempDir

  beforeEach(() => {
    root = tempDir()
  })

  afterEach(() => {
    root.remove()
  })

  it('lists the local mods with absolute folders', () => {
    root.write(MARKETPLACE, {
      plugins: [
        { name: 'ccprofile', source: './apps/ccprofile/mod' },
        { name: 'elsewhere', source: { source: 'github', repo: 'x/y' } },
      ],
    })

    expect(readMarketplace(root.path)).toEqual([
      { name: 'ccprofile', dir: join(root.path, 'apps/ccprofile/mod') },
    ])
  })

  it('fails without a plugins array', () => {
    root.write(MARKETPLACE, { name: 'daniel-rose' })

    expect(() => readMarketplace(root.path)).toThrow('has no "plugins" array')
  })

  it('fails on a mod name that reads as a flag', () => {
    root.write(MARKETPLACE, {
      plugins: [{ name: '--update', source: './mod' }],
    })

    expect(() => readMarketplace(root.path)).toThrow(
      'a mod name must not start with "-"'
    )
  })

  it('fails on a plugin without a name', () => {
    root.write(MARKETPLACE, { plugins: [{ source: './mod' }] })

    expect(() => readMarketplace(root.path)).toThrow('without a name')
  })
})

describe('selectMods', () => {
  const MODS = [
    { name: 'ccprofile', dir: '/a' },
    { name: 'ctxmeter', dir: '/b' },
  ]

  it('selects every mod without names', () => {
    expect(selectMods(MODS, [])).toEqual(MODS)
  })

  it('selects the named mods', () => {
    expect(selectMods(MODS, ['ctxmeter'])).toEqual([MODS[1]])
  })

  it('fails on a name the marketplace does not list', () => {
    expect(() => selectMods(MODS, ['nope'])).toThrow(
      'lists no mod named nope. It lists: ccprofile, ctxmeter.'
    )
  })
})
