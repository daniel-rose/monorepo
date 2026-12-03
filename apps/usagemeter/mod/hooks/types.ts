import type LEVEL from './LEVEL'

// One level of a window's use.
export type Level = (typeof LEVEL)[keyof typeof LEVEL]

// One window as the meter draws it: the percentage in the level's color,
// the label and the countdown dim. An empty string is a part left out.
// `isKept` windows stay in the narrowest meter.
export type WindowParts = {
  kind: string
  level: Level
  percent: string
  label: string
  countdown: string
  isKept: boolean
}

// Where the meter stands in the status line: after another meter, before
// a command's output, and the text it hands beneath it.
export type Place = {
  isAfterMeter: boolean
  isBeforeCommand: boolean
  textBeneath: string
}

// What the meter draws: the bar of its first window, in that window's
// level, then each window.
export type UsageParts = {
  bar: string
  level: Level
  windows: WindowParts[]
}
