import LIMITS from './LIMITS'
import PROMPTS from './PROMPTS'
import type { Delta, Note } from './types'

const item = (note: Pick<Note, 'id' | 'text'>): string =>
  `- [#${note.id}] ${note.text}`

// The team items that fit into LIMITS.teamNotesMaxChars, whole ones only,
// and a line naming how many were left out.
const teamLines = (team: readonly string[], path: string): string[] => {
  const lines: string[] = []
  let used = 0
  for (const entry of team) {
    const line = `- ${entry}`
    if (used + line.length + 1 > LIMITS.teamNotesMaxChars) {
      lines.push(PROMPTS.teamCut(team.length - lines.length, path))
      break
    }
    lines.push(line)
    used += line.length + 1
  }
  return lines
}

// The `baton` context block: active personal notes and the team notes,
// framed as reference below the person. Undefined when there is nothing to
// say. Suggestions never reach it.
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
      ...input.active.map(item)
    )
  }
  if (input.team.length > 0) {
    parts.push(
      '',
      PROMPTS.teamHeading(input.teamPath),
      ...teamLines(input.team, input.teamPath)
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

const frame = { contextBlock, deltas }

export default frame
