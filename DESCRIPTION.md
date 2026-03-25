# ASTRO Shorts Controller

> A Chrome extension to control YouTube Shorts with playback, navigation, and layout tools.

---

## 📖 Description

**ASTRO Shorts Controller** adds optional auto-next and on-page playback controls for YouTube Shorts. The controller supports play/pause, skip, rewind, speed adjustments, and quick navigation.

Not affiliated with YouTube or Google.

---

## ✨ Features

### 🎮 Floating Controller
- **Beautiful, minimal UI** — A compact vertical controller with a modern glassmorphic design that overlays on YouTube Shorts.
- **Drag & drop positioning** — Freely drag the controller anywhere on screen using the grip handle. Your position is **saved across sessions**.
- **Smart visibility** — The controller automatically appears on Shorts pages and hides when you navigate away.
- **Smooth animations** — Entrance animations, ripple effects on every button press, and polished micro-interactions.

### ▶️ Playback Controls
- **Play / Pause** — Instantly toggle playback with a single click. The icon dynamically updates to reflect the current state.
- **Skip Forward** — Jump forward by a configurable number of seconds (default: 5s).
- **Rewind / Skip Backward** — Jump backward by a configurable number of seconds (default: 5s).

### ⏩ Playback Speed Control
- **6 speed options** — Choose from `0.5×`, `0.75×`, `1×`, `1.25×`, `1.5×`, and `2×` playback speeds.
- **Expandable speed panel** — Click the speed button to reveal a sleek pop-out panel with all speed options.
- **Persistent speed** — Your selected speed is remembered and automatically applied to every new Short you watch.
- **Visual indicator** — The speed button highlights when a non-default speed is active.

### ⏭️ Navigation
- **Next Short** — Skip to the next Short with one click (simulates keyboard navigation for maximum reliability).
- **Previous Short** — Go back to the previous Short.

### 🔄 Auto-Next
- **Automatic advancement** — When enabled, ASTRO automatically scrolls to the next Short after the current one finishes.
- **Smart countdown** — A visible countdown badge appears on the Next button, starting before the video ends so the transition is seamless.
- **Configurable delay** — Set how many seconds to wait before auto-advancing (default: 3s).
- **Loop detection** — Since YouTube Shorts loop automatically (the `ended` event never fires), ASTRO uses intelligent time-tracking to detect when a video loops and triggers auto-next accordingly.
- **Bounce animation** — The Next button pulses with a bounce animation when auto-next is triggered, giving you clear visual feedback.

### 🖥️ Layout Controls
- **Hide Sidebar** — Remove the YouTube sidebar for an immersive, distraction-free Shorts experience.
- **Hide Navbar** — Remove the top navigation bar to maximize screen real estate for Shorts content.
- **Persistent layout** — Your sidebar and navbar preferences are saved and restored on every visit.

### ⚙️ Popup Settings Panel
- **Clean, modern design** — A polished settings popup with toggle switches, descriptive labels, and organized sections.
- **Real-time sync** — All settings changes are instantly broadcast to every open YouTube tab — no page refresh needed.
- **Persistent analytics** — Aggregate analytics counters are saved locally and restored across browser sessions.
- **Settings include:**
  - Shorts Controller on/off
  - Auto-Next on/off
  - Hide Sidebar on/off
  - Hide Navbar on/off

---

## 🛠️ Technical Highlights

| Feature | Detail |
|---|---|
| **Manifest** | Chrome Extension Manifest V3 |
| **Min Chrome Version** | 103 |
| **Storage** | `chrome.storage.local` for settings, aggregate analytics metrics, and UI state |
| **SPA Aware** | Handles YouTube's single-page app navigation with interval-based URL checking |
| **Performance** | Efficient MutationObserver usage, minimal DOM footprint |
| **No External Dependencies** | Pure vanilla JavaScript — zero libraries, zero frameworks |

---

## 📦 Permissions Used

| Permission | Reason |
|---|---|
| `storage` | Save user settings, aggregate analytics metrics, and UI state |
| `tabs` | Broadcast settings changes to all open YouTube tabs |
| `host_permissions` (youtube.com) | Inject the controller on YouTube pages |

---

## 🎨 Design Philosophy

ASTRO is built with a **premium-first** mindset:
- Glassmorphic, semi-transparent controller that blends with YouTube's dark theme
- Smooth CSS animations and transitions on every interaction
- Ripple effects on button presses for tactile feedback
- Carefully crafted SVG icons — no icon libraries, no external assets
- Responsive and lightweight — no impact on YouTube's performance

---

## 🔐 Data & Privacy

- Analytics are stored locally on-device using `chrome.storage.local`.
- The extension stores aggregate counters only (for example, total watched and watched today).
- No browsing history is transmitted to external servers.

---

*Made by ASTRO*
