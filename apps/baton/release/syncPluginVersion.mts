// A semantic-release plugin of baton's own: Claude Code reads a mod's version
// from its manifest, not from package.json. Without one it counts every
// commit to this repository as an update of the mod, so each release writes
// its version into mod/.claude-plugin/plugin.json too (the git plugin after
// it commits the file).
//
// Only the version's value changes: the rest of the file keeps its
// formatting, and the release commit one line. Node loads the file with its
// types stripped, so it holds erasable syntax only.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// What the step reads of semantic-release's prepare context (its own type
// names a logger whose declarations are not installed).
type Context = {
  cwd?: string | undefined
  nextRelease: { version: string }
  logger: { log: (message: string, ...values: unknown[]) => void }
}

const MANIFEST = 'mod/.claude-plugin/plugin.json'
const VERSION = /("version"\s*:\s*")[^"]*(")/

const prepare = async (
  _pluginConfig: unknown,
  { cwd, nextRelease, logger }: Context
): Promise<void> => {
  const path = resolve(cwd ?? process.cwd(), MANIFEST)
  const text = await readFile(path, 'utf8')
  if (!VERSION.test(text)) {
    throw new Error(`${MANIFEST} has no "version" to set`)
  }
  await writeFile(path, text.replace(VERSION, `$1${nextRelease.version}$2`))
  logger.log('Wrote version %s to %s', nextRelease.version, MANIFEST)
}

// semantic-release calls a plugin's named steps.
// eslint-disable-next-line no-restricted-syntax
export { prepare }
