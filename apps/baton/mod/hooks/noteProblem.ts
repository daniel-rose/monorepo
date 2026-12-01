import hasSecret from './hasSecret'
import LIMITS from './LIMITS'
import normalizeText from './normalizeText'
import type { TextProblem } from './types'

// Why a note's text cannot be stored, or undefined when it can: the same
// bounds for a typed note and a suggestion.
const noteProblem = (text: string): TextProblem | undefined => {
  const note = normalizeText(text)
  if (note === '') return 'empty'
  if (note.length > LIMITS.noteMaxChars) return 'too-long'
  if (hasSecret(note)) return 'secret'
  return undefined
}

export default noteProblem
