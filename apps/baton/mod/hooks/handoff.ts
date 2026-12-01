import LIMITS from './LIMITS'
import PROMPTS from './PROMPTS'
import TEXT from './TEXT'
import type { Handoff, HandoffSection, Language } from './types'

const SECTIONS: readonly HandoffSection[] = [
  'goal',
  'verified',
  'unverified',
  'failed',
  'userRules',
  'open',
  'next',
]

// The first line of .baton/handoff.md: when it was saved.
const STAMP = /^<!-- baton handoff, saved (\S+) -->$/

const structure = (language: Language): string => {
  const { headings } = TEXT[language]
  return [
    PROMPTS.compactIntro,
    ...SECTIONS.map(
      section => `## ${headings[section]}: ${PROMPTS.sectionHints[section]}`
    ),
    PROMPTS.dataRule,
  ].join('\n')
}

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

// What `/baton resume` puts into the prompt, for the person to read and send.
const resumeText = (handoff: Handoff, language: Language): string => {
  const date =
    handoff.savedAt === undefined
      ? TEXT[language].unknown
      : formatTime(handoff.savedAt)
  return `${TEXT[language].resumeFrame(date)}\n\n${handoff.body}\n`
}

const handoff = {
  instructions,
  forkPrompt,
  document,
  parse,
  isFresh,
  formatTime,
  resumeText,
}

export default handoff
