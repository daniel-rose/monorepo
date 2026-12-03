// One rate-limit window as the last response reported it: which window
// (`five_hour`, `seven_day`, a gateway's `spend_limit`, …), how much of it
// is used, 0 to 100 (past 100 on an exceeded spend limit), and when it
// resets as an ISO 8601 timestamp, missing when the response named none.
export type Window = {
  kind: string
  percentUsed: number
  resetsAt?: string
}

declare module 'claude-code' {
  interface PluginState {
    usagemeter: { windows: Shaped<Window[]> }
  }
}
