# @daniel-rose/semantic-release-config

> Shared semantic-release configuration

[![npm version](https://img.shields.io/npm/v/@daniel-rose/semantic-release-config.svg)](https://www.npmjs.com/package/@daniel-rose/semantic-release-config)
[![License](https://img.shields.io/npm/l/@daniel-rose/semantic-release-config.svg)](https://github.com/daniel-rose/envex/blob/main/LICENSE)

Standard semantic-release pipeline: commit-analyzer, release-notes, changelog, npm, git, and GitHub.

## Installation

```bash
# npm
npm install @daniel-rose/semantic-release-config

# yarn
yarn add @daniel-rose/semantic-release-config

# pnpm
pnpm add @daniel-rose/semantic-release-config
```

Peer dependency: `semantic-release ^25`

## Usage

In your `.releaserc.json`:

```json
{
  "extends": "@daniel-rose/semantic-release-config"
}
```

### Included Plugins

1. `@semantic-release/commit-analyzer`
2. `@semantic-release/release-notes-generator`
3. `@semantic-release/changelog`
4. `@anolilab/semantic-release-pnpm`
5. `@semantic-release/git` — commits `package.json` and `CHANGELOG.md`
6. `@semantic-release/github`

## Variant `claude-mod`

For a package that also ships a Claude Code plugin in `mod/`, listed in a marketplace at the repository root:

```json
{
  "extends": "@daniel-rose/semantic-release-config/claude-mod"
}
```

It adds [`@daniel-rose/semantic-release-claude-plugin`](../../packages/semantic-release-claude-plugin) before `@semantic-release/git`: each release writes its version into `mod/.claude-plugin/plugin.json`, and the release commit contains it. The release fails if `../../.claude-plugin/marketplace.json` does not list the plugin or sets a `version` for it.

The variant does not depend on the plugin. Install it next to `semantic-release`:

```bash
pnpm add -D @daniel-rose/semantic-release-claude-plugin
```

In this monorepo a dependency of the config on the plugin would form a cycle: the plugin's own release uses this config.

## License

MIT &copy; Daniel Rose

Links

- GitHub: https://github.com/daniel-rose/envex
- npm: https://www.npmjs.com/package/@daniel-rose/semantic-release-config
