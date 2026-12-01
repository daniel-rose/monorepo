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
  id: number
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
  id: number
  text: string
}

// What the mod keeps for the running session.
export type Session = {
  // Typed messages since the last suggestion run (newest last).
  typed: string[]
  // Typed messages since the last compaction: the auto-compaction cooldown.
  typedSinceCompact: number
  // The running suggestion run's token, null while none runs: a run that
  // settles after `/clear` finds another (or none) and changes nothing.
  suggestRun: string | null
  // baton's own compaction runs: it does the work after it itself, as the
  // engine skips the calling plugin's own `session.compact` hook.
  isCompacting: boolean
  deltas: Delta[]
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
