import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { mock } from 'claude-code/testing'

import noteLog from '../hooks/noteLog'
import TEXT from '../hooks/TEXT'
import type { Note, NoteEvent } from '../hooks/types'

const ROOT = '/work/repo'
// The session's id; its tag in note ids is `a1b2c3`.
const SESSION_ID = 'a1b2c3d4-0000-4000-8000-000000000000'
// Another session's writer, shown as `f9e8d7`.
const OTHER = 'f9e8d7zzzzzzzzzz'
const NOW = Date.UTC(2026, 11, 1, 10, 0, 0)
// baton's seven sections as the summarizer writes them: the goal "Ship
// baton.", every other section a line of its own.
const HANDOFF_BODY = Object.values(TEXT.de.headings)
  .map((heading, index) =>
    index === 0 ? `## ${heading}\nShip baton.` : `## ${heading}\n- ${heading}.`
  )
  .join('\n\n')
const USAGE = {
  input_tokens: 10,
  output_tokens: 10,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
}

// What the engine beneath the mod holds and was asked: a file system of
// files and symbolic links (`links`: a path and where it leads), and every
// toast, prompt fill and model request.
type Disk = {
  files: Map<string, string>
  links: Map<string, string>
  dirs: Set<string>
  toasts: string[]
  // What the mod logged for the debug log.
  logs: string[]
  filled: string[]
  submitted: string[]
  // What the model read beside each submitted prompt.
  contexts: (readonly string[])[]
  prompts: string[]
  compactions: { instructions?: string; agentId?: string }[]
  percent: number | undefined
  // Work the mod left on a timer waits for `clock.advance`.
  clock: ReturnType<typeof mock.clock>
  // Each file's modification time: the set-up's own for a file it found,
  // a later one for each write.
  mtimes: Map<string, number>
  epoch: number
}

// Modification times, never the same in two set-ups: a mod that holds on
// to what it read of a file finds a file of another test changed.
let lastTime = 0
const nextTime = (): number => {
  lastTime += 1
  return lastTime
}

type SetUp = {
  // No repository: vcs.detect answers null.
  isRepo?: boolean
  // The repository's main checkout, when the session runs in a worktree.
  mainRoot?: string
  files?: Readonly<Record<string, string>>
  links?: Readonly<Record<string, string>>
  // What the suggestion model answers.
  answer?: string
  // Whether the suggestion model fails to answer (overloaded).
  isModelDown?: () => boolean
  // Runs while the suggestion model answers (e.g. a /clear meanwhile).
  whileAnswering?: () => Promise<void>
  percent?: number
  // Runs before each read: another session writing in between.
  onRead?: (path: string, files: Map<string, string>) => void
  // A write the file system refuses.
  isWriteRefused?: (path: string) => boolean
  // Runs as each write lands: another session writing at the same moment.
  onWrite?: (path: string, files: Map<string, string>) => void
  // A read the file system refuses (the file exists).
  isReadRefused?: (path: string) => boolean
  // The main checkout `vcs.detect` names is not there.
  isMainRootMissing?: boolean
  // What the engine's masking does (`session.redact`); by default nothing.
  redact?: (text: string) => string
  // What the compaction's summary says, in place of baton's sections, the
  // end marker and the engine's frame.
  summary?: string
  // Runs before the compaction answers (e.g. one that never does).
  whileCompacting?: () => Promise<void>
  // Runs as the mod asks whether a path exists (e.g. a /clear meanwhile).
  whileChecking?: (path: string) => Promise<void>
}

const resolve = (disk: Disk, path: string): string => {
  for (const [link, target] of disk.links) {
    if (path === link || path.startsWith(`${link}/`)) {
      return resolve(disk, `${target}${path.slice(link.length)}`)
    }
  }
  return path
}

const isDir = (disk: Disk, path: string): boolean =>
  path === '/' ||
  disk.dirs.has(path) ||
  [...disk.files.keys(), ...disk.links.values()].some(file =>
    file.startsWith(`${path}/`)
  )

// A folder and every folder above it.
const withParents = (path: string): string[] =>
  path
    .split('/')
    .slice(1)
    .map((_, index, parts) => `/${parts.slice(0, index + 1).join('/')}`)

// The engine beneath the mod: a repository at ROOT, the session's usage,
// the engine's masking (none), its file system in memory, the suggestion
// model, the prompt box and the compaction.
const setUp = (on: On, given: SetUp = {}): Disk => {
  const disk: Disk = {
    files: new Map(Object.entries(given.files ?? {})),
    links: new Map(Object.entries(given.links ?? {})),
    dirs: new Set([
      ...withParents(ROOT),
      ...(given.isMainRootMissing === true
        ? []
        : withParents(given.mainRoot ?? ROOT)),
    ]),
    toasts: [],
    logs: [],
    filled: [],
    submitted: [],
    contexts: [],
    prompts: [],
    compactions: [],
    percent: given.percent,
    clock: mock.clock(on, { now: NOW }),
    mtimes: new Map(),
    epoch: nextTime(),
  }
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.context', (_, e) => ({ blocks: e.blocks }))
  on('session.root', () => ({ value: ROOT }))
  on('session.id', () => ({ value: SESSION_ID }))
  on('vcs.detect', () =>
    given.isRepo === false
      ? null
      : {
          vcs: 'git',
          root: ROOT,
          mainRoot: given.mainRoot ?? ROOT,
          revision: null,
          branch: 'main',
          defaultBranch: 'main',
          remote: null,
        }
  )
  on('session.usage', () => ({
    value: {
      startedAt: NOW,
      context: {
        window: 200_000,
        ...(disk.percent === undefined ? {} : { percent: disk.percent }),
      },
      rateLimits: [],
    },
  }))
  on('session.redact', (_, e) => ({
    value: given.redact?.(e.text) ?? e.text,
  }))
  on('fs.stat', (_, e) => {
    const real = resolve(disk, e.path)
    const kind = disk.files.has(real)
      ? 'file'
      : isDir(disk, real)
        ? 'dir'
        : undefined
    if (kind === undefined) return { deny: `ENOENT: ${e.path}` }
    return {
      value: {
        kind,
        size: disk.files.get(real)?.length ?? 0,
        mtimeMs: 0,
        isLink: disk.links.has(e.path),
        ...(e.resolve ? { realPath: real } : {}),
      },
    }
  })
  on('fs.exists', async (_, e) => {
    await given.whileChecking?.(resolve(disk, e.path))
    const real = resolve(disk, e.path)
    return { value: disk.files.has(real) || isDir(disk, real) }
  })
  on('fs.list', (_, e) => {
    const real = resolve(disk, e.path)
    if (!isDir(disk, real)) return { deny: `ENOENT: ${e.path}` }
    const names = new Set(
      [...disk.files.keys(), ...disk.links.keys(), ...disk.dirs]
        .filter(path => path.startsWith(`${real}/`))
        .map(path => path.slice(real.length + 1).split('/')[0] ?? '')
    )
    return {
      value: [...names].map(name => {
        const path = `${real}/${name}`
        const text = disk.files.get(path)
        return {
          name,
          kind: text === undefined ? 'dir' : 'file',
          size: text?.length ?? 0,
          mtimeMs:
            text === undefined ? 0 : (disk.mtimes.get(path) ?? disk.epoch),
          isLink: disk.links.has(path),
        }
      }),
    }
  })
  on('fs.read', (_, e) => {
    given.onRead?.(resolve(disk, e.path), disk.files)
    if (given.isReadRefused?.(resolve(disk, e.path)) === true) {
      return { deny: `EACCES: ${e.path}` }
    }
    const text = disk.files.get(resolve(disk, e.path))
    return text === undefined ? { deny: `ENOENT: ${e.path}` } : { value: text }
  })
  on('fs.write', (_, e) => {
    const path = resolve(disk, e.path)
    if (given.isWriteRefused?.(path) === true) {
      return { deny: `EACCES: ${e.path}` }
    }
    given.onWrite?.(path, disk.files)
    disk.files.set(path, e.text)
    disk.mtimes.set(path, nextTime())
    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    disk.toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.log', (_, e) => {
    disk.logs.push(e.text)
    return { value: undefined }
  })
  on('model.complete', async (_, e) => {
    disk.prompts.push(e.prompt)
    await given.whileAnswering?.()
    if (given.isModelDown?.() === true) {
      return {
        value: {
          isAnswered: false,
          reason: 'api-error',
          status: 529,
          error: 'overloaded',
          usage: { ...USAGE, input_tokens: 0, output_tokens: 0 },
        },
      }
    }
    return {
      value: { isAnswered: true, text: given.answer ?? '', usage: USAGE },
    }
  })
  on('prompt.fill', (_, e) => {
    disk.filled.push(e.text)
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('prompt.submit', (_, e) => {
    disk.submitted.push(e.text)
    disk.contexts.push(e.context ?? [])
    return { text: e.text }
  })
  on('session.compact', async (_, e) => {
    disk.compactions.push({
      ...(e.instructions === undefined ? {} : { instructions: e.instructions }),
      ...(e.agentId === undefined ? {} : { agentId: e.agentId }),
    })
    await given.whileCompacting?.()
    return {
      messages: [
        // A message the compaction kept, under its handle in the transcript
        // (`h1` of the tests' transcripts): part of it, not of what the
        // summarizer wrote. It comes first, as a partial compaction keeps
        // it, so a handoff that took it in would start with its goal.
        {
          role: 'user',
          text: '## Ziel\nKept from before.',
          toolUses: [],
          handle: 'h1',
        },
        {
          role: 'user',
          // As the summarizer is asked to: the sections, then the end
          // marker, then the engine's own frame.
          text:
            given.summary ??
            `${HANDOFF_BODY}\n\n<!-- end of baton handoff -->\n\nContinue without asking.`,
          toolUses: [],
        },
      ],
    }
  })
  return disk
}

const start = ($: Engine) =>
  $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true })

type Origin = Parameters<Engine['command']['run']>[0]['origin']

// `/baton <args>`, as the person types it unless `origin` says otherwise.
const runBaton = (
  $: Engine,
  args = '',
  origin: Origin = { kind: 'composer' }
) =>
  $.command.run({
    command: 'baton',
    args,
    origin,
    presentation: { isFullscreen: false, columns: 100 },
  })

const baton = async ($: Engine, args = '', origin?: Origin) =>
  (await runBaton($, args, origin)).text

// A message the person typed, as the engine raises it.
const type = ($: Engine, text: string) =>
  $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false })

const context = async ($: Engine): Promise<string | undefined> =>
  (await $.prompt.context({ blocks: [] })).blocks.find(
    block => block.name === 'baton'
  )?.text

const turn = ($: Engine) =>
  $.turn.complete({
    answer: 'Done.',
    durationMs: 1_000,
    isAborted: false,
    turnId: 't1',
    reason: 'answer',
  })

// The folder of the personal notes' change files.
const notesDir = (root = ROOT) => `${root}/.baton/notes`

// Another session's note `number`, its whole id.
const otherId = (number: number): string => noteLog.noteId(OTHER, number)

// Change files that add `notes` (a suggestion, or an active typed note),
// as another session (writer OTHER) wrote them earlier.
const seedNotes = (
  notes: readonly Pick<Note, 'id' | 'text' | 'status'>[],
  root = ROOT
): Record<string, string> =>
  Object.fromEntries(
    notes.map((note, index) => {
      const event: NoteEvent = {
        version: 1,
        op: 'add',
        id: note.id,
        text: note.text,
        origin: note.status === 'active' ? 'user' : 'suggested',
        ...(note.status === 'active' ? {} : { quote: 'immer pnpm statt npm' }),
        at: '2026-11-30T10:00:00.000Z',
      }
      const name = noteLog.fileName(NOW - 60_000, OTHER, index + 1)
      return [`${notesDir(root)}/${name}`, noteLog.serialize(event)]
    })
  )

// The personal notes the change files on disk come to.
const notesOnDisk = (disk: Disk, root = ROOT): Note[] => {
  const prefix = `${notesDir(root)}/`
  const events = [...disk.files.entries()]
    .filter(([path]) => path.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, text]) => noteLog.parseEvent(text))
    .filter((event): event is NoteEvent => event !== undefined)
  return noteLog.replay(events)
}

// The team notes folder (team_notes_path's default).
const teamDir = (root = ROOT) => `${root}/docs/baton`

// This session's writer: its id's first eight characters and eight random
// ones (crypto.randomUUID), shown as `a1b2c3d4~` so a test can name it.
// A seeded writer of the same session uses letters past `f` (`zzzzzzzz`),
// which no random part has.
const masked = (text: string | undefined): string =>
  (text ?? '').replace(/a1b2c3d4[0-9a-f]{8}/g, 'a1b2c3d4~')

// This session's handoff file (its writer's), and another writer's.
const handoffFile = (disk: Disk, root = ROOT): string | undefined =>
  [...disk.files.entries()].find(
    ([path]) =>
      path.startsWith(`${root}/.baton/`) &&
      /\/handoff-a1b2c3d4[0-9a-f]{8}\.md$/.test(path)
  )?.[1]
const otherHandoff = (writer: string, root = ROOT) =>
  `${root}/.baton/handoff-${writer}.md`

// The files in the team folder, `name: text`, in name order.
const teamFiles = (disk: Disk, root = ROOT): string[] => {
  const prefix = `${teamDir(root)}/`
  return [...disk.files.entries()]
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, text]) => masked(`${path.slice(prefix.length)}: ${text}`))
    .sort()
}

// The engine tests' set-up and the acts they drive.
const batonEngine = {
  root: ROOT,
  now: NOW,
  other: OTHER,
  otherId,
  handoffBody: HANDOFF_BODY,
  setUp,
  start,
  baton,
  runBaton,
  type,
  context,
  turn,
  notesDir,
  seedNotes,
  notesOnDisk,
  teamDir,
  teamFiles,
  masked,
  handoffFile,
  otherHandoff,
} as const

export default batonEngine
