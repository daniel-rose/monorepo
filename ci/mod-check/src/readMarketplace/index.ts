import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import MOD_CHECK from '../constants/MOD_CHECK/index.ts'
import type { Mod } from '../types.ts'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// The mods the repository's marketplace lists, each with the absolute path of
// its folder. Only local sources ("./...") are mods of this repository.
const readMarketplace = (root: string): Mod[] => {
  const file = resolve(root, MOD_CHECK.marketplace)
  const marketplace: unknown = JSON.parse(readFileSync(file, 'utf8'))
  const plugins = isRecord(marketplace) ? marketplace.plugins : undefined
  if (!Array.isArray(plugins)) {
    throw new Error(`${file} has no "plugins" array.`)
  }

  return plugins.flatMap(plugin => {
    if (!isRecord(plugin) || typeof plugin.name !== 'string') {
      throw new Error(`${file} lists a plugin without a name.`)
    }
    const { name, source } = plugin
    if (typeof source !== 'string' || !source.startsWith('./')) return []
    // CI passes the name as an argument: "--update" would turn the check
    // into a silent rewrite.
    if (name.startsWith('-')) {
      throw new Error(
        `${file} lists a mod named "${name}": a mod name must not start with "-".`
      )
    }

    return [{ name, dir: resolve(root, source) }]
  })
}

export default readMarketplace
