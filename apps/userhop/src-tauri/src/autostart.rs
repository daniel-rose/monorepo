//! Launch at login as a login item of the running app (SMAppService, macOS 13+).

use auto_launch::{AutoLaunch, AutoLaunchBuilder, MacOSLaunchMode};

fn launcher() -> auto_launch::Result<AutoLaunch> {
    // SMAppService registers the running app bundle: no name or path needed.
    AutoLaunchBuilder::new()
        .set_macos_launch_mode(MacOSLaunchMode::SMAppService)
        .build()
}

/// Whether macOS starts UserHop at login. False when it cannot tell, e.g. in
/// `tauri dev`, where UserHop runs outside an app bundle.
pub fn is_enabled() -> bool {
    launcher()
        .and_then(|launcher| launcher.is_enabled())
        .unwrap_or(false)
}

pub fn set(enabled: bool) -> auto_launch::Result<()> {
    let launcher = launcher()?;
    if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    }
}
