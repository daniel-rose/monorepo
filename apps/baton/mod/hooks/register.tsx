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
import noteProblem from './noteProblem'
import notesFile from './notesFile'
import OPTIONS from './OPTIONS'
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
  Delta,
  Handoff,
  Language,
  NotesFile,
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
  typedSinceCompact: 0,
  suggestRun: null,
  isCompacting: false,
  deltas: [],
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
  { shape: 'session-2' }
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
// nothing is written.
const locate = async ($: $): Promise<Place | undefined> => {
  const copy = await $.vcs
    .detect({ path: await $.session.root() })
    .catch(() => null)
  if (copy === null) return undefined
  const root = await realPathOf($, copy.root)
  if (root === undefined) return undefined
  if (copy.mainRoot === null) return { root, main: root }
  // A main checkout that does not resolve leaves memory off: falling back
  // to the worktree would keep notes the main checkout never shows.
  const main = await realPathOf($, copy.mainRoot)
  return main === undefined ? undefined : { root, main }
}

// Whether `name` stands in the folder although it did not resolve: a link
// into nothing, which a write would follow wherever it points.
const isUnresolvedEntry = async (
  $: $,
  folder: string,
  name: string | undefined
): Promise<boolean> => {
  if (name === undefined) return false
  const entries = await $.fs.list(folder).catch(() => undefined)
  return entries === undefined || entries.some(entry => entry.name === name)
}

// Where `segments` below `base` lands once every link of the part that
// exists is followed; undefined when that is outside `base`, `base` itself,
// a place baton never touches (paths.isForbidden), or behind an entry that
// exists but does not resolve.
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
    return below === undefined || paths.isForbidden(below) ? undefined : full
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

// Writes below `base` once the resolved target passed `place`; anything
// else is refused with an error.
const writeBelow = async (
  $: $,
  base: string,
  segments: readonly string[],
  content: string
): Promise<string> => {
  const path = await place($, base, segments)
  if (path === undefined) {
    throw new Error(`refused to write ${segments.join('/')}`)
  }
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
  fileName: string,
  content: string
): Promise<string> => {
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
    throw new Error(`${ignore.join('/')} has no line "*"`)
  }
  return writeBelow($, base, [STORAGE.dirName, fileName], content)
}

// --- Notes --------------------------------------------------------------

const NOTES = [STORAGE.dirName, STORAGE.notesFileName]
const HANDOFF = [STORAGE.dirName, STORAGE.handoffFileName]

// The personal notes, an empty file while there is none, or undefined for
// one baton cannot read, which it then leaves untouched.
const loadNotes = async (
  $: $,
  ctx: Ctx,
  at: Place
): Promise<NotesFile | undefined> => {
  const raw = await readBelow($, at.main, NOTES)
  if (raw === undefined) return notesFile.empty()
  const file = notesFile.parse(raw)
  if (file === undefined) $.ui.toast(ctx.text.notesUnreadable(NOTES.join('/')))
  return file
}

const saveNotes = async (
  $: $,
  ctx: Ctx,
  at: Place,
  file: NotesFile
): Promise<void> => {
  await writeBaton(
    $,
    ctx,
    at.main,
    STORAGE.notesFileName,
    notesFile.serialize(file)
  )
}

const loadTeam = async ($: $, ctx: Ctx, at: Place): Promise<string[]> => {
  const segments = paths.relative(ctx.options.teamNotesPath)
  if (!Array.isArray(segments)) return []
  const raw = await readBelow($, at.root, segments).catch(() => undefined)
  return raw === undefined ? [] : teamNotes.parse(raw)
}

// Whether the engine's own masking finds a credential the patterns missed.
const isMasked = async ($: $, words: string): Promise<boolean> =>
  (await $.session.redact(words)) !== words

const queueDelta = async ($: $, delta: Delta): Promise<void> => {
  await update($, session, value => ({
    ...value,
    deltas: pushDelta(value.deltas, delta),
  }))
}

// Draws the panel's view again from the files.
const refresh = async ($: $, ctx: Ctx, status?: string): Promise<void> => {
  const at = await locate($)
  const file = at === undefined ? undefined : await loadNotes($, ctx, at)
  const team = at === undefined ? [] : await loadTeam($, ctx, at)
  const saved =
    at === undefined ? undefined : await readBelow($, at.root, HANDOFF)
  const { context } = await $.session.usage()
  const suggestions =
    file === undefined ? [] : notesFile.withStatus(file, 'suggested')
  await update($, view, current => ({
    ...current,
    isMemoryOn: at !== undefined,
    contextPercent: context.percent,
    thresholdPercent: ctx.options.thresholdPercent,
    handoffAt: saved === undefined ? undefined : handoff.parse(saved).savedAt,
    suggestions,
    notes: file === undefined ? [] : notesFile.withStatus(file, 'active'),
    teamCount: team.length,
    teamPath: ctx.options.teamNotesPath,
    isSuggestionsFull: suggestions.length >= LIMITS.openSuggestionsMax,
    status: status ?? current.status,
  }))
}

// An edit of the personal notes: the file it leaves, the changes the model
// has to hear of, and what the person reads. A string is the reason
// nothing changed.
type NotesEdit = { file: NotesFile; deltas: Delta[]; message: string }

// Runs `edit` on the personal notes as they stand and saves what it answers,
// then queues its changes for the model: never a change that was not saved.
// The file is read again right before the write; when another session (in
// another worktree) wrote it in between, `edit` runs again on that, so
// neither edit is lost. `$.fs` has no lock, so a write in the last moment
// before baton's own can still win.
const changeNotes = async (
  $: $,
  ctx: Ctx,
  edit: (file: NotesFile) => NotesEdit | string
): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  for (let attempt = 0; attempt < LIMITS.notesWriteAttempts; attempt += 1) {
    const raw = await readBelow($, at.main, NOTES)
    const file = raw === undefined ? notesFile.empty() : notesFile.parse(raw)
    if (file === undefined) return ctx.text.notesUnreadable(NOTES.join('/'))
    const edited = edit(file)
    if (typeof edited === 'string') return edited
    if ((await readBelow($, at.main, NOTES)) !== raw) continue
    await saveNotes($, ctx, at, edited.file)
    for (const delta of edited.deltas) await queueDelta($, delta)
    return edited.message
  }
  return ctx.text.notesBusy
}

const remember = async ($: $, ctx: Ctx, words: string): Promise<string> => {
  const problem = noteProblem(words)
  if (problem !== undefined) return ctx.text.textProblems[problem]
  if (await isMasked($, words)) return ctx.text.textProblems.secret
  const createdAt = new Date(await $.clock.now()).toISOString()
  return changeNotes($, ctx, file => {
    const added = notesFile.add(file, {
      text: words,
      origin: 'user',
      createdAt,
    })
    if ('error' in added) return ctx.text.noteErrors[added.error](0)
    const { note } = added
    return {
      file: added.file,
      deltas: [{ kind: 'added', id: note.id, text: note.text }],
      message: ctx.text.noteAdded(note.id),
    }
  })
}

const approve = async ($: $, ctx: Ctx, id: number): Promise<string> =>
  changeNotes($, ctx, file => {
    const change = notesFile.approve(file, id)
    if ('error' in change) return ctx.text.noteErrors[change.error](id)
    return {
      file: change.file,
      deltas: [{ kind: 'added', id, text: change.note.text }],
      message: ctx.text.noteApproved(id),
    }
  })

const drop = async ($: $, ctx: Ctx, id: number): Promise<string> =>
  changeNotes($, ctx, file => {
    const change = notesFile.drop(file, id)
    if ('error' in change) return ctx.text.noteErrors[change.error](id)
    return {
      file: change.file,
      deltas:
        change.note.status === 'active'
          ? [{ kind: 'withdrawn', id, text: change.note.text }]
          : [],
      message: ctx.text.noteDropped(id),
    }
  })

// Where the team notes file lands, or why it cannot be written: outside
// the repository, or in .baton/, where the personal notes live.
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
  const isInBaton = below.some(
    segment => segment.toLowerCase() === STORAGE.dirName
  )
  return isInBaton ? ctx.text.teamInBaton : { path, segments }
}

// Appends a note to the team notes file and answers the line, or undefined
// when other sessions kept changing the file. As with the personal notes,
// the file is read again right before the write and the append made again
// on what another session wrote in between. A note the file holds already
// is not added twice.
const appendTeam = async (
  $: $,
  root: string,
  segments: readonly string[],
  text: string
): Promise<string | undefined> => {
  for (let attempt = 0; attempt < LIMITS.notesWriteAttempts; attempt += 1) {
    const before = await readBelow($, root, segments)
    const appended = teamNotes.append(before, text)
    const isThere =
      before !== undefined &&
      teamNotes.parse(before).includes(normalizeText(text))
    if (isThere) return appended.line
    if ((await readBelow($, root, segments)) !== before) continue
    await writeBelow($, root, segments, appended.content)
    return appended.line
  }
  return undefined
}

// Moves an active note into the team notes file, which is written first: a
// failed write leaves the note where it was. A note the team file holds
// already is not added again, so a move whose second half failed finishes
// on the next try.
const toTeam = async ($: $, ctx: Ctx, id: number): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  const team = await placeTeam($, ctx, at)
  if (typeof team === 'string') return team
  const file = await loadNotes($, ctx, at)
  if (file === undefined) return ctx.text.notesUnreadable(NOTES.join('/'))
  const taken = notesFile.take(file, id)
  if ('error' in taken) return ctx.text.noteErrors[taken.error](id)
  const line = await appendTeam($, at.root, team.segments, taken.note.text)
  if (line === undefined) return ctx.text.notesBusy
  return changeNotes($, ctx, latest => {
    const change = notesFile.take(latest, id)
    if ('error' in change) return ctx.text.noteErrors[change.error](id)
    return {
      file: change.file,
      deltas: [],
      message: ctx.text.noteMoved(ctx.options.teamNotesPath, line),
    }
  })
}

const listAll = async ($: $, ctx: Ctx): Promise<string> => {
  const at = await locate($)
  if (at === undefined) return ctx.text.memoryOff
  const file = await loadNotes($, ctx, at)
  return file === undefined
    ? ctx.text.notesUnreadable(NOTES.join('/'))
    : listNotes(file, ctx.options.language)
}

// The `baton` context block, or undefined with nothing to say.
const contextText = async ($: $, ctx: Ctx): Promise<string | undefined> => {
  const at = await locate($)
  if (at === undefined) return undefined
  const file = await loadNotes($, ctx, at)
  return frame.contextBlock({
    active: file === undefined ? [] : notesFile.withStatus(file, 'active'),
    team: await loadTeam($, ctx, at),
    teamPath: ctx.options.teamNotesPath,
  })
}

// --- Handoff --------------------------------------------------------------

const saveHandoff = async (
  $: $,
  ctx: Ctx,
  body: string
): Promise<string | undefined> => {
  const sections = handoff.extract(body, ctx.options.language)
  if (sections === undefined) {
    // Begun but not ended: the earlier handoff stays rather than one that
    // carries the engine's frame.
    $.ui.log('baton: the handoff has no end; the last one stays', {
      to: 'debug',
    })
    return undefined
  }
  if (sections === '') return undefined
  const at = await locate($)
  if (at === undefined) return undefined
  return writeBaton(
    $,
    ctx,
    at.root,
    STORAGE.handoffFileName,
    handoff.document(sections, await $.clock.now())
  )
}

const loadHandoff = async ($: $): Promise<Handoff | undefined> => {
  const at = await locate($)
  const raw =
    at === undefined ? undefined : await readBelow($, at.root, HANDOFF)
  return raw === undefined ? undefined : handoff.parse(raw)
}

// A hint, never the handoff itself: nothing is injected.
const announceHandoff = async ($: $, ctx: Ctx): Promise<void> => {
  const saved = await loadHandoff($)
  if (
    saved !== undefined &&
    handoff.isFresh(saved.savedAt, await $.clock.now())
  ) {
    $.ui.toast(ctx.text.handoffAvailable)
  }
}

// Compacts through the engine's own compaction, from a timer: a hook holds
// its turn, and the engine refuses to compact under it. The engine also
// skips the calling plugin's own `session.compact` hook, so the structure
// goes along here and the work after it is done here; the flag keeps the
// hook from doing it twice where it runs after all.
const compactNow = async ($: $, ctx: Ctx): Promise<void> => {
  try {
    await update($, session, value => ({ ...value, isCompacting: true }))
    const result = await $.session.compact({
      instructions: handoff.instructions(undefined, ctx.options.language),
    })
    if (result.skip !== undefined) {
      $.ui.toast(ctx.text.compactSkipped(result.skip))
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
    await update($, session, value => ({ ...value, isCompacting: false }))
  }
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

// Adds the accepted suggestions to the notes as read now (the person, or
// another session, may have changed them while the model ran), each only
// while it is new and fewer than LIMITS.openSuggestionsMax are open; the
// toast counts what was saved.
const keepSuggestions = async (
  $: $,
  ctx: Ctx,
  accepted: readonly Candidate[],
  token: string
): Promise<void> => {
  // A run that `/clear` left behind keeps nothing.
  if ((await read($, session)).suggestRun !== token) return
  const createdAt = new Date(await $.clock.now()).toISOString()
  let saved = 0
  const answer = await changeNotes($, ctx, file => {
    let latest = file
    let count = 0
    for (const { text: words, quote } of accepted) {
      const open = notesFile.withStatus(latest, 'suggested').length
      if (open >= LIMITS.openSuggestionsMax) break
      if (notesFile.isKnown(latest, words)) continue
      const added = notesFile.add(latest, {
        text: words,
        quote,
        origin: 'suggested',
        createdAt,
      })
      if ('error' in added) break
      latest = added.file
      count += 1
    }
    saved = count
    return { file: latest, deltas: [], message: '' }
  })
  if (answer !== '') {
    $.ui.log(`baton: suggestions not saved (${answer})`, { to: 'debug' })
  } else if (saved > 0) {
    $.ui.toast(ctx.text.suggestionsAdded(saved))
  }
}

// Runs on a timer after a turn: the typed messages since the last run go
// to a small model, and what it suggests is kept only once checked. With
// the suggestions full it asks nothing, and the messages wait. The run
// takes its messages out of the buffer as it starts, so what is typed
// meanwhile waits for the next run, and it carries a token: a run that
// settles after `/clear` changes nothing of the new conversation.
const suggest = async ($: $, ctx: Ctx): Promise<void> => {
  const at = await locate($)
  const state = await read($, session)
  if (at === undefined || state.suggestRun !== null) return
  const file = await loadNotes($, ctx, at)
  if (file === undefined) return
  const openCount = notesFile.withStatus(file, 'suggested').length
  if (openCount >= LIMITS.openSuggestionsMax) {
    await update($, view, current => ({ ...current, isSuggestionsFull: true }))
    return
  }
  const token = `${await $.clock.now()}-${Math.random()}`
  let typed: string[] = []
  await update($, session, value => {
    typed = value.typed
    return { ...value, typed: [], suggestRun: token }
  })
  const known = file.notes.map(note => note.text)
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
    const { candidates, malformed } = parseSuggestions(reply.text)
    const { clean, masked } = await unmasked($, candidates)
    const { accepted, rejected } = validateSuggestions({
      candidates: clean,
      typed,
      known,
      openCount,
    })
    $.ui.log(
      `baton: ${accepted.length} suggested; refused ${JSON.stringify({ ...rejected, malformed, masked })}`,
      { to: 'debug' }
    )
    if (accepted.length > 0) await keepSuggestions($, ctx, accepted, token)
  } finally {
    // The messages this run read are done with, whatever came of it.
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
      $.clock.after(0, () => void compactNow($, ctx))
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
    $.ui.toast(ctx.text.compacting)
    $.clock.after(0, () => void compactNow($, ctx))
  } else if (
    options.suggestions &&
    state.suggestRun === null &&
    state.typed.length >= options.suggestEvery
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
  const before = await read($, session)
  await update($, session, value => ({
    ...value,
    typed: learns
      ? appendTyped(value.typed, words, LIMITS.typedMaxChars)
      : value.typed,
    typedSinceCompact: value.typedSinceCompact + 1,
    deltas: value.deltas.slice(before.deltas.length),
  }))
  return frame.deltas(before.deltas)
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

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    try {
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
      if ((await read($, session)).isCompacting) return result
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
  // with it. No session.start follows, so the handoff is announced here.
  on('session.end', async ($, e, next) => {
    try {
      await update($, session, () => SESSION_INITIAL)
      if (e.reason === 'clear') await announceHandoff($, ctx)
    } catch (error) {
      report($, ctx, error)
    }
    return next(e)
  })

  // The command's answer stands even when only the panel fails to redraw:
  // a retry after a false "failed" would add a note twice.
  on('command.run', { command: COMMAND.name }, async ($, e) => {
    let answer: string
    try {
      answer = await run($, ctx, parseCommand(e.args))
    } catch (error) {
      report($, ctx, error)
      return { text: ctx.text.failed }
    }
    try {
      await refresh($, ctx, answer)
    } catch (error) {
      report($, ctx, error)
    }
    return { text: answer }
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
                <Box key={`suggestion-${note.id}`} flexDirection='column'>
                  <Text>{`#${note.id} ${note.text}`}</Text>
                  <Text dimColor>{`${text.quote}: „${note.quote ?? ''}“`}</Text>
                  <Box flexDirection='row' gap={1}>
                    <Button
                      key={`approve-${note.id}`}
                      label={text.approve}
                      variant='primary'
                      onPress={press(() => approve($, ctx, note.id))}
                    />
                    <Button
                      key={`discard-${note.id}`}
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
                <Box key={`note-${note.id}`} flexDirection='column'>
                  <Text>{`#${note.id} ${note.text}`}</Text>
                  <Box flexDirection='row' gap={1}>
                    <Button
                      key={`delete-${note.id}`}
                      label={text.delete}
                      onPress={press(() => drop($, ctx, note.id))}
                    />
                    <Button
                      key={`team-${note.id}`}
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
