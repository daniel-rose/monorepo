import WINDOW from './WINDOW'

// The label of a window: none for a known one, which its countdown tells
// apart; the model for one model's weekly window (`seven_day_fable` →
// Fable); the kind as delivered for any other (`spend_limit`).
const labelOf = (kind: string): string => {
  if (WINDOW.known.some(known => known === kind)) return ''
  if (!kind.startsWith(WINDOW.modelPrefix)) return kind
  const model = kind.slice(WINDOW.modelPrefix.length).replaceAll('_', ' ')
  return model.charAt(0).toUpperCase() + model.slice(1)
}

export default labelOf
