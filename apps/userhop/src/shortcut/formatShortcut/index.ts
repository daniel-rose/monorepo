import { KEY_CODE_PREFIX, KEY_SYMBOL, MODIFIER_SYMBOL } from '../../constants'

type Modifier = keyof typeof MODIFIER_SYMBOL

const MODIFIERS = Object.keys(MODIFIER_SYMBOL) as Modifier[]

const keySymbol = (key: string) => {
  const prefix = KEY_CODE_PREFIX.find(candidate => key.startsWith(candidate))
  return KEY_SYMBOL[key] ?? (prefix ? key.slice(prefix.length) : key)
}

/** Shows a stored shortcut the way macOS menus do: `control+alt+super+KeyF` → `⌃⌥⌘F`. */
const formatShortcut = (shortcut: string) => {
  const tokens = shortcut.split('+')
  const pressed = new Set(tokens.slice(0, -1).map(token => token.toLowerCase()))
  const modifiers = MODIFIERS.filter(modifier => pressed.has(modifier)).map(
    modifier => MODIFIER_SYMBOL[modifier]
  )
  return [...modifiers, keySymbol(tokens.at(-1) ?? '')].join('')
}

export default formatShortcut
