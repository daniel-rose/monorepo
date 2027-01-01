import type { InvokeArgs } from '@tauri-apps/api/core'

export type Call = { command: string; args: InvokeArgs | undefined }

export type Handlers = Partial<
  Record<string, (args: InvokeArgs | undefined) => unknown>
>
