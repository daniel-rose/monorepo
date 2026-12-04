# ctxmeter

Claude Code plugin that shows how full the context window is, as a bar in the status line:

```text
▰▰▰▰▱▱▱▱▱▱ 42% · 84k/200k · compact in 76k │ <your statusLine command's output>
```

- **Bar and percentage**: the fill of the whole context window, rounded down, so the meter never reads fuller than the window is.
- **Tokens**: tokens used and the window's size, as `512`, `84k`, `1M`, `1.2M`.
- **compact in**: the tokens left until auto-compaction runs. Missing when auto-compaction is off.

It shows the context of the main conversation only, in the terminal. It updates when Claude Code measures the context, after a response, and has no timer. It only shows: it never compacts or changes anything.

## Install

Needs Claude Code 2.1.332 or later: older versions have no status line for plugins to draw on, and the plugin shows nothing there.

```bash
claude plugin marketplace add daniel-rose/monorepo
claude plugin install ctxmeter@daniel-rose
```

Or in Claude Code: `/plugin marketplace add daniel-rose/monorepo`, then `/plugin install ctxmeter@daniel-rose`.

Claude Code updates the plugin only when its version changes, which happens with each release of ctxmeter. Third-party marketplaces do not update on their own: enable auto-update in `/plugin` → **Marketplaces**, or run `claude plugin update ctxmeter@daniel-rose`.

## Display

| Fill       | Bar and percentage        | After the meter |
| ---------- | ------------------------- | --------------- |
| below 70 % | the text color            |                 |
| from 70 %  | the theme's warning color |                 |
| from 85 %  | the theme's error color   | `→ /compact`    |

The thresholds are fixed. Tokens and `compact in` are dimmed.

- **No measurement yet**, at the start of a session and after a compaction or `/clear`: `▱▱▱▱▱▱▱▱▱▱ –`, until the next response.
- **Narrow terminal**: first `compact in` goes, then the tokens, then the bar narrows to 5 cells. Bar and percentage always stay.
- **Status line**: the meter stands left of what is already there. Your `statusLine` command's output follows after `│`; other plugins' rows stay. Beside [usagemeter](../usagemeter) a `│` stands between the two meters as well, whichever comes first.
- **Errors**: if the context cannot be read, the meter shows no measurement; the rest of the status line stays.

## Security

The plugin runs code in every session it is enabled in, so it does as little as possible:

- It reads the context usage (`$.session.usage()`) and draws the status line. The threshold for auto-compaction comes from the usage's summary breakdown, which Claude Code estimates locally without sending anything.
- It keeps four numbers for the session (window, tokens, percent, compaction threshold) and nothing across sessions.
- No file system, no processes, no model calls, no message contents. Its manifest names no host (`"network": { "hosts": [] }`).
- [`mod/capabilities.json`](./mod/capabilities.json) lists the events it hooks and the calls it makes, as `claude plugin validate` reads them from its code. CI fails when the code does more or less ([ci/mod-check](../../ci/mod-check)).
- Updates reach you only with a release, not with every commit on `main`.

## Development

```bash
pnpm mods:check ctxmeter          # strict validation, capabilities.json, the mod's tests
pnpm --filter @daniel-rose/ctxmeter lint
```

The mod's code lives in [`mod/`](./mod). Releases follow [RELEASING.md](../../RELEASING.md#claude-code-plugins): ctxmeter is a private package, so it gets versions, tags and a changelog but no npm package.

## License

MIT
