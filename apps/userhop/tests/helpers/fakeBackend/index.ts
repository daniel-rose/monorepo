import { mockIPC } from '@tauri-apps/api/mocks'
import type { SettingsView } from '../../../src/bindings/SettingsView'
import type { Call, Handlers } from '../types'

/**
 * Stands in for the Rust side: every command answers with `view`, unless a handler
 * for it answers otherwise (a throw rejects the command). Records each call.
 */
const fakeBackend = (view: SettingsView, handlers: Handlers = {}) => {
  const calls: Call[] = []
  mockIPC((command, args) => {
    calls.push({ command, args })
    const handler = handlers[command]
    return handler ? handler(args) : view
  })
  return calls
}

export default fakeBackend
