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
  // How often an edit of the personal notes runs again on what another
  // session wrote in between, before it gives up.
  notesWriteAttempts: 3,
} as const

export default LIMITS
