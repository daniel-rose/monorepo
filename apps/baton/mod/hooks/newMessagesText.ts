// The text of what a compaction wrote: the messages it returned that carry
// no handle of the transcript it was given (the summary), joined.
const newMessagesText = (
  before: readonly { handle?: string }[],
  after: readonly { handle?: string; text: string }[]
): string => {
  const kept = new Set(
    before
      .map(message => message.handle)
      .filter((handle): handle is string => handle !== undefined)
  )
  return after
    .filter(
      message => message.handle === undefined || !kept.has(message.handle)
    )
    .map(message => message.text.trim())
    .filter(text => text !== '')
    .join('\n\n')
}

export default newMessagesText
