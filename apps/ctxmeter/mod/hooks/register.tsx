import { atom, read, update } from 'claude-code'
import type {
  EngineInterface,
  Register,
  SessionContextUsage,
} from 'claude-code'

import type { Reading } from '../types'

import COMPACT_TRIGGER from './COMPACT_TRIGGER'
import END_REASON from './END_REASON'
import METER from './METER'
import meterParts from './meterParts'
import placeOf from './placeOf'

// Every helper that gets `$` lives in this file: `claude plugin validate`
// follows `$` past an import only into function declarations, which the
// repository's lint rules forbid.

// Change the tag when Reading's fields change: it declines what an earlier
// version stored, which outlives a reload.
const reading = atom({ plugin: 'ctxmeter', key: 'reading' } as const, null, {
  shape: 'reading-1',
})

// The token count at which auto-compaction runs, null when it is off or
// the usage names none, undefined when the read failed. Only the breakdown
// carries it; `summary` estimates locally and sends nothing, and nothing of
// the breakdown is kept or shown.
const compactThreshold = async (
  $: EngineInterface
): Promise<number | null | undefined> => {
  try {
    const { context } = await $.session.usage({ breakdown: 'summary' })
    const breakdown = context.breakdown
    return breakdown?.isAutoCompactEnabled === true
      ? (breakdown.autoCompactThreshold ?? null)
      : null
  } catch {
    return undefined
  }
}

// Keeps a measurement of the live window. The threshold is read again when
// the window changed (another model) or no read of it has succeeded yet.
const record = async (
  $: EngineInterface,
  context: SessionContextUsage
): Promise<void> => {
  const previous = await read($, reading)
  const compactAt =
    previous !== null &&
    previous.window === context.window &&
    previous.compactAt !== undefined
      ? previous.compactAt
      : await compactThreshold($)
  const next: Reading = {
    window: context.window,
    ...(compactAt === undefined ? {} : { compactAt }),
    ...(context.tokens === undefined ? {} : { tokens: context.tokens }),
    ...(context.percent === undefined ? {} : { percent: context.percent }),
  }
  await update($, reading, () => next)
}

// Drops the fill after a compaction or /clear: the live window has none
// until its next response. A failed write is dropped: the next measurement
// writes the reading anew.
const forgetFill = async ($: EngineInterface): Promise<void> => {
  try {
    await update($, reading, current =>
      current === null
        ? null
        : {
            window: current.window,
            ...(current.compactAt === undefined
              ? {}
              : { compactAt: current.compactAt }),
          }
    )
  } catch {
    // Nothing to do.
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await record($, (await $.session.usage()).context)
    } catch {
      // The first measurement fills it in.
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) await record($, e.context)
    return next(e)
  })

  // Only a compaction of the main conversation empties the live window: a
  // subagent's compacts its own transcript, a precompute installs nothing.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    const isMainInstalled =
      e.agentId === undefined && e.trigger !== COMPACT_TRIGGER.precompute
    if (isMainInstalled && result.skip === undefined) await forgetFill($)
    return result
  })

  on('session.end', async ($, e, next) => {
    const result = await next(e)
    if (e.reason === END_REASON.clear) await forgetFill($)
    return result
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (e.props.maxRows < 1) return next(e)
    const parts = meterParts(await read($, reading), e.props.columns)
    const color = parts.level?.color
    const { Box, Text } = $.ui.resolve(e)

    const meter = (
      <Text>
        <Text color={color} dimColor={parts.level === undefined}>
          {`${parts.bar} ${parts.percent}`}
        </Text>
        <Text dimColor>{`${parts.tokens}${parts.compactIn}`}</Text>
        {parts.hint === '' ? null : <Text color={color}>{parts.hint}</Text>}
      </Text>
    )

    // What lies beneath (the statusLine command's output, other mods' rows)
    // always stays. A separator stands after a meter left of this one and
    // before a command's output.
    const place = placeOf(e.props.text)
    return (
      <Box flexDirection='row'>
        {place.isAfterMeter ? (
          <Text dimColor>{METER.lineSeparator}</Text>
        ) : null}
        {meter}
        {place.isBeforeCommand ? (
          <Text dimColor>{METER.lineSeparator}</Text>
        ) : null}
        {await next({
          ...e,
          props: { ...e.props, text: place.textBeneath },
        })}
      </Box>
    )
  })
}
