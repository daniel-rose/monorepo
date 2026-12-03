// The fill levels of the context window, each drawn in its theme color
// (`color`; undefined: the text's own).
const LEVEL = {
  normal: { name: 'normal', color: undefined },
  warning: { name: 'warning', color: 'warning' },
  critical: { name: 'critical', color: 'error' },
} as const

export default LEVEL
