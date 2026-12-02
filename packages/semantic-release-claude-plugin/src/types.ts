import type ERROR_CODE from './constants/ERROR_CODE'

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE]

// The plugin's options in the semantic-release configuration.
export type PluginConfig = {
  // The Claude Code plugin's folder, relative to the release's cwd; its
  // manifest is `<pluginDir>/.claude-plugin/plugin.json`. Default: '.'.
  pluginDir?: unknown
  // The marketplace.json that lists the plugin, relative to the release's
  // cwd. Given, its entry for the plugin must exist and carry no version.
  marketplace?: unknown
}

// What the plugin reads of semantic-release's context; the real context
// carries more.
export type Logger = { log: (message: string, ...args: unknown[]) => void }

export type VerifyConditionsContext = { cwd?: string; logger: Logger }

export type PrepareContext = VerifyConditionsContext & {
  nextRelease: { version: string }
}

// The resolved options: absolute paths.
export type ResolvedConfig = {
  manifestPath: string
  marketplacePath: string | undefined
}

// A plugin.json as far as this plugin reads it; every other field is kept
// as it is.
export type PluginManifest = { name: string } & Record<string, unknown>
