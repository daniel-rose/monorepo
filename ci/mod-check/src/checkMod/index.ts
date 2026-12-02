import { join } from 'node:path'

import capabilitiesOf from '../capabilitiesOf/index.ts'
import MOD_CHECK from '../constants/MOD_CHECK/index.ts'
import diffCapabilities from '../diffCapabilities/index.ts'
import readCapabilities from '../readCapabilities/index.ts'
import reportProblems from '../reportProblems/index.ts'
import type { Mod, ModResult, RunClaude, ValidateReport } from '../types.ts'
import writeCapabilities from '../writeCapabilities/index.ts'

type CheckModOptions = { mod: Mod; runClaude: RunClaude; isUpdate: boolean }

const parseReport = (stdout: string, status: number): ValidateReport => {
  try {
    return JSON.parse(stdout) as ValidateReport
  } catch {
    throw new Error(
      `claude plugin validate printed no JSON report (exit code ${status}).`
    )
  }
}

// Validates the mod strictly, compares what it does with its
// capabilities.json (or writes the file with isUpdate) and runs its tests.
const checkMod = async ({
  mod,
  runClaude,
  isUpdate,
}: CheckModOptions): Promise<ModResult> => {
  const validated = runClaude(
    ['plugin', 'validate', '--json', '--strict', mod.dir],
    true
  )
  const report = parseReport(validated.stdout, validated.status)
  if (!report.success) {
    return {
      mod: mod.name,
      isOk: false,
      lines: [
        'claude plugin validate --strict failed:',
        ...reportProblems(report, mod.dir),
      ],
    }
  }

  const actual = capabilitiesOf(report)
  const file = join(mod.dir, MOD_CHECK.capabilitiesFile)
  const lines: string[] = []
  let isOk = true

  if (isUpdate) {
    await writeCapabilities(file, actual)
    lines.push(`wrote ${MOD_CHECK.capabilitiesFile}`)
  } else {
    const committed = readCapabilities(file)
    if (committed === undefined) {
      isOk = false
      lines.push(
        `has no ${MOD_CHECK.capabilitiesFile}: run \`pnpm mods:check ${MOD_CHECK.updateFlag} ${mod.name}\` and review it.`
      )
    } else {
      const diff = diffCapabilities(committed, actual)
      if (diff.length > 0) {
        isOk = false
        lines.push(
          `does more or less than its ${MOD_CHECK.capabilitiesFile} says:`,
          ...diff.flatMap(({ field, added, removed }) => [
            ...added.map(value => `  + ${field}: ${value}`),
            ...removed.map(value => `  - ${field}: ${value}`),
          ]),
          `If that is intended, run \`pnpm mods:check ${MOD_CHECK.updateFlag} ${mod.name}\` and commit the file.`
        )
      }
    }
  }

  const tested = runClaude(['plugin', 'test', mod.dir], false)
  if (tested.status !== 0) {
    isOk = false
    lines.push(`claude plugin test failed (exit code ${tested.status}).`)
  }

  return { mod: mod.name, isOk, lines }
}

export default checkMod
