import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import METER from './METER'
import placeOf from './placeOf'
import usageParts from './usageParts'
import windowsOf from './windowsOf'

// Every helper that gets `$` lives in this file: `claude plugin validate`
// follows `$` past an import only into function declarations, which the
// repository's lint rules forbid.

// Change the tag when Window's fields change: it declines what an earlier
// version stored, which outlives a reload.
const windows = atom({ plugin: 'usagemeter', key: 'windows' } as const, [], {
  shape: 'windows-1',
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      const { rateLimits } = await $.session.usage()
      await update($, windows, () => windowsOf(rateLimits))
    } catch {
      // The first measurement fills them in.
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      await update($, windows, () => windowsOf(e.rateLimits))
    }
    return next(e)
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (e.props.maxRows < 1) return next(e)
    const parts = usageParts(
      await read($, windows),
      await $.clock.now(),
      e.props.columns
    )
    if (parts === null) return next(e)
    const { Box, Text } = $.ui.resolve(e)

    const meter = (
      <Text>
        <Text color={parts.level.color}>{`${parts.bar} `}</Text>
        {parts.windows.map((window, index) => (
          <Text>
            {index === 0 ? null : <Text dimColor>{METER.separator}</Text>}
            <Text color={window.level.color}>{window.percent}</Text>
            {window.label === '' && window.countdown === '' ? null : (
              <Text dimColor>{`${window.label}${window.countdown}`}</Text>
            )}
          </Text>
        ))}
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
