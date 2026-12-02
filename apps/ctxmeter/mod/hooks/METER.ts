// How the meter looks: the bar's cells, the fill levels' thresholds in
// percent of the context window, and the texts around the bar.
const METER = {
  cells: 10,
  narrowCells: 5,
  filled: '▰',
  empty: '▱',
  noReading: '–',
  separator: ' · ',
  lineSeparator: ' │ ',
  compactIn: 'compact in ',
  compactHint: ' → /compact',
  warningAt: 70,
  criticalAt: 85,
} as const

export default METER
