# UserHop

A menu bar app that switches the Mac from the current session to another macOS account with one shortcut.

## Language

**Account**:
A macOS user account on this Mac, identified by its numeric user ID.
_Avoid_: User (ambiguous with the person using the app), profile

**Session**:
An account that is logged in; several sessions run side by side under fast user switching.
_Avoid_: Login, desktop

**Target**:
An account the current account can switch to, together with the shortcut that triggers the switch. Each account keeps its own list of targets.
_Avoid_: Destination, favourite, switch user

**Switch**:
Handing the screen from the current session to a target's session; macOS then asks for the target's password or Touch ID.
_Avoid_: Login, logout, change user
