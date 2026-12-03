# @daniel-rose/semantic-release-claude-plugin

[semantic-release](https://github.com/semantic-release/semantic-release) plugin that writes the release version into a [Claude Code plugin](https://code.claude.com/docs/en/plugins)'s `.claude-plugin/plugin.json`.

Claude Code updates a plugin only when its version changes. With `version` in `plugin.json`, users get an update for each release and not for every commit. This plugin keeps that version in step with your releases, so nobody has to bump it by hand.

| Step               | Description                                                                                                                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verifyConditions` | The plugin's `plugin.json` exists and has a `name`. With `marketplace`, the marketplace lists the plugin, and its entry has **no** `version`.                                                                                                                           |
| `prepare`          | Writes `nextRelease.version` into `plugin.json`, right after `name`. The other fields keep their values and order, but the whole file is rewritten as JSON with two-space indentation: an object on one line, like `"author": { "name": "…" }`, is spread over several. |

## Install

```bash
npm install --save-dev @daniel-rose/semantic-release-claude-plugin
```

## Usage

Add the plugin before [`@semantic-release/git`](https://github.com/semantic-release/git), and add `plugin.json` to its `assets`, so the release commit contains the new version:

```json
{
  "plugins": [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    [
      "@daniel-rose/semantic-release-claude-plugin",
      {
        "pluginDir": "mod",
        "marketplace": "../../.claude-plugin/marketplace.json"
      }
    ],
    [
      "@semantic-release/git",
      { "assets": ["package.json", "mod/.claude-plugin/plugin.json"] }
    ],
    "@semantic-release/github"
  ]
}
```

## Options

| Option        | Default | Description                                                                                                                                                                 |
| ------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pluginDir`   | `.`     | The Claude Code plugin's folder, relative to the release's cwd (the package folder under multi-semantic-release). Its manifest is `<pluginDir>/.claude-plugin/plugin.json`. |
| `marketplace` | –       | A `marketplace.json` that lists the plugin, relative to the release's cwd. If set, the release fails when the marketplace lists the plugin with a `version`.                |

## Why not the marketplace entry?

Claude Code reads the version from `plugin.json` first and from the marketplace entry second. If both are set, `plugin.json` wins without a warning. If both are written on every release, they can drift apart. So the version lives only in `plugin.json`. The `marketplace` check catches a leftover `version` in the entry before it confuses anyone.

## Errors

Each error carries a `code` and `details` that semantic-release prints:

| Code                           | Cause                                                  |
| ------------------------------ | ------------------------------------------------------ |
| `EINVALIDCLAUDEPLUGINCONFIG`   | `pluginDir` or `marketplace` is not a non-empty string |
| `ENOCLAUDEPLUGINMANIFEST`      | `plugin.json` does not exist                           |
| `EINVALIDCLAUDEPLUGINMANIFEST` | `plugin.json` is not JSON, or has no `name`            |
| `ENOCLAUDEMARKETPLACE`         | the marketplace file does not exist                    |
| `EINVALIDCLAUDEMARKETPLACE`    | the marketplace is not JSON, or has no `plugins` array |
| `ENOCLAUDEMARKETPLACEENTRY`    | the marketplace does not list the plugin               |
| `ECLAUDEMARKETPLACEVERSION`    | the marketplace entry of the plugin sets a `version`   |

## Security

The plugin runs in release pipelines that hold write tokens, so it does as little as possible:

- no runtime dependencies, only `node:fs` and `node:path`
- no shell, no network, no `eval`
- it reads `plugin.json` and the marketplace, and writes only `plugin.json`
- it is published with npm provenance

It does not confine `pluginDir` or `marketplace` to the repository. They come from your own release configuration, which the plugin trusts.

## License

MIT &copy; Daniel Rose
