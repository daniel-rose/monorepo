// Where a Claude Code plugin keeps its manifest, relative to the plugin's
// folder, and how this plugin writes it back.
const PLUGIN_MANIFEST = {
  dirName: '.claude-plugin',
  fileName: 'plugin.json',
  defaultPluginDir: '.',
  jsonIndent: 2,
} as const

export default PLUGIN_MANIFEST
