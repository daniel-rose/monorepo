import LIMITS from './LIMITS'
import PROMPTS from './PROMPTS'
import TEXT from './TEXT'
import type {
  ChosenHandoff,
  Handoff,
  HandoffFile,
  HandoffSection,
  Language,
} from './types'

const SECTIONS: readonly HandoffSection[] = [
  'goal',
  'verified',
  'unverified',
  'failed',
  'userRules',
  'open',
  'next',
]

// The first line of a handoff file: when it was saved.
const STAMP = /^<!-- baton handoff, saved (\S+) -->$/
// A handoff file in .baton/: one per writer (noteLog.writerOf), so two
// sessions in one checkout keep a handoff each.
const FILE = /^handoff-([a-z0-9]{1,32})\.md$/
// The part of a writer that names its session.
const SESSION_PART = 8

// The sections as the summarizer is told them: the heading quoted, its
// hint beside it, so the hint does not end up in the heading.
const structure = (language: Language): string => {
  const { headings } = TEXT[language]
  return [
    PROMPTS.compactIntro,
    ...SECTIONS.map(
      (section, index) =>
        `${index + 1}. "## ${headings[section]}": ${PROMPTS.sectionHints[section]}`
    ),
    PROMPTS.handoffEndRule,
    PROMPTS.dataRule,
  ].join('\n')
}

const isHeading = (line: string, heading: string): boolean =>
  line.trim() === `## ${heading}`

// baton's seven sections out of what the summarizer wrote, without the
// engine's frame around a compaction summary (its notes to the model, such
// as to go on without asking, which `/baton resume` must not hand on):
// from the first heading to the end marker the summarizer is asked for.
// Without the marker, the last section ends at its first blank line after
// content. Undefined for a text without the first heading, with it but
// with no end (no marker, no last heading), or without one of the seven
// headings: where baton's sections cannot be told from the engine's frame,
// or a fragment would replace a whole handoff, nothing is kept.
const extract = (text: string, language: Language): string | undefined => {
  const { headings } = TEXT[language]
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex(line => isHeading(line, headings.goal))
  if (start < 0) return undefined
  const marker = lines.findIndex(
    (line, index) => index > start && line.trim() === PROMPTS.handoffEnd
  )
  let end = marker
  if (end < 0) {
    const last = lines.findIndex(
      (line, index) => index > start && isHeading(line, headings.next)
    )
    if (last < 0) return undefined
    end = last + 1
    while (end < lines.length && lines[end]?.trim() === '') end += 1
    while (end < lines.length && lines[end]?.trim() !== '') end += 1
  }
  const kept = lines.slice(start, end)
  const isWhole = SECTIONS.every(section =>
    kept.some(line => isHeading(line, headings[section]))
  )
  return isWhole ? kept.join('\n').trim() : undefined
}

// Whether the summarizer closed the handoff with the end marker.
const isMarked = (text: string): boolean =>
  text.split(/\r?\n/).some(line => line.trim() === PROMPTS.handoffEnd)

// Whether `instructions` carry baton's whole structure already, so a
// compaction that passes through baton twice gets it once.
const hasStructure = (instructions: string, language: Language): boolean =>
  instructions.includes(structure(language))

// What the summarizer is told: the person's own `/compact` text first, as
// they typed it, baton's structure after it.
const instructions = (
  existing: string | undefined,
  language: Language
): string => {
  const ours = structure(language)
  const theirs = existing?.trim() ?? ''
  return theirs === '' ? ours : `${theirs}\n\n${ours}`
}

// The one message of `/baton save`'s fork.
const forkPrompt = (language: Language): string =>
  `${PROMPTS.forkIntro}\n\n${structure(language)}`

const document = (body: string, savedAt: number): string =>
  `<!-- baton handoff, saved ${new Date(savedAt).toISOString()} -->\n\n${body.trim()}\n`

const parse = (text: string): Handoff => {
  const [first = '', ...rest] = text.split('\n')
  const stamp = STAMP.exec(first.trim())?.[1]
  const savedAt = stamp === undefined ? Number.NaN : Date.parse(stamp)
  return Number.isNaN(savedAt)
    ? { savedAt: undefined, body: text.trim() }
    : { savedAt, body: rest.join('\n').trim() }
}

// Whether a handoff is recent enough to announce at a session's start.
const isFresh = (savedAt: number | undefined, now: number): boolean =>
  savedAt !== undefined &&
  savedAt <= now &&
  now - savedAt <= LIMITS.handoffFreshMs

// A moment as the person reads it, in UTC: the module has no time zone.
const formatTime = (at: number): string =>
  `${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC`

// What `/baton resume` puts into the prompt, for the person to read and send;
// it says so when the handoff is another session's.
const resumeText = (chosen: ChosenHandoff, language: Language): string => {
  const text = TEXT[language]
  const { savedAt, body } = chosen.handoff
  const date = savedAt === undefined ? text.unknown : formatTime(savedAt)
  const frame = chosen.isOtherSession
    ? `${text.resumeFrame(date)} ${text.resumeOtherSession}`
    : text.resumeFrame(date)
  return `${frame}\n\n${body}\n`
}

const fileName = (writer: string): string => `handoff-${writer}.md`

// The writer a handoff file belongs to, or undefined for another file.
const writerOfFile = (name: string): string | undefined => FILE.exec(name)?.[1]

const newest = (files: readonly HandoffFile[]): HandoffFile | undefined =>
  [...files].sort(
    (a, b) =>
      (b.handoff.savedAt ?? -Infinity) - (a.handoff.savedAt ?? -Infinity)
  )[0]

// The handoff to resume: this writer's own; else the newest of its session
// (another process that resumed it); else the newest of any session in this
// checkout, marked as another session's.
const choose = (
  files: readonly HandoffFile[],
  writer: string
): ChosenHandoff | undefined => {
  const own = files.find(file => file.writer === writer)
  if (own !== undefined) return { ...own, isOtherSession: false }
  const session = writer.slice(0, SESSION_PART)
  const ofSession = newest(
    files.filter(file => file.writer.slice(0, SESSION_PART) === session)
  )
  if (ofSession !== undefined) return { ...ofSession, isOtherSession: false }
  const any = newest(files)
  return any === undefined ? undefined : { ...any, isOtherSession: true }
}

// The text in pieces of at most `max` characters, cut after a line where it
// can be: `$.session.redact` takes 100,000 characters at most.
const pieces = (text: string, max: number): string[] => {
  const result: string[] = []
  let rest = text
  while (rest.length > max) {
    const cut = rest.lastIndexOf('\n', max - 1)
    const end = cut > 0 ? cut + 1 : max
    result.push(rest.slice(0, end))
    rest = rest.slice(end)
  }
  if (rest !== '' || result.length === 0) result.push(rest)
  return result
}

const handoff = {
  fileName,
  writerOfFile,
  choose,
  pieces,
  instructions,
  forkPrompt,
  extract,
  isMarked,
  hasStructure,
  document,
  parse,
  isFresh,
  formatTime,
  resumeText,
}

export default handoff
