import type { Logger } from '../src/types'

// A temporary release cwd: files written relative to it, a logger that
// records each message, and its removal afterwards.
export type PluginFixture = {
  cwd: string
  logger: Logger & { messages: string[] }
  write: (path: string, content: unknown) => Promise<void>
  read: (path: string) => Promise<string>
  remove: () => Promise<void>
}
