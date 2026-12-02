import { relative } from 'node:path'

import type { ValidateReport } from '../types.ts'

// The validator's errors and warnings (--strict fails on both), one line
// each, with the file relative to the mod's folder.
const reportProblems = (report: ValidateReport, dir: string): string[] =>
  [report.manifest, ...report.contents].flatMap(file =>
    [...file.errors, ...file.warnings].map(problem => {
      const where = problem.path
        ? `${relative(dir, file.file)} ${problem.path}`
        : relative(dir, file.file)

      return `${where}: ${problem.message}`
    })
  )

export default reportProblems
