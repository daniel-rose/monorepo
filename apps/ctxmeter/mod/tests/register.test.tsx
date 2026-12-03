import type {
  On,
  SessionCompactTrigger,
  SessionContextBreakdown,
  SessionContextUsage,
  SessionMessage,
} from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, test } from 'claude-code/testing'

const STATUS_LINE = {
  plugin: 'ctxmeter',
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

const CONTEXT: SessionContextUsage = {
  window: 200_000,
  tokens: 84_000,
  percent: 42,
}

// The part of the breakdown the mod reads; the rest stays out of the test.
const BREAKDOWN = {
  isAutoCompactEnabled: true,
  autoCompactThreshold: 167_000,
} as SessionContextBreakdown

const SUMMARY: SessionMessage = {
  role: 'user',
  text: 'summary',
  toolUses: [],
}

type Usage = { breakdowns: (string | undefined)[] }

// The engine beneath the mod: a usage answer with an auto-compact threshold
// in its breakdown, each `$.session.usage` call's breakdown recorded, and
// the events echoed. The first `failedBreakdowns` breakdown reads throw.
const setUp = (
  on: On,
  context: SessionContextUsage = CONTEXT,
  failedBreakdowns = 0
): Usage => {
  const usage: Usage = { breakdowns: [] }
  on('session.usage', (_, e) => {
    usage.breakdowns.push(e?.breakdown)
    const breakdownReads = usage.breakdowns.filter(Boolean).length
    if (e?.breakdown !== undefined && breakdownReads <= failedBreakdowns) {
      throw new Error('usage unavailable')
    }
    return {
      value: {
        startedAt: 0,
        rateLimits: [],
        context: {
          ...context,
          ...(e?.breakdown === undefined ? {} : { breakdown: BREAKDOWN }),
        },
      },
    }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.compact', () => ({ messages: [SUMMARY] }))
  on('session.end', () => ({ sessionId: 'session-1' }))
  return usage
}

const measure = ($: Engine, context: SessionContextUsage = CONTEXT) =>
  $.session.measure({ context, rateLimits: [], changed: ['context'] })

const compact = (
  $: Engine,
  args: { trigger: SessionCompactTrigger; agentId?: string }
) =>
  $.session.compact({
    ...args,
    messages: [{ role: 'user', text: 'hello', toolUses: [] }],
  })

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

test('draws the meter after a measurement', async ($, on) => {
  setUp(on)
  await measure($)

  expect(await meterText($)).toContain('▰▰▰▰▱▱▱▱▱▱ 42%')
  expect(await meterText($)).toContain('84k/200k · compact in 83k')
})

test('reads the threshold locally, and only when the window changes', async ($, on) => {
  const usage = setUp(on)

  await measure($)
  await measure($, { ...CONTEXT, tokens: 90_000, percent: 45 })
  expect(usage.breakdowns).toEqual(['summary'])

  await measure($, { window: 1_000_000, tokens: 90_000, percent: 9 })
  expect(usage.breakdowns).toEqual(['summary', 'summary'])
})

test('reads the threshold again after a failed read', async ($, on) => {
  const usage = setUp(on, CONTEXT, 1)

  await measure($)
  expect(await meterText($)).not.toContain('compact in')

  await measure($)
  expect(usage.breakdowns).toEqual(['summary', 'summary'])
  expect(await meterText($)).toContain('compact in 83k')

  await measure($)
  expect(usage.breakdowns).toEqual(['summary', 'summary'])
})

test('keeps the status line command beneath the meter', async ($, on) => {
  setUp(on)
  await measure($)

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
  await measure($)

  expect(await meterText($)).not.toContain('│')
})

test('draws a separator after a meter to its left', async ($, on) => {
  setUp(on)
  await measure($)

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
  await meterText($, { text: 'orca' })
  expect(beneath).toEqual(['', 'orca'])
})

test('leaves the line alone where no row is to spare', async ($, on) => {
  setUp(on)
  await measure($)

  const ui = await $.ui.mount({
    ...STATUS_LINE,
    props: { ...STATUS_LINE.props, text: 'orca', maxRows: 0 },
  })
  expect(await ui.keepsBeneath()).toBe(true)
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await ui.unmount()
})

test('shows no fill before the first measurement', async ($, on) => {
  setUp(on)

  expect(await meterText($)).toContain('▱▱▱▱▱▱▱▱▱▱ –')
})

test('drops the fill after a compaction', async ($, on) => {
  setUp(on)
  await measure($)
  await compact($, { trigger: 'manual' })

  expect(await meterText($)).toContain('▱▱▱▱▱▱▱▱▱▱ –')
})

test("keeps the fill through a subagent's compaction", async ($, on) => {
  setUp(on)
  await measure($)
  await compact($, { trigger: 'auto', agentId: 'agent-1' })

  expect(await meterText($)).toContain('▰▰▰▰▱▱▱▱▱▱ 42%')
})

test('keeps the fill through a precompute', async ($, on) => {
  setUp(on)
  await measure($)
  await compact($, { trigger: 'precompute' })

  expect(await meterText($)).toContain('▰▰▰▰▱▱▱▱▱▱ 42%')
})

test('drops the fill after /clear', async ($, on) => {
  setUp(on)
  await measure($)
  await $.session.end({
    reason: 'clear',
    sessionId: 'session-1',
    resume: { id: 'session-1' },
  })

  expect(await meterText($)).toContain('▱▱▱▱▱▱▱▱▱▱ –')
})
