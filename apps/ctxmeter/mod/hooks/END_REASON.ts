import type { SessionEndInput } from 'claude-code'

// The session end reasons the meter tells apart (`session.end`'s `reason`):
// /clear empties the live window and starts no new session.
const END_REASON = {
  clear: 'clear',
} as const satisfies Record<string, SessionEndInput['reason']>

export default END_REASON
