# Monorepo

[![License](https://img.shields.io/npm/l/@daniel-rose/envex.svg)](https://github.com/daniel-rose/envex/blob/main/LICENSE)

Monorepo for envex, ccprofile and shared configurations.

## Packages

| Package | Description |
|---------|-------------|
| [@daniel-rose/envex](./packages/envex) | Runtime environment variables for React applications |
| [@daniel-rose/ccprofile](./apps/ccprofile) | Start Claude Code with the right profile per directory or git remote |
| [UserHop](./apps/userhop) | macOS menu bar app that switches to another account with one shortcut (released as a DMG, not on npm) |
| [@daniel-rose/eslint-config](./configs/eslint) | Shared ESLint configuration |
| [@daniel-rose/prettier-config](./configs/prettier) | Shared Prettier configuration |
| [@daniel-rose/semantic-release-config](./configs/semantic-release) | Shared semantic-release configuration |
| [@daniel-rose/semantic-release-claude-plugin](./packages/semantic-release-claude-plugin) | semantic-release plugin that writes the release version into a Claude Code plugin's plugin.json |

## Claude Code plugins

The repository is also a Claude Code plugin marketplace, [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json), named `daniel-rose`:

| Plugin | Description |
|--------|-------------|
| [ccprofile](./apps/ccprofile#choosing-the-account-by-rate-limits) | Records the rate limits of the account a session runs on, for ccprofile's account choice, and adds `/ccprofile-switch`. With ccprofile, install it per profile as its README describes |
| [ctxmeter](./apps/ctxmeter) | Shows how full the context window is as a bar in the status line, with the tokens used and the distance to auto-compaction |
| [usagemeter](./apps/usagemeter) | Shows the account's rate-limit windows in the status line: how much of each is used and when it resets |
| [baton](./apps/baton) | Structured handoffs over the built-in compaction, and project notes from what you type; a note the model suggests counts only once you approve it |

```bash
claude plugin marketplace add daniel-rose/monorepo
claude plugin install ccprofile@daniel-rose
claude plugin install ctxmeter@daniel-rose
claude plugin install usagemeter@daniel-rose
claude plugin install baton@daniel-rose
```

Each plugin lives in the `mod/` folder of its app and is released with it: its version in `mod/.claude-plugin/plugin.json` is the app's version. Claude Code updates an installed plugin only when that version changes. Third-party marketplaces do not update on their own: enable auto-update in `/plugin` → **Marketplaces**, or run `claude plugin update <plugin>@daniel-rose`.

Each plugin commits a `capabilities.json` next to its manifest: the events it hooks, the calls it makes, the environment variables it reads and the hosts it can reach, as `claude plugin validate` reads them from its code. CI fails when the plugin does more or less than that file says ([ci/mod-check](./ci/mod-check)).

## Monorepo Structure

```text
monorepo/
├─ packages/envex/           # main library
├─ packages/semantic-release-claude-plugin/ # semantic-release plugin for Claude Code plugins
├─ apps/ccprofile/           # ccprofile CLI
├─ apps/ctxmeter/            # context meter for the status line (Claude Code plugin, private)
├─ apps/usagemeter/          # rate-limit meter for the status line (Claude Code plugin, private)
├─ apps/baton/               # handoffs and approved project notes (Claude Code plugin, private)
├─ apps/userhop/             # UserHop, macOS menu bar app for fast user switching (Tauri, private)
├─ configs/eslint/           # ESLint config
├─ configs/prettier/         # Prettier config
├─ configs/semantic-release/ # semantic-release config
├─ ci/mod-check/             # CI check of the Claude Code plugins (private)
└─ examples/nextjs/          # example Next.js integration
```

## Development

```bash
# install dependencies
pnpm install

# build all packages
pnpm build

# lint all packages
pnpm lint

# run the unit tests
pnpm test

# run the e2e tests
pnpm test:e2e

# check the Claude Code plugins: strict validation, capabilities.json, mod tests
pnpm mods:check
```

The shell and smoke tests (`pnpm test:shell`, `pnpm test:smoke`) take the shells to test from `TEST_SHELLS`, e.g. `TEST_SHELLS=zsh,bash pnpm test:shell`.

CI runs all checks in one workflow, [`ci.yml`](./.github/workflows/ci.yml): build, lint and tests on Linux, one job per Claude Code plugin, and the shell and smoke tests on Linux, macOS and Windows. The release workflow runs it without the cross-platform job before it publishes: the pull request has already run that job.

## Releasing

Packages are released automatically from `main`. How that works and how to publish a new package: [RELEASING.md](./RELEASING.md).

## License

MIT &copy; Daniel Rose

## Links

- [GitHub](https://github.com/daniel-rose/monorepo)
