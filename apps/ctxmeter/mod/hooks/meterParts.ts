import type { Reading } from '../types'

import formatTokens from './formatTokens'
import LEVEL from './LEVEL'
import levelOf from './levelOf'
import METER from './METER'
import type { MeterParts } from './types'

// The bar of `cells` cells, rounded down so it never reads fuller than the
// window is.
const barOf = (percent: number | undefined, cells: number): string => {
  const filled =
    percent === undefined
      ? 0
      : Math.min(cells, Math.max(0, Math.floor((percent / 100) * cells)))
  return METER.filled.repeat(filled) + METER.empty.repeat(cells - filled)
}

const widthOf = (parts: MeterParts): number =>
  `${parts.bar} ${parts.percent}${parts.tokens}${parts.compactIn}${parts.hint}`
    .length

// The parts for a reading, fitted into `columns`: past the edge the
// distance to compaction goes first, then the tokens, then the bar
// narrows. Bar and percentage always stay.
const meterParts = (reading: Reading | null, columns: number): MeterParts => {
  const percent = reading?.percent
  const tokens = reading?.tokens
  if (reading === null || percent === undefined || tokens === undefined) {
    return {
      level: undefined,
      bar: barOf(undefined, METER.cells),
      percent: METER.noReading,
      tokens: '',
      compactIn: '',
      hint: '',
    }
  }

  const level = levelOf(percent)
  const full: MeterParts = {
    level,
    bar: barOf(percent, METER.cells),
    percent: `${percent}%`,
    tokens: `${METER.separator}${formatTokens(tokens)}/${formatTokens(reading.window)}`,
    compactIn:
      reading.compactAt === null
        ? ''
        : `${METER.separator}${METER.compactIn}${formatTokens(reading.compactAt - tokens)}`,
    hint: level === LEVEL.critical ? METER.compactHint : '',
  }
  const withoutCompactIn = { ...full, compactIn: '' }
  const withoutTokens = { ...withoutCompactIn, tokens: '' }

  return (
    [full, withoutCompactIn, withoutTokens].find(
      parts => widthOf(parts) <= columns
    ) ?? { ...withoutTokens, bar: barOf(percent, METER.narrowCells) }
  )
}

export default meterParts
