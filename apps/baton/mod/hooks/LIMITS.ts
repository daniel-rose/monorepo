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
  // The share of the team notes file injected into the context.
  teamNotesMaxChars: 8_000,
  // A handoff younger than this is announced at the session's start.
  handoffFreshMs: 7 * 24 * 60 * 60 * 1000,
  // Typed messages between two compactions baton starts itself.
  autoCompactCooldown: 2,
  suggestMaxTokens: 1_000,
  suggestTimeoutMs: 60_000,
  // The team notes file is one Markdown file another session may write at
  // the same moment: after a write baton waits this long, reads it again
  // and appends its line again if it is gone, at most this often.
  teamVerifyDelayMs: 300,
  teamWriteAttempts: 3,
  // Names a change file may take before baton gives up: a name is taken
  // only where two sessions share their tag and a number at once.
  eventNameAttempts: 3,
} as const

export default LIMITS
