# UserHop

A macOS menu bar app that switches to another account on the Mac with one shortcut: the fast user switching of Control Center, without the clicks.

- **Targets**: the accounts you switch to, each with its own shortcut, such as ⌃⌥⌘F for Felix. Add as many as you like.
- **Menu bar**: one target shows as "Switch to Felix Muster", several as a "Switch To" submenu, each with its shortcut.
- **Languages**: English and German. UserHop follows the system language until you choose one in its settings.
- **Launch at login**: on from the first launch, off with one checkbox.

UserHop never sees a password. It brings up the target account's login, and macOS asks for that account's password, or for Touch ID once you turn on **Use Touch ID for fast user switching** in System Settings → Touch ID & Password. The settings window has a button that opens that page.

## Install

Needs macOS 13 or later, on Apple silicon or Intel.

1. Download `UserHop_<version>_universal.dmg` from the newest [UserHop release](https://github.com/daniel-rose/monorepo/releases?q=userhop&expanded=true) and drag UserHop into Applications.
2. UserHop is not notarized by Apple, so macOS blocks the first launch. Open it once, then allow it in System Settings → Privacy & Security → **Open Anyway**. Or remove the quarantine flag in Terminal:

   ```bash
   xattr -dr com.apple.quarantine /Applications/UserHop.app
   ```

3. Open UserHop in **every account** that should switch: each account has its own targets, shortcuts and language, and to switch back, UserHop has to run in the other account too.

On the first launch the settings window opens. Add a target with **+**: UserHop suggests a free shortcut, ⌃⌥⌘ and the initial of the account's first name, else ⌃⌥⌘1 to ⌃⌥⌘9. Click a shortcut to type a new one, **⌫** removes it. Drag targets into the order of the menu.

## Updates

UserHop looks for a new version at launch and once a day. When there is one, the menu shows **Install Update to …**; it installs only when you pick that, then restarts.

## How it switches

macOS has no public API to switch to an account, and the `CGSession` tool is gone. UserHop calls `SACSwitchToUser` from the private `login.framework`, which the user menu of Control Center uses as well ([ADR 0001](./docs/adr/0001-switch-through-private-login-framework.md)). A macOS update can remove it: UserHop then shows a notification instead of switching.

Shortcuts are global hot keys, which need no Accessibility permission. UserHop avoids the shortcuts macOS itself uses (System Settings → Keyboard → Keyboard Shortcuts) when it suggests one. Whether another app uses a shortcut macOS does not always tell; such a shortcut may then do nothing in UserHop.

## Development

Needs Node.js 24, pnpm and Rust (`rustup`). From `apps/userhop`:

| Command                       | What it does                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm dev`                    | Runs UserHop with the settings window served by Vite                               |
| `pnpm build:app`              | Builds `UserHop.app` and the DMG into `src-tauri/target/release/bundle`            |
| `pnpm test:unit`              | Tests of the settings window (Vitest in Chromium)                                  |
| `cargo test` (in `src-tauri`) | Tests of the Rust side; also writes the TypeScript types to `src/bindings` (ts-rs) |
| `pnpm icons`                  | Renders `src-tauri/icons` from `icons/app-icon.svg` and `icons/tray-template.svg`  |

`pnpm dev` runs UserHop outside an app bundle: launch at login cannot be changed there, and it does not look for updates.

The texts live in `locales/de.json` and `locales/en.json`, shared by the Rust side (rust-i18n, menu and notifications) and the settings window (i18next). The words of the domain are in [GLOSSARY.md](./GLOSSARY.md).

## Releasing

UserHop is released with the other packages (see [RELEASING.md](../../RELEASING.md)): its tag is `@daniel-rose/userhop@<version>`. The `userhop` job of the release workflow then builds the universal app, attaches the DMG and the updater archive to the release, and uploads `latest.json` to the prerelease `userhop-updater`, which the updater reads.

The updater archive is signed with a Tauri key whose public half is in `src-tauri/tauri.conf.json`. The private key has to be in the repository secret `TAURI_SIGNING_PRIVATE_KEY`.

## License

MIT
