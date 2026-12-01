import { writeFile } from 'node:fs/promises'

import PLUGIN_MANIFEST from '../constants/PLUGIN_MANIFEST'
import type { PluginConfig, PrepareContext } from '../types'
import readPluginManifest from '../utils/readPluginManifest'
import resolveConfig from '../utils/resolveConfig'
import withVersion from '../utils/withVersion'

// semantic-release's prepare step: writes the release version into the
// plugin's manifest. Committing it is @semantic-release/git's job.
const prepare = async (
  pluginConfig: PluginConfig,
  context: PrepareContext
): Promise<void> => {
  const { manifestPath } = resolveConfig(pluginConfig, context.cwd)
  const manifest = await readPluginManifest(manifestPath)
  const { version } = context.nextRelease
  await writeFile(
    manifestPath,
    `${JSON.stringify(withVersion(manifest, version), null, PLUGIN_MANIFEST.jsonIndent)}\n`
  )
  context.logger.log('Wrote version %s to %s', version, manifestPath)
}

export default prepare
