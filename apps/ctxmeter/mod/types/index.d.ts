// The live context window as the meter draws it: the window and, once a
// response of the live window reported it, its fill. `compactAt` is the
// token count at which auto-compaction runs, null when it is off or could
// not be read.
export type Reading = {
  window: number
  tokens?: number
  percent?: number
  compactAt: number | null
}

declare module 'claude-code' {
  interface PluginState {
    ctxmeter: { reading: Shaped<Reading | null> }
  }
}
