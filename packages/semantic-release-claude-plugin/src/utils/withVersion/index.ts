import type { PluginManifest } from '../../types'

const VERSION_KEY = 'version'

// The manifest with `version` set, placed right after `name`; every other
// field keeps its place and value.
const withVersion = (
  manifest: PluginManifest,
  version: string
): PluginManifest => {
  const { name, ...rest } = manifest
  const others = Object.entries(rest).filter(([key]) => key !== VERSION_KEY)
  return { name, [VERSION_KEY]: version, ...Object.fromEntries(others) }
}

export default withVersion
