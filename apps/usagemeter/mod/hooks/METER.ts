// How the meter looks: the bar's cells, the levels' thresholds in percent
// of a window, and the texts between the windows. `drawnLeft` is the
// status line text a meter hands beneath it where no command printed.
const METER = {
  drawnLeft: '',
  cells: 10,
  narrowCells: 5,
  filled: '▰',
  empty: '▱',
  separator: ' · ',
  lineSeparator: ' │ ',
  underAMinute: '<1m',
  warningAt: 70,
  criticalAt: 85,
} as const

export default METER
