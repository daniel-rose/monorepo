import { invoke } from '@tauri-apps/api/core'
import type { LanguageSetting } from './bindings/LanguageSetting'
import type { SettingsView } from './bindings/SettingsView'
import { COMMAND } from './constants'

// The commands of src-tauri/src/commands.rs. A failing one rejects with a CommandError.
const ipc = {
  getSettings: () => invoke<SettingsView>(COMMAND.getSettings),
  addTarget: (uid: number) => invoke<SettingsView>(COMMAND.addTarget, { uid }),
  removeTarget: (uid: number) =>
    invoke<SettingsView>(COMMAND.removeTarget, { uid }),
  reorderTargets: (uids: number[]) =>
    invoke<SettingsView>(COMMAND.reorderTargets, { uids }),
  setShortcut: (uid: number, shortcut: string | null) =>
    invoke<SettingsView>(COMMAND.setShortcut, { uid, shortcut }),
  setLanguage: (language: LanguageSetting) =>
    invoke<SettingsView>(COMMAND.setLanguage, { language }),
  setAutostart: (enabled: boolean) =>
    invoke<SettingsView>(COMMAND.setAutostart, { enabled }),
  pauseShortcuts: (paused: boolean) =>
    invoke<void>(COMMAND.pauseShortcuts, { paused }),
  openTouchIdSettings: () => invoke<void>(COMMAND.openTouchIdSettings),
}

export default ipc
