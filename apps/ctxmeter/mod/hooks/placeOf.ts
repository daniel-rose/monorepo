import METER from './METER'
import type { Place } from './types'

// Where the meter stands in the status line, read from the `text` it is
// handed. A meter that draws hands `METER.drawnLeft` beneath it in place of
// null, which the engine never hands (no output is null): a meter beneath
// then knows one stands to its left. usagemeter does the same.
const placeOf = (text: string | null): Place => ({
  isAfterMeter: text === METER.drawnLeft,
  isBeforeCommand: text !== null && text !== METER.drawnLeft,
  textBeneath: text ?? METER.drawnLeft,
})

export default placeOf
