import type { ValidateReport } from '../../../src/types.ts'

type ModuleUses = { events: string[]; calls: string[]; reads: string[] }

// A `claude plugin validate --json` report with one hooks file per entry of
// modules.
const validateReport = (
  dir: string,
  modules: ModuleUses[],
  overrides: Partial<ValidateReport> = {}
): ValidateReport => ({
  success: true,
  manifest: {
    file: `${dir}/.claude-plugin/plugin.json`,
    errors: [],
    warnings: [],
  },
  contents: modules.map(({ events, calls, reads }, index) => ({
    file: `${dir}/hooks/hooks.json`,
    errors: [],
    warnings: [],
    modules: [
      {
        module: `./module${index}.ts`,
        uses: { events, calls, env: { reads } },
      },
    ],
  })),
  hosts: { named: [], unread: [] },
  ...overrides,
})

export default validateReport
