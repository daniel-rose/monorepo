import { join, resolve } from 'node:path'

import ERROR_CODE from '../../constants/ERROR_CODE'
import PLUGIN_MANIFEST from '../../constants/PLUGIN_MANIFEST'
import ClaudePluginError from '../../errors/ClaudePluginError'
import type { PluginConfig, ResolvedConfig } from '../../types'

const optionalPath = (name: string, value: unknown): string | undefined => {
  if (value === undefined) return undefined
  if (typeof value === 'string' && value !== '') return value
  throw new ClaudePluginError(
    ERROR_CODE.invalidConfig,
    `The option "${name}" must be a non-empty string.`,
    `Got ${JSON.stringify(value)}. Paths are relative to the release's cwd.`
  )
}

// The options as absolute paths, resolved against the release's cwd (the
// package folder under multi-semantic-release).
const resolveConfig = (
  pluginConfig: PluginConfig,
  cwd: string = process.cwd()
): ResolvedConfig => {
  const pluginDir =
    optionalPath('pluginDir', pluginConfig.pluginDir) ??
    PLUGIN_MANIFEST.defaultPluginDir
  const marketplace = optionalPath('marketplace', pluginConfig.marketplace)

  return {
    manifestPath: resolve(
      cwd,
      join(pluginDir, PLUGIN_MANIFEST.dirName, PLUGIN_MANIFEST.fileName)
    ),
    marketplacePath:
      marketplace === undefined ? undefined : resolve(cwd, marketplace),
  }
}

export default resolveConfig
