## @daniel-rose/eslint-config [5.3.1](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@5.3.0...@daniel-rose/eslint-config@5.3.1) (2026-12-01)


### Dependencies

* **eslint-config-prettier:** ^10.1.8 → ^10.1.9
* **typescript-eslint:** ^8.72.0 → ^8.74.0

# @daniel-rose/eslint-config [5.3.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@5.2.0...@daniel-rose/eslint-config@5.3.0) (2026-10-24)


### Features

* **eslint-config:** ship type declarations ([#186](https://github.com/daniel-rose/monorepo/issues/186)) ([95c2ba3](https://github.com/daniel-rose/monorepo/commit/95c2ba301d7ca207cd8a661a6e61a4dc915b6295))

# @daniel-rose/eslint-config [5.2.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@5.1.0...@daniel-rose/eslint-config@5.2.0) (2026-10-24)


### Features

* **eslint-config:** add vitest and tailwind presets, check hooks in .ts files ([#184](https://github.com/daniel-rose/monorepo/issues/184)) ([589913b](https://github.com/daniel-rose/monorepo/commit/589913b5c6f08100071fe7aa278fa72f87b65bb0))

# @daniel-rose/eslint-config [5.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@5.0.0...@daniel-rose/eslint-config@5.1.0) (2026-10-23)


### Dependencies

* **typescript-eslint:** ^8.71.2 → ^8.72.0

# @daniel-rose/eslint-config [5.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@4.0.1...@daniel-rose/eslint-config@5.0.0) (2026-10-21)


* feat(eslint-config)!: require arrow functions, add opt-in default exports ([#176](https://github.com/daniel-rose/monorepo/issues/176)) ([02c3da9](https://github.com/daniel-rose/monorepo/commit/02c3da97e7f725d2c92121b8c3305e7613ddb3b7))


### BREAKING CHANGES

* baseConfig and reactConfig now require arrow functions.
Rewrite function declarations and expressions as arrow functions, object
method shorthand as arrow function properties, and type overloaded
functions with a callable interface. See the README for details.

## @daniel-rose/eslint-config [4.0.1](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@4.0.0...@daniel-rose/eslint-config@4.0.1) (2026-10-15)


### Dependencies

* **eslint-plugin-prettier:** ^5.5.6 → ^5.5.7
* **typescript-eslint:** ^8.71.0 → ^8.71.2

# @daniel-rose/eslint-config [4.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@3.0.0...@daniel-rose/eslint-config@4.0.0) (2026-10-07)


* feat(eslint-config)!: add accessibility rules via eslint-plugin-jsx-a11y-x ([#155](https://github.com/daniel-rose/monorepo/issues/155)) ([6802c6b](https://github.com/daniel-rose/monorepo/commit/6802c6b4b9d9cd7a6d09cb8bd88f1e2b79ed04f7))


### BREAKING CHANGES

* the React preset now requires the optional peer
eslint-plugin-jsx-a11y-x (^0.2.0) and enables its recommended rules for
.tsx files.

# @daniel-rose/eslint-config [3.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@2.0.0...@daniel-rose/eslint-config@3.0.0) (2026-10-06)


* feat(eslint-config)!: require eslint 10 ([#149](https://github.com/daniel-rose/monorepo/issues/149)) ([e6da3b3](https://github.com/daniel-rose/monorepo/commit/e6da3b351bc4211bd2967cee9615cdd7cef5a8e0))


### BREAKING CHANGES

* @daniel-rose/eslint-config requires eslint ^10 and
eslint-plugin-react-hooks ^7.1.0 when the React preset is used. Projects
on ESLint 9 stay on @daniel-rose/eslint-config@2.

# @daniel-rose/eslint-config [2.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@1.3.0...@daniel-rose/eslint-config@2.0.0) (2026-07-28)


* feat!: migrate envex to rolldown-plugin-dts (ESM-only) + dependency updates ([#142](https://github.com/daniel-rose/monorepo/issues/142)) ([4fa091f](https://github.com/daniel-rose/monorepo/commit/4fa091fada26db006eefdbab9737248c99495290))


### BREAKING CHANGES

* @daniel-rose/envex is now ESM-only. The CommonJS entry points
(the require condition and *.cjs files) were removed because
rolldown-plugin-dts cannot bundle declarations for the cjs format. Consumers
must import the package via ESM.


### Dependencies

* **@daniel-rose/prettier-config:** upgraded to 2.0.0
* **@daniel-rose/semantic-release-config:** upgraded to 2.0.0

# @daniel-rose/eslint-config [1.3.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@1.2.0...@daniel-rose/eslint-config@1.3.0) (2026-07-13)


### Features

* **envex:** add opt-in credential scanning for exposed env ([#140](https://github.com/daniel-rose/monorepo/issues/140)) ([be7b0e8](https://github.com/daniel-rose/monorepo/commit/be7b0e8a4a0019f632939c4cd46b921aea8b05d7)), closes [hi#entropy](https://github.com/hi/issues/entropy)


### Dependencies

* **@daniel-rose/prettier-config:** upgraded to 1.3.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.3.0

# @daniel-rose/eslint-config [1.2.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@1.1.0...@daniel-rose/eslint-config@1.2.0) (2026-07-10)


### Features

* **envex:** add injectable fetchStrategy prop to EnvexProvider ([#139](https://github.com/daniel-rose/monorepo/issues/139)) ([1cda273](https://github.com/daniel-rose/monorepo/commit/1cda273cb7d1adaa1d2025baeba0672c5a139bf9))


### Dependencies

* **@daniel-rose/prettier-config:** upgraded to 1.2.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.2.0

# @daniel-rose/eslint-config [1.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/eslint-config@1.0.0...@daniel-rose/eslint-config@1.1.0) (2026-03-23)


### Features

* make Next.js dependency optional for framework-agnostic usage ([#106](https://github.com/daniel-rose/monorepo/issues/106)) ([ff57b19](https://github.com/daniel-rose/monorepo/commit/ff57b19ca35df03239a998f1c34f271a00839654))


### Dependencies

* **@daniel-rose/prettier-config:** upgraded to 1.1.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.1.0

# @daniel-rose/eslint-config 1.0.0 (2026-02-16)


### Features

* add config packages and dependency updates ([#85](https://github.com/daniel-rose/monorepo/issues/85)) ([df4c653](https://github.com/daniel-rose/monorepo/commit/df4c65312565f3e6b69d95c724484949960eceee))





### Dependencies

* **@daniel-rose/prettier-config:** upgraded to 1.0.0
* **@daniel-rose/semantic-release-config:** upgraded to 1.0.0
