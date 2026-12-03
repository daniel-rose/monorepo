import type {
  On,
  SessionContextUsage,
  SessionRateLimit,
  UsageUnit,
} from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, test } from 'claude-code/testing'

const STATUS_LINE = {
  plugin: 'usagemeter',
  component: 'StatusLine',
  surface: 'terminal',
  props: {
    text: null,
    isManaged: false,
    isWorking: false,
    maxRows: 1,
    columns: 120,
  },
} as const

const NOW = Date.parse('2026-12-03T12:00:00.000Z')
const HOUR = 3_600_000

const CONTEXT: SessionContextUsage = { window: 200_000 }

const FIVE_HOUR: SessionRateLimit = {
  kind: 'five_hour',
  percentUsed: 17,
  resetsAt: new Date(NOW + 4 * HOUR + 60_000).toISOString(),
}

const SEVEN_DAY: SessionRateLimit = {
  kind: 'seven_day',
  percentUsed: 93,
  resetsAt: new Date(NOW + 43 * HOUR).toISOString(),
}

// The engine beneath the mod: a clock at NOW, a usage answer with
// `rateLimits`, and the events echoed.
const setUp = (on: On, rateLimits: SessionRateLimit[] = []) => {
  on('clock.now', () => ({ value: NOW }))
  on('session.usage', () => ({
    value: { startedAt: 0, rateLimits, context: CONTEXT },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
}

const measure = (
  $: Engine,
  rateLimits: SessionRateLimit[],
  changed: UsageUnit[] = ['rateLimits']
) => $.session.measure({ context: CONTEXT, rateLimits, changed })

const meterText = async ($: Engine, props = {}) => {
  const ui = await $.ui.mount({
    ...STATUS_LINE,
    props: { ...STATUS_LINE.props, ...props },
  })
  const texts = await ui.findAll({ type: 'Text' })
  const text = texts.map(found => found.text).join('|')
  await ui.unmount()
  return text
}

test('draws the windows after a measurement', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR, SEVEN_DAY])

  const text = await meterText($)
  expect(text).toContain('▰▱▱▱▱▱▱▱▱▱ 17%')
  expect(text).toContain('4h 1m')
  expect(text).toContain('93%')
  expect(text).toContain('1d 19h')
})

test('reads the windows at the start of a session', async ($, on) => {
  setUp(on, [SEVEN_DAY])
  await $.session.start({
    cwd: '/repo',
    surface: 'terminal',
    isInteractive: true,
  })

  expect(await meterText($)).toContain('93%')
})

test('keeps the windows through a measurement of the context alone', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])
  await measure($, [], ['context'])

  expect(await meterText($)).toContain('17%')
})

test('draws nothing without windows', async ($, on) => {
  setUp(on)

  expect(await meterText($)).not.toContain('%')
})

test('draws nothing once the windows are gone', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])
  await measure($, [])

  expect(await meterText($)).not.toContain('%')
})

test('keeps the status line command beneath the meter', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])

  const ui = await $.ui.mount({
    ...STATUS_LINE,
    props: { ...STATUS_LINE.props, text: 'orca' },
  })
  expect(await ui.keepsBeneath()).toBe(true)
  expect(await ui.find({ type: 'Text', text: /│/ })).toBeDefined()
  await ui.unmount()
})

test('draws no separator without a status line command', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])

  expect(await meterText($)).not.toContain('│')
})

test('draws a separator after a meter to its left', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])

  const text = await meterText($, { text: '' })
  expect(text.startsWith(' │ |')).toBe(true)
  expect(text.match(/│/g)).toHaveLength(1)
})

test('tells what lies beneath that a meter stands left of it', async ($, on) => {
  setUp(on)
  const beneath: (string | null)[] = []
  on('ui.render', { component: 'StatusLine' }, async (_, e, next) => {
    beneath.push(e.props.text)
    return next(e)
  })

  await meterText($)
  await measure($, [FIVE_HOUR])
  await meterText($)
  await meterText($, { text: 'orca' })
  expect(beneath).toEqual([null, '', 'orca'])
})

test('leaves the line alone where no row is to spare', async ($, on) => {
  setUp(on)
  await measure($, [FIVE_HOUR])

  const ui = await $.ui.mount({
    ...STATUS_LINE,
    props: { ...STATUS_LINE.props, text: 'orca', maxRows: 0 },
  })
  expect(await ui.keepsBeneath()).toBe(true)
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await ui.unmount()
})
