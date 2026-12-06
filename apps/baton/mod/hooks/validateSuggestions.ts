import hasSecret from './hasSecret'
import isQuoteInOneMessage from './isQuoteInOneMessage'
import LIMITS from './LIMITS'
import normalizeText from './normalizeText'
import noteProblem from './noteProblem'
import type { Candidate, Rejection, Validated } from './types'

const keyOf = (text: string): string => normalizeText(text).toLowerCase()

// Checks the model's suggestions in the order it gave them: a note within
// bounds and free of credentials, on a quote from one typed message, not
// known already; at most LIMITS.suggestionsPerRun of them, and no more than
// the open suggestions leave room for. A refused one is counted, not kept.
const validateSuggestions = (input: {
  candidates: readonly Candidate[]
  typed: readonly string[]
  known: readonly string[]
  openCount: number
}): Validated => {
  const accepted: Candidate[] = []
  const rejected: Partial<Record<Rejection, number>> = {}
  const reject = (reason: Rejection): void => {
    rejected[reason] = (rejected[reason] ?? 0) + 1
  }
  const keys = new Set(input.known.map(keyOf))
  const room = Math.max(0, LIMITS.openSuggestionsMax - input.openCount)

  for (const candidate of input.candidates) {
    // Checked as kept: a line break must not split a credential's pattern
    // that the stored, collapsed quote then holds whole.
    const text = normalizeText(candidate.text)
    const quote = normalizeText(candidate.quote)
    const problem = noteProblem(text)
    if (problem === 'secret' || hasSecret(quote)) reject('secret')
    else if (problem !== undefined) reject('text')
    else if (quote.length < LIMITS.quoteMinChars) reject('quote-short')
    else if (!isQuoteInOneMessage(quote, input.typed)) reject('quote-missing')
    else if (keys.has(keyOf(text))) reject('duplicate')
    else if (accepted.length >= LIMITS.suggestionsPerRun) reject('run-limit')
    else if (accepted.length >= room) reject('open-limit')
    else {
      accepted.push({ text, quote })
      keys.add(keyOf(text))
    }
  }
  return { accepted, rejected }
}

export default validateSuggestions
