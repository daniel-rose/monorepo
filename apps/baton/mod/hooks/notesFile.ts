import normalizeText from './normalizeText'
import STORAGE from './STORAGE'
import type {
  Note,
  NoteChange,
  NoteOrigin,
  NotesFile,
  NoteStatus,
} from './types'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const ORIGINS: readonly string[] = ['user', 'suggested'] satisfies NoteOrigin[]
const STATUSES: readonly string[] = [
  'suggested',
  'active',
] satisfies NoteStatus[]

const isId = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0

const isNote = (value: unknown): value is Note =>
  isRecord(value) &&
  isId(value['id']) &&
  typeof value['text'] === 'string' &&
  typeof value['origin'] === 'string' &&
  ORIGINS.includes(value['origin']) &&
  typeof value['status'] === 'string' &&
  STATUSES.includes(value['status']) &&
  (value['quote'] === undefined || typeof value['quote'] === 'string') &&
  typeof value['createdAt'] === 'string'

const empty = (): NotesFile => ({
  version: STORAGE.notesVersion,
  nextId: 1,
  notes: [],
})

// Whether the ids can be trusted: each one once, all below `nextId`, so the
// next note gets an id of its own.
const hasConsistentIds = (nextId: number, notes: readonly Note[]): boolean =>
  new Set(notes.map(note => note.id)).size === notes.length &&
  notes.every(note => note.id < nextId)

// The file as stored; undefined for one baton cannot read (another format,
// a hand edit gone wrong, ids that clash), which the mod then leaves
// untouched.
const parse = (text: string): NotesFile | undefined => {
  try {
    const value: unknown = JSON.parse(text)
    if (
      !isRecord(value) ||
      value['version'] !== STORAGE.notesVersion ||
      !isId(value['nextId']) ||
      !Array.isArray(value['notes']) ||
      !value['notes'].every(isNote) ||
      !hasConsistentIds(value['nextId'], value['notes'])
    ) {
      return undefined
    }
    return value as NotesFile
  } catch {
    return undefined
  }
}

const serialize = (file: NotesFile): string =>
  `${JSON.stringify(file, null, 2)}\n`

const withStatus = (file: NotesFile, status: NoteStatus): Note[] =>
  file.notes.filter(note => note.status === status)

// Whether a note with the same words (whitespace and case aside) is kept
// already, as a suggestion or active.
const isKnown = (file: NotesFile, text: string): boolean => {
  const key = normalizeText(text).toLowerCase()
  return file.notes.some(note => normalizeText(note.text).toLowerCase() === key)
}

// Adds a note under the next id; none is left once `nextId` would pass the
// largest safe integer, which `parse` would then refuse.
const add = (
  file: NotesFile,
  input: { text: string; origin: NoteOrigin; quote?: string; createdAt: string }
): NoteChange => {
  if (file.nextId >= Number.MAX_SAFE_INTEGER) return { error: 'ids-exhausted' }
  const note: Note = {
    id: file.nextId,
    text: normalizeText(input.text),
    origin: input.origin,
    // What the person typed is active at once; a suggestion waits.
    status: input.origin === 'user' ? 'active' : 'suggested',
    ...(input.quote === undefined ? {} : { quote: input.quote }),
    createdAt: input.createdAt,
  }
  return {
    file: { ...file, nextId: file.nextId + 1, notes: [...file.notes, note] },
    note,
  }
}

const approve = (file: NotesFile, id: number): NoteChange => {
  const note = file.notes.find(one => one.id === id)
  if (note === undefined) return { error: 'not-found' }
  if (note.status !== 'suggested') return { error: 'not-suggested' }
  const active: Note = { ...note, status: 'active' }
  return {
    file: {
      ...file,
      notes: file.notes.map(one => (one.id === id ? active : one)),
    },
    note: active,
  }
}

// Takes a note out, active or suggested.
const drop = (file: NotesFile, id: number): NoteChange => {
  const note = file.notes.find(one => one.id === id)
  if (note === undefined) return { error: 'not-found' }
  return {
    file: { ...file, notes: file.notes.filter(one => one.id !== id) },
    note,
  }
}

// Takes an active note out to move it to the team notes; a suggestion has
// to be approved first.
const take = (file: NotesFile, id: number): NoteChange => {
  const note = file.notes.find(one => one.id === id)
  if (note === undefined) return { error: 'not-found' }
  if (note.status !== 'active') return { error: 'not-active' }
  return drop(file, id)
}

const notesFile = {
  empty,
  parse,
  serialize,
  withStatus,
  isKnown,
  add,
  approve,
  drop,
  take,
}

export default notesFile
