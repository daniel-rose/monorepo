import { describe, expect, test } from 'claude-code/testing'

import formatCountdown from '../hooks/formatCountdown'
import labelOf from '../hooks/labelOf'
import LEVEL from '../hooks/LEVEL'
import levelOf from '../hooks/levelOf'
import type { UsageParts } from '../hooks/types'
import usageParts from '../hooks/usageParts'
import type { Window } from '../types'

const WIDE = 200
const NOW = Date.parse('2026-12-03T12:00:00.000Z')
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const at = (milliseconds: number): string =>
  new Date(NOW + milliseconds).toISOString()

const FIVE_HOUR: Window = {
  kind: 'five_hour',
  percentUsed: 17,
  resetsAt: at(4 * HOUR + MINUTE),
}
const SEVEN_DAY: Window = {
  kind: 'seven_day',
  percentUsed: 93,
  resetsAt: at(DAY + 19 * HOUR),
}
const FABLE: Window = {
  kind: 'seven_day_fable',
  percentUsed: 0,
  resetsAt: at(2 * DAY),
}

const line = (parts: UsageParts | null): string =>
  parts === null
    ? ''
    : `${parts.bar} ${parts.windows
        .map(window => `${window.percent}${window.label}${window.countdown}`)
        .join(' · ')}`

describe('levelOf', () => {
  test('changes level exactly at 70 and 85', async () => {
    expect(levelOf(0)).toBe(LEVEL.normal)
    expect(levelOf(69)).toBe(LEVEL.normal)
    expect(levelOf(70)).toBe(LEVEL.warning)
    expect(levelOf(84)).toBe(LEVEL.warning)
    expect(levelOf(85)).toBe(LEVEL.critical)
    expect(levelOf(103)).toBe(LEVEL.critical)
  })
})

describe('formatCountdown', () => {
  test('shows at most two units, rounded down', async () => {
    expect(formatCountdown(DAY + 19 * HOUR + 59 * MINUTE)).toBe('1d 19h')
    expect(formatCountdown(4 * HOUR + MINUTE + 59_999)).toBe('4h 1m')
    expect(formatCountdown(37 * MINUTE)).toBe('37m')
  })

  test('leaves a zero second unit out', async () => {
    expect(formatCountdown(2 * DAY + 30 * MINUTE)).toBe('2d')
    expect(formatCountdown(3 * HOUR + 30_000)).toBe('3h')
  })

  test('shows less than a minute as <1m', async () => {
    expect(formatCountdown(59_999)).toBe('<1m')
    expect(formatCountdown(0)).toBe('<1m')
    expect(formatCountdown(MINUTE)).toBe('1m')
  })
})

describe('labelOf', () => {
  test('labels no known window', async () => {
    expect(labelOf('five_hour')).toBe('')
    expect(labelOf('seven_day')).toBe('')
  })

  test("labels a model's weekly window by the model", async () => {
    expect(labelOf('seven_day_fable')).toBe('Fable')
    expect(labelOf('seven_day_overage_included')).toBe('Overage included')
  })

  test('labels any other window by its kind', async () => {
    expect(labelOf('spend_limit')).toBe('spend_limit')
  })
})

describe('usageParts', () => {
  test('shows nothing without windows', async () => {
    expect(usageParts([], NOW, WIDE)).toBeNull()
  })

  test('draws the bar of the five-hour window and every window', async () => {
    expect(line(usageParts([FIVE_HOUR, SEVEN_DAY, FABLE], NOW, WIDE))).toBe(
      '▰▱▱▱▱▱▱▱▱▱ 17% 4h 1m · 93% 1d 19h · 0% Fable 2d'
    )
  })

  test('puts the known windows first, the others as delivered', async () => {
    const spend: Window = { kind: 'spend_limit', percentUsed: 40 }
    const parts = usageParts([FABLE, spend, SEVEN_DAY, FIVE_HOUR], NOW, WIDE)
    expect(parts?.windows.map(window => window.kind)).toEqual([
      'five_hour',
      'seven_day',
      'seven_day_fable',
      'spend_limit',
    ])
  })

  test('draws the bar of the first window without a five-hour one', async () => {
    expect(line(usageParts([FABLE, SEVEN_DAY], NOW, WIDE))).toBe(
      '▰▰▰▰▰▰▰▰▰▱ 93% 1d 19h · 0% Fable 2d'
    )
  })

  test('colors the bar by its window and each percentage by its own', async () => {
    const parts = usageParts([FIVE_HOUR, SEVEN_DAY], NOW, WIDE)
    expect(parts?.level).toBe(LEVEL.normal)
    expect(parts?.windows.map(window => window.level)).toEqual([
      LEVEL.normal,
      LEVEL.critical,
    ])
  })

  test('rounds the use down', async () => {
    const parts = usageParts([{ ...FIVE_HOUR, percentUsed: 19.9 }], NOW, WIDE)
    expect(line(parts)).toBe('▰▱▱▱▱▱▱▱▱▱ 19% 4h 1m')
  })

  test('shows an exceeded spend limit past 100 with a full bar', async () => {
    const parts = usageParts(
      [{ kind: 'spend_limit', percentUsed: 103.5 }],
      NOW,
      WIDE
    )
    expect(line(parts)).toBe('▰▰▰▰▰▰▰▰▰▰ 103% spend_limit')
  })

  test('shows 0 % once a reset has passed', async () => {
    const parts = usageParts(
      [{ ...FIVE_HOUR, percentUsed: 97, resetsAt: at(-MINUTE) }, SEVEN_DAY],
      NOW,
      WIDE
    )
    expect(line(parts)).toBe('▱▱▱▱▱▱▱▱▱▱ 0% · 93% 1d 19h')
    expect(parts?.level).toBe(LEVEL.normal)
  })

  test('shows no countdown without a readable reset', async () => {
    const parts = usageParts(
      [
        { kind: 'five_hour', percentUsed: 17 },
        { kind: 'seven_day', percentUsed: 93, resetsAt: 'soon' },
      ],
      NOW,
      WIDE
    )
    expect(line(parts)).toBe('▰▱▱▱▱▱▱▱▱▱ 17% · 93%')
  })

  test('drops the countdowns first in a narrow terminal', async () => {
    const windows = [FIVE_HOUR, SEVEN_DAY, FABLE]
    const full = line(usageParts(windows, NOW, WIDE))
    expect(line(usageParts(windows, NOW, full.length))).toBe(full)
    expect(line(usageParts(windows, NOW, full.length - 1))).toBe(
      '▰▱▱▱▱▱▱▱▱▱ 17% · 93% · 0% Fable'
    )
  })

  test('then the windows past the known ones', async () => {
    expect(line(usageParts([FIVE_HOUR, SEVEN_DAY, FABLE], NOW, 30))).toBe(
      '▰▱▱▱▱▱▱▱▱▱ 17% · 93%'
    )
  })

  test('then narrows the bar, keeping the known windows', async () => {
    expect(line(usageParts([FIVE_HOUR, SEVEN_DAY, FABLE], NOW, 10))).toBe(
      '▱▱▱▱▱ 17% · 93%'
    )
  })

  test('keeps the first window when no known one is delivered', async () => {
    expect(line(usageParts([FABLE], NOW, 5))).toBe('▱▱▱▱▱ 0% Fable')
  })
})
