import LEVEL from './LEVEL'
import METER from './METER'
import type { Level } from './types'

// The fill level of a percentage of the context window.
const levelOf = (percent: number): Level => {
  if (percent >= METER.criticalAt) return LEVEL.critical
  if (percent >= METER.warningAt) return LEVEL.warning
  return LEVEL.normal
}

export default levelOf
