import sortedUnique from '../sortedUnique/index.ts'
import type { Capabilities, ValidateReport } from '../types.ts'

// What the validator read from the mod's source, in the shape of
// capabilities.json.
const capabilitiesOf = (report: ValidateReport): Capabilities => {
  const modules = report.contents.flatMap(file => file.modules ?? [])

  return {
    hooks: sortedUnique(modules.flatMap(module => module.uses.events)),
    calls: sortedUnique(modules.flatMap(module => module.uses.calls)),
    envReads: sortedUnique(modules.flatMap(module => module.uses.env.reads)),
    hosts: {
      named: sortedUnique(
        report.hosts.named.map(host =>
          typeof host === 'string' ? host : JSON.stringify(host)
        )
      ),
      unread: sortedUnique(
        report.hosts.unread.map(host => `${host.name} (${host.reason})`)
      ),
    },
  }
}

export default capabilitiesOf
