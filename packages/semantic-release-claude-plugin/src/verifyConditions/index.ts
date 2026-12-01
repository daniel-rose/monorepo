import type { PluginConfig, VerifyConditionsContext } from '../types'
import readPluginManifest from '../utils/readPluginManifest'
import resolveConfig from '../utils/resolveConfig'
import verifyMarketplaceEntry from '../utils/verifyMarketplaceEntry'

// semantic-release's verifyConditions step: the plugin's manifest exists and
// names the plugin; a configured marketplace lists it without a version.
const verifyConditions = async (
  pluginConfig: PluginConfig,
  context: VerifyConditionsContext
): Promise<void> => {
  const { manifestPath, marketplacePath } = resolveConfig(
    pluginConfig,
    context.cwd
  )
  const { name } = await readPluginManifest(manifestPath)
  if (marketplacePath !== undefined) {
    await verifyMarketplaceEntry(marketplacePath, name)
  }
  context.logger.log('Verified the Claude Code plugin "%s"', name)
}

export default verifyConditions
