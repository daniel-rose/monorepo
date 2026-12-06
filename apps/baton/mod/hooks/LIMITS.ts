// The bounds of baton's security model (README, "Security model").
const LIMITS = {
  // A suggestion rests on a verbatim quote of at least this many characters
  // (whitespace collapsed) from one typed message.
  quoteMinChars: 12,
  noteMaxChars: 200,
  suggestionsPerRun: 3,
  openSuggestionsMax: 20,
  // The typed messages kept for the next suggestion run.
  typedMaxChars: 40_000,
  // The share of the team notes injected into the context, and of the
  // personal notes: a repository that brings many along fills no more.
  teamNotesMaxChars: 8_000,
  personalNotesMaxChars: 8_000,
  // A team notes file larger than this is not read: one note is a line.
  teamFileMaxBytes: 64_000,
  // A handoff younger than this is announced at the session's start.
  handoffFreshMs: 7 * 24 * 60 * 60 * 1000,
  // Typed messages between two compactions baton starts itself.
  autoCompactCooldown: 2,
  suggestMaxTokens: 1_000,
  suggestTimeoutMs: 60_000,
  // Names a change file or team note file may take before baton gives up:
  // a name is taken only where two sessions share their tag and a number
  // at once.
  eventNameAttempts: 3,
  // What `$.session.redact` takes at once (it rejects a longer text).
  redactMaxChars: 100_000,
} as const

export default LIMITS
