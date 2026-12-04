# usagemeter

Claude Code plugin that shows the account's rate-limit windows in the status line: how much of each is used and when it resets.

```text
▰▱▱▱▱▱▱▱▱▱ 17% 4h 1m · 93% 1d 19h │ <your statusLine command's output>
```

- **Bar**: the five-hour window, or the first window shown where there is none.
- **Percentage**: the use of each window, rounded down, so it never reads fuller than the window is. An exceeded spend limit shows past 100 %.
- **Countdown**: the time until the window resets, in at most two units (`1d 19h`, `4h 1m`, `37m`, `<1m`). Missing where the window names no reset.

The five-hour window comes first, then the weekly one, both without a label. Any other window follows with a label: one model's weekly window by the model (`seven_day_fable` → `Fable`), any other by its name (`spend_limit`).

It shows the windows Claude Code reports with each response, in the terminal. It updates when Claude Code measures the session and has no timer: the countdown is computed whenever the status line is drawn. Use by other sessions or by claude.ai shows after this session's next response. It only shows: it never changes anything.

## Install

Needs Claude Code 2.1.332 or later: older versions have no status line for plugins to draw on, and the plugin shows nothing there.

```bash
claude plugin marketplace add daniel-rose/monorepo
claude plugin install usagemeter@daniel-rose
```

Or in Claude Code: `/plugin marketplace add daniel-rose/monorepo`, then `/plugin install usagemeter@daniel-rose`.

Claude Code updates the plugin only when its version changes, which happens with each release of usagemeter. Third-party marketplaces do not update on their own: enable auto-update in `/plugin` → **Marketplaces**, or run `claude plugin update usagemeter@daniel-rose`.

## Display

| Use of a window | Its percentage            |
| --------------- | ------------------------- |
| below 70 %      | the text color            |
| from 70 %       | the theme's warning color |
| from 85 %       | the theme's error color   |

Each percentage has the color of its own window, the bar that of its window. The thresholds are fixed, as in [ctxmeter](../ctxmeter). Labels and countdowns are dimmed.

- **No windows**, before the first response and off a subscription (API key, a gateway without limits): the plugin draws nothing, the status line stays as it is.
- **A window past its reset** shows `0%` without a countdown until the next response reports it anew.
- **Narrow terminal**: first the countdowns go, then every window but the first and the five-hour and weekly ones, then the bar narrows to 5 cells.
- **Status line**: the meter stands left of what is already there. Your `statusLine` command's output follows after `│`; other plugins' rows stay. Beside [ctxmeter](../ctxmeter) a `│` stands between the two meters as well, whichever comes first.

## Security

The plugin runs code in every session it is enabled in, so it does as little as possible:

- It reads the rate-limit windows Claude Code reports (`$.session.usage()` and the session's measurements) and the clock, and draws the status line.
- It keeps the windows (name, use, reset time) for the session and nothing across sessions.
- No file system, no processes, no model calls, no message contents. Its manifest names no host (`"network": { "hosts": [] }`).
- [`mod/capabilities.json`](./mod/capabilities.json) lists the events it hooks and the calls it makes, as `claude plugin validate` reads them from its code. CI fails when the code does more or less ([ci/mod-check](../../ci/mod-check)).
- Updates reach you only with a release, not with every commit on `main`.

## Development

```bash
pnpm mods:check usagemeter          # strict validation, capabilities.json, the mod's tests
pnpm --filter @daniel-rose/usagemeter lint
```

The mod's code lives in [`mod/`](./mod). Releases follow [RELEASING.md](../../RELEASING.md#claude-code-plugins): usagemeter is a private package, so it gets versions, tags and a changelog but no npm package.

## License

MIT
