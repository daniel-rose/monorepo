// The levels of a window's use, each drawn in its theme color (`color`;
// undefined: the text's own). The same as ctxmeter's, which a mod cannot
// import.
const LEVEL = {
  normal: { name: 'normal', color: undefined },
  warning: { name: 'warning', color: 'warning' },
  critical: { name: 'critical', color: 'error' },
} as const

export default LEVEL
