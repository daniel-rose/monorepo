import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import type { PluginFixture } from '../../types'

const pluginFixture = async (): Promise<PluginFixture> => {
  const cwd = await mkdtemp(join(tmpdir(), 'semantic-release-claude-plugin-'))
  const messages: string[] = []

  return {
    cwd,
    logger: {
      messages,
      log: (message, ...args) => {
        messages.push([message, ...args].join(' '))
      },
    },
    write: async (path, content) => {
      const target = join(cwd, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(
        target,
        typeof content === 'string' ? content : JSON.stringify(content)
      )
    },
    read: path => readFile(join(cwd, path), 'utf8'),
    remove: () => rm(cwd, { recursive: true, force: true }),
  }
}

export default pluginFixture
