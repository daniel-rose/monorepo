import ERROR_CODE from '../../constants/ERROR_CODE'
import ClaudePluginError from '../../errors/ClaudePluginError'
import type { PluginManifest } from '../../types'
import isRecord from '../isRecord'
import readJson from '../readJson'

const LABEL = 'Claude Code plugin manifest'

// The plugin.json at `path`: an object with a non-empty `name`.
const readPluginManifest = async (path: string): Promise<PluginManifest> => {
  const manifest = await readJson(path, LABEL, {
    missing: ERROR_CODE.missingManifest,
    invalid: ERROR_CODE.invalidManifest,
  })

  if (
    !isRecord(manifest) ||
    typeof manifest.name !== 'string' ||
    manifest.name === ''
  ) {
    throw new ClaudePluginError(
      ERROR_CODE.invalidManifest,
      `The ${LABEL} has no name.`,
      `${path} must be an object with a non-empty "name".`
    )
  }

  return { ...manifest, name: manifest.name }
}

export default readPluginManifest
