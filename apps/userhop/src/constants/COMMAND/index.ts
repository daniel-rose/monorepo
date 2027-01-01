// The commands of src-tauri/src/commands.rs.
const COMMAND = {
  getSettings: 'get_settings',
  addTarget: 'add_target',
  removeTarget: 'remove_target',
  reorderTargets: 'reorder_targets',
  setShortcut: 'set_shortcut',
  setLanguage: 'set_language',
  setAutostart: 'set_autostart',
  pauseShortcuts: 'pause_shortcuts',
  openTouchIdSettings: 'open_touch_id_settings',
} as const

export default COMMAND
