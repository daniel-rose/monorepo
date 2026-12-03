import { describe, expect, test } from 'claude-code/testing'

import formatTokens from '../hooks/formatTokens'
import LEVEL from '../hooks/LEVEL'
import levelOf from '../hooks/levelOf'
import meterParts from '../hooks/meterParts'
import type { MeterParts } from '../hooks/types'
import type { Reading } from '../types'

const WIDE = 200

const reading = (percent: number, extra: Partial<Reading> = {}): Reading => ({
  window: 200_000,
  tokens: percent * 2_000,
  percent,
  compactAt: 167_000,
  ...extra,
})

const line = (parts: MeterParts): string =>
  `${parts.bar} ${parts.percent}${parts.tokens}${parts.compactIn}${parts.hint}`

describe('levelOf', () => {
  test('changes level exactly at 70 and 85', async () => {
    expect(levelOf(0)).toBe(LEVEL.normal)
    expect(levelOf(69)).toBe(LEVEL.normal)
    expect(levelOf(70)).toBe(LEVEL.warning)
    expect(levelOf(84)).toBe(LEVEL.warning)
    expect(levelOf(85)).toBe(LEVEL.critical)
    expect(levelOf(100)).toBe(LEVEL.critical)
  })
})

describe('formatTokens', () => {
  test('rounds down to the short form', async () => {
    expect(formatTokens(0)).toBe('0')
    expect(formatTokens(512)).toBe('512')
    expect(formatTokens(999)).toBe('999')
    expect(formatTokens(1_000)).toBe('1k')
    expect(formatTokens(84_999)).toBe('84k')
    expect(formatTokens(999_999)).toBe('999k')
    expect(formatTokens(1_000_000)).toBe('1M')
    expect(formatTokens(1_299_999)).toBe('1.2M')
  })

  test('never prints a negative count', async () => {
    expect(formatTokens(-5)).toBe('0')
  })
})

describe('meterParts', () => {
  test('draws the full meter when it fits', async () => {
    expect(line(meterParts(reading(42), WIDE))).toBe(
      '▰▰▰▰▱▱▱▱▱▱ 42% · 84k/200k · compact in 83k'
    )
  })

  test('rounds the bar down', async () => {
    expect(meterParts(reading(19), WIDE).bar).toBe('▰▱▱▱▱▱▱▱▱▱')
    expect(meterParts(reading(9), WIDE).bar).toBe('▱▱▱▱▱▱▱▱▱▱')
    expect(meterParts(reading(100), WIDE).bar).toBe('▰▰▰▰▰▰▰▰▰▰')
  })

  test('adds the /compact hint from 85 percent', async () => {
    expect(meterParts(reading(84), WIDE).hint).toBe('')
    const critical = meterParts(reading(85), WIDE)
    expect(critical.level).toBe(LEVEL.critical)
    expect(critical.hint).toBe(' → /compact')
  })

  test('leaves the distance out while auto-compaction is off', async () => {
    expect(line(meterParts(reading(42, { compactAt: null }), WIDE))).toBe(
      '▰▰▰▰▱▱▱▱▱▱ 42% · 84k/200k'
    )
  })

  test('shows no fill before the first response', async () => {
    const parts = meterParts({ window: 200_000, compactAt: null }, WIDE)
    expect(parts.level).toBeUndefined()
    expect(line(parts)).toBe('▱▱▱▱▱▱▱▱▱▱ –')
    expect(line(meterParts(null, WIDE))).toBe('▱▱▱▱▱▱▱▱▱▱ –')
  })

  test('narrows the empty bar too', async () => {
    const empty = '▱▱▱▱▱▱▱▱▱▱ –'
    expect(line(meterParts(null, empty.length))).toBe(empty)
    expect(line(meterParts(null, empty.length - 1))).toBe('▱▱▱▱▱ –')
  })

  test('drops the distance, then the tokens, then narrows the bar', async () => {
    const full = line(meterParts(reading(42), WIDE))
    const withoutCompactIn = '▰▰▰▰▱▱▱▱▱▱ 42% · 84k/200k'
    const withoutTokens = '▰▰▰▰▱▱▱▱▱▱ 42%'

    expect(line(meterParts(reading(42), full.length))).toBe(full)
    expect(line(meterParts(reading(42), full.length - 1))).toBe(
      withoutCompactIn
    )
    expect(line(meterParts(reading(42), withoutCompactIn.length - 1))).toBe(
      withoutTokens
    )
    expect(line(meterParts(reading(42), withoutTokens.length - 1))).toBe(
      '▰▰▱▱▱ 42%'
    )
  })

  test('keeps the /compact hint when narrowing', async () => {
    expect(line(meterParts(reading(90), 10))).toBe('▰▰▰▰▱ 90% → /compact')
  })
})
