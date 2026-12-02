# @daniel-rose/ccprofile [3.2.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@3.1.0...@daniel-rose/ccprofile@3.2.0) (2026-12-02)


### Features

* **semantic-release-config:** add the claude-mod variant, version the ccprofile plugin ([#213](https://github.com/daniel-rose/monorepo/issues/213)) ([e432834](https://github.com/daniel-rose/monorepo/commit/e4328345fcdcbe99248a1d1040e50bd728942b86))


### Dependencies

* **@daniel-rose/semantic-release-config:** upgraded to 2.1.0

# @daniel-rose/ccprofile [3.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@3.0.0...@daniel-rose/ccprofile@3.1.0) (2026-11-10)


### Features

* **ccprofile:** add profiles with a wizard, disable codex per profile ([#204](https://github.com/daniel-rose/monorepo/issues/204)) ([0834754](https://github.com/daniel-rose/monorepo/commit/08347547fb51fd33269d008cf6ca6aa8e93f0a94))

# @daniel-rose/ccprofile [3.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.4.0...@daniel-rose/ccprofile@3.0.0) (2026-10-26)


* feat(ccprofile)!: interactive prompts with inquirer ([#192](https://github.com/daniel-rose/monorepo/issues/192)) ([d1155f7](https://github.com/daniel-rose/monorepo/commit/d1155f7a743f2e44b51ea9a6daa65d2e7f5fe3c4))


### BREAKING CHANGES

* setup and link no longer read the answer from piped stdin;
without a terminal pass --yes. In the profile prompt an empty answer no
longer aborts (Enter picks the highlighted profile); Ctrl-C or Ctrl-D does.

# @daniel-rose/ccprofile [2.4.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.3.0...@daniel-rose/ccprofile@2.4.0) (2026-10-26)


### Features

* **ccprofile:** use the only profile without asking ([#191](https://github.com/daniel-rose/monorepo/issues/191)) ([3f01cb6](https://github.com/daniel-rose/monorepo/commit/3f01cb6164d52644059915ed02a0a93fbc7c4d01))

# @daniel-rose/ccprofile [2.3.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.2.0...@daniel-rose/ccprofile@2.3.0) (2026-10-26)


### Features

* **ccprofile:** switch a running session to another account ([#190](https://github.com/daniel-rose/monorepo/issues/190)) ([7459899](https://github.com/daniel-rose/monorepo/commit/7459899b1153a59d40124b82c0e848db35f6916f))

# @daniel-rose/ccprofile [2.2.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.1.0...@daniel-rose/ccprofile@2.2.0) (2026-10-25)


### Features

* **ccprofile:** pick the account by its rate limits ([#189](https://github.com/daniel-rose/monorepo/issues/189)) ([7ae1c02](https://github.com/daniel-rose/monorepo/commit/7ae1c028c7db601afc2f4106a0d2286875c7a63a))

# @daniel-rose/ccprofile [2.1.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.0.1...@daniel-rose/ccprofile@2.1.0) (2026-10-24)


### Features

* **ccprofile:** codex per profile and account ([#188](https://github.com/daniel-rose/monorepo/issues/188)) ([1918497](https://github.com/daniel-rose/monorepo/commit/1918497eea87f5ed6e42c0cf3271b59cc4775993))

## @daniel-rose/ccprofile [2.0.1](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@2.0.0...@daniel-rose/ccprofile@2.0.1) (2026-10-24)


### Bug Fixes

* **ccprofile:** write the $schema of the installed major ([#187](https://github.com/daniel-rose/monorepo/issues/187)) ([914661a](https://github.com/daniel-rose/monorepo/commit/914661ac0a861a8c5b6b1d08b76e7fd2b3d70af5))

# @daniel-rose/ccprofile [2.0.0](https://github.com/daniel-rose/monorepo/compare/@daniel-rose/ccprofile@1.0.0...@daniel-rose/ccprofile@2.0.0) (2026-10-24)


* feat(ccprofile)!: several accounts per profile with shared config ([#185](https://github.com/daniel-rose/monorepo/issues/185)) ([012f9ba](https://github.com/daniel-rose/monorepo/commit/012f9ba4214955ae3cf1f8fe415285b7f4d5a5d9))


### BREAKING CHANGES

* the shell hook moves to v2. After upgrading, `claude`
stops with `ccprofile: hook outdated – run "ccprofile setup"` until
`ccprofile setup` reinstalls the hook. Passthrough arguments such as
`claude --version` and an explicit CLAUDE_CONFIG_DIR keep working.
Existing configs stay valid (schema major 1).

# @daniel-rose/ccprofile 1.0.0 (2026-10-23)


### Features

* **ccprofile:** add ccprofile cli ([#179](https://github.com/daniel-rose/monorepo/issues/179)) ([43a3200](https://github.com/daniel-rose/monorepo/commit/43a32003dc765b330961cfb46b278e60431bf31b))
