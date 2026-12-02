// A token count in the meter's short form, rounded down so it never reads
// fuller than it is: 512, 84k, 1M, 1.2M.
const formatTokens = (tokens: number): string => {
  if (tokens < 1_000) return String(Math.max(0, Math.floor(tokens)))
  if (tokens < 1_000_000) return `${Math.floor(tokens / 1_000)}k`
  const tenths = Math.floor(tokens / 100_000) / 10
  return `${tenths}M`
}

export default formatTokens
