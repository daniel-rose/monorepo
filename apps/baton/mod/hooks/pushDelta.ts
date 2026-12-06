import type { Delta } from './types'

// Queues a change of the notes for the next typed message. A note withdrawn
// before its addition went out cancels it: the model never heard of it.
const pushDelta = (deltas: readonly Delta[], delta: Delta): Delta[] => {
  const pending = deltas.findIndex(
    one => one.kind === 'added' && one.id === delta.id
  )
  if (delta.kind === 'withdrawn' && pending >= 0) {
    return deltas.filter((_, index) => index !== pending)
  }
  return [...deltas, delta]
}

export default pushDelta
