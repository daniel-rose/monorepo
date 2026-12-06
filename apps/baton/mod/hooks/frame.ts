import LIMITS from './LIMITS'
import PROMPTS from './PROMPTS'
import type { Delta, Note } from './types'

const item = (note: Pick<Note, 'id' | 'text'>): string =>
  `- [#${note.id}] ${note.text}`

// The characters a team item takes in the block, its line and line break.
const teamLineSize = (text: string): number => `- ${text}`.length + 1

// The lines that fit into `maxChars` with their line breaks, whole ones
// only, and then the line `cut` makes of how many were left out.
const fit = (
  lines: readonly string[],
  maxChars: number,
  cut: (count: number) => string
): string[] => {
  const kept: string[] = []
  let used = 0
  for (const line of lines) {
    if (used + line.length + 1 > maxChars) {
      return [...kept, cut(lines.length - kept.length)]
    }
    kept.push(line)
    used += line.length + 1
  }
  return kept
}

// The `baton` context block: active personal notes and the team notes,
// framed as reference below the person, each within its share
// (LIMITS.personalNotesMaxChars, LIMITS.teamNotesMaxChars). The team items
// may stop where their reader stopped: past the share, nothing more is
// read. Undefined when there is nothing to say. Suggestions never reach it.
const contextBlock = (input: {
  active: readonly Note[]
  team: readonly string[]
  teamPath: string
}): string | undefined => {
  if (input.active.length === 0 && input.team.length === 0) return undefined
  const parts: string[] = [PROMPTS.contextIntro]
  if (input.active.length > 0) {
    parts.push(
      '',
      PROMPTS.personalHeading,
      // The whole id, as the changes for the model name it: a label can
      // grow once another note shares its start.
      ...fit(
        input.active.map(item),
        LIMITS.personalNotesMaxChars,
        PROMPTS.personalCut
      )
    )
  }
  if (input.team.length > 0) {
    parts.push(
      '',
      PROMPTS.teamHeading(input.teamPath),
      ...fit(
        input.team.map(entry => `- ${entry}`),
        LIMITS.teamNotesMaxChars,
        () => PROMPTS.teamCut(input.teamPath)
      )
    )
  }
  return parts.join('\n')
}

// What the model reads with the next typed message after notes changed
// mid-conversation, where the context block, sent once, cannot follow.
const deltas = (changes: readonly Delta[]): string | undefined => {
  if (changes.length === 0) return undefined
  const added = changes.filter(change => change.kind === 'added')
  const withdrawn = changes.filter(change => change.kind === 'withdrawn')
  const parts: string[] = [PROMPTS.deltaIntro]
  if (added.length > 0) parts.push(PROMPTS.deltaAdded, ...added.map(item))
  if (withdrawn.length > 0) {
    parts.push(PROMPTS.deltaWithdrawn, ...withdrawn.map(item))
  }
  return parts.join('\n')
}

const frame = { contextBlock, deltas, teamLineSize }

export default frame
