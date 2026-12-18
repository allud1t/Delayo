# Privacy Policy – Delayo

Delayo is a free and open-source Chrome extension designed to help users postpone open tabs for a more suitable time.

## 🔐 Data Collection

Delayo does **not** collect, store, share, or transmit any user data, browsing activity, or personal information.

- No telemetry
- No analytics
- No tracking
- No third-party integrations

All functionality is executed **locally** within your browser.

## 🧩 Permissions

Delayo requests minimal Chrome permissions and uses them strictly locally inside your browser:

### Required permissions
- `tabs` — Read active/selected/window tabs when you choose to snooze them, close snoozed tabs, and reopen scheduled tabs (muted by default if enabled, and grouped using `tabs.group` when multiple tabs restore together).
- `storage` — Persist your scheduled queue, preferences, theme/language choice, and local history settings. Awakened tab history and favorites are stored locally in browser `IndexedDB`.
- `alarms` — Schedule native Chrome wake-up alarms and daily local history retention cleanup.
- `notifications` — Display an optional local reminder notification when a delayed tab reopens.
- `contextMenus` — Provide a right-click context menu entry to quickly open Delayo.

### Optional permissions (requested only on opt-in)
- `tabGroups` — Requested **only** when you type a custom Chrome group name and reopen multiple selected history tabs together, so Delayo can label and color the Chrome tab group. Even without this permission, Delayo still groups restored tabs together using Chrome's `tabs` permission.
- `scripting` and host access (`http://*/*`, `https://*/*`) — Requested **only** if you explicitly enable *"Pause audio and video when tabs awaken"* in Settings/History, so Delayo can pause HTML `<audio>` / `<video>` elements after an awakened page finishes loading. Even without site access, awakened tabs still open muted when *"Mute tabs when they wake up"* is enabled.

These permissions are never used for analytics collection, browsing history tracking outside your own snoozed/awakened Delayo records, or remote transmission.

## 🔓 Open Source

The source code is available and open for review, improvement, or contributions at:
[https://github.com/allud1t/delayo](https://github.com/allud1t/delayo)

Feel free to inspect the code to verify how the extension works internally.

## 💬 Contact

For suggestions, issues, or concerns, open an issue on the GitHub repository.

---
**Delayo is and will always be free, transparent, and privacy-friendly.**
