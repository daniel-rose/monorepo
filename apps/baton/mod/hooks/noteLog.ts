import LIMITS from './LIMITS'
import normalizeText from './normalizeText'
import STORAGE from './STORAGE'
import type { Note, NoteError, NoteEvent, NoteOrigin } from './types'

// The personal notes as a log: one file per change in .baton/notes/, named
// `<time>-<session>-<number>.json`. A file is written once and never again,
// so two sessions (in two worktrees) writing at once keep both changes:
// there is nothing to overwrite. The notes are what the changes come to in
// the order of their names (the time first, zero-padded).

const NAME = /^(\d{14})-([a-z0-9]{1,12})-(\d{6,})\.json$/
const NOTE_ID = /^([a-z0-9]{1,12})-([1-9]\d{0,8})$/
const OPS: readonly string[] = ['add', 'approve', 'drop', 'team']
const ORIGINS: readonly string[] = ['user', 'suggested'] satisfies NoteOrigin[]

// The part of a session id that names it in file names and note ids.
const sessionTag = (sessionId: string): string =>
  sessionId
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 6) || 'x'

const noteId = (tag: string, number: number): string => `${tag}-${number}`

const fileName = (at: number, tag: string, number: number): string =>
  `${String(Math.max(0, Math.floor(at))).padStart(14, '0')}-${tag}-${String(number).padStart(6, '0')}.json`

const isLogFile = (name: string): boolean => NAME.test(name)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// One change as stored; undefined for a file baton cannot read, which the
// notes then go without.
const parseEvent = (text: string): NoteEvent | undefined => {
  try {
    const value: unknown = JSON.parse(text)
    if (
      !isRecord(value) ||
      value['version'] !== STORAGE.eventVersion ||
      typeof value['op'] !== 'string' ||
      !OPS.includes(value['op']) ||
      typeof value['id'] !== 'string' ||
      !NOTE_ID.test(value['id']) ||
      typeof value['at'] !== 'string'
    ) {
      return undefined
    }
    if (value['op'] !== 'add') return value as NoteEvent
    const isAdd =
      typeof value['text'] === 'string' &&
      typeof value['origin'] === 'string' &&
      ORIGINS.includes(value['origin']) &&
      (value['quote'] === undefined || typeof value['quote'] === 'string')
    return isAdd ? (value as NoteEvent) : undefined
  } catch {
    return undefined
  }
}

const serialize = (event: NoteEvent): string =>
  `${JSON.stringify(event, null, 2)}\n`

const keyOf = (text: string): string => normalizeText(text).toLowerCase()

// The notes the changes come to, in the order given (sorted by file name).
// The rules hold however the changes interleave: an id counts once, a text
// once, and a suggestion beyond LIMITS.openSuggestionsMax open ones is not
// taken. A change of a note that is gone changes nothing.
const replay = (events: readonly NoteEvent[]): Note[] => {
  const notes = new Map<string, Note>()
  for (const event of events) {
    const note = notes.get(event.id)
    if (event.op === 'add') {
      const isTaken =
        note !== undefined ||
        [...notes.values()].some(one => keyOf(one.text) === keyOf(event.text))
      const open = [...notes.values()].filter(
        one => one.status === 'suggested'
      ).length
      const isOverLimit =
        event.origin === 'suggested' && open >= LIMITS.openSuggestionsMax
      if (isTaken || isOverLimit) continue
      notes.set(event.id, {
        id: event.id,
        text: normalizeText(event.text),
        origin: event.origin,
        // What the person typed is active at once; a suggestion waits.
        status: event.origin === 'user' ? 'active' : 'suggested',
        ...(event.quote === undefined ? {} : { quote: event.quote }),
        createdAt: event.at,
      })
    } else if (note === undefined) {
      continue
    } else if (event.op === 'approve') {
      if (note.status === 'suggested') {
        notes.set(event.id, { ...note, status: 'active' })
      }
    } else {
      notes.delete(event.id)
    }
  }
  return [...notes.values()]
}

const withStatus = (notes: readonly Note[], status: Note['status']): Note[] =>
  notes.filter(note => note.status === status)

// Whether a note with the same words (whitespace and case aside) is kept.
const isKnown = (notes: readonly Note[], text: string): boolean =>
  notes.some(note => keyOf(note.text) === keyOf(text))

// Why `op` cannot change the note `id`, or undefined when it can.
const refusal = (
  notes: readonly Note[],
  op: 'approve' | 'drop' | 'team',
  id: string
): NoteError | undefined => {
  const note = notes.find(one => one.id === id)
  if (note === undefined) return 'not-found'
  if (op === 'approve' && note.status !== 'suggested') return 'not-suggested'
  if (op === 'team' && note.status !== 'active') return 'not-active'
  return undefined
}

// The highest note number and change file number a session (by its tag)
// has used, so it goes on after them: after a reload that kept no count.
const lastNumbers = (
  names: readonly string[],
  events: readonly NoteEvent[],
  tag: string
): { note: number; event: number } => {
  let note = 0
  let event = 0
  for (const name of names) {
    const match = NAME.exec(name)
    if (match?.[2] === tag) event = Math.max(event, Number(match[3]))
  }
  for (const one of events) {
    const match = NOTE_ID.exec(one.id)
    if (one.op === 'add' && match?.[1] === tag) {
      note = Math.max(note, Number(match[2]))
    }
  }
  return { note, event }
}

const noteLog = {
  sessionTag,
  noteId,
  fileName,
  isLogFile,
  parseEvent,
  serialize,
  replay,
  withStatus,
  isKnown,
  refusal,
  lastNumbers,
}

export default noteLog
