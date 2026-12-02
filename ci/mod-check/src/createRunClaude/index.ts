import { spawnSync } from 'node:child_process'

import type { RunClaude } from '../types.ts'

const MAX_REPORT_BYTES = 16 * 1024 * 1024

// Runs the claude CLI of this package (node_modules/.bin, on PATH under
// `pnpm run`) with configDir as its config folder, so neither the user's
// plugins nor their settings change the result.
const createRunClaude =
  (configDir: string): RunClaude =>
  (args, capture) => {
    const result = spawnSync('claude', args, {
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_CONFIG_DIR: configDir },
      maxBuffer: MAX_REPORT_BYTES,
      stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    })
    if (result.error) {
      throw new Error(
        `Could not run claude (${result.error.message}). Run mod-check through \`pnpm mods:check\`.`
      )
    }

    return { status: result.status ?? 1, stdout: result.stdout ?? '' }
  }

export default createRunClaude
