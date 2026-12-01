# @daniel-rose/envex [6.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@5.0.0...@daniel-rose/envex@6.0.0) (2026-12-01)


* feat(envex)!: require secretlint 14, update rolldown-plugin-dts to 0.30 ([#208](https://github.com/daniel-rose/monorepo/issues/208)) ([5e1e6e7](https://github.com/daniel-rose/monorepo/commit/5e1e6e75bdac5bdd7e5b7b37855f1c99aa5861f5))


### BREAKING CHANGES

* the secretlint engine needs @secretlint/core ^14; remove @secretlint/secretlint-rule-preset-recommend, its rules are built in.

# @daniel-rose/envex [5.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@4.0.0...@daniel-rose/envex@5.0.0) (2026-09-22)


* feat!: keep the secretlint peers out of every consumer bundle ([#145](https://github.com/daniel-rose/monorepo/issues/145)) ([131458d](https://github.com/daniel-rose/monorepo/commit/131458d821d10e3ea7ea961c9f54e4a3134657e2))


### BREAKING CHANGES

* `scanForCredentials` and `assertNoCredentialLeak` are no longer
exported from `@daniel-rose/envex`. Import them from `@daniel-rose/envex/server`.

# @daniel-rose/envex [4.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@3.0.0...@daniel-rose/envex@4.0.0) (2026-07-28)


* feat!: migrate envex to rolldown-plugin-dts (ESM-only) + dependency updates ([#142](https://github.com/daniel-rose/monorepo/issues/142)) ([4fa091f](https://github.com/daniel-rose/monorepo/commit/4fa091fada26db006eefdbab9737248c99495290))


### BREAKING CHANGES

* @daniel-rose/envex is now ESM-only. The CommonJS entry points
(the require condition and *.cjs files) were removed because
rolldown-plugin-dts cannot bundle declarations for the cjs format. Consumers
must import the package via ESM.


### Dependencies

* **@daniel-rose/eslint-config:** upgraded to 2.0.0
* **@daniel-rose/prettier-config:** upgraded to 2.0.0
* **@daniel-rose/semantic-release-config:** upgraded to 2.0.0

# @daniel-rose/envex [3.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@2.0.0...@daniel-rose/envex@3.0.0) (2026-07-23)


* feat!: add connection option to env readers for connection()-free reads ([#144](https://github.com/daniel-rose/monorepo/issues/144)) ([9fc661f](https://github.com/daniel-rose/monorepo/commit/9fc661f9634d1d04667921842c29aaebf77aef2c))


### BREAKING CHANGES

* getPublicEnvByName's second argument is now an options object
{ scan?, connection? } instead of a positional scan config. Migrate
getPublicEnvByName(name, scan) to getPublicEnvByName(name, { scan }).

# @daniel-rose/envex [2.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@1.8.0...@daniel-rose/envex@2.0.0) (2026-07-13)


### Features

* **envex:** add Standard Schema validation for environment variables ([#133](https://github.com/daniel-rose/monorepo/issues/133)) ([1f9cdc4](https://github.com/daniel-rose/monorepo/commit/1f9cdc40b4d79d0e64275e511ba9b1b95e48e5bc))


### BREAKING CHANGES

* **envex:** `getPublicEnv` now takes a single options object instead of a
positional `scan` argument. Replace `getPublicEnv(scanConfig)` with
`getPublicEnv({ scan: scanConfig })`.

# @daniel-rose/envex [1.8.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@1.7.0...@daniel-rose/envex@1.8.0) (2026-07-13)


### Features

* **envex:** add opt-in credential scanning for exposed env ([#140](https://github.com/daniel-rose/monorepo/issues/140)) ([be7b0e8](https://github.com/daniel-rose/monorepo/commit/be7b0e8a4a0019f632939c4cd46b921aea8b05d7)), closes [hi#entropy](https://github.com/hi/issues/entropy)


### Dependencies

* **@daniel-rose/eslint-config:** upgraded to 1.3.0
* **@daniel-rose/prettier-config:** upgraded to 1.3.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.3.0

# @daniel-rose/envex [1.7.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@1.6.0...@daniel-rose/envex@1.7.0) (2026-07-10)


### Features

* **envex:** add injectable fetchStrategy prop to EnvexProvider ([#139](https://github.com/daniel-rose/monorepo/issues/139)) ([1cda273](https://github.com/daniel-rose/monorepo/commit/1cda273cb7d1adaa1d2025baeba0672c5a139bf9))


### Dependencies

* **@daniel-rose/eslint-config:** upgraded to 1.2.0
* **@daniel-rose/prettier-config:** upgraded to 1.2.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.2.0

# @daniel-rose/envex [1.6.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/envex@1.5.0...@daniel-rose/envex@1.6.0) (2026-03-24)


### Features

* add request deduplication for EnvexProvider endpoint fetching ([#108](https://github.com/daniel-rose/monorepo/issues/108)) ([2fc1e1f](https://github.com/daniel-rose/monorepo/commit/2fc1e1f5d59324086a97119dcae1844edbaa8dd3))

# @daniel-rose/envex [1.3.0](https://github.com/daniel-rose/envex/compare/@daniel-rose/envex@1.2.0...@daniel-rose/envex@1.3.0) (2025-12-13)

### Features

- add support for Next.js 16 ([#83](https://github.com/daniel-rose/envex/issues/83)) ([e694bcc](https://github.com/daniel-rose/envex/commit/e694bccc0a8518e8273d75bc71b8cc2e425a3fdc))
