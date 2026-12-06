import type { NoteOrigin } from '../types'
import type COMMAND from './COMMAND'
import type OPTIONS from './OPTIONS'
import type STORAGE from './STORAGE'

// The values baton keeps in $.state are spelled in the contract, which
// `claude plugin validate` wants self-contained.
export type {
  Delta,
  Note,
  NoteOrigin,
  NoteStatus,
  Session,
  View,
} from '../types'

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

// One change of the personal notes, one file in .baton/notes/, format 1.
// Files are only ever added, never rewritten: two sessions writing at once
// cannot lose each other's change. The notes are what all changes, in the
// order of their file names, come to.
export type NoteEvent =
  | {
      version: typeof STORAGE.eventVersion
      op: 'add'
      id: string
      text: string
      origin: NoteOrigin
      quote?: string
      at: string
    }
  | {
      version: typeof STORAGE.eventVersion
      op: 'approve' | 'drop' | 'team'
      id: string
      at: string
    }

export type NoteError = 'not-found' | 'not-suggested' | 'not-active'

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

// `/baton …`, parsed.
export type BatonCommand =
  | { kind: 'pane' }
  | { kind: 'help' }
  | { kind: typeof COMMAND.now }
  | { kind: typeof COMMAND.save }
  | { kind: typeof COMMAND.resume }
  | { kind: typeof COMMAND.remember; text: string }
  | { kind: typeof COMMAND.list }
  | { kind: typeof COMMAND.ok; id: string }
  | { kind: typeof COMMAND.drop; id: string }
  | { kind: typeof COMMAND.team; id: string }

// The seven sections of a handoff, by key.
export type HandoffSection =
  'goal' | 'verified' | 'unverified' | 'failed' | 'userRules' | 'open' | 'next'

export type Handoff = { savedAt: number | undefined; body: string }

// A handoff file of .baton/ and the writer that saved it.
export type HandoffFile = { writer: string; handoff: Handoff }

// The handoff `/baton resume` hands on, and whether another session saved it.
export type ChosenHandoff = HandoffFile & { isOtherSession: boolean }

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
