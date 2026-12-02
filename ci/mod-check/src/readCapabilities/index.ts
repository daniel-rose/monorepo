import { existsSync, readFileSync } from 'node:fs'

import sortedUnique from '../sortedUnique/index.ts'
import type { Capabilities } from '../types.ts'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const stringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? sortedUnique(value.filter(item => typeof item === 'string'))
    : []

// The committed capabilities.json, or undefined when there is none. A field
// that is missing or not a list of strings reads as empty, so the diff
// shows everything the mod does there.
const readCapabilities = (file: string): Capabilities | undefined => {
  if (!existsSync(file)) return undefined

  const json: unknown = JSON.parse(readFileSync(file, 'utf8'))
  const capabilities = isRecord(json) ? json : {}
  const hosts = isRecord(capabilities.hosts) ? capabilities.hosts : {}

  return {
    hooks: stringList(capabilities.hooks),
    calls: stringList(capabilities.calls),
    envReads: stringList(capabilities.envReads),
    hosts: {
      named: stringList(hosts.named),
      unread: stringList(hosts.unread),
    },
  }
}

export default readCapabilities
