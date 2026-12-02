# @daniel-rose/semantic-release-config [2.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/semantic-release-config@2.0.0...@daniel-rose/semantic-release-config@2.1.0) (2026-12-02)


### Features

* **semantic-release-config:** add the claude-mod variant, version the ccprofile plugin ([#213](https://github.com/daniel-rose/monorepo/issues/213)) ([e432834](https://github.com/daniel-rose/monorepo/commit/e4328345fcdcbe99248a1d1040e50bd728942b86))

# @daniel-rose/semantic-release-config [2.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/semantic-release-config@1.3.0...@daniel-rose/semantic-release-config@2.0.0) (2026-07-28)


* feat!: migrate envex to rolldown-plugin-dts (ESM-only) + dependency updates ([#142](https://github.com/daniel-rose/monorepo/issues/142)) ([4fa091f](https://github.com/daniel-rose/monorepo/commit/4fa091fada26db006eefdbab9737248c99495290))


### BREAKING CHANGES

* @daniel-rose/envex is now ESM-only. The CommonJS entry points
(the require condition and *.cjs files) were removed because
rolldown-plugin-dts cannot bundle declarations for the cjs format. Consumers
must import the package via ESM.

# @daniel-rose/semantic-release-config [1.3.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/semantic-release-config@1.2.0...@daniel-rose/semantic-release-config@1.3.0) (2026-07-13)


### Features

* **envex:** add opt-in credential scanning for exposed env ([#140](https://github.com/daniel-rose/monorepo/issues/140)) ([be7b0e8](https://github.com/daniel-rose/monorepo/commit/be7b0e8a4a0019f632939c4cd46b921aea8b05d7)), closes [hi#entropy](https://github.com/hi/issues/entropy)

# @daniel-rose/semantic-release-config [1.2.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/semantic-release-config@1.1.0...@daniel-rose/semantic-release-config@1.2.0) (2026-07-10)


### Features

* **envex:** add injectable fetchStrategy prop to EnvexProvider ([#139](https://github.com/daniel-rose/monorepo/issues/139)) ([1cda273](https://github.com/daniel-rose/monorepo/commit/1cda273cb7d1adaa1d2025baeba0672c5a139bf9))

# @daniel-rose/semantic-release-config [1.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/semantic-release-config@1.0.0...@daniel-rose/semantic-release-config@1.1.0) (2026-03-23)


### Features

* make Next.js dependency optional for framework-agnostic usage ([#106](https://github.com/daniel-rose/monorepo/issues/106)) ([ff57b19](https://github.com/daniel-rose/monorepo/commit/ff57b19ca35df03239a998f1c34f271a00839654))

# @daniel-rose/semantic-release-config 1.0.0 (2026-02-16)


### Features

* add config packages and dependency updates ([#85](https://github.com/daniel-rose/monorepo/issues/85)) ([df4c653](https://github.com/daniel-rose/monorepo/commit/df4c65312565f3e6b69d95c724484949960eceee))
