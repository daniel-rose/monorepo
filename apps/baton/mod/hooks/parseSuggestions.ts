import PROMPTS from './PROMPTS'
import type { Candidate } from './types'

const toCandidate = (line: string): Candidate | undefined => {
  try {
    const value: unknown = JSON.parse(line)
    if (typeof value !== 'object' || value === null) return undefined
    const { text, quote } = value as Record<string, unknown>
    return typeof text === 'string' && typeof quote === 'string'
      ? { text, quote }
      : undefined
  } catch {
    return undefined
  }
}

// The lines between the last pair of markers in the model's reply, each one
// `{"text","quote"}`; a line that is none counts as malformed. A reply
// without the markers holds nothing.
const parseSuggestions = (
  reply: string
): { candidates: Candidate[]; malformed: number } => {
  const lines = reply.split(/\r?\n/).map(line => line.trim())
  const end = lines.lastIndexOf(PROMPTS.endMarker)
  const begin = lines.lastIndexOf(PROMPTS.beginMarker, end)
  if (begin < 0 || end < 0) return { candidates: [], malformed: 0 }

  const candidates: Candidate[] = []
  let malformed = 0
  for (const line of lines.slice(begin + 1, end)) {
    if (line === '') continue
    const candidate = toCandidate(line)
    if (candidate === undefined) malformed += 1
    else candidates.push(candidate)
  }
  return { candidates, malformed }
}

export default parseSuggestions
