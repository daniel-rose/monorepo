// Keys whose symbol differs from their KeyboardEvent.code. Letters and digits
// (`KeyF`, `Digit1`) are shown without their prefix, other keys by their code.
const KEY_SYMBOL: Readonly<Record<string, string>> = {
  Backquote: '`',
  Backslash: '\\',
  Backspace: '⌫',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Delete: '⌦',
  Enter: '↩',
  Equal: '=',
  Escape: '⎋',
  Minus: '-',
  Period: '.',
  Quote: "'",
  Semicolon: ';',
  Slash: '/',
  Space: 'Space',
  Tab: '⇥',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
}

export default KEY_SYMBOL
