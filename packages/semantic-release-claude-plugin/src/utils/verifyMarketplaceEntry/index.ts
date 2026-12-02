import ERROR_CODE from '../../constants/ERROR_CODE'
import ClaudePluginError from '../../errors/ClaudePluginError'
import isRecord from '../isRecord'
import readJson from '../readJson'

const LABEL = 'Claude Code marketplace'

// The marketplace at `path` lists the plugin `name`, and its entry carries
// no version: Claude Code takes plugin.json's version over the entry's
// without a warning, so the release version belongs in plugin.json alone.
const verifyMarketplaceEntry = async (
  path: string,
  name: string
): Promise<void> => {
  const marketplace = await readJson(path, LABEL, {
    missing: ERROR_CODE.missingMarketplace,
    invalid: ERROR_CODE.invalidMarketplace,
  })

  if (!isRecord(marketplace) || !Array.isArray(marketplace.plugins)) {
    throw new ClaudePluginError(
      ERROR_CODE.invalidMarketplace,
      `The ${LABEL} lists no plugins.`,
      `${path} must be an object with a "plugins" array.`
    )
  }

  const entry: unknown = marketplace.plugins.find(
    (plugin: unknown) => isRecord(plugin) && plugin.name === name
  )
  if (!isRecord(entry)) {
    throw new ClaudePluginError(
      ERROR_CODE.missingMarketplaceEntry,
      `The ${LABEL} does not list the plugin "${name}".`,
      `Add an entry with "name": "${name}" to "plugins" in ${path}.`
    )
  }

  if ('version' in entry) {
    throw new ClaudePluginError(
      ERROR_CODE.marketplaceVersion,
      `The ${LABEL} entry of "${name}" sets a version.`,
      `Remove "version" from the entry in ${path}: the release writes it into plugin.json, and Claude Code silently prefers plugin.json's version over the entry's.`
    )
  }
}

export default verifyMarketplaceEntry
