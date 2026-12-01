import type COMMAND from './COMMAND'
import type OPTIONS from './OPTIONS'
import type STORAGE from './STORAGE'

export type Language = (typeof OPTIONS.languages)[number]
export type SuggestModel = (typeof OPTIONS.suggestModels)[number]

// The manifest's userConfig, read and checked (readOptions).
export type Options = {
  language: Language
  // 0: only the engine's own auto-compaction, with baton's structure.
  thresholdPercent: number
  suggestions: boolean
  suggestEvery: number
  suggestModel: SuggestModel
  teamNotesPath: string
}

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

// .baton/notes.json, format 1.
export type NotesFile = {
  version: typeof STORAGE.notesVersion
  nextId: number
  notes: Note[]
}

export type NoteError = 'not-found' | 'not-suggested' | 'not-active'

export type NoteChange = { file: NotesFile; note: Note } | { error: NoteError }

// Why a note text is refused before it is stored.
export type TextProblem = 'empty' | 'too-long' | 'secret'

// One suggestion as the model answered it.
export type Candidate = { text: string; quote: string }

export type Rejection =
  | 'malformed'
  | 'text'
  | 'quote-short'
  | 'quote-missing'
  | 'secret'
  | 'duplicate'
  | 'run-limit'
  | 'open-limit'

export type Validated = {
  accepted: Candidate[]
  rejected: Partial<Record<Rejection, number>>
}

// A change to the notes the model has to hear before the next compaction:
// the `baton` context block goes out once per conversation.
export type Delta = {
  kind: 'added' | 'withdrawn'
  id: number
  text: string
}

// `/baton …`, parsed.
export type BatonCommand =
  | { kind: 'pane' }
  | { kind: 'help' }
  | { kind: typeof COMMAND.now }
  | { kind: typeof COMMAND.save }
  | { kind: typeof COMMAND.resume }
  | { kind: typeof COMMAND.remember; text: string }
  | { kind: typeof COMMAND.list }
  | { kind: typeof COMMAND.ok; id: number }
  | { kind: typeof COMMAND.drop; id: number }
  | { kind: typeof COMMAND.team; id: number }

// The seven sections of a handoff, by key.
export type HandoffSection =
  'goal' | 'verified' | 'unverified' | 'failed' | 'userRules' | 'open' | 'next'

export type Handoff = { savedAt: number | undefined; body: string }

// A path to write, checked against the project root.
export type PathProblem =
  'empty' | 'absolute' | 'parent' | 'forbidden' | 'outside'

// What `prompt.submit` tells about where a prompt came from.
export type Submission = {
  origin?: { kind: string }
  isMeta?: true
  command?: unknown
}

export type SecretPattern = { rule: string; pattern: RegExp }

// The panel's view, mirrored in $.state so a write redraws the pane.
export type View = {
  isMemoryOn: boolean
  contextPercent: number | undefined
  handoffAt: number | undefined
  suggestions: Note[]
  notes: Note[]
  teamCount: number
  teamPath: string
  isSuggestionsFull: boolean
  status: string | undefined
}

// What the mod keeps for the running session.
export type Session = {
  // Typed messages since the last suggestion run (newest last).
  typed: string[]
  // Typed messages since the last compaction: the auto-compaction cooldown.
  typedSinceCompact: number
  isSuggesting: boolean
  deltas: Delta[]
}
