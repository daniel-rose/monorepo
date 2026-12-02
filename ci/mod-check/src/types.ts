// A mod as the marketplace lists it: dir is absolute.
export type Mod = { name: string; dir: string }

// What a mod may do, as committed in its capabilities.json. Each list is
// sorted and has no duplicates.
export type Capabilities = {
  // events the mod hooks
  hooks: string[]
  // calls on $, e.g. "fs.write"
  calls: string[]
  // environment variables it reads
  envReads: string[]
  hosts: {
    // hosts it names
    named: string[]
    // "<file> (<reason>)" for code that may reach hosts it does not name
    unread: string[]
  }
}

export type CapabilityField =
  'hooks' | 'calls' | 'envReads' | 'hosts.named' | 'hosts.unread'

export type CapabilityDiff = {
  field: CapabilityField
  added: string[]
  removed: string[]
}

type ReportProblem = { message: string; path?: string | null }

type ReportFile = {
  file: string
  errors: ReportProblem[]
  warnings: ReportProblem[]
  modules?: {
    module: string
    uses: {
      events: string[]
      calls: string[]
      env: { reads: string[] }
    }
  }[]
}

// The part of `claude plugin validate --json` that mod-check reads.
export type ValidateReport = {
  success: boolean
  manifest: ReportFile
  contents: ReportFile[]
  hosts: {
    named: unknown[]
    unread: { kind: string; name: string; reason: string }[]
  }
}

export type ClaudeResult = { status: number; stdout: string }

// Runs the claude CLI with args. capture: return stdout instead of passing
// it through.
export type RunClaude = (args: string[], capture: boolean) => ClaudeResult

export type ModResult = { mod: string; isOk: boolean; lines: string[] }
