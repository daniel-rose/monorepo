import type { Window } from '../types'

import formatCountdown from './formatCountdown'
import labelOf from './labelOf'
import levelOf from './levelOf'
import METER from './METER'
import sortWindows from './sortWindows'
import type { UsageParts, WindowParts } from './types'
import WINDOW from './WINDOW'

// The bar of `cells` cells, rounded down so it never reads fuller than the
// window is.
const barOf = (percent: number, cells: number): string => {
  const filled = Math.min(
    cells,
    Math.max(0, Math.floor((percent / 100) * cells))
  )
  return METER.filled.repeat(filled) + METER.empty.repeat(cells - filled)
}

// The milliseconds from `now` to the window's reset, undefined when the
// window names no reset or one that cannot be read.
const resetIn = (window: Window, now: number): number | undefined => {
  if (window.resetsAt === undefined) return undefined
  const resetsAt = Date.parse(window.resetsAt)
  return Number.isNaN(resetsAt) ? undefined : resetsAt - now
}

// The window's use at `now`, rounded down: 0 once its reset has passed,
// until the next measurement reports it anew.
const usedAt = (window: Window, now: number): number => {
  const left = resetIn(window, now)
  return left !== undefined && left <= 0 ? 0 : Math.floor(window.percentUsed)
}

const windowParts = (
  window: Window,
  index: number,
  now: number
): WindowParts => {
  const used = usedAt(window, now)
  const left = resetIn(window, now)
  const label = labelOf(window.kind)
  return {
    kind: window.kind,
    level: levelOf(used),
    percent: `${used}%`,
    label: label === '' ? '' : ` ${label}`,
    countdown:
      left === undefined || left <= 0 ? '' : ` ${formatCountdown(left)}`,
    isKept: index === 0 || WINDOW.known.some(known => known === window.kind),
  }
}

const widthOf = (parts: UsageParts): number =>
  `${parts.bar} ${parts.windows
    .map(window => `${window.percent}${window.label}${window.countdown}`)
    .join(METER.separator)}`.length

// The parts for the delivered windows at `now`, fitted into `columns`, null
// when there is no window to show. Past the edge the countdowns go first,
// then every window but the first and the known ones, then the bar
// narrows. The bar shows the first window: the five-hour one where it is
// delivered.
const usageParts = (
  windows: readonly Window[],
  now: number,
  columns: number
): UsageParts | null => {
  const sorted = sortWindows(windows)
  const first = sorted[0]
  if (first === undefined) return null

  const used = usedAt(first, now)
  const full: UsageParts = {
    bar: barOf(used, METER.cells),
    level: levelOf(used),
    windows: sorted.map((window, index) => windowParts(window, index, now)),
  }
  const withoutCountdowns = {
    ...full,
    windows: full.windows.map(window => ({ ...window, countdown: '' })),
  }
  const keptOnly = {
    ...withoutCountdowns,
    windows: withoutCountdowns.windows.filter(window => window.isKept),
  }

  return (
    [full, withoutCountdowns, keptOnly].find(
      parts => widthOf(parts) <= columns
    ) ?? { ...keptOnly, bar: barOf(used, METER.narrowCells) }
  )
}

export default usageParts
