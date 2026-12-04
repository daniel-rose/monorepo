// What baton keeps in $.state, the session's own values (they outlive a
// reload, not the process): nothing of it reaches ~/.claude. The contract
// stands alone, so the note's shape is spelled here and hooks/types.ts
// takes it from here.

// Who wrote a note: the person (`/baton remember`) or the model (a
// suggestion, verified against a quote the person typed).
export type NoteOrigin = 'user' | 'suggested'

// A suggestion waits for approval and is never injected; an active note is.
export type NoteStatus = 'suggested' | 'active'

export type Note = {
  // The writer that added it (one Claude Code process: its session id's
  // first characters and random ones) and its number there: unique.
  id: string
  // How the person sees and names it: the shortest form no other note
  // shares, from six characters of the writer, `a1b2c3-1`.
  label: string
  text: string
  origin: NoteOrigin
  status: NoteStatus
  // The words of a typed message a suggestion rests on.
  quote?: string
  createdAt: string
}

// A change to the notes the model has to hear before the next compaction:
// the `baton` context block goes out once per conversation.
export type Delta = {
  kind: 'added' | 'withdrawn'
  id: string
  text: string
}

// What the mod keeps for the running session.
export type Session = {
  // Typed messages for the next suggestion run (newest last), the newest
  // within LIMITS.typedMaxChars.
  typed: string[]
  // Typed messages since the last suggestion run started: one run per
  // suggest_every of them, however long they are.
  typedSinceSuggest: number
  // Typed messages since the last compaction: the auto-compaction cooldown.
  typedSinceCompact: number
  // The running suggestion run's token, null while none runs: a run that
  // settles after `/clear` finds another (or none) and changes nothing.
  suggestRun: string | null
  // baton's own compaction's token, null while none is queued or runs: it
  // does the work after it itself, as the engine skips the calling plugin's
  // own `session.compact` hook. One queued before `/clear` finds another
  // (or none) and compacts nothing of the new conversation.
  compactRun: string | null
  deltas: Delta[]
  // This process's writer, '' until it first writes (noteLog.writerOf).
  writer: string
  // The last note number and the last change file number this writer
  // handed out; 0 until it reads them from the notes log.
  noteSeq: number
  eventSeq: number
}

// The panel's view, mirrored here so a write redraws the pane.
export type View = {
  isMemoryOn: boolean
  contextPercent: number | undefined
  thresholdPercent: number
  handoffAt: number | undefined
  suggestions: Note[]
  notes: Note[]
  teamCount: number
  teamPath: string
  isSuggestionsFull: boolean
  status: string | undefined
}

declare module 'claude-code' {
  interface PluginState {
    baton: {
      session: Shaped<Session>
      view: Shaped<View>
    }
  }
}
