import normalizeText from './normalizeText'

// The team notes: a folder in the repository (team_notes_path) with one
// Markdown file per note. baton only ever adds a file, under a name no
// other session or teammate uses, so neither two sessions nor two pull
// requests collide; the team removes a note by deleting its file.

const ITEM = /^[-*]\s+(.+)$/
// The opening line of a fenced code block: three or more backticks or
// tildes after at most three spaces (CommonMark; four make an indented code
// line), or after a list marker, where a list item opens one; an info
// string after it.
const FENCE = /^( {0,3}([-*]\s+)?)(`{3,}|~{3,})/
// A closing line: the fence alone, after spaces counted against the
// opening one's content indent.
const CLOSE = /^( *)(`{3,}|~{3,})$/
// A note that starts like a fence, after any backslashes, is written with
// one backslash more, as Markdown escapes one, and read back with one less:
// `~~~` as `\~~~`, `\~~~` as `\\~~~`.
const LEADING_FENCE = /^(?=\\*(?:`{3}|~{3}))/
const ESCAPED_FENCE = /^\\(?=\\*(?:`{3}|~{3}))/
const TAB_STOP = 4
const SLUG_MAX = 40

// A line with each tab widened to the next tab stop, as CommonMark counts
// columns: `-\t` puts the item's text at column 4.
const expandTabs = (line: string): string => {
  let wide = ''
  for (const char of line) {
    wide +=
      char === '\t' ? ' '.repeat(TAB_STOP - (wide.length % TAB_STOP)) : char
  }
  return wide
}

// Whether a line of an open fence ends it: a closing fence up to three
// spaces past the content indent.
const isClosing = (
  line: string,
  fence: { marks: string; indent: number }
): boolean => {
  const [, spaces = '', marks = ''] = CLOSE.exec(line.trimEnd()) ?? []
  return (
    marks[0] === fence.marks[0] &&
    marks.length >= fence.marks.length &&
    spaces.length <= fence.indent + 3
  )
}

// The items of one team notes file, a Markdown list (`- …`); every other
// line (a heading, a paragraph) is the team's and not read. A file may hold
// several items, written by hand. A fenced code block (``` or ~~~) is an
// example, literal text in Markdown: nothing in it is an item.
const parse = (markdown: string): string[] => {
  const items: string[] = []
  // The open fence and the content indent it sits in: that of the list
  // item that opened it, or none. A closing fence may stand up to three
  // spaces further in; a line left of the item's text ends the item and
  // the fence with it, and is read as any other line.
  let fence: { marks: string; indent: number } | undefined
  for (const raw of markdown.split(/\r?\n/)) {
    const line = expandTabs(raw)
    if (fence !== undefined) {
      const indent = line.length - line.trimStart().length
      const leaves = line.trim() !== '' && indent < fence.indent
      if (!leaves) {
        if (isClosing(line, fence)) fence = undefined
        continue
      }
      fence = undefined
    }
    const opening = FENCE.exec(line)
    if (opening !== null) {
      const [, prefix = '', marker, marks = ''] = opening
      fence = { marks, indent: marker === undefined ? 0 : prefix.length }
      continue
    }
    const item = ITEM.exec(line.trim())?.[1]?.trim().replace(ESCAPED_FENCE, '')
    if (item !== undefined && item !== '') items.push(item)
  }
  return items
}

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
  const line = `- ${normalizeText(text).replace(LEADING_FENCE, '\\')}`
  return { content: `${line}\n`, line }
}

const teamNotes = { parse, isNoteFile, slug, fileName, content }

export default teamNotes
