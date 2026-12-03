import type { SessionCompactTrigger } from 'claude-code'

// The compaction triggers the meter tells apart (`session.compact`'s
// `trigger`).
const COMPACT_TRIGGER = {
  precompute: 'precompute',
} as const satisfies Record<string, SessionCompactTrigger>

export default COMPACT_TRIGGER
