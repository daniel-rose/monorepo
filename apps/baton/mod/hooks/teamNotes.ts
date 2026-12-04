import normalizeText from './normalizeText'

// The team notes: a folder in the repository (team_notes_path) with one
// Markdown file per note. baton only ever adds a file, under a name no
// other session or teammate uses, so neither two sessions nor two pull
// requests collide; the team removes a note by deleting its file.

const ITEM = /^[-*]\s+(.+)$/
const SLUG_MAX = 40

// The items of one team notes file, a Markdown list (`- …`); every other
// line (a heading, a paragraph) is the team's and not read. A file may hold
// several items, written by hand.
const parse = (markdown: string): string[] =>
  markdown
    .split(/\r?\n/)
    .map(line => ITEM.exec(line.trim())?.[1]?.trim())
    .filter((item): item is string => item !== undefined && item !== '')

const isNoteFile = (name: string): boolean =>
  name.toLowerCase().endsWith('.md') && !name.startsWith('.')

// A few words of the note for its file name: lowercase ASCII letters and
// digits joined by hyphens, accents and umlauts spelled out.
const slug = (text: string): string =>
  normalizeText(text)
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '') || 'note'

// `20261204-093142-a1b2c3-2-squash-merges-only.md`: when (UTC), which
// session and its number (so the name is baton's own), what about.
const fileName = (
  at: number,
  tag: string,
  number: number,
  text: string
): string => {
  const time = new Date(at)
    .toISOString()
    .slice(0, 19)
    .replace(/[-:]/g, '')
    .replace('T', '-')
  return `${time}-${tag}-${number}-${slug(text)}.md`
}

// One note as its file holds it, and the line the person is shown.
const content = (text: string): { content: string; line: string } => {
  const line = `- ${normalizeText(text)}`
  return { content: `${line}\n`, line }
}

const teamNotes = { parse, isNoteFile, slug, fileName, content }

export default teamNotes
