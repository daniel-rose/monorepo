// Renders the icons in src-tauri/icons from the SVGs in icons/: the macOS app icon
// set and the menu bar template image (18 pt at 2x). `tauri icon` also writes
// Windows, Android and iOS icons; only the macOS ones are kept.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TARGET = join(ROOT, 'src-tauri', 'icons')
const APP_ICONS = [
  '32x32.png',
  '128x128.png',
  '128x128@2x.png',
  'icon.icns',
  'icon.png',
]
const TRAY_SIZE = '36'

const render = (source, ...options) => {
  const out = mkdtempSync(join(tmpdir(), 'userhop-icons-'))
  execFileSync(
    'pnpm',
    [
      'exec',
      'tauri',
      'icon',
      join(ROOT, 'icons', source),
      '-o',
      out,
      ...options,
    ],
    { cwd: ROOT, stdio: 'inherit' }
  )
  return out
}

const appIcons = render('app-icon.svg')
for (const name of APP_ICONS) {
  copyFileSync(join(appIcons, name), join(TARGET, name))
}
rmSync(appIcons, { recursive: true })

const trayIcon = render('tray-template.svg', '--png', TRAY_SIZE)
copyFileSync(
  join(trayIcon, `${TRAY_SIZE}x${TRAY_SIZE}.png`),
  join(TARGET, 'tray-template.png')
)
rmSync(trayIcon, { recursive: true })
