import type { SessionRateLimit } from 'claude-code'

import type { Window } from '../types'

// The fields of the delivered windows the meter reads, so a field the engine
// adds later is not kept.
const windowsOf = (rateLimits: readonly SessionRateLimit[]): Window[] =>
  rateLimits.map(({ kind, percentUsed, resetsAt }) => ({
    kind,
    percentUsed,
    ...(resetsAt === undefined ? {} : { resetsAt }),
  }))

export default windowsOf
