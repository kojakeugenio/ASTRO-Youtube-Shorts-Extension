<p align="center">
  <img src="icons/icon128.png" alt="ASTRO" width="96" height="96" />
</p>

# ASTRO for YouTube Shorts

**Auto-Scroll & Playback Controller for YouTube Shorts**

A lightweight Chrome extension that adds a floating control center to YouTube Shorts — giving you full command over playback speed, navigation, auto-scroll, layout, and more. No tracking. No external requests. Just control.

<p align="center">
  <a href="https://chromewebstore.google.com/detail/astro-for-youtube-shorts/dknkanpmboppegihgkacooepelbiedob?authuser=0&hl=en">
    <img src="https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Install from Chrome Web Store" />
  </a>
</p>

---

## Overview

YouTube Shorts doesn't offer much in the way of playback controls. ASTRO fills that gap with a compact, draggable controller that sits on top of the Shorts player and stays out of your way until you need it.

It works entirely on-device — no data leaves your browser, ever.

---

## Features

### Floating Controller
A minimal, glassmorphic overlay that attaches to the Shorts player. Drag it wherever you want — your position is saved between sessions. The controller appears automatically on Shorts pages and hides itself when you navigate elsewhere.

### Playback Controls
- Play / Pause with a single click
- Skip forward or rewind by a configurable number of seconds
- 10 speed options from `0.25x` to `3x`, with three customizable quick-access presets
- Speed selection persists across videos automatically

### Auto-Next
Automatically advances to the next Short when the current one finishes. Includes a visible countdown, configurable delay (1–15 seconds), and intelligent loop detection — since YouTube Shorts loop silently instead of firing an `ended` event, ASTRO tracks playback position to detect the loop boundary.

### Immersive Mode
Replaces the default background with a blurred, mirrored reflection of the current video. Blur intensity is adjustable. Combined with hidden sidebar and navbar, it creates a cinematic, full-focus viewing experience.

### Layout Controls
- **Hide Sidebar** — removes the left navigation panel
- **Hide Navbar** — removes the top navigation bar
- **Video Scale** — adjust video size from `0.5x` to `1.5x` when the sidebar is hidden

All layout preferences persist across sessions.

### Profiles
Three one-click presets for common configurations:

| Profile | Controller | Sidebar | Navbar | Immersive |
|---|---|---|---|---|
| **Normal** | On | Visible | Visible | Off |
| **Focus** | On | Hidden | Hidden | Off |
| **Immersive** | On | Hidden | Hidden | On |

### Accessibility Mode
Enables larger controls, higher contrast, stronger focus rings, and reduced motion for users who need it.

### Scope Control
- Run the controller on **Shorts only** or on **all YouTube videos**
- Exclude specific channels by handle or channel ID

### Session Analytics
A local-only dashboard in the popup tracks:
- Shorts watched today
- Total Shorts watched
- Average playback speed
- Session duration

All data is stored on-device using `chrome.storage.local` and can be reset at any time.

### Resilience Mode
YouTube frequently changes its internal DOM structure. Resilience mode enables fallback selectors to keep ASTRO working when YouTube's layout updates break primary selectors.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Alt + Shift + P` | Toggle play / pause |
| `Alt + Shift + J` | Previous Short |
| `Alt + Shift + K` | Next Short |
| `Alt + Shift + H` | Decrease speed |
| `Alt + Shift + L` | Increase speed |

---

## Technical Details

| | |
|---|---|
| **Manifest** | Chrome Extension Manifest V3 |
| **Minimum Chrome** | 103 |
| **Storage** | `chrome.storage.local` — settings, analytics, controller position |
| **SPA Handling** | Interval-based URL monitoring for YouTube's single-page navigation |
| **Dependencies** | None — pure vanilla JavaScript, no libraries or frameworks |
| **Code** | Fully readable, no obfuscation or minification |

### Permissions

| Permission | Why |
|---|---|
| `storage` | Persist user settings, analytics counters, and UI state locally |
| `tabs` | Broadcast setting changes to all open YouTube tabs in real time |
| `host_permissions` (`youtube.com`) | Inject the controller script and styles onto YouTube pages |

---

## Project Structure

```
├── manifest.json              # Extension manifest (MV3)
├── background.js              # Service worker — settings, analytics, messaging
├── content/
│   ├── shorts-controller.js   # Content script — controller UI and playback logic
│   └── shorts-controller.css  # Controller styles and animations
├── popup/
│   ├── popup.html             # Settings panel markup
│   ├── popup.css              # Settings panel styles
│   └── popup.js               # Settings panel logic
├── icons/                     # Extension icons (16, 32, 48, 128)
├── assets/                    # Store listing assets
└── _locales/en/messages.json  # i18n strings
```

---

## Privacy

ASTRO does not collect, transmit, or share any personal data. There are no analytics SDKs, no tracking pixels, no network requests to external servers. Everything stays on your device.

Full privacy policy: [PRIVACY_POLICY.md](PRIVACY_POLICY.md)

---

## Install

**From the Chrome Web Store (recommended):**

[Install ASTRO for YouTube Shorts](https://chromewebstore.google.com/detail/astro-for-youtube-shorts/dknkanpmboppegihgkacooepelbiedob?authuser=0&hl=en)

**From source:**

1. Clone this repository
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode**
4. Click **Load unpacked** and select the project directory
5. Navigate to [youtube.com/shorts](https://www.youtube.com/shorts) — the controller will appear automatically

---

## License

This project is licensed under the [MIT License](LICENSE).

---

<p align="center">
  <sub>Not affiliated with YouTube or Google.</sub><br/>
  <sub>Built by <a href="https://www.facebook.com/snowden.presso/">Kojak Eugenio</a></sub>
</p>
