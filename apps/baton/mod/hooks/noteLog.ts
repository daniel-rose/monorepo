import hasSecret from './hasSecret'
import LIMITS from './LIMITS'
import normalizeText from './normalizeText'
import noteProblem from './noteProblem'
import STORAGE from './STORAGE'
import type { Note, NoteError, NoteEvent, NoteOrigin } from './types'

// The personal notes as a log: one file per change in .baton/notes/, named
// `<time>-<writer>-<number>.json`. A file is written once and never again,
// so two sessions (in two worktrees) writing at once keep both changes:
// there is nothing to overwrite. The notes are what the changes come to in
// the order of their names (the time first, zero-padded).
//
// The writer is one process of Claude Code: the first characters of its
// session id and as many random ones, so two processes that resume the
// same session still write under names of their own. A note's id is its
// writer and that writer's number; it is shown by its label, the shortest
// form (from six characters) no other note shares: `a1b2c3-1`.
//
// What is read from disk holds to the writer baton makes, sixteen
// characters: a label is then never the whole id of another note, not even
// of one a file the repository brought along adds (`a1b2c3-1`).

const NAME = /^(\d{14})-([a-z0-9]{16})-(\d{6,})\.json$/
const NOTE_ID = /^([a-z0-9]{1,32})-([1-9]\d{0,8})$/
const STORED_ID = /^[a-z0-9]{16}-[1-9]\d{0,8}$/
const OPS: readonly string[] = ['add', 'approve', 'drop', 'team']
const ORIGINS: readonly string[] = ['user', 'suggested'] satisfies NoteOrigin[]
const WRITER_PART = 8
const LABEL_MIN = 6

const clean = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]/g, '')

// A writer from the session id and a random value (`crypto.randomUUID()`).
const writerOf = (sessionId: string, random: string): string =>
  `${clean(sessionId).slice(0, WRITER_PART).padEnd(WRITER_PART, 'x')}${clean(random).slice(0, WRITER_PART).padEnd(WRITER_PART, '0')}`

const noteId = (writer: string, number: number): string => `${writer}-${number}`

// The label of each note id: its writer cut to LABEL_MIN characters, longer
// where two notes would share one, up to the whole writer.
const labels = (ids: readonly string[]): Map<string, string> => {
  const result = new Map<string, string>()
  for (const id of ids) {
    const match = NOTE_ID.exec(id)
    const writer = match?.[1] ?? id
    const number = match?.[2] ?? ''
    let length = Math.min(LABEL_MIN, writer.length)
    const clash = (size: number) =>
      ids.some(other => {
        if (other === id) return false
        const found = NOTE_ID.exec(other)
        return (
          found?.[2] === number &&
          found[1]?.slice(0, size) === writer.slice(0, size)
        )
      })
    while (length < writer.length && clash(length)) length += 1
    result.set(id, `${writer.slice(0, length)}-${number}`)
  }
  return result
}

const fileName = (at: number, tag: string, number: number): string =>
  `${String(Math.max(0, Math.floor(at))).padStart(14, '0')}-${tag}-${String(number).padStart(6, '0')}.json`

const isLogFile = (name: string): boolean => NAME.test(name)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Whether an added note holds to the bounds baton writes it within: a file
// the repository brought along, or one written by hand, is held to them
// too. A text within LIMITS.noteMaxChars without a credential, and for a
// suggestion a quote of LIMITS.quoteMinChars or more, without one either.
const isSoundAdd = (text: string, origin: string, quote: unknown): boolean => {
  if (noteProblem(text) !== undefined) return false
  if (quote === undefined) return origin === 'user'
  if (typeof quote !== 'string' || hasSecret(quote)) return false
  const words = normalizeText(quote)
  return (
    words.length >= LIMITS.quoteMinChars && words.length <= LIMITS.typedMaxChars
  )
}

// One change as stored; undefined for a file baton cannot read, or a note
// out of bounds (isSoundAdd), which the notes then go without.
const parseEvent = (text: string): NoteEvent | undefined => {
  try {
    const value: unknown = JSON.parse(text)
    if (
      !isRecord(value) ||
      value['version'] !== STORAGE.eventVersion ||
      typeof value['op'] !== 'string' ||
      !OPS.includes(value['op']) ||
      typeof value['id'] !== 'string' ||
      !STORED_ID.test(value['id']) ||
      typeof value['at'] !== 'string'
    ) {
      return undefined
    }
    if (value['op'] !== 'add') return value as NoteEvent
    const isAdd =
      typeof value['text'] === 'string' &&
      typeof value['origin'] === 'string' &&
      ORIGINS.includes(value['origin']) &&
      isSoundAdd(value['text'], value['origin'], value['quote'])
    return isAdd ? (value as NoteEvent) : undefined
  } catch {
    return undefined
  }
}

const serialize = (event: NoteEvent): string =>
  `${JSON.stringify(event, null, 2)}\n`

const keyOf = (text: string): string => normalizeText(text).toLowerCase()

// Every id the log ever added, the notes gone since included: a label is
// unique among them, so the label of a dropped note never names another.
const addedIds = (events: readonly NoteEvent[]): string[] => [
  ...new Set(events.filter(event => event.op === 'add').map(event => event.id)),
]

type Change = Exclude<NoteEvent, { op: 'add' }>

const applyChange = (notes: Map<string, Note>, change: Change): void => {
  const note = notes.get(change.id)
  if (note === undefined) return
  if (change.op === 'approve') {
    if (note.status === 'suggested') {
      notes.set(change.id, { ...note, status: 'active' })
    }
  } else {
    notes.delete(change.id)
  }
}

// The notes the changes come to, in the order given (sorted by file name).
// The rules hold however the changes interleave: an id counts once, a text
// once (a typed note over an open suggestion of the same words), and a
// suggestion beyond LIMITS.openSuggestionsMax open ones is not taken. A
// change of a note that is gone changes nothing. A change that sorts before
// the note it changes (a clock set back) waits for it.
const replay = (events: readonly NoteEvent[]): Note[] => {
  const notes = new Map<string, Note>()
  const seen = new Set<string>()
  const waiting = new Map<string, Change[]>()
  for (const event of events) {
    if (event.op !== 'add') {
      if (seen.has(event.id)) {
        applyChange(notes, event)
      } else {
        waiting.set(event.id, [...(waiting.get(event.id) ?? []), event])
      }
      continue
    }
    if (seen.has(event.id)) continue
    seen.add(event.id)
    const same = [...notes.values()].filter(
      one => keyOf(one.text) === keyOf(event.text)
    )
    // What the person typed stands over an open suggestion of the same
    // words, whichever came first: their own `remember` is an approval.
    if (event.origin === 'user') {
      for (const one of same) {
        if (one.status === 'suggested') notes.delete(one.id)
      }
    }
    const isTaken = same.some(one => notes.has(one.id))
    const open = [...notes.values()].filter(
      one => one.status === 'suggested'
    ).length
    const isOverLimit =
      event.origin === 'suggested' && open >= LIMITS.openSuggestionsMax
    if (isTaken || isOverLimit) continue
    notes.set(event.id, {
      id: event.id,
      label: event.id,
      text: normalizeText(event.text),
      origin: event.origin,
      // What the person typed is active at once; a suggestion waits.
      status: event.origin === 'user' ? 'active' : 'suggested',
      ...(event.quote === undefined ? {} : { quote: event.quote }),
      createdAt: event.at,
    })
    for (const change of waiting.get(event.id) ?? []) {
      applyChange(notes, change)
    }
    waiting.delete(event.id)
  }
  const labelOf = labels(addedIds(events))
  return [...notes.values()].map(note => ({
    ...note,
    label: labelOf.get(note.id) ?? note.id,
  }))
}

// The label a new note `id` gets among what the log added so far.
const labelFor = (events: readonly NoteEvent[], id: string): string =>
  labels([...addedIds(events), id]).get(id) ?? id

const withStatus = (notes: readonly Note[], status: Note['status']): Note[] =>
  notes.filter(note => note.status === status)

// Whether a note with the same words (whitespace and case aside) is kept.
const isKnown = (notes: readonly Note[], text: string): boolean =>
  notes.some(note => keyOf(note.text) === keyOf(text))

// The note `ref` names, by its label or its whole id, if `op` can change
// it; else why not.
const resolve = (
  notes: readonly Note[],
  op: 'approve' | 'drop' | 'team',
  ref: string
): { note: Note } | { error: NoteError } => {
  const name = ref.toLowerCase()
  const note = notes.find(one => one.label === name || one.id === name)
  if (note === undefined) return { error: 'not-found' }
  if (op === 'approve' && note.status !== 'suggested') {
    return { error: 'not-suggested' }
  }
  if (op === 'team' && note.status !== 'active') return { error: 'not-active' }
  return { note }
}

// The highest note number and change file number a writer has used, so it
// goes on after them: after a reload that kept no count.
const lastNumbers = (
  names: readonly string[],
  events: readonly NoteEvent[],
  writer: string
): { note: number; event: number } => {
  let note = 0
  let event = 0
  for (const name of names) {
    const match = NAME.exec(name)
    if (match?.[2] === writer) event = Math.max(event, Number(match[3]))
  }
  for (const one of events) {
    const match = NOTE_ID.exec(one.id)
    if (one.op === 'add' && match?.[1] === writer) {
      note = Math.max(note, Number(match[2]))
    }
  }
  return { note, event }
}

const noteLog = {
  writerOf,
  noteId,
  labels,
  labelFor,
  fileName,
  isLogFile,
  parseEvent,
  serialize,
  replay,
  withStatus,
  isKnown,
  resolve,
  lastNumbers,
}

export default noteLog
