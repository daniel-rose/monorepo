# mod-check

Checks each Claude Code mod of the repository's marketplace, [`.claude-plugin/marketplace.json`](../../.claude-plugin/marketplace.json). Private, never released; CI runs it in the `mods` job of [`ci.yml`](../../.github/workflows/ci.yml), once per mod.

```bash
pnpm mods:check                  # every local mod of the marketplace
pnpm mods:check ccprofile        # one mod
pnpm mods:check --update ccprofile
```

Per mod:

1. `claude plugin validate --json --strict <mod>`: fails on errors and on warnings.
2. What the validator reads from the mod's source, compared with the mod's committed `capabilities.json`. Any difference fails, in both directions. `--update` writes the file instead; review the diff before committing it.
3. `claude plugin test <mod>`: the mod's `*.test.ts` files.

The `claude` CLI is the devDependency `@anthropic-ai/claude-code`, pinned to an exact version in the catalog: another version may read more from a mod. It runs with an empty, temporary `CLAUDE_CONFIG_DIR`, so the user's plugins and settings do not change the result. It needs no login.

## capabilities.json

Lives in the mod's folder and ships with it, so whoever installs the mod can read what it may do:

| Field          | What the validator found in the mod's hooks modules             |
| -------------- | --------------------------------------------------------------- |
| `hooks`        | the events it hooks                                             |
| `calls`        | the calls on `$`, e.g. `fs.write`, `process.run`                |
| `envReads`     | the environment variables it reads                              |
| `hosts.named`  | the hosts it names                                              |
| `hosts.unread` | code that may reach hosts it does not name, and why (`process`) |

A pull request that adds a hook, a call, an env read or a host has to change this file, so the change shows in the review. The file tracks only what the validator reports: a mod that passes other arguments to a call it already makes, e.g. another command to `process.run`, changes nothing here. Such changes need the code review.
