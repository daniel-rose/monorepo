import type { Capabilities, CapabilityDiff, CapabilityField } from '../types.ts'

const listsOf = (
  capabilities: Capabilities
): Record<CapabilityField, string[]> => ({
  hooks: capabilities.hooks,
  calls: capabilities.calls,
  envReads: capabilities.envReads,
  'hosts.named': capabilities.hosts.named,
  'hosts.unread': capabilities.hosts.unread,
})

// Per field, what the mod does beyond the committed capabilities (added)
// and what they list that it no longer does (removed). Empty when equal.
const diffCapabilities = (
  committed: Capabilities,
  actual: Capabilities
): CapabilityDiff[] => {
  const before = listsOf(committed)
  const after = listsOf(actual)

  return (Object.keys(after) as CapabilityField[]).flatMap(field => {
    const added = after[field].filter(value => !before[field].includes(value))
    const removed = before[field].filter(value => !after[field].includes(value))

    return added.length === 0 && removed.length === 0
      ? []
      : [{ field, added, removed }]
  })
}

export default diffCapabilities
