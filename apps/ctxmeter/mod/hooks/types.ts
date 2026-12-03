import type LEVEL from './LEVEL'

// One fill level of the context window.
export type Level = (typeof LEVEL)[keyof typeof LEVEL]

// Where the meter stands in the status line: after another meter, before
// a command's output, and the text it hands beneath it.
export type Place = {
  isAfterMeter: boolean
  isBeforeCommand: boolean
  textBeneath: string
}

// What the meter draws, part by part: the bar and the percentage in the
// level's color (no level: dim, nothing measured yet), the rest dim. An
// empty string is a part left out.
export type MeterParts = {
  level: Level | undefined
  bar: string
  percent: string
  tokens: string
  compactIn: string
  hint: string
}
