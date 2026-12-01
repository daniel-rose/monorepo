// A semantic-release plugin of baton's own: Claude Code reads a mod's version
// from its manifest, not from package.json. Without one it counts every
// commit to this repository as an update of the mod, so each release writes
// its version into mod/.claude-plugin/plugin.json too (the git plugin after
// it commits the file).
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const MANIFEST = 'mod/.claude-plugin/plugin.json'

const prepare = async (_pluginConfig, { cwd, nextRelease, logger }) => {
  const path = resolve(cwd, MANIFEST)
  const manifest = JSON.parse(await readFile(path, 'utf8'))
  manifest.version = nextRelease.version
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`)
  logger.log('Wrote version %s to %s', nextRelease.version, MANIFEST)
}

export { prepare }
