import type { EngineInterface, Register } from 'claude-code'
import { atom, read, update } from 'claude-code'

import appendTyped from './appendTyped'
import COMMAND from './COMMAND'
import frame from './frame'
import handoff from './handoff'
import ignoresAll from './ignoresAll'
import isTypedSubmission from './isTypedSubmission'
import LIMITS from './LIMITS'
import listNotes from './listNotes'
import newMessagesText from './newMessagesText'
import normalizeText from './normalizeText'
import noteLog from './noteLog'
import noteProblem from './noteProblem'
import OPTIONS from './OPTIONS'
import origins from './origins'
import parseCommand from './parseCommand'
import parseSuggestions from './parseSuggestions'
import paths from './paths'
import PROMPTS from './PROMPTS'
import pushDelta from './pushDelta'
import readOptions from './readOptions'
import shouldAutoCompact from './shouldAutoCompact'
import STORAGE from './STORAGE'
import suggestPrompt from './suggestPrompt'
import teamNotes from './teamNotes'
import TEXT from './TEXT'
import type {
  BatonCommand,
  Candidate,
  ChosenHandoff,
  Delta,
  HandoffFile,
  Language,
  Note,
  NoteEvent,
  Options,
  Session,
  View,
} from './types'
import validateSuggestions from './validateSuggestions'

// Every helper that gets `$` is a const at the top of this file:
// `claude plugin validate` follows `$` only into those, and into function
// declarations elsewhere, which the repository's lint rules forbid. The
// modules imported above hold no `$`.
//
// baton calls no `$.http`, no `$.process` and no `$.store`. It writes only
// below the repository it runs in, never an instruction file or anything in
// .claude/ or .git/, and checks every write on the resolved path.

type $ = EngineInterface

// The options and the texts in their language, handed to every helper.
type Ctx = { options: Options; text: (typeof TEXT)[Language] }

// The folders baton works in, resolved with every link followed: the
// working copy's root (handoff, team notes) and the repository's main
// checkout (personal notes, shared by its worktrees).
type Place = { root: string; main: string }

const SESSION_INITIAL: Session = {
  typed: [],
  typedSinceSuggest: 0,
  typedSinceCompact: 0,
  suggestRun: null,
  compactRun: null,
  deltas: [],
  writer: '',
  noteSeq: 0,
  eventSeq: 0,
}

const VIEW_INITIAL: View = {
  isMemoryOn: false,
  contextPercent: undefined,
  thresholdPercent: OPTIONS.defaults.thresholdPercent,
  handoffAt: undefined,
  suggestions: [],
  notes: [],
  teamCount: 0,
  teamPath: OPTIONS.defaults.teamNotesPath,
  isSuggestionsFull: false,
  status: undefined,
}

// Change a tag when its value's shape changes: what an older shape stored
// before a reload is then read as the initial value.
const session = atom(
  { plugin: 'baton', key: 'session' } as const,
  SESSION_INITIAL,
  { shape: 'session-6' }
)
const view = atom({ plugin: 'baton', key: 'view' } as const, VIEW_INITIAL, {
  shape: 'view-1',
})

// A failure of the mod never stops the work: it goes to the debug log, and
// a short toast says so.
const report = ($: $, ctx: Ctx, error: unknown): void => {
  const message = error instanceof Error ? error.message : String(error)
  $.ui.log(`baton: ${message}`, { to: 'debug' })
  $.ui.toast(ctx.text.failed)
}

// --- Where baton may read and write ------------------------------------

const realPathOf = async ($: $, path: string): Promise<string | undefined> => {
  const stat = await $.fs.stat(path, { resolve: true }).catch(() => undefined)
  return stat?.realPath
}

// The project, or undefined outside a repository: memory is off there and
// nothing is written. Off too for a repository in .claude/ or .git/.
const locate = async ($: $): Promise<Place | undefined> => {
  const copy = await $.vcs
    .detect({ path: await $.session.root() })
    .catch(() => null)
  if (copy === null) return undefined
  const root = await realPathOf($, copy.root)
  if (root === undefined || paths.isForbiddenRoot(root)) return undefined
  if (copy.mainRoot === null) return { root, main: root }
  // A main checkout that does not resolve leaves memory off: falling back
  // to the worktree would keep notes the main checkout never shows.
  const main = await realPathOf($, copy.mainRoot)
  return main === undefined || paths.isForbiddenRoot(main)
    ? undefined
    : { root, main }
}

// Whether `name` stands in the folder although it did not resolve: a link
// into nothing, which a write would follow wherever it points. Any entry
// whose name differs in case or Unicode form only counts: on macOS and
// Windows it is the same one.
const isUnresolvedEntry = async (
  $: $,
  folder: string,
  name: string | undefined
): Promise<boolean> => {
  if (name === undefined) return false
  const entries = await $.fs.list(folder).catch(() => undefined)
  return (
    entries === undefined ||
    entries.some(entry => paths.isSameName(entry.name, name))
  )
}

// Where `segments` below `base` lands once every link of the part that
// exists is followed; undefined when that is outside `base`, `base` itself,
// a place baton never touches (paths.isForbidden), or behind an entry that
// exists but does not resolve. baton's own .baton/ is reached by no link at
// all: a `.baton` that links to `docs/` would put its ignore file and its
// notes among the tracked files.
const place = async (
  $: $,
  base: string,
  segments: readonly string[]
): Promise<string | undefined> => {
  for (let depth = segments.length; depth >= 0; depth -= 1) {
    const real = await realPathOf($, paths.join(base, segments.slice(0, depth)))
    if (real === undefined) continue
    if (await isUnresolvedEntry($, real, segments[depth])) return undefined
    const full = paths.join(real, segments.slice(depth))
    const below = paths.below(full, base)
    const isLinkedBaton =
      segments[0] === STORAGE.dirName && full !== paths.join(base, segments)
    return below === undefined || paths.isForbidden(below) || isLinkedBaton
      ? undefined
      : full
  }
  return undefined
}

const readBelow = async (
  $: $,
  base: string,
  segments: readonly string[]
): Promise<string | undefined> => {
  const path = await place($, base, segments)
  if (path === undefined || !(await $.fs.exists(path))) return undefined
  return $.fs.read(path)
}

// Whether a write is still wanted, asked right before it lands: a run that
// `/clear` left behind writes nothing.
type Guard = () => Promise<boolean>

// Writes below `base` once the resolved target passed `place`; anything
// else is refused with an error. Undefined when `guard` no longer wants it.
const writeBelow = async (
  $: $,
  base: string,
  segments: readonly string[],
  content: string,
  guard?: Guard
): Promise<string | undefined> => {
  const path = await place($, base, segments)
  if (path === undefined) {
    throw new Error(`refused to write ${segments.join('/')}`)
  }
  if (guard !== undefined && !(await guard())) return undefined
  await $.fs.write(path, content)
  return path
}

// Writes into .baton/, after `.baton/.gitignore` with `*` on its first use:
// the folder ignores itself, and no tracked file changes. Where the ignore
// file cannot be placed, nothing is written: the file could be committed.
const writeBaton = async (
  $: $,
  ctx: Ctx,
  base: string,
  inBaton: readonly string[],
  content: string,
  guard?: Guard
): Promise<string | undefined> => {
  const ignore = [STORAGE.dirName, STORAGE.ignoreFileName]
  const ignorePath = await place($, base, ignore)
  if (ignorePath === undefined) {
    throw new Error(`refused to write ${ignore.join('/')}`)
  }
  if (!(await $.fs.exists(ignorePath))) {
    await writeBelow($, base, ignore, STORAGE.ignoreText)
    $.ui.toast(ctx.text.ignoreCreated(ignore.join('/')))
  } else if (!ignoresAll(await $.fs.read(ignorePath))) {
    // An ignore file that no longer ignores the folder protects nothing.
    $.ui.toast(ctx.text.ignoreIneffective(ignore.join('/')))
    throw new Error(`${ignore.join('/')} does not end in the rule "*"`)
  }
  return writeBelow($, base, [STORAGE.dirName, ...inBaton], content, guard)
}

// --- Notes --------------------------------------------------------------

const NOTES_DIR = [STORAGE.dirName, STORAGE.notesDirName]

// The personal notes and the log they come from (noteLog). `unreadable`:
// change files that could not be read this time, whose changes the notes
// may lack.
type NoteBook = {
  notes: Note[]
  names: string[]
  events: NoteEvent[]
  unreadable: number
}

// What a change file came to when this process read it, by its path: its
// change, or undefined for one out of bounds. baton never rewrites a change
// file, so while its size and time stay it is not read again, and a prompt
// reads only the files added since. A reload starts over.
type ReadChange = {
  size: number
  mtimeMs: number
  event: NoteEvent | undefined
}
const readChanges = new Map<string, ReadChange>()

// One change file as it stands: from what this process read of it, else
// read now. Null when it cannot be read, or no longer be reached (gone, or
// a link meanwhile): its change may be missing from the notes.
const loadChange = async (
  $: $,
  at: Place,
  dir: string,
  entry: { name: string; size: number; mtimeMs: number }
): Promise<ReadChange | null> => {
  const key = paths.join(dir, [entry.name])
  const known = readChanges.get(key)
  if (known?.size === entry.size && known.mtimeMs === entry.mtimeMs) {
    return known
  }
  const raw = await readBelow($, at.main, [...NOTES_DIR, entry.name]).catch(
    (error: unknown) => {
      $.ui.log(`baton: cannot read ${entry.name}: ${String(error)}`, {
        to: 'debug',
      })
      return null
    }
  )
  if (raw === null) return null
  if (raw === undefined) {
    $.ui.log(`baton: cannot reach ${entry.name}`, { to: 'debug' })
    return null
  }
  const event = noteLog.parseEvent(raw)
  if (event === undefined) {
    $.ui.log(`baton: left out ${entry.name}`, { to: 'debug' })
  }
  const read: ReadChange = { size: entry.size, mtimeMs: entry.mtimeMs, event }
  readChanges.set(key, read)
  return read
}

// Reads the changes in .baton/notes/ of the main checkout, in the order of
// their names, and what they come to. A change file out of bounds is left
// out and logged; one baton cannot read or reach counts as unreadable, as
// does an entry under a change file's name that is no regular file (a
// link, a folder): its change, a drop perhaps, may be missing. The other
// notes stay.
const loadNotes = async ($: $, at: Place): Promise<NoteBook> => {
  const dir = await place($, at.main, NOTES_DIR)
  if (dir === undefined) {
    throw new Error(`refused to read ${NOTES_DIR.join('/')}`)
  }
  if (!(await $.fs.exists(dir))) {
    return { notes: [], names: [], events: [], unreadable: 0 }
  }
  const entries = (await $.fs.list(dir))
    .filter(entry => noteLog.isLogFile(entry.name))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const events: NoteEvent[] = []
  let unreadable = 0
  for (const entry of entries) {
    const isFile = entry.kind === 'file' && !entry.isLink
    if (!isFile) {
      $.ui.log(`baton: ${entry.name} is no regular file`, { to: 'debug' })
    }
    const read = isFile ? await loadChange($, at, dir, entry) : null
    if (read === null) unreadable += 1
    else if (read.event !== undefined) events.push(read.event)
  }
  const names = entries.map(entry => entry.name)
  return { notes: noteLog.replay(events), names, events, unreadable }
}

// The notes to change: with a change file unread, a change could rest on
// notes that are not all there, so none is made until it reads again.
const loadForChange = async (
  $: $,
  ctx: Ctx,
  at: Place
): Promise<NoteBook | string> => {
  const book = await loadNotes($, at)
  return book.unreadable > 0 ? ctx.text.notesUnreadable : book
}

// This process's writer: made once, from the session id and a random value,
// and kept in $.state, which a reload keeps and a new process does not. Two
// processes that resume the same session so still write as two writers.
const writerOf = async ($: $): Promise<string> => {
  const current = (await read($, session)).writer
  if (current !== '') return current
  const made = noteLog.writerOf(await $.session.id(), crypto.randomUUID())
  let writer = made
  await update($, session, value => {
    writer = value.writer === '' ? made : value.writer
    return { ...value, writer }
  })
  return writer
}

// Hands out this writer's next note number or change file number. The
// count lives in $.state, so two changes of one process never share one;
// another process is another writer. After a reload that lost the count,
// it goes on after what the log holds of this writer.
const allocate = async (
  $: $,
  book: NoteBook,
  kind: 'note' | 'event'
): Promise<{ writer: string; number: number }> => {
  const writer = await writerOf($)
  const last = noteLog.lastNumbers(book.names, book.events, writer)
  let number = 0
  await update($, session, value => {
    if (kind === 'note') {
      number = Math.max(value.noteSeq, last.note) + 1
      return { ...value, noteSeq: number }
    }
    number = Math.max(value.eventSeq, last.event) + 1
    return { ...value, eventSeq: number }
  })
  return { writer, number }
}

// Adds one change to the log as a file of its own: a new name each time,
// never one that exists, so no change of another session is overwritten.
// Answers whether it wrote: not when `guard` no longer wants it.
const writeEvent = async (
  $: $,
  ctx: Ctx,
  at: Place,
  book: NoteBook,
  event: NoteEvent,
  guard?: Guard
): Promise<boolean> => {
  for (let attempt = 0; attempt < LIMITS.eventNameAttempts; attempt += 1) {
    const { writer, number } = await allocate($, book, 'event')
    const name = noteLog.fileName(await $.clock.now(), writer, number)
    const path = await place($, at.main, [...NOTES_DIR, name])
    if (path !== undefined && (await $.fs.exists(path))) continue
    const written = await writeBaton(
      $,
      ctx,
      at.main,
      [STORAGE.notesDirName, name],
      noteLog.serialize(event),
      guard
    )
    return written !== undefined
  }
  throw new Error('no free name for a note change')
}

// Whether a team notes file is small enough to read: one note is a line.
const isReadableSize = ($: $, name: string, size: number): boolean => {
  if (size <= LIMITS.teamFileMaxBytes) return true
  $.ui.log(`baton: left out ${name}, over ${LIMITS.teamFileMaxBytes} bytes`, {
    to: 'debug',
  })
  return false
}

// The team notes: every list item of the Markdown files in the team folder,
// in the order of their names, without those out of a note's bounds. A
// file in place of the folder is read as one; a link out of the repository
// is not read, nor a file over LIMITS.teamFileMaxBytes. With `budget`, the
// reading stops once the items fill it (frame.teamLineSize): the context
// takes no more, and a long folder is not read whole for every prompt.
const loadTeam = async (
  $: $,
  ctx: Ctx,
  at: Place,
  budget = Number.POSITIVE_INFINITY
): Promise<string[]> => {
  const segments = paths.relative(ctx.options.teamNotesPath)
  if (!Array.isArray(segments)) return []
  const path = await place($, at.root, segments)
  if (path === undefined || !(await $.fs.exists(path))) return []
  const stat = await $.fs.stat(path)
  if (stat.kind === 'file') {
    if (!isReadableSize($, ctx.options.teamNotesPath, stat.size)) return []
    return soundItems($, teamNotes.parse(await $.fs.read(path)), budget)
  }
  const entries = (await $.fs.list(path))
    .filter(entry => entry.kind === 'file' && teamNotes.isNoteFile(entry.name))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const items: string[] = []
  let used = 0
  for (const entry of entries) {
    if (used > budget) break
    if (!isReadableSize($, entry.name, entry.size)) continue
    const raw = await readBelow($, at.root, [...segments, entry.name]).catch(
      () => undefined
    )
    if (raw === undefined) continue
    const clean = await soundItems($, teamNotes.parse(raw), budget - used)
    items.push(...clean)
    used += clean.reduce((sum, item) => sum + frame.teamLineSize(item), 0)
  }
  return items
}

// Whether the engine's own masking finds a credential the patterns missed.
const isMasked = async ($: $, words: string): Promise<boolean> =>
  (await $.session.redact(words)) !== words

// The team's items within the bounds of a note (noteProblem): a token
// checked in with a note reaches the model no more than one typed into
// `remember` does, and an item over LIMITS.noteMaxChars takes no share
// that the short notes after it would fill. An item goes on as it was
// checked, its whitespace collapsed, so no run of spaces passes the bound.
// Once the items kept pass `budget`, the rest is not checked.
const soundItems = async (
  $: $,
  items: readonly string[],
  budget = Number.POSITIVE_INFINITY
): Promise<string[]> => {
  const clean: string[] = []
  let used = 0
  for (const raw of items) {
    if (used > budget) break
    const item = normalizeText(raw)
    const problem =
      noteProblem(item) ?? ((await isMasked($, item)) ? 'secret' : undefined)
    if (problem !== undefined) {
      $.ui.log(`baton: left out a team note (${problem})`, { to: 'debug' })
    } else {
      clean.push(item)
      used += frame.teamLineSize(item)
    }
  }
  return clean
}

const queueDelta = async ($: $, delta: Delta): Promise<void> => {
  await update($, session, value => ({
    ...value,
    deltas: pushDelta(value.deltas, delta),
  }))
}

// Draws the panel's view again from the files.
const refresh = async ($: $, ctx: Ctx, status?: string): Promise<void> => {
  const at = await locate($)
  const notes = at === undefined ? [] : (await loadNotes($, at)).notes
  const team = at === undefined ? [] : await loadTeam($, ctx, at)
  const saved = await loadHandoff($)
  const { context } = await $.session.usage()
  const suggestions = noteLog.withStatus(notes, 'suggested')
  await update($, view, current => ({
    ...current,
    isMemoryOn: at !== undefined,
    contextPercent: context.percent,
    thresholdPercent: ctx.options.thresholdPercent,
    handoffAt: saved?.handoff.savedAt,
    suggestions,
    notes: noteLog.withStatus(notes, 'active'),
    teamCount: team.length,
    teamPath: ctx.options.teamNotesPath,
    isSuggestionsFull: suggestions.length >= LIMITS.openSuggestionsMax,
    status: status ?? current.status,
  }))
}

const isoNow = async ($: $): Promise<string> =>
  new Date(await $.clock.now()).toISOString()

// A typed note: active at once, under this session's next note id. Its
// change for the model is queued once its file is written.
const remember = async ($: $, ctx: Ctx, words: string): Promise<string> => {
  const problem = noteProblem(words)
  if (problem !== undefined) return ctx.text.textProblems[problem]
  if (await isMasked($, words)) return ctx.text.textProblems.secret
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  const book = await loadForChange($, ctx, at)
  if (typeof book === 'string') return book
  // An open suggestion of the same words does not count: the typed note
  // stands over it (noteLog.replay).
  if (noteLog.isKnown(noteLog.withStatus(book.notes, 'active'), words)) {
    return ctx.text.noteKnown
  }
  const { writer, number } = await allocate($, book, 'note')
  const id = noteLog.noteId(writer, number)
  const text = normalizeText(words)
  await writeEvent($, ctx, at, book, {
    version: STORAGE.eventVersion,
    op: 'add',
    id,
    text,
    origin: 'user',
    at: await isoNow($),
  })
  // Another session may have kept the same words meanwhile: then theirs
  // stands, and the model hears of no second one.
  if ((await noteAfter($, at, id)) === undefined) return ctx.text.noteKnown
  await queueDelta($, { kind: 'added', id, text })
  return ctx.text.noteAdded(noteLog.labelFor(book.events, id))
}

// The note `id` as the log stands after a change was written: what the
// change came to, whatever another session wrote meanwhile.
const noteAfter = async (
  $: $,
  at: Place,
  id: string
): Promise<Note | undefined> =>
  (await loadNotes($, at)).notes.find(note => note.id === id)

// Approves a suggestion or drops a note: one change file, then, by what the
// log came to, the answer and the change for the model (an approved note is
// new to it, a dropped active one is withdrawn). A suggestion another
// session dropped meanwhile stays dropped, and the approval says so.
const changeNote = async (
  $: $,
  ctx: Ctx,
  op: 'approve' | 'drop',
  id: string
): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  const book = await loadForChange($, ctx, at)
  if (typeof book === 'string') return book
  const found = noteLog.resolve(book.notes, op, id)
  if ('error' in found) return ctx.text.noteErrors[found.error](id)
  const { note } = found
  await writeEvent($, ctx, at, book, {
    version: STORAGE.eventVersion,
    op,
    id: note.id,
    at: await isoNow($),
  })
  const after = await noteAfter($, at, note.id)
  if (op === 'approve') {
    if (after?.status !== 'active') return ctx.text.noteErrors['not-found'](id)
    await queueDelta($, { kind: 'added', id: note.id, text: note.text })
    return ctx.text.noteApproved(note.label)
  }
  if (after !== undefined)
    throw new Error(`the drop of ${note.id} did not apply`)
  if (note.status === 'active') {
    await queueDelta($, { kind: 'withdrawn', id: note.id, text: note.text })
  }
  return ctx.text.noteDropped(note.label)
}

const approve = async ($: $, ctx: Ctx, id: string): Promise<string> =>
  changeNote($, ctx, 'approve', id)

const drop = async ($: $, ctx: Ctx, id: string): Promise<string> =>
  changeNote($, ctx, 'drop', id)

// Where the team notes folder lands, or why baton cannot add to it: outside
// the repository, a file in its place, or in .baton/, where the personal
// notes live, by its name or by where a link takes it (a `.baton` that
// links elsewhere in the repository included).
const placeTeam = async (
  $: $,
  ctx: Ctx,
  at: Place
): Promise<{ path: string; segments: string[] } | string> => {
  const segments = paths.relative(ctx.options.teamNotesPath)
  if (!Array.isArray(segments)) return ctx.text.pathProblems[segments.problem]
  const path = await place($, at.root, segments)
  const below = path === undefined ? undefined : paths.below(path, at.root)
  if (path === undefined || below === undefined) {
    return ctx.text.pathProblems.outside
  }
  const isNamedBaton = below.some(
    segment => segment.toLowerCase() === STORAGE.dirName
  )
  for (const base of [at.root, at.main]) {
    const baton = await realPathOf($, paths.join(base, [STORAGE.dirName]))
    const isInBaton =
      baton !== undefined &&
      (path === baton || paths.below(path, baton) !== undefined)
    if (isInBaton) return ctx.text.teamInBaton
  }
  if (isNamedBaton) return ctx.text.teamInBaton
  const isFile =
    (await $.fs.exists(path)) && (await $.fs.stat(path)).kind === 'file'
  return isFile
    ? ctx.text.teamNotFolder(ctx.options.teamNotesPath)
    : { path, segments }
}

// Adds a note to the team folder as a file of its own and answers its path
// below the repository. A name of this writer's own (time, writer, number)
// and never an existing file: two processes, or two teammates' pull
// requests, cannot overwrite each other's note.
const addTeamNote = async (
  $: $,
  at: Place,
  book: NoteBook,
  segments: readonly string[],
  text: string
): Promise<string> => {
  for (let attempt = 0; attempt < LIMITS.eventNameAttempts; attempt += 1) {
    const { writer, number } = await allocate($, book, 'event')
    const name = teamNotes.fileName(await $.clock.now(), writer, number, text)
    const path = await place($, at.root, [...segments, name])
    if (path !== undefined && (await $.fs.exists(path))) continue
    await writeBelow(
      $,
      at.root,
      [...segments, name],
      teamNotes.content(text).content
    )
    return [...segments, name].join('/')
  }
  throw new Error('no free name for a team note')
}

// Moves an active note into the team folder, written first: a failed write
// leaves the note where it was. A note the team notes hold already is not
// added again, so a move whose second half failed finishes on the next try.
const toTeam = async ($: $, ctx: Ctx, id: string): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  const team = await placeTeam($, ctx, at)
  if (typeof team === 'string') return team
  const book = await loadForChange($, ctx, at)
  if (typeof book === 'string') return book
  const found = noteLog.resolve(book.notes, 'team', id)
  if ('error' in found) return ctx.text.noteErrors[found.error](id)
  const { note } = found
  const isThere = (await loadTeam($, ctx, at)).some(
    item => normalizeText(item).toLowerCase() === note.text.toLowerCase()
  )
  const path = isThere
    ? undefined
    : await addTeamNote($, at, book, team.segments, note.text)
  await writeEvent($, ctx, at, book, {
    version: STORAGE.eventVersion,
    op: 'team',
    id: note.id,
    at: await isoNow($),
  })
  if ((await noteAfter($, at, note.id)) !== undefined) {
    throw new Error(`the move of ${note.id} did not apply`)
  }
  const { line } = teamNotes.content(note.text)
  return path === undefined
    ? ctx.text.noteInTeam(ctx.options.teamNotesPath, line)
    : ctx.text.noteMoved(path, line)
}

const listAll = async ($: $, ctx: Ctx): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  return listNotes((await loadNotes($, at)).notes, ctx.options.language)
}

// What a source of the context gives, or nothing where it fails: the other
// source still goes out, and the failure goes to the debug log only, not
// to a toast on every prompt.
const orNone = async <T,>(
  $: $,
  what: string,
  load: Promise<T[]>
): Promise<T[]> =>
  load.catch((error: unknown) => {
    $.ui.log(`baton: ${what} left out of the context: ${String(error)}`, {
      to: 'debug',
    })
    return []
  })

// The `baton` context block, or undefined with nothing to say.
const contextText = async ($: $, ctx: Ctx): Promise<string | undefined> => {
  const at = await locate($)
  if (at === undefined) return undefined
  // With a change file unread, a note it dropped would read as active: the
  // model gets no personal note until the log reads whole again. The panel
  // and `remember list` still show what can be read.
  const active = await orNone(
    $,
    'the personal notes',
    loadNotes($, at).then(book =>
      book.unreadable > 0 ? [] : noteLog.withStatus(book.notes, 'active')
    )
  )
  return frame.contextBlock({
    active,
    team: await orNone(
      $,
      'the team notes',
      loadTeam($, ctx, at, LIMITS.teamNotesMaxChars)
    ),
    teamPath: ctx.options.teamNotesPath,
  })
}

// --- Handoff --------------------------------------------------------------

// The text with every credential the engine finds masked, in pieces of what
// `$.session.redact` takes at once.
const redactAll = async ($: $, text: string): Promise<string> => {
  let masked = ''
  for (const piece of handoff.pieces(text, LIMITS.redactMaxChars)) {
    masked += await $.session.redact(piece)
  }
  return masked
}

// Keeps baton's sections of a summary as this writer's handoff, credentials
// masked. A summary whose sections cannot be told from the engine's frame
// leaves the last handoff as it is.
const saveHandoff = async (
  $: $,
  ctx: Ctx,
  body: string
): Promise<string | undefined> => {
  const sections = handoff.extract(body, ctx.options.language)
  if (sections === undefined || sections === '') {
    $.ui.log(
      "baton: the summary holds no whole handoff (baton's headings and its end); the last one stays",
      { to: 'debug' }
    )
    return undefined
  }
  if (!handoff.isMarked(body)) {
    // Without the end marker, the last section ends at its first blank line:
    // what followed it there is not kept.
    $.ui.log(
      'baton: the handoff has no end marker; its last section ends at its first blank line',
      { to: 'debug' }
    )
  }
  const at = await locate($)
  if (at === undefined) return undefined
  const masked = await redactAll($, sections)
  return writeBaton(
    $,
    ctx,
    at.root,
    [handoff.fileName(await writerOf($))],
    handoff.document(masked, await $.clock.now())
  )
}

// The handoff files of this checkout's .baton/, one per writer. One baton
// cannot read is left out and logged.
const loadHandoffs = async ($: $, at: Place): Promise<HandoffFile[]> => {
  const dir = await place($, at.root, [STORAGE.dirName])
  if (dir === undefined || !(await $.fs.exists(dir))) return []
  const files: HandoffFile[] = []
  for (const entry of await $.fs.list(dir)) {
    const writer = handoff.writerOfFile(entry.name)
    if (entry.kind !== 'file' || writer === undefined) continue
    const raw = await readBelow($, at.root, [
      STORAGE.dirName,
      entry.name,
    ]).catch((error: unknown) => {
      $.ui.log(`baton: cannot read ${entry.name}: ${String(error)}`, {
        to: 'debug',
      })
      return null
    })
    if (raw === null) continue
    if (raw === undefined) {
      $.ui.log(`baton: left out ${entry.name}`, { to: 'debug' })
    } else {
      files.push({ writer, handoff: handoff.parse(raw) })
    }
  }
  return files
}

// The handoff to resume (handoff.choose), or undefined with none.
const loadHandoff = async ($: $): Promise<ChosenHandoff | undefined> => {
  const at = await locate($)
  if (at === undefined) return undefined
  return handoff.choose(await loadHandoffs($, at), await writerOf($))
}

// A hint, never the handoff itself: nothing is injected.
const announceHandoff = async ($: $, ctx: Ctx): Promise<void> => {
  const saved = await loadHandoff($)
  if (
    saved !== undefined &&
    handoff.isFresh(saved.handoff.savedAt, await $.clock.now())
  ) {
    $.ui.toast(ctx.text.handoffAvailable)
  }
}

// Compacts through the engine's own compaction, from a timer: a hook holds
// its turn, and the engine refuses to compact under it. The engine also
// skips the calling plugin's own `session.compact` hook, so the structure
// goes along here and the work after it is done here; the token keeps the
// hook from doing it twice where it runs after all. A `/clear` resets the
// token: a compaction queued before it compacts nothing, and one it cut
// short keeps no handoff.
const compactNow = async ($: $, ctx: Ctx, token: string): Promise<void> => {
  const isOwn = async () => (await read($, session)).compactRun === token
  try {
    if (!(await isOwn())) return
    const result = await $.session.compact({
      instructions: handoff.instructions(undefined, ctx.options.language),
    })
    if (result.skip !== undefined) {
      $.ui.toast(ctx.text.compactSkipped(result.skip))
      return
    }
    if (!(await isOwn())) {
      $.ui.log('baton: a /clear cut the compaction short', { to: 'debug' })
      return
    }
    // What the compaction wrote carries no handle of the transcript it ran
    // over, which this call never saw.
    await afterCompaction(
      $,
      ctx,
      newMessagesText(
        [],
        result.messages.filter(message => message.handle === undefined)
      )
    )
  } catch (error) {
    report($, ctx, error)
  } finally {
    await update($, session, value =>
      value.compactRun === token ? { ...value, compactRun: null } : value
    )
  }
}

// Queues one compaction on a timer, unless one is queued or runs already:
// the token is taken in one step, so two turns ending at once start one.
const queueCompaction = async ($: $, ctx: Ctx): Promise<boolean> => {
  const token = crypto.randomUUID()
  let isQueued = false
  await update($, session, value => {
    if (value.compactRun !== null) return value
    isQueued = true
    return { ...value, compactRun: token }
  })
  if (isQueued) $.clock.after(0, () => void compactNow($, ctx, token))
  return isQueued
}

// `/baton save`: a handoff from a fork of the conversation, without
// compacting. No effort is named: asking for haste in the prompt keeps the
// conversation's prompt cache.
const saveFork = async ($: $, ctx: Ctx): Promise<string> => {
  $.ui.toast(ctx.text.saving)
  const reply = await $.model.fork({
    prompt: handoff.forkPrompt(ctx.options.language),
  })
  if (!reply.isAnswered) return ctx.text.saveFailed(reply.reason)
  const path = await saveHandoff($, ctx, reply.text)
  return path === undefined
    ? `${ctx.text.shown}\n\n${reply.text}`
    : ctx.text.saved(path)
}

// `/baton resume`: the handoff into the prompt box, framed. The person reads
// it and sends it, or not: it is never submitted for them.
const resume = async ($: $, ctx: Ctx): Promise<string> => {
  const saved = await loadHandoff($)
  if (saved === undefined) return ctx.text.noHandoff
  const filled = await $.prompt.fill({
    text: handoff.resumeText(saved, ctx.options.language),
  })
  return filled.isFilled ? ctx.text.resumeFilled : ctx.text.resumeFailed
}

// --- Suggestions -----------------------------------------------------------

// The model's suggestions the engine's masking finds nothing in.
const unmasked = async (
  $: $,
  candidates: readonly Candidate[]
): Promise<{ clean: Candidate[]; masked: number }> => {
  const clean: Candidate[] = []
  for (const candidate of candidates) {
    const isClean =
      !(await isMasked($, candidate.text)) &&
      !(await isMasked($, candidate.quote))
    if (isClean) clean.push(candidate)
  }
  return { clean, masked: candidates.length - clean.length }
}

// Adds the accepted suggestions to the notes as they stand now (the person,
// or another session, may have changed them while the model ran): each only
// while it is new and fewer than LIMITS.openSuggestionsMax are open, which
// noteLog.replay holds to as well, however runs interleave. Answers how
// many it saved.
const keepSuggestions = async (
  $: $,
  ctx: Ctx,
  at: Place,
  accepted: readonly Candidate[],
  token: string
): Promise<number> => {
  const createdAt = await isoNow($)
  // Asked again right before each file lands, after every other step of
  // the write: a run that `/clear` left behind keeps nothing of what it
  // found, and says nothing.
  const isOwn: Guard = async () => (await read($, session)).suggestRun === token
  let saved = 0
  for (const { text, quote } of accepted) {
    const book = await loadNotes($, at)
    const open = noteLog.withStatus(book.notes, 'suggested').length
    if (book.unreadable > 0 || open >= LIMITS.openSuggestionsMax) break
    if (noteLog.isKnown(book.notes, text)) continue
    if (!(await isOwn())) break
    const { writer, number } = await allocate($, book, 'note')
    const isWritten = await writeEvent(
      $,
      ctx,
      at,
      book,
      {
        version: STORAGE.eventVersion,
        op: 'add',
        id: noteLog.noteId(writer, number),
        text,
        origin: 'suggested',
        quote,
        at: createdAt,
      },
      isOwn
    )
    if (!isWritten) break
    saved += 1
  }
  if (saved > 0 && (await isOwn())) {
    $.ui.toast(ctx.text.suggestionsAdded(saved))
  }
  return saved
}

// Puts the messages of a run that got no answer back before those typed
// since, the newest within LIMITS.typedMaxChars, while the run is still
// this conversation's. The count is not: the next run waits for
// suggest_every new messages, so a model that keeps failing is asked no
// more often than one that answers.
const giveBack = async (
  $: $,
  token: string,
  typed: readonly string[]
): Promise<void> => {
  await update($, session, value =>
    value.suggestRun === token
      ? {
          ...value,
          typed: value.typed.reduce(
            (kept, message) => appendTyped(kept, message, LIMITS.typedMaxChars),
            [...typed]
          ),
        }
      : value
  )
}

// Runs on a timer after a turn: the typed messages since the last run go
// to a small model, and what it suggests is kept only once checked. With
// the suggestions full it asks nothing, and the messages wait. The run
// takes its messages out of the buffer as it starts, so what is typed
// meanwhile waits for the next run; without an answer, they go back. It
// carries a token: a run that settles after `/clear` changes nothing of
// the new conversation.
const suggest = async ($: $, ctx: Ctx): Promise<void> => {
  const at = await locate($)
  const state = await read($, session)
  if (at === undefined || state.suggestRun !== null) return
  const { notes } = await loadNotes($, at)
  const openCount = noteLog.withStatus(notes, 'suggested').length
  if (openCount >= LIMITS.openSuggestionsMax) {
    await update($, view, current => ({ ...current, isSuggestionsFull: true }))
    return
  }
  const token = `${await $.clock.now()}-${Math.random()}`
  let typed: string[] = []
  // Taken in one step: of two runs a turn's end started at once, one gets
  // the messages and the other asks nothing.
  await update($, session, value => {
    const isFree =
      value.suggestRun === null &&
      value.typedSinceSuggest >= ctx.options.suggestEvery
    if (!isFree) return value
    typed = value.typed
    return { ...value, typed: [], typedSinceSuggest: 0, suggestRun: token }
  })
  if (typed.length === 0) return
  const known = notes.map(note => note.text)
  let isAnswered = false
  try {
    const reply = await $.model.complete({
      model: ctx.options.suggestModel,
      system: PROMPTS.suggestSystem,
      prompt: suggestPrompt(typed, known),
      maxTokens: LIMITS.suggestMaxTokens,
      timeoutMs: LIMITS.suggestTimeoutMs,
    })
    if (!reply.isAnswered) {
      $.ui.log(`baton: no suggestions (${reply.reason})`, { to: 'debug' })
      return
    }
    isAnswered = true
    const { candidates, malformed } = parseSuggestions(reply.text)
    const { clean, masked } = await unmasked($, candidates)
    const { accepted, rejected } = validateSuggestions({
      candidates: clean,
      typed,
      known,
      openCount,
    })
    const saved =
      accepted.length > 0
        ? await keepSuggestions($, ctx, at, accepted, token)
        : 0
    $.ui.log(
      `baton: ${saved} of ${accepted.length} suggestions saved; refused ${JSON.stringify({ ...rejected, malformed, masked })}`,
      { to: 'debug' }
    )
  } finally {
    // The messages an answer was checked against are done with, whatever
    // came of it.
    if (!isAnswered) await giveBack($, token, typed)
    await update($, session, value =>
      value.suggestRun === token ? { ...value, suggestRun: null } : value
    )
    await refresh($, ctx)
  }
}

// --- Commands --------------------------------------------------------------

const run = async ($: $, ctx: Ctx, command: BatonCommand): Promise<string> => {
  switch (command.kind) {
    case 'pane': {
      const opened = await $.ui.open({
        id: COMMAND.paneId,
        title: ctx.text.paneTitle,
      })
      return opened.isPlaced
        ? ctx.text.paneOpened
        : ctx.text.paneNotShown(opened.reason)
    }
    case 'help':
      return ctx.text.help
    case COMMAND.now:
      // One already queued or running is the compaction asked for.
      await queueCompaction($, ctx)
      return ctx.text.compacting
    case COMMAND.save:
      return saveFork($, ctx)
    case COMMAND.resume:
      return resume($, ctx)
    case COMMAND.remember:
      return remember($, ctx, command.text)
    case COMMAND.list:
      return listAll($, ctx)
    case COMMAND.ok:
      return approve($, ctx, command.id)
    case COMMAND.drop:
      return drop($, ctx, command.id)
    case COMMAND.team:
      return toTeam($, ctx, command.id)
  }
}

// --- After a turn ----------------------------------------------------------

// Compacts at the threshold, else runs the suggestions once enough was
// typed. Both start on a timer, so the turn's end waits for neither, and
// nothing runs while nobody works.
const afterTurn = async ($: $, ctx: Ctx): Promise<void> => {
  const { context } = await $.session.usage()
  const state = await read($, session)
  await update($, view, current => ({
    ...current,
    contextPercent: context.percent,
  }))
  const { options } = ctx
  if (
    shouldAutoCompact(
      context.percent,
      options.thresholdPercent,
      state.typedSinceCompact
    )
  ) {
    if (await queueCompaction($, ctx)) $.ui.toast(ctx.text.compacting)
  } else if (
    options.suggestions &&
    state.suggestRun === null &&
    state.typedSinceSuggest >= options.suggestEvery
  ) {
    $.clock.after(
      0,
      () => void suggest($, ctx).catch(error => report($, ctx, error))
    )
  }
}

// Takes a typed message into the suggestions' buffer (when they learn) and
// answers the note changes the model has not heard yet, now handed over.
const takeTyped = async (
  $: $,
  ctx: Ctx,
  words: string
): Promise<string | undefined> => {
  const learns = ctx.options.suggestions && (await locate($)) !== undefined
  // Taken in the same step that empties them: a change queued meanwhile is
  // either handed over now or waits, never lost.
  let taken: Delta[] = []
  await update($, session, value => {
    taken = value.deltas
    return {
      ...value,
      typed: learns
        ? appendTyped(value.typed, words, LIMITS.typedMaxChars)
        : value.typed,
      typedSinceSuggest: value.typedSinceSuggest + (learns ? 1 : 0),
      typedSinceCompact: value.typedSinceCompact + 1,
      deltas: [],
    }
  })
  return frame.deltas(taken)
}

// After a compaction of the main conversation: the context block goes out
// again with every note, so queued changes are told; what the summarizer
// wrote is the last handoff.
const afterCompaction = async (
  $: $,
  ctx: Ctx,
  summary: string
): Promise<void> => {
  await update($, session, value => ({
    ...value,
    typedSinceCompact: 0,
    deltas: [],
  }))
  await saveHandoff($, ctx, summary)
  await refresh($, ctx)
}

const register: Register = (on, rawOptions) => {
  const options = readOptions(rawOptions)
  const ctx: Ctx = { options, text: TEXT[options.language] }

  // Also after a reload: $.state outlives it, a compaction or a suggestion
  // run it cut short does not. Their flags would otherwise stay set, and
  // keep every later handoff or suggestion away.
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    try {
      await update($, session, value => ({
        ...value,
        compactRun: null,
        suggestRun: null,
      }))
      await $.command.register({
        name: COMMAND.name,
        description: ctx.text.commandDescription,
        argumentHint: ctx.text.argumentHint,
      })
      await refresh($, ctx)
      await announceHandoff($, ctx)
    } catch (error) {
      report($, ctx, error)
    }
    return started
  })

  // The person's own messages, and nothing else, feed the suggestions.
  on('prompt.submit', async ($, e, next) => {
    if (!isTypedSubmission(e)) return next(e)
    let note: string | undefined
    try {
      note = await takeTyped($, ctx, e.text)
    } catch (error) {
      report($, ctx, error)
    }
    return note === undefined
      ? next(e)
      : next({ ...e, context: [...(e.context ?? []), note] })
  })

  // Active personal notes and the team notes, framed as reference below the
  // person; suggestions never.
  on('prompt.context', async ($, e, next) => {
    const result = await next(e)
    try {
      const block = await contextText($, ctx)
      if (block === undefined) return result
      return {
        ...result,
        blocks: [
          ...result.blocks.filter(one => one.name !== PROMPTS.contextBlockName),
          { name: PROMPTS.contextBlockName, text: block },
        ],
      }
    } catch (error) {
      report($, ctx, error)
      return result
    }
  })

  // Every compaction of the main conversation gets the handoff structure
  // after the person's own /compact text. A subagent's is left alone.
  on('session.compact', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const instructions =
      e.instructions !== undefined &&
      handoff.hasStructure(e.instructions, options.language)
        ? e.instructions
        : handoff.instructions(e.instructions, options.language)
    const result = await next({ ...e, instructions })
    if (e.trigger === 'precompute' || result.messages === undefined) {
      return result
    }
    try {
      if ((await read($, session)).compactRun !== null) return result
      await afterCompaction(
        $,
        ctx,
        newMessagesText(e.messages, result.messages)
      )
    } catch (error) {
      report($, ctx, error)
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined || e.reason !== 'answer') return result
    try {
      await afterTurn($, ctx)
    } catch (error) {
      report($, ctx, error)
    }
    return result
  })

  // /clear ends the conversation, and the typed messages and queued changes
  // with it. No session.start follows, so the panel is drawn anew and the
  // handoff announced here. The writer stays: it is the process's.
  on('session.end', async ($, e, next) => {
    try {
      await update($, session, value => ({
        ...SESSION_INITIAL,
        writer: value.writer,
        noteSeq: value.noteSeq,
        eventSeq: value.eventSeq,
      }))
      if (e.reason === 'clear') {
        await update($, view, () => VIEW_INITIAL)
        await refresh($, ctx)
        await announceHandoff($, ctx)
      }
    } catch (error) {
      report($, ctx, error)
    }
    return next(e)
  })

  // The command's answer stands even when only the panel fails to redraw:
  // a retry after a false "failed" would add a note twice. Every answer is
  // for the person alone: the model hears of notes only through the framed
  // context, and never of an open suggestion (`list`) or a handoff (`save`).
  // Only the person's own command changes the notes.
  on('command.run', { command: COMMAND.name }, async ($, e) => {
    const command = parseCommand(e.args)
    if (origins.isNoteChange(command) && !origins.isPersonOrigin(e.origin)) {
      $.ui.log(`baton: refused /baton from ${e.origin.kind}`, { to: 'debug' })
      return { text: ctx.text.notTyped, isTextDisplayOnly: true }
    }
    let answer: string
    try {
      answer = await run($, ctx, command)
    } catch (error) {
      report($, ctx, error)
      return { text: ctx.text.failed, isTextDisplayOnly: true }
    }
    try {
      await refresh($, ctx, answer)
    } catch (error) {
      report($, ctx, error)
    }
    return { text: answer, isTextDisplayOnly: true }
  })

  // The panel: the context's fill, the last handoff, the open suggestions
  // with their quote, the active notes, the team notes. Its buttons are the
  // only other way to approve a suggestion than `/baton remember ok`.
  on(
    'ui.render',
    { component: 'Pane', requestId: COMMAND.paneId },
    async ($, e) => {
      const { Box, Text, Button } = $.ui.resolve(e)
      const shown = await read($, view)
      const { text } = ctx
      // A press runs the action and shows its answer in the panel.
      const press = (action: () => Promise<string>) => async () => {
        try {
          await refresh($, ctx, await action())
        } catch (error) {
          report($, ctx, error)
        }
      }
      const percent =
        shown.contextPercent === undefined
          ? text.unknown
          : `${shown.contextPercent} %`

      return (
        <Box flexDirection='column' gap={1}>
          <Box flexDirection='column'>
            <Text bold>{`${text.context}: ${percent}`}</Text>
            <Text dimColor>{text.threshold(shown.thresholdPercent)}</Text>
            <Text dimColor>
              {`${text.lastHandoff}: ${
                shown.handoffAt === undefined
                  ? text.none
                  : handoff.formatTime(shown.handoffAt)
              }`}
            </Text>
          </Box>
          {!shown.isMemoryOn && <Text dimColor>{text.memoryOff}</Text>}
          {shown.isMemoryOn && (
            <Box flexDirection='column'>
              <Text bold>{text.suggestions}</Text>
              {shown.isSuggestionsFull && (
                <Text color='warning'>{text.suggestionsFull}</Text>
              )}
              {shown.suggestions.length === 0 && (
                <Text dimColor>{text.noSuggestions}</Text>
              )}
              {shown.suggestions.map(note => (
                <Box key={`suggestion-${note.label}`} flexDirection='column'>
                  <Text>{`#${note.label} ${note.text}`}</Text>
                  <Text dimColor>{`${text.quote}: „${note.quote ?? ''}“`}</Text>
                  <Box flexDirection='row' gap={1}>
                    <Button
                      key={`approve-${note.label}`}
                      label={text.approve}
                      variant='primary'
                      onPress={press(() => approve($, ctx, note.id))}
                    />
                    <Button
                      key={`discard-${note.label}`}
                      label={text.discard}
                      onPress={press(() => drop($, ctx, note.id))}
                    />
                  </Box>
                </Box>
              ))}
            </Box>
          )}
          {shown.isMemoryOn && (
            <Box flexDirection='column'>
              <Text bold>{text.notes}</Text>
              {shown.notes.length === 0 && <Text dimColor>{text.noNotes}</Text>}
              {shown.notes.map(note => (
                <Box key={`note-${note.label}`} flexDirection='column'>
                  <Text>{`#${note.label} ${note.text}`}</Text>
                  <Box flexDirection='row' gap={1}>
                    <Button
                      key={`delete-${note.label}`}
                      label={text.delete}
                      onPress={press(() => drop($, ctx, note.id))}
                    />
                    <Button
                      key={`team-${note.label}`}
                      label={text.toTeam}
                      onPress={press(() => toTeam($, ctx, note.id))}
                    />
                  </Box>
                </Box>
              ))}
              <Text dimColor>{text.team(shown.teamCount, shown.teamPath)}</Text>
            </Box>
          )}
          {shown.status !== undefined && <Text dimColor>{shown.status}</Text>}
        </Box>
      )
    }
  )
}

// The engine loads the named export `register`.
// eslint-disable-next-line no-restricted-syntax
export { register }
