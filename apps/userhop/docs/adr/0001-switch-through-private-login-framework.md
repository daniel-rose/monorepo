# Switch through the private login.framework

macOS no longer ships `CGSession -switchToUserID`, and no public API switches to a given account. UserHop calls `SACSwitchToUser` from the private `/System/Library/PrivateFrameworks/login.framework`, which is present on macOS 27, rather than scripting the Control Center menu (needs Accessibility access, breaks with every layout change) or only opening the login window (the person would still have to pick the account).

## Consequences

- UserHop can never be distributed through the Mac App Store; notarization does not check for private API use.
- A macOS update can remove or change the symbol without notice. UserHop looks it up at runtime and reports a failed switch instead of crashing.
