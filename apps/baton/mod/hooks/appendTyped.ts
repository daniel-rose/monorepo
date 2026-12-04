// Adds a typed message to the buffer of the next suggestion run and keeps
// the newest within `maxChars`: the oldest messages go first, and one longer
// than the bound by itself keeps its head.
const appendTyped = (
  typed: readonly string[],
  text: string,
  maxChars: number
): string[] => {
  const kept = [...typed, text.slice(0, maxChars)]
  let total = kept.reduce((sum, message) => sum + message.length, 0)
  while (total > maxChars) {
    total -= kept.shift()?.length ?? 0
  }
  return kept
}

export default appendTyped
