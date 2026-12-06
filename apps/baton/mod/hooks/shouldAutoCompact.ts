import LIMITS from './LIMITS'

// Whether baton compacts after a turn of the main thread: a threshold is set
// (0 leaves it to the engine's own auto-compaction), the window is filled to
// it, and the person typed enough since the last compaction that one
// compaction cannot follow another.
const shouldAutoCompact = (
  percent: number | undefined,
  thresholdPercent: number,
  typedSinceCompact: number
): boolean =>
  thresholdPercent > 0 &&
  percent !== undefined &&
  percent >= thresholdPercent &&
  typedSinceCompact >= LIMITS.autoCompactCooldown

export default shouldAutoCompact
