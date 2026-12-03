import type { Window } from '../types'

import WINDOW from './WINDOW'

// The rank of a window: the known ones in their order, every other after
// them.
const rankOf = (kind: string): number => {
  const index = WINDOW.known.findIndex(known => known === kind)
  return index === -1 ? WINDOW.known.length : index
}

// The windows in the meter's order: the known ones first, the others after
// them as delivered (the sort is stable).
const sortWindows = (windows: readonly Window[]): Window[] =>
  [...windows].sort((a, b) => rankOf(a.kind) - rankOf(b.kind))

export default sortWindows
