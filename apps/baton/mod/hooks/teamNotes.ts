import normalizeText from './normalizeText'

const ITEM = /^[-*]\s+(.+)$/

// The items of the team notes file, a Markdown list (`- …`); every other
// line (a heading, a paragraph) is the team's and not read.
const parse = (markdown: string): string[] =>
  markdown
    .split(/\r?\n/)
    .map(line => ITEM.exec(line.trim())?.[1]?.trim())
    .filter((item): item is string => item !== undefined && item !== '')

// The file with one item appended, and the line as written: the one change
// baton makes to it, shown to the person.
const append = (
  markdown: string | undefined,
  text: string
): { content: string; line: string } => {
  const line = `- ${normalizeText(text)}`
  const before = markdown ?? ''
  const separator = before === '' || before.endsWith('\n') ? '' : '\n'
  return { content: `${before}${separator}${line}\n`, line }
}

const teamNotes = { parse, append }

export default teamNotes
