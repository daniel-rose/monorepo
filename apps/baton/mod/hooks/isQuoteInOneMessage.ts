import LIMITS from './LIMITS'
import normalizeText from './normalizeText'

// Whether the quote, whitespace collapsed, is long enough and stands whole
// in one single typed message: words from two messages, or from anything
// the person did not type, never make a quote.
const isQuoteInOneMessage = (
  quote: string,
  typed: readonly string[]
): boolean => {
  const words = normalizeText(quote)
  return (
    words.length >= LIMITS.quoteMinChars &&
    typed.some(message => normalizeText(message).includes(words))
  )
}

export default isQuoteInOneMessage
