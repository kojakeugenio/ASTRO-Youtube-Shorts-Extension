// ASTRO for YouTube™ — Shorts Auto Scroll & Controller (Content Script)
// Floating controller, site/channel targeting, resilience diagnostics, and session analytics.

(function () {
  'use strict';

  if (window.__astra_shorts_injected) return;
  window.__astra_shorts_injected = true;

  const DEFAULT_SETTINGS = {
    shortsControllerEnabled: true,
    autoNextEnabled: false,
    autoNextDelay: 3,
    playbackSpeed: 1,
    skipSeconds: 5,
    speedPresets: [1, 1.25, 1.5],
    hideSidebar: false,
    hideNavbar: false,
    siteMode: 'shorts',
    excludedChannels: [],
    resilienceMode: true,
    accessibilityMode: false,
    immersiveMode: false,
    videoScale: 1,
    hideMetadata: false,
    immersiveBlur: 50
  };

  const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

  const SELECTORS = {
    shortsVideo: [
      'ytd-reel-video-renderer video',
      '#shorts-player video',
      'ytd-shorts video',
      'video.video-stream.html5-main-video',
      'video'
    ],
    regularVideo: [
      'video.video-stream.html5-main-video',
      '#movie_player video',
      'ytd-player video',
      'video'
    ],
    nextButton: [
      '#navigation-button-down button',
      'button[aria-label*="Next" i]',
      '.ytp-next-button'
    ],
    prevButton: [
      '#navigation-button-up button',
      'button[aria-label*="Previous" i]',
      '.ytp-prev-button'
    ],
    channelLink: [
      'ytd-reel-player-header-renderer #channel-name a[href]',
      '#channel-name a[href]',
      'ytd-video-owner-renderer a[href*="/@"]',
      'ytd-video-owner-renderer a[href*="/channel/"]',
      'a[href*="/@"]'
    ]
  };

  const ICONS = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
    compact: '<svg viewBox="0 0 24 24"><path d="M4 9h16v2H4V9zm0 4h10v2H4v-2z"/></svg>',
    expand: '<svg viewBox="0 0 24 24"><path d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>',
    handle: '<svg viewBox="0 0 24 24"><path d="M8 5l8 7-8 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>',
    rewind: '<svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>',
    forward: '<svg viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>',
    grip: '<svg viewBox="0 0 24 24"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="10" r="1.5"/><circle cx="15" cy="10" r="1.5"/><circle cx="9" cy="15" r="1.5"/><circle cx="15" cy="15" r="1.5"/></svg>',
    pip: '<svg viewBox="0 0 24 24"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
    immersive: '<svg viewBox="0 0 24 24"><path d="M3 3h6v2H5v4H3V3zm12 0h6v6h-2V5h-4V3zM3 15h2v4h4v2H3v-6zm16 0h2v6h-6v-2h4v-4z" fill="currentColor"/></svg>',
    dragHandle: '<svg viewBox="0 0 6 20"><circle cx="3" cy="4" r="1.2" fill="currentColor" opacity="0.4"/><circle cx="3" cy="10" r="1.2" fill="currentColor" opacity="0.4"/><circle cx="3" cy="16" r="1.2" fill="currentColor" opacity="0.4"/></svg>',
    volumeUp: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
    volumeOff: '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>'
  };

  let settings = { ...DEFAULT_SETTINGS };
  let controllerEl = null;
  let currentVideo = null;
  let isVisible = false;
  let savedPosition = null;
  let isDragging = false;
  let speedPanelOpen = false;

  let countdown = 0;
  let countdownStartValue = 0;
  let countdownInterval = null;
  let idleTimer = null;
  let toastTimer = null;
  let lastSelectedSpeed = null;
  let boostRestoreSpeed = null;
  let boostActive = false;
  let boostHoldTimer = null;
  let speedHoldTriggered = false;
  let videoEndTriggered = false;
  let lastVideoTime = 0;
  let loopEnabled = false;
  let pipActive = false;
  let pipWindow = null;
  let pipProgressInterval = null;
  let pipCountdownTimer = null;
  let pipVideoParent = null;
  let pipVideoNextSibling = null;
  let pipCurrentVideo = null;

  let routeInterval = null;
  let observer = null;
  let activityListenersBound = false;

  let lastPathname = location.pathname;
  let lastShortId = null;

  const diagnostics = {
    status: 'healthy',
    primarySelector: '',
    fallbackSelector: '',
    lastError: '',
    updatedAt: Date.now(),
    fallbackHits: 0
  };

  let debugPanelEl = null;

  // Immersive background state
  let immersiveCanvas = null;
  let immersiveCtx = null;
  let immersiveAnimFrame = null;
  let immersiveVideo = null;

  function normalizeChannelToken(value) {
    if (!value) return '';
    const text = String(value).trim().toLowerCase();
    if (!text) return '';

    const noDomain = text
      .replace(/^https?:\/\/(www\.)?youtube\.com\//, '')
      .replace(/^\//, '');

    if (noDomain.startsWith('@')) return noDomain;
    if (noDomain.startsWith('channel/')) return noDomain.split('/')[1] || '';
    return noDomain;
  }

  function getSpeedPresets() {
    const sorted = (Array.isArray(settings.speedPresets) ? settings.speedPresets : DEFAULT_SETTINGS.speedPresets)
      .map((speed) => Number(speed))
      .filter((speed) => Number.isFinite(speed) && SPEED_STEPS.includes(speed));

    const unique = [...new Set(sorted)];
    return unique.length > 0 ? unique : DEFAULT_SETTINGS.speedPresets;
  }

  function normalizeYoutubeChannelUrl(rawHref) {
    if (!rawHref) return '';

    try {
      const parsed = new URL(rawHref, 'https://www.youtube.com');
      if (!/^https?:$/i.test(parsed.protocol)) return '';
      if (!/(^|\.)youtube\.com$/i.test(parsed.hostname)) return '';

      const path = parsed.pathname || '';
      if (!/^\/(@|channel\/|c\/|user\/)/.test(path)) return '';

      parsed.hash = '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function getSelectorListForMode() {
    return isShortsPage() ? SELECTORS.shortsVideo : SELECTORS.regularVideo;
  }

  function markDiagnosticHealthy(selector) {
    diagnostics.status = diagnostics.fallbackHits > 0 ? 'fallback' : 'healthy';
    diagnostics.primarySelector = selector || diagnostics.primarySelector;
    diagnostics.lastError = '';
    diagnostics.updatedAt = Date.now();
    syncDebugPanel();
  }

  function markDiagnosticFallback(primarySelector, fallbackSelector) {
    diagnostics.status = 'fallback';
    diagnostics.primarySelector = primarySelector;
    diagnostics.fallbackSelector = fallbackSelector;
    diagnostics.fallbackHits += 1;
    diagnostics.lastError = '';
    diagnostics.updatedAt = Date.now();
    syncDebugPanel();
  }

  function markDiagnosticError(message, primarySelector) {
    diagnostics.status = 'broken';
    diagnostics.primarySelector = primarySelector || diagnostics.primarySelector;
    diagnostics.lastError = message;
    diagnostics.updatedAt = Date.now();
    syncDebugPanel();
  }

  function setDebugPanelVisible(visible) {
    if (!debugPanelEl) {
      debugPanelEl = document.createElement('div');
      debugPanelEl.id = 'astra-debug-panel';
      debugPanelEl.setAttribute('role', 'status');
      debugPanelEl.setAttribute('aria-live', 'polite');
      document.documentElement.appendChild(debugPanelEl);
    }

    debugPanelEl.classList.toggle('astra-visible', visible);
  }

  function syncDebugPanel() {
    // Diagnostics panel is disabled on-page — settings are managed in the popup
    setDebugPanelVisible(false);
  }

  async function loadSettings() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
      if (response) settings = { ...settings, ...response };
      const local = await chrome.storage.local.get(['controllerPosition']);
      if (local.controllerPosition) {
        // Clear old docked positions from the vertical layout era
        if (local.controllerPosition.mode === 'docked' || local.controllerPosition.mode === 'below') {
          savedPosition = null;
          chrome.storage.local.remove('controllerPosition').catch(() => { });
        } else {
          savedPosition = local.controllerPosition;
        }
      }
      lastSelectedSpeed = Number(settings.playbackSpeed) || 1;
    } catch (error) {
      // Ignore extension context mismatch.
    }
  }

  function isShortsPage() {
    return location.pathname.startsWith('/shorts');
  }

  function isSupportedPageByPath() {
    if (settings.siteMode === 'all') {
      return location.hostname.endsWith('youtube.com');
    }
    return isShortsPage();
  }

  function hasAnyVideoElement() {
    return Boolean(document.querySelector('video'));
  }

  function getChannelTokens() {
    const tokens = new Set();

    for (const selector of SELECTORS.channelLink) {
      const links = document.querySelectorAll(selector);
      for (const link of links) {
        if (!(link instanceof HTMLAnchorElement)) continue;

        const hrefToken = normalizeChannelToken(link.getAttribute('href') || '');
        if (hrefToken) tokens.add(hrefToken);

        const textToken = normalizeChannelToken((link.textContent || '').replace(/\s+/g, ''));
        if (textToken.startsWith('@')) tokens.add(textToken);
      }
    }

    return [...tokens];
  }

  function isCurrentChannelExcluded() {
    const exclusionSet = new Set((settings.excludedChannels || []).map(normalizeChannelToken).filter(Boolean));
    if (exclusionSet.size === 0) return false;

    const candidates = getChannelTokens();
    for (const token of candidates) {
      const normalized = normalizeChannelToken(token);
      if (!normalized) continue;
      if (exclusionSet.has(normalized)) return true;
      if (normalized.startsWith('@') && exclusionSet.has(normalized.slice(1))) return true;
      if (!normalized.startsWith('@') && exclusionSet.has(`@${normalized}`)) return true;
    }

    return false;
  }

  function shouldControllerRun() {
    if (!settings.shortsControllerEnabled) return false;
    if (!isSupportedPageByPath()) return false;
    if (settings.siteMode === 'all' && !hasAnyVideoElement()) return false;
    if (isCurrentChannelExcluded()) return false;
    return true;
  }

  function visibleRatio(el) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return 0;
    const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
    const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
    return (visibleWidth * visibleHeight) / (rect.width * rect.height);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getVideoRectForPositioning() {
    const video = getActiveVideo();
    if (!video) return null;
    const rect = video.getBoundingClientRect();
    if (rect.width < 32 || rect.height < 32) return null;
    return rect;
  }

  function clampWithinViewport(left, top, width, height) {
    const clampedLeft = clamp(left, 8, window.innerWidth - width - 8);
    const clampedTop = clamp(top, 8, window.innerHeight - height - 8);
    return { left: clampedLeft, top: clampedTop };
  }

  function computeCenteredPlacement(width, height) {
    const videoRect = getVideoRectForPositioning();
    if (!videoRect) {
      // Fallback: center at bottom of viewport
      const left = (window.innerWidth - width) / 2;
      const top = window.innerHeight - height - 60;
      const clamped = clampWithinViewport(left, top, width, height);
      return {
        left: clamped.left,
        top: clamped.top,
        pref: { mode: 'centered' }
      };
    }

    // Center horizontally within the video, near the bottom with a gap above the progress bar
    const bottomGap = 24;
    const rawTop = videoRect.bottom - height - bottomGap;
    const rawLeft = videoRect.left + (videoRect.width - width) / 2;
    const clamped = clampWithinViewport(rawLeft, rawTop, width, height);

    return {
      left: clamped.left,
      top: clamped.top,
      pref: { mode: 'centered' }
    };
  }

  function resolveWithFallback(selectors, resolver) {
    const primary = selectors[0];

    for (let index = 0; index < selectors.length; index += 1) {
      const selector = selectors[index];
      const el = resolver(selector);
      if (el) {
        if (index === 0) {
          markDiagnosticHealthy(primary);
        } else {
          markDiagnosticFallback(primary, selector);
        }
        return el;
      }
    }

    markDiagnosticError('Unable to find active video element', primary);
    return null;
  }

  function getActiveVideo() {
    const selectors = getSelectorListForMode();

    return resolveWithFallback(selectors, (selector) => {
      const candidates = [...document.querySelectorAll(selector)]
        .filter((node) => node instanceof HTMLVideoElement && node.readyState >= 0);
      if (candidates.length === 0) return null;
      if (candidates.length === 1) return candidates[0];

      const scored = candidates
        .map((video) => ({ video, score: visibleRatio(video) }))
        .sort((a, b) => b.score - a.score);

      return scored[0]?.video || null;
    });
  }

  function dispatchArrow(code) {
    document.dispatchEvent(new KeyboardEvent('keydown', {
      key: code === 'ArrowDown' ? 'ArrowDown' : 'ArrowUp',
      code,
      keyCode: code === 'ArrowDown' ? 40 : 38,
      which: code === 'ArrowDown' ? 40 : 38,
      bubbles: true
    }));
  }

  function queryFirst(selectors) {
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  function scrollToNext(options = {}) {
    if (isShortsPage()) {
      const button = queryFirst(SELECTORS.nextButton);
      if (button instanceof HTMLElement) {
        button.click();
      } else {
        dispatchArrow('ArrowDown');
      }
    } else {
      const nextBtn = queryFirst(SELECTORS.nextButton);
      if (nextBtn instanceof HTMLElement) {
        nextBtn.click();
      }
    }

    addRipple('next');
    if (!options.silentToast) {
      showToast('Next');
      refreshIdleTimer();
    }
  }

  function scrollToPrev() {
    if (isShortsPage()) {
      const button = queryFirst(SELECTORS.prevButton);
      if (button instanceof HTMLElement) {
        button.click();
      } else {
        dispatchArrow('ArrowUp');
      }
    } else {
      const prevBtn = queryFirst(SELECTORS.prevButton);
      if (prevBtn instanceof HTMLElement) {
        prevBtn.click();
      }
    }

    addRipple('prev');
    showToast('Previous');
    refreshIdleTimer();
  }

  function togglePlayPause() {
    const video = getActiveVideo();
    if (!video) return;

    if (video.paused) {
      video.play().catch(() => { });
    } else {
      video.pause();
    }

    updatePlayPauseIcon();
    addRipple('playPause');
    showToast(video.paused ? 'Paused' : 'Playing');
    refreshIdleTimer();
  }

  function setSpeed(speed, persist = true, options = {}) {
    const nextSpeed = Number(speed);
    if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) return;

    if (nextSpeed !== settings.playbackSpeed && !options.silentHistory) {
      lastSelectedSpeed = Number(settings.playbackSpeed) || 1;
    }

    settings.playbackSpeed = nextSpeed;
    const video = getActiveVideo();
    if (video) video.playbackRate = nextSpeed;

    if (persist) {
      chrome.runtime.sendMessage({
        type: 'UPDATE_SETTINGS',
        settings: { playbackSpeed: nextSpeed }
      }).catch(() => { });
    }

    if (!options.skipAnalytics) {
      chrome.runtime.sendMessage({
        type: 'TRACK_ANALYTICS',
        payload: { kind: 'SPEED_SAMPLE', speed: nextSpeed }
      }).catch(() => { });
    }

    updateSpeedUI();
    if (!options.silentToast) {
      showToast(`${nextSpeed}x`);
      refreshIdleTimer();
    }
  }

  function stepSpeed(direction) {
    const current = Number(settings.playbackSpeed) || 1;
    const target = getSteppedSpeed(current, direction);
    if (Number(target) === Number(current)) {
      refreshIdleTimer();
      return;
    }
    setSpeed(target, true);
  }

  function getSteppedSpeed(currentSpeed, direction) {
    const current = Number(currentSpeed) || 1;
    let index = SPEED_STEPS.findIndex((step) => step >= current - 0.001 && step <= current + 0.001);

    if (index === -1) {
      const nearest = SPEED_STEPS.reduce((best, speed, idx) => {
        const delta = Math.abs(speed - current);
        return delta < best.delta ? { idx, delta } : best;
      }, { idx: 3, delta: Infinity });
      index = nearest.idx;
    }

    const nextIndex = Math.max(0, Math.min(SPEED_STEPS.length - 1, index + direction));
    return SPEED_STEPS[nextIndex];
  }

  function getBoostSpeed() {
    const presets = getSpeedPresets();
    const maxPreset = presets.length ? Math.max(...presets) : 2;
    return Math.max(2, maxPreset);
  }

  function activateSpeedBoost() {
    if (boostActive) return;
    boostRestoreSpeed = Number(settings.playbackSpeed) || 1;
    boostActive = true;
    speedHoldTriggered = true;
    const boostSpeed = getBoostSpeed();
    setSpeed(boostSpeed, false, {
      silentHistory: true,
      skipAnalytics: true,
      silentToast: true
    });
    const speedBtn = controllerEl?.querySelector('[data-action="speed"]');
    speedBtn?.classList.add('astra-boosting');
    showToast(`Boost ${boostSpeed}x`);
    refreshIdleTimer();
  }

  function deactivateSpeedBoost(silentToast = false) {
    if (!boostActive) return;
    const restoreSpeed = Number(boostRestoreSpeed) || 1;
    boostActive = false;
    boostRestoreSpeed = null;
    setSpeed(restoreSpeed, false, {
      silentHistory: true,
      skipAnalytics: true,
      silentToast: true
    });
    const speedBtn = controllerEl?.querySelector('[data-action="speed"]');
    speedBtn?.classList.remove('astra-boosting');
    if (!silentToast) {
      showToast(`${restoreSpeed}x`);
      refreshIdleTimer();
    }
  }



  function skipForward() {
    const video = getActiveVideo();
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.min(video.currentTime + settings.skipSeconds, video.duration);
    addRipple('forward');
    showToast(`+${settings.skipSeconds}s`);
    refreshIdleTimer();
  }

  function skipBackward() {
    const video = getActiveVideo();
    if (!video) return;
    video.currentTime = Math.max(video.currentTime - settings.skipSeconds, 0);
    addRipple('rewind');
    showToast(`-${settings.skipSeconds}s`);
    refreshIdleTimer();
  }

  function toggleMute() {
    const video = getActiveVideo();
    if (!video) return;
    video.muted = !video.muted;
    updateMuteIcon();
    addRipple('mute');
    showToast(video.muted ? 'Muted' : 'Unmuted');
    refreshIdleTimer();
  }

  function updateMuteIcon() {
    const btn = controllerEl?.querySelector('[data-action="mute"]');
    const video = getActiveVideo();
    if (!btn || !video) return;
    const svg = btn.querySelector('svg');
    if (svg) {
      const tmp = document.createElement('div');
      tmp.innerHTML = video.muted ? ICONS.volumeOff : ICONS.volumeUp;
      const newSvg = tmp.querySelector('svg');
      if (newSvg) svg.replaceWith(newSvg);
    }
    btn.classList.toggle('astra-active', video.muted);

    // Sync volume slider
    const volumeSlider = controllerEl?.querySelector('.astra-volume-slider');
    const volumeLabel = controllerEl?.querySelector('.astra-volume-value');
    if (volumeSlider && volumeLabel) {
      const vol = Math.round(video.volume * 100);
      volumeSlider.value = video.muted ? 0 : vol;
      volumeLabel.textContent = video.muted ? '0%' : `${vol}%`;
    }
  }

  // ---- New Feature Functions ----

  /**
   * Swap the video inside the existing PiP window:
   * return old video → navigate → grab new video → rebuild PiP content.
   * This avoids closing/reopening PiP (which requires a user gesture).
   */
  function navigateInPip(navigationFn) {
    if (!pipWindow || pipWindow.closed) {
      navigationFn();
      return;
    }

    const pipWin = pipWindow;
    const oldVideo = pipCurrentVideo;

    // Stop PiP intervals
    if (pipProgressInterval) { clearInterval(pipProgressInterval); pipProgressInterval = null; }
    if (pipCountdownTimer) { clearInterval(pipCountdownTimer); pipCountdownTimer = null; }

    // Return old video to its original position in the main DOM
    if (oldVideo && pipVideoParent) {
      if (oldVideo._astraSavedStyle !== undefined) {
        oldVideo.setAttribute('style', oldVideo._astraSavedStyle);
        delete oldVideo._astraSavedStyle;
      }
      if (pipVideoNextSibling) {
        pipVideoParent.insertBefore(oldVideo, pipVideoNextSibling);
      } else {
        pipVideoParent.appendChild(oldVideo);
      }
      oldVideo.playbackRate = Number(settings.playbackSpeed) || 1;
    }
    pipVideoParent = null;
    pipVideoNextSibling = null;
    pipCurrentVideo = null;

    // Temporarily disable PiP guard so attachVideoListeners can find the new video
    pipActive = false;
    currentVideo = null;

    navigationFn();

    // Wait for the new video, then rebuild PiP content in the same window
    let attempts = 0;
    const swapTimer = setInterval(() => {
      attempts++;
      const newVideo = getActiveVideo();
      if (newVideo) {
        clearInterval(swapTimer);

        // Clear old PiP DOM content
        const doc = pipWin.document;
        doc.body.innerHTML = '';
        doc.head.querySelectorAll('style').forEach(s => s.remove());

        // Restore PiP state and inject new content
        pipActive = true;
        pipWindow = pipWin;
        injectPipContent(pipWin, newVideo);

        const btn = controllerEl?.querySelector('[data-action="pip"]');
        if (btn) btn.classList.toggle('astra-active', true);
      } else if (attempts > 25) {
        // Give up — close PiP
        clearInterval(swapTimer);
        pipWin.close();
      }
    }, 150);
  }

  async function togglePiP() {
    const video = getActiveVideo();
    if (!video) return;

    // Close existing Document PiP
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
      refreshIdleTimer();
      return;
    }

    // Fallback: exit legacy PiP if somehow active
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => { });
      refreshIdleTimer();
      return;
    }

    // Try Document PiP API
    if (!('documentPictureInPicture' in window)) {
      // Fallback to legacy PiP
      video.requestPictureInPicture().catch(() => {
        showToast('PiP unavailable');
      });
      refreshIdleTimer();
      return;
    }

    try {
      const pipWin = await documentPictureInPicture.requestWindow({
        width: 340,
        height: 580
      });

      pipWindow = pipWin;
      pipActive = true;

      injectPipContent(pipWin, video);

      pipWin.addEventListener('pagehide', () => {
        cleanupPip(pipCurrentVideo);
      });

      const btn = controllerEl?.querySelector('[data-action="pip"]');
      if (btn) btn.classList.toggle('astra-active', true);
      showToast('PiP on');
      addRipple('pip');
    } catch (err) {
      showToast('PiP unavailable');
    }
    refreshIdleTimer();
  }

  function injectPipContent(pipWin, video) {
    pipCurrentVideo = video;
    const doc = pipWin.document;

    // Inject styles
    const style = doc.createElement('style');
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        margin: 0;
        padding: 0;
        background: #000;
        position: relative;
        width: 100vw;
        height: 100vh;
        overflow: hidden;
        font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .astra-pip-video-wrap {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #000;
      }
      .astra-pip-video-wrap video {
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        object-fit: contain !important;
        position: absolute !important;
        top: 0 !important;
        left: 0 !important;
      }
      .astra-pip-controls {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 6px 8px 8px;
        background: linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.5) 60%, transparent 100%);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        opacity: 0;
        transition: opacity 0.25s ease;
        z-index: 10;
      }
      body:hover .astra-pip-controls,
      .astra-pip-controls:hover {
        opacity: 1;
      }
      .astra-pip-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border: none;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        color: #e0e0e0;
        cursor: pointer;
        transition: all 0.15s ease;
        flex-shrink: 0;
      }
      .astra-pip-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        transform: scale(1.08);
      }
      .astra-pip-btn:active {
        transform: scale(0.95);
      }
      .astra-pip-btn svg {
        width: 16px;
        height: 16px;
        fill: currentColor;
      }
      .astra-pip-btn.astra-active {
        background: linear-gradient(135deg, rgba(255, 8, 68, 0.3), rgba(255, 68, 102, 0.2));
        color: #FF4466;
        border: 1px solid rgba(255, 8, 68, 0.2);
        box-shadow: 0 0 12px rgba(255, 8, 68, 0.15);
      }
      .astra-pip-volume-wrap {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .astra-pip-volume-flyout {
        position: absolute;
        bottom: calc(100% + 6px);
        left: 50%;
        transform: translateX(-50%) translateY(6px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 8px 6px;
        background: rgba(15, 15, 15, 0.94);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
        z-index: 100;
      }
      .astra-pip-volume-wrap:hover .astra-pip-volume-flyout {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .astra-pip-volume-flyout::before {
        content: '';
        position: absolute;
        bottom: -10px;
        left: 0;
        width: 100%;
        height: 10px;
      }
      .astra-pip-volume-value {
        font-size: 10px;
        font-weight: 700;
        color: #fff;
        text-align: center;
        min-width: 28px;
      }
      .astra-pip-volume-min {
        font-size: 8px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.35);
        text-align: center;
      }
      .astra-pip-volume-slider {
        writing-mode: vertical-lr;
        direction: rtl;
        -webkit-appearance: none;
        appearance: none;
        width: 24px;
        height: 80px;
        background: transparent;
        cursor: pointer;
        outline: none;
      }
      .astra-pip-volume-slider::-webkit-slider-runnable-track {
        width: 3px;
        height: 100%;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 3px;
      }
      .astra-pip-volume-slider::-moz-range-track {
        width: 3px;
        height: 100%;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 3px;
        border: none;
      }
      .astra-pip-volume-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: linear-gradient(135deg, #FF0844, #FF4466);
        box-shadow: 0 0 6px rgba(255, 8, 68, 0.4);
        border: 2px solid rgba(255, 255, 255, 0.3);
        margin-left: -4.5px;
        cursor: grab;
        transition: box-shadow 0.2s ease, transform 0.15s ease;
      }
      .astra-pip-volume-slider::-moz-range-thumb {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: linear-gradient(135deg, #FF0844, #FF4466);
        box-shadow: 0 0 6px rgba(255, 8, 68, 0.4);
        border: 2px solid rgba(255, 255, 255, 0.3);
        cursor: grab;
      }
      .astra-pip-volume-slider::-webkit-slider-thumb:hover {
        transform: scale(1.2);
        box-shadow: 0 0 12px rgba(255, 8, 68, 0.6);
      }
      .astra-pip-logo {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        cursor: default;
      }
      .astra-pip-logo img {
        width: 16px;
        height: 16px;
        border-radius: 3px;
        object-fit: contain;
        filter: drop-shadow(0 0 3px rgba(255, 68, 102, 0.35));
        transition: filter 0.2s ease, transform 0.2s ease;
      }
      .astra-pip-logo:hover img {
        filter: drop-shadow(0 0 8px rgba(255, 68, 102, 0.6)) drop-shadow(0 0 14px rgba(100, 140, 255, 0.3));
        transform: scale(1.12);
      }
      .astra-pip-logo {
        position: relative;
      }
      .astra-pip-logo::after {
        content: attr(data-pip-tooltip);
        position: absolute;
        bottom: calc(100% + 6px);
        left: 50%;
        transform: translateX(-50%) translateY(4px);
        background: rgba(20, 20, 20, 0.95);
        color: #ddd;
        padding: 4px 8px;
        border-radius: 6px;
        font-size: 10px;
        font-weight: 600;
        white-space: nowrap;
        opacity: 0;
        pointer-events: none;
        transition: all 0.2s ease;
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .astra-pip-logo:hover::after {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
      .astra-pip-divider {
        width: 1px;
        height: 18px;
        background: rgba(255, 255, 255, 0.10);
        margin: 0 2px;
        flex-shrink: 0;
      }
      .astra-pip-speed-wrap {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .astra-pip-speed {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.3px;
        min-width: 32px;
        text-align: center;
        color: #e0e0e0;
        padding: 0 4px;
        height: 30px;
        line-height: 30px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        border: none;
        cursor: pointer;
        transition: all 0.15s ease;
        flex-shrink: 0;
      }
      .astra-pip-speed:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
      }
      .astra-pip-speed-flyout {
        position: absolute;
        bottom: calc(100% + 6px);
        left: 50%;
        transform: translateX(-50%) translateY(6px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 8px 6px;
        background: rgba(15, 15, 15, 0.94);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
        z-index: 100;
      }
      .astra-pip-speed-wrap:hover .astra-pip-speed-flyout {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .astra-pip-speed-flyout::before {
        content: '';
        position: absolute;
        bottom: -10px;
        left: 0;
        width: 100%;
        height: 10px;
      }
      .astra-pip-speed-value {
        font-size: 10px;
        font-weight: 700;
        color: #fff;
        text-align: center;
        min-width: 28px;
      }
      .astra-pip-speed-min {
        font-size: 8px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.35);
        text-align: center;
      }
      .astra-pip-speed-slider {
        writing-mode: vertical-lr;
        direction: rtl;
        -webkit-appearance: none;
        appearance: none;
        width: 24px;
        height: 80px;
        background: transparent;
        cursor: pointer;
        outline: none;
      }
      .astra-pip-speed-slider::-webkit-slider-runnable-track {
        width: 3px;
        height: 100%;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 3px;
      }
      .astra-pip-speed-slider::-moz-range-track {
        width: 3px;
        height: 100%;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 3px;
        border: none;
      }
      .astra-pip-speed-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: linear-gradient(135deg, #FF0844, #FF4466);
        box-shadow: 0 0 6px rgba(255, 8, 68, 0.4);
        border: 2px solid rgba(255, 255, 255, 0.3);
        margin-left: -4.5px;
        cursor: grab;
        transition: box-shadow 0.2s ease, transform 0.15s ease;
      }
      .astra-pip-speed-slider::-moz-range-thumb {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: linear-gradient(135deg, #FF0844, #FF4466);
        box-shadow: 0 0 6px rgba(255, 8, 68, 0.4);
        border: 2px solid rgba(255, 255, 255, 0.3);
        cursor: grab;
      }
      .astra-pip-speed-slider::-webkit-slider-thumb:hover {
        transform: scale(1.2);
        box-shadow: 0 0 12px rgba(255, 8, 68, 0.6);
      }
      .astra-pip-spacer {
        flex: 1;
      }
      .astra-pip-time {
        font-size: 10px;
        color: rgba(255, 255, 255, 0.5);
        margin: 0 4px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .astra-pip-progress-wrap {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: rgba(255, 255, 255, 0.1);
        cursor: pointer;
        transition: height 0.15s ease;
        z-index: 10;
      }
      .astra-pip-progress-wrap:hover {
        height: 5px;
      }
      .astra-pip-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #FF0844, #FF4466, #FF6B8A);
        transition: width 0.15s linear;
        pointer-events: none;
      }
      .astra-pip-info {
        position: absolute;
        bottom: 44px;
        left: 0;
        right: 0;
        padding: 24px 14px 10px;
        background: linear-gradient(to top, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.3) 60%, transparent 100%);
        opacity: 0;
        transition: opacity 0.25s ease;
        z-index: 9;
        pointer-events: none;
      }
      body:hover .astra-pip-info {
        opacity: 1;
        pointer-events: auto;
      }
      .astra-pip-channel-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
      }
      .astra-pip-channel {
        font-size: 12px;
        font-weight: 700;
        color: #fff;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
        flex: 1;
        min-width: 0;
      }
      .astra-pip-subscribe {
        flex-shrink: 0;
        padding: 4px 12px;
        border: none;
        border-radius: 14px;
        background: #c00;
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
        letter-spacing: 0.2px;
      }
      .astra-pip-subscribe:hover {
        background: #e00;
        transform: scale(1.05);
      }
      .astra-pip-subscribe:active {
        transform: scale(0.97);
      }
      .astra-pip-title {
        font-size: 11px;
        font-weight: 400;
        color: rgba(255, 255, 255, 0.8);
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        line-height: 1.3;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
      }
    `;
    doc.head.appendChild(style);

    // Remember where the video was so we can restore it
    pipVideoParent = video.parentNode;
    pipVideoNextSibling = video.nextSibling;

    // Save and strip YouTube's inline styles so our CSS takes effect
    video._astraSavedStyle = video.getAttribute('style') || '';
    video.style.cssText = '';
    video.removeAttribute('width');
    video.removeAttribute('height');

    // Build video container
    const videoWrap = doc.createElement('div');
    videoWrap.className = 'astra-pip-video-wrap';
    videoWrap.style.cursor = 'pointer';
    videoWrap.appendChild(video);
    doc.body.appendChild(videoWrap);

    // Click video to toggle play/pause
    videoWrap.addEventListener('click', () => {
      if (video.paused) {
        video.play().catch(() => { });
      } else {
        video.pause();
      }
    });

    // Extract metapanel info from main page and inject as overlay
    function getMetapanelData() {
      let channel = '';
      let title = '';

      // YouTube Shorts current DOM selectors for channel name
      const channelSelectors = [
        '#metapanel .ytReelChannelBarViewModelChannelName',
        'yt-reel-channel-bar-view-model a[href*="/@"]',
        '.ytReelChannelBarViewModelChannelName a',
        '.ytReelChannelBarViewModelChannelName',
        '#metapanel #channel-name a',
        '#channel-name a[href]',
      ];
      for (const sel of channelSelectors) {
        const el = document.querySelector(sel);
        if (el?.textContent?.trim()) { channel = el.textContent.trim(); break; }
      }

      // YouTube Shorts current DOM selectors for video title
      const titleSelectors = [
        '#metapanel .ytShortsVideoTitleViewModelShortsVideoTitle',
        'yt-shorts-video-title-view-model h2',
        '.ytShortsVideoTitleViewModelShortsVideoTitle span',
        '.ytShortsVideoTitleViewModelShortsVideoTitle',
        '#metapanel h2 yt-formatted-string',
        '#metapanel .title',
      ];
      for (const sel of titleSelectors) {
        const el = document.querySelector(sel);
        if (el?.textContent?.trim()) { title = el.textContent.trim(); break; }
      }

      return { channel, title };
    }

    // Get channel URL for subscribe button
    function getChannelUrl() {
      const urlSelectors = [
        'yt-reel-channel-bar-view-model a[href*="/@"]',
        '.ytReelChannelBarViewModelChannelName a[href]',
        '#metapanel #channel-name a[href]',
        '#channel-name a[href]',
      ];
      for (const sel of urlSelectors) {
        const el = document.querySelector(sel);
        const href = el?.getAttribute('href');
        if (href) {
          const safeUrl = normalizeYoutubeChannelUrl(href);
          if (safeUrl) return safeUrl;
        }
      }
      return '';
    }

    const { channel: channelName, title: videoTitle } = getMetapanelData();
    const channelUrl = getChannelUrl();

    const info = doc.createElement('div');
    info.className = 'astra-pip-info';

    const channelRow = doc.createElement('div');
    channelRow.className = 'astra-pip-channel-row';

    if (channelName) {
      const channelEl = doc.createElement('div');
      channelEl.className = 'astra-pip-channel';
      channelEl.textContent = channelName;
      channelRow.appendChild(channelEl);
    }

    if (channelUrl) {
      const subBtn = doc.createElement('button');
      subBtn.className = 'astra-pip-subscribe';
      subBtn.type = 'button';
      subBtn.textContent = 'Subscribe';
      subBtn.addEventListener('click', () => {
        const opened = window.open(channelUrl, '_blank', 'noopener,noreferrer');
        if (opened) opened.opener = null;
      });
      channelRow.appendChild(subBtn);
    }

    if (channelRow.childElementCount > 0) {
      info.appendChild(channelRow);
    }

    if (videoTitle) {
      const titleEl = doc.createElement('div');
      titleEl.className = 'astra-pip-title';
      titleEl.textContent = videoTitle;
      info.appendChild(titleEl);
    }

    if (info.childElementCount > 0) {
      doc.body.appendChild(info);
    }

    // Build controls bar
    const controls = doc.createElement('div');
    controls.className = 'astra-pip-controls';
    const pipLogoUrl = chrome.runtime.getURL('icons/icon32.png');
    controls.innerHTML = `
      <div class="astra-pip-logo" data-pip-tooltip="ASTRO"><img src="${pipLogoUrl}" alt="ASTRO" /></div>
      <div class="astra-pip-divider"></div>
      <button class="astra-pip-btn" data-pip-action="playPause" title="Play / Pause">
        ${video.paused ? ICONS.play : ICONS.pause}
      </button>
      <div class="astra-pip-volume-wrap">
        <button class="astra-pip-btn${video.muted ? ' astra-active' : ''}" data-pip-action="mute" title="Mute / Unmute">
          ${video.muted ? ICONS.volumeOff : ICONS.volumeUp}
        </button>
        <div class="astra-pip-volume-flyout">
          <span class="astra-pip-volume-value">${video.muted ? '0' : Math.round(video.volume * 100)}%</span>
          <input type="range" class="astra-pip-volume-slider" min="0" max="100" step="1" value="${video.muted ? 0 : Math.round(video.volume * 100)}">
          <span class="astra-pip-volume-min">0%</span>
        </div>
      </div>
      <div class="astra-pip-divider"></div>
      <button class="astra-pip-btn" data-pip-action="rewind" title="Rewind ${settings.skipSeconds}s">
        ${ICONS.rewind}
      </button>
      <button class="astra-pip-btn" data-pip-action="forward" title="Forward ${settings.skipSeconds}s">
        ${ICONS.forward}
      </button>
      <div class="astra-pip-divider"></div>
      <div class="astra-pip-speed-wrap">
        <button class="astra-pip-btn astra-pip-speed" data-pip-action="speed">
          ${settings.playbackSpeed}x
        </button>
        <div class="astra-pip-speed-flyout">
          <span class="astra-pip-speed-value">${settings.playbackSpeed}x</span>
          <input type="range" class="astra-pip-speed-slider" min="0" max="${SPEED_STEPS.length - 1}" step="1" value="${speedToSliderIndex(settings.playbackSpeed)}">
          <span class="astra-pip-speed-min">0.25x</span>
        </div>
      </div>
      <button class="astra-pip-btn${loopEnabled ? ' astra-active' : ''}" data-pip-action="loop" title="Loop">
        ${ICONS.loop}
      </button>
      <div class="astra-pip-spacer"></div>
      <span class="astra-pip-time"></span>
      <div class="astra-pip-divider"></div>
      <button class="astra-pip-btn" data-pip-action="prev" title="Previous">
        ${ICONS.prev}
      </button>
      <button class="astra-pip-btn" data-pip-action="next" title="Next">
        ${ICONS.next}
      </button>
      <div class="astra-pip-progress-wrap">
        <div class="astra-pip-progress-fill"></div>
      </div>
    `;
    doc.body.appendChild(controls);

    // Wire up button events
    const getBtn = (action) => controls.querySelector(`[data-pip-action="${action}"]`);

    getBtn('playPause').addEventListener('click', () => {
      if (video.paused) {
        video.play().catch(() => { });
      } else {
        video.pause();
      }
    });

    getBtn('rewind').addEventListener('click', () => {
      if (!Number.isFinite(video.duration)) return;
      video.currentTime = Math.max(video.currentTime - settings.skipSeconds, 0);
    });

    getBtn('forward').addEventListener('click', () => {
      if (!Number.isFinite(video.duration)) return;
      video.currentTime = Math.min(video.currentTime + settings.skipSeconds, video.duration);
    });

    // Speed click cycles through steps
    getBtn('speed').addEventListener('click', () => {
      const current = Number(settings.playbackSpeed) || 1;
      const nextSpeed = getSteppedSpeed(current, 1);
      const finalSpeed = (nextSpeed === current) ? SPEED_STEPS[0] : nextSpeed;
      setSpeed(finalSpeed, true, { silentToast: true });
      getBtn('speed').textContent = `${finalSpeed}x`;
      // Sync pip speed slider
      const psSlider = controls.querySelector('.astra-pip-speed-slider');
      const psLabel = controls.querySelector('.astra-pip-speed-value');
      if (psSlider) psSlider.value = speedToSliderIndex(finalSpeed);
      if (psLabel) psLabel.textContent = `${finalSpeed}x`;
    });

    // Speed slider
    const pipSpeedSlider = controls.querySelector('.astra-pip-speed-slider');
    const pipSpeedLabel = controls.querySelector('.astra-pip-speed-value');
    if (pipSpeedSlider) {
      pipSpeedSlider.addEventListener('input', () => {
        const speed = SPEED_STEPS[Number(pipSpeedSlider.value)];
        if (speed !== undefined) {
          pipSpeedLabel.textContent = `${speed}x`;
          setSpeed(speed, false, { silentToast: true, skipAnalytics: true });
          getBtn('speed').textContent = `${speed}x`;
        }
      });
      pipSpeedSlider.addEventListener('change', () => {
        const speed = SPEED_STEPS[Number(pipSpeedSlider.value)];
        if (speed !== undefined) {
          setSpeed(speed, true, { silentToast: true });
        }
      });
    }

    getBtn('loop').addEventListener('click', () => {
      toggleLoop();
      getBtn('loop').classList.toggle('astra-active', loopEnabled);
    });

    getBtn('mute').addEventListener('click', () => {
      video.muted = !video.muted;
      const muteBtn = getBtn('mute');
      muteBtn.innerHTML = video.muted ? ICONS.volumeOff : ICONS.volumeUp;
      muteBtn.classList.toggle('astra-active', video.muted);
      // Sync pip volume slider
      const pvSlider = controls.querySelector('.astra-pip-volume-slider');
      const pvLabel = controls.querySelector('.astra-pip-volume-value');
      if (pvSlider && pvLabel) {
        const vol = Math.round(video.volume * 100);
        pvSlider.value = video.muted ? 0 : vol;
        pvLabel.textContent = video.muted ? '0%' : `${vol}%`;
      }
    });

    const pipVolSlider = controls.querySelector('.astra-pip-volume-slider');
    const pipVolLabel = controls.querySelector('.astra-pip-volume-value');
    if (pipVolSlider) {
      pipVolSlider.addEventListener('input', () => {
        const val = Number(pipVolSlider.value);
        video.volume = val / 100;
        if (val === 0) {
          video.muted = true;
        } else if (video.muted) {
          video.muted = false;
        }
        pipVolLabel.textContent = `${val}%`;
        const muteBtn = getBtn('mute');
        muteBtn.innerHTML = video.muted ? ICONS.volumeOff : ICONS.volumeUp;
        muteBtn.classList.toggle('astra-active', video.muted);
      });
    }

    getBtn('prev').addEventListener('click', () => {
      navigateInPip(() => scrollToPrev());
    });

    getBtn('next').addEventListener('click', () => {
      navigateInPip(() => scrollToNext());
    });

    // Keyboard shortcuts inside PiP window
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        navigateInPip(() => scrollToNext());
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        navigateInPip(() => scrollToPrev());
      } else if (e.key === ' ') {
        e.preventDefault();
        if (video.paused) {
          video.play().catch(() => { });
        } else {
          video.pause();
        }
      }
    });

    // Progress bar seek
    controls.querySelector('.astra-pip-progress-wrap').addEventListener('click', (e) => {
      if (!Number.isFinite(video.duration)) return;
      const bar = controls.querySelector('.astra-pip-progress-wrap');
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      video.currentTime = ratio * video.duration;
    });

    // Format time helper
    function formatTime(seconds) {
      if (!Number.isFinite(seconds)) return '0:00';
      const m = Math.floor(seconds / 60);
      const s = Math.floor(seconds % 60);
      return `${m}:${s.toString().padStart(2, '0')}`;
    }

    // ---- PiP-local auto-next state ----
    let pipLastTime = 0;
    let pipAutoNextTriggered = false;
    let pipCountdown = 0;
    // pipCountdownTimer is module-scoped so cleanupPip can clear it

    function startPipCountdown() {
      if (pipCountdownTimer || !settings.autoNextEnabled) return;
      pipCountdown = Math.max(1, Number(settings.autoNextDelay) || 1);
      pipCountdownTimer = setInterval(() => {
        pipCountdown -= 1;
        if (pipCountdown <= 0) {
          clearInterval(pipCountdownTimer);
          pipCountdownTimer = null;
          pipAutoNextTriggered = true;
          // Navigate: close PiP → scroll → re-open PiP
          navigateInPip(() => scrollToNext({ silentToast: true }));
        }
      }, 1000);
    }

    function clearPipCountdown() {
      if (pipCountdownTimer) {
        clearInterval(pipCountdownTimer);
        pipCountdownTimer = null;
      }
      pipCountdown = 0;
    }

    // Update progress bar and play/pause icon
    function updatePipUi() {
      const fill = controls.querySelector('.astra-pip-progress-fill');
      const timeLabel = controls.querySelector('.astra-pip-time');
      const ppBtn = getBtn('playPause');

      if (fill && Number.isFinite(video.duration) && video.duration > 0) {
        const pct = (video.currentTime / video.duration) * 100;
        fill.style.width = `${Math.min(100, pct)}%`;
      }

      if (timeLabel && Number.isFinite(video.duration)) {
        timeLabel.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
      }

      if (ppBtn) {
        ppBtn.innerHTML = video.paused ? ICONS.play : ICONS.pause;
      }

      const muteBtn = getBtn('mute');
      if (muteBtn) {
        muteBtn.innerHTML = video.muted ? ICONS.volumeOff : ICONS.volumeUp;
        muteBtn.classList.toggle('astra-active', video.muted);
      }

      // Sync pip volume slider
      const pvSlider = controls.querySelector('.astra-pip-volume-slider');
      const pvLabel = controls.querySelector('.astra-pip-volume-value');
      if (pvSlider && pvLabel) {
        const vol = Math.round(video.volume * 100);
        pvSlider.value = video.muted ? 0 : vol;
        pvLabel.textContent = video.muted ? '0%' : `${vol}%`;
      }

      // ---- Auto-next detection inside PiP ----
      if (settings.autoNextEnabled && !loopEnabled &&
        Number.isFinite(video.duration) && video.duration > 0) {
        const duration = video.duration;
        const time = video.currentTime;
        const delay = Math.max(1, Number(settings.autoNextDelay) || 1);
        const countdownStart = Math.max(duration - delay, duration * 0.5);

        // Detect video wrap-around (loop) — means the video replayed
        if (pipLastTime > duration * 0.85 && time < duration * 0.12) {
          if (!pipAutoNextTriggered && !pipCountdownTimer) {
            pipAutoNextTriggered = true;
            navigateInPip(() => scrollToNext({ silentToast: true }));
          }
        }

        // Start countdown when video nears the end
        if (time >= countdownStart && !pipAutoNextTriggered && !pipCountdownTimer) {
          startPipCountdown();
        }

        // If video is played again (e.g. user restarted), reset
        if (time < countdownStart * 0.5 && pipAutoNextTriggered && !pipCountdownTimer) {
          pipAutoNextTriggered = false;
        }

        pipLastTime = time;
      }
    }

    pipProgressInterval = setInterval(updatePipUi, 250);
    updatePipUi();
  }

  function cleanupPip(video) {
    // Restore video to its original position in the DOM
    if (pipVideoParent) {
      // Restore YouTube's inline styles
      if (video._astraSavedStyle !== undefined) {
        video.setAttribute('style', video._astraSavedStyle);
        delete video._astraSavedStyle;
      }
      if (pipVideoNextSibling) {
        pipVideoParent.insertBefore(video, pipVideoNextSibling);
      } else {
        pipVideoParent.appendChild(video);
      }
    }
    pipVideoParent = null;
    pipVideoNextSibling = null;

    if (pipProgressInterval) {
      clearInterval(pipProgressInterval);
      pipProgressInterval = null;
    }
    if (pipCountdownTimer) {
      clearInterval(pipCountdownTimer);
      pipCountdownTimer = null;
    }

    pipWindow = null;
    pipActive = false;
    pipCurrentVideo = null;

    const btn = controllerEl?.querySelector('[data-action="pip"]');
    if (btn) btn.classList.toggle('astra-active', false);
    showToast('PiP off');

    // Re-apply playback speed since the video was moved
    if (video) {
      video.playbackRate = Number(settings.playbackSpeed) || 1;
    }
    updatePlayPauseIcon();
  }

  function toggleLoop() {
    loopEnabled = !loopEnabled;
    const btn = controllerEl?.querySelector('[data-action="loop"]');
    if (btn) btn.classList.toggle('astra-active', loopEnabled);
    showToast(loopEnabled ? 'Loop on' : 'Loop off');
    addRipple('loop');
    refreshIdleTimer();
  }

  function toggleImmersive() {
    settings.immersiveMode = !settings.immersiveMode;
    applyLayoutClasses();
    syncImmersiveMode();
    const btn = controllerEl?.querySelector('[data-action="immersive"]');
    if (btn) btn.classList.toggle('astra-active', settings.immersiveMode);
    chrome.runtime.sendMessage({
      type: 'UPDATE_SETTINGS',
      settings: { immersiveMode: settings.immersiveMode }
    }).catch(() => { });
    showToast(settings.immersiveMode ? 'Immersive on' : 'Immersive off');
    addRipple('immersive');
    refreshIdleTimer();
  }

  function updateProgressBar() {
    const fill = controllerEl?.querySelector('.astra-progress-fill');
    if (!fill) return;
    const video = getActiveVideo();
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      fill.style.width = '0%';
      return;
    }
    const pct = (video.currentTime / video.duration) * 100;
    fill.style.width = `${Math.min(100, pct)}%`;
  }

  function seekFromProgressBar(event) {
    const bar = controllerEl?.querySelector('.astra-progress-wrap');
    const video = getActiveVideo();
    if (!bar || !video || !Number.isFinite(video.duration)) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    video.currentTime = ratio * video.duration;
    updateProgressBar();
    showToast(`${Math.round(ratio * 100)}%`);
    refreshIdleTimer();
  }

  function clearAutoNextTimer() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    countdown = 0;
    countdownStartValue = 0;
    updateCountdown();
  }

  function triggerAutoNext() {
    const nextBtn = controllerEl?.querySelector('[data-action="next"]');
    if (nextBtn) {
      nextBtn.classList.add('astra-auto-next-pulse');
      setTimeout(() => nextBtn.classList.remove('astra-auto-next-pulse'), 800);
    }
    showToast('Auto-next');
    refreshIdleTimer();

    const nav = () => scrollToNext({ silentToast: true });

    if (pipActive && pipWindow && !pipWindow.closed) {
      navigateInPip(nav);
    } else {
      nav();
    }
  }

  function startAutoNextCountdown() {
    if (!settings.autoNextEnabled || countdownInterval) return;
    countdown = Math.max(1, Number(settings.autoNextDelay) || 1);
    countdownStartValue = countdown;
    updateCountdown();
    showToast(`Next in ${countdown}s`);

    countdownInterval = setInterval(() => {
      countdown -= 1;
      updateCountdown();

      if (countdown <= 0) {
        clearAutoNextTimer();
        triggerAutoNext();
      }
    }, 1000);
  }

  function updateCountdown() {
    const nextBtn = controllerEl?.querySelector('[data-action="next"]');
    const badge = controllerEl?.querySelector('.astra-countdown');
    if (!badge || !nextBtn) return;

    if (countdown > 0) {
      badge.textContent = String(countdown);
      badge.classList.add('astra-counting');
      nextBtn.classList.add('astra-next-counting');
    } else {
      badge.textContent = '';
      badge.classList.remove('astra-counting');
      nextBtn.classList.remove('astra-next-counting');
    }
  }

  function addRipple(btnId) {
    const btn = controllerEl?.querySelector(`[data-action="${btnId}"]`);
    if (!btn) return;

    const ripple = document.createElement('span');
    ripple.className = 'astra-ripple';
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  }

  function showToast(message) {
    const toast = controllerEl?.querySelector('.astra-toast');
    if (!toast || !message) return;

    toast.textContent = message;
    toast.classList.add('astra-toast-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('astra-toast-visible');
    }, 1200);
  }

  function updateControllerA11y() {
    if (!controllerEl) return;
    controllerEl.classList.toggle('astra-a11y', settings.accessibilityMode === true);
  }

  function wakeController() {
    if (!controllerEl || !isVisible) return;
    controllerEl.classList.remove('astra-idle');
  }

  function refreshIdleTimer() {
    if (!controllerEl || !isVisible) return;

    wakeController();
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!controllerEl || !isVisible || speedPanelOpen || isDragging || boostActive) return;
      controllerEl.classList.add('astra-idle');
    }, 2200);
  }

  function bindActivityListeners() {
    if (activityListenersBound) return;
    activityListenersBound = true;

    const wake = () => refreshIdleTimer();
    const wakeWithPosition = () => {
      positionController();
      refreshIdleTimer();
    };

    document.addEventListener('mousemove', wake, { passive: true });
    document.addEventListener('mousedown', wake, { passive: true });
    document.addEventListener('touchstart', wake, { passive: true });
    document.addEventListener('keydown', wake);
    window.addEventListener('resize', wakeWithPosition, { passive: true });
    window.addEventListener('scroll', wakeWithPosition, { passive: true });
  }

  function applyLayoutClasses() {
    const onShorts = isShortsPage();
    // Immersive mode only force-hides sidebar/navbar on /shorts/ pages.
    // On other pages (homepage, etc.), only the explicit toggles apply.
    document.documentElement.classList.toggle('astra-hide-sidebar', settings.hideSidebar || (settings.immersiveMode && onShorts));
    document.documentElement.classList.toggle('astra-hide-navbar', settings.hideNavbar || (settings.immersiveMode && onShorts));
    document.documentElement.classList.toggle('astra-immersive', settings.immersiveMode && onShorts);
    document.documentElement.classList.toggle('astra-hide-metadata', settings.hideMetadata);

    // Apply video scale as a CSS custom property
    const scale = Math.max(0.5, Math.min(1.5, Number(settings.videoScale) || 1));
    document.documentElement.style.setProperty('--astra-video-scale', scale);

    // Apply immersive blur intensity
    const blur = Math.max(10, Math.min(100, Number(settings.immersiveBlur) || 50));
    document.documentElement.style.setProperty('--astra-immersive-blur', `${blur}px`);
  }

  // ---- Immersive Background ----

  function forceImmersiveTransparency() {
    const targets = [
      document.documentElement,
      document.body,
      document.querySelector('ytd-app'),
      document.querySelector('#content'),
      document.querySelector('ytd-page-manager'),
      document.querySelector('ytd-shorts'),
      document.querySelector('#shorts-container'),
      document.querySelector('#shorts-inner-container'),
      document.querySelector('ytd-reel-video-renderer'),
      document.querySelector('#player-container'),
      document.querySelector('#shorts-player'),
    ];
    for (const el of targets) {
      if (el) {
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('background-color', 'transparent', 'important');
      }
    }
    // Override YouTube's dark-theme CSS variable at root
    document.documentElement.style.setProperty('--yt-spec-base-background', 'transparent', 'important');
  }

  function removeImmersiveTransparency() {
    const targets = [
      document.documentElement,
      document.body,
      document.querySelector('ytd-app'),
      document.querySelector('#content'),
      document.querySelector('ytd-page-manager'),
      document.querySelector('ytd-shorts'),
      document.querySelector('#shorts-container'),
      document.querySelector('#shorts-inner-container'),
      document.querySelector('ytd-reel-video-renderer'),
      document.querySelector('#player-container'),
      document.querySelector('#shorts-player'),
    ];
    for (const el of targets) {
      if (el) {
        el.style.removeProperty('background');
        el.style.removeProperty('background-color');
      }
    }
    document.documentElement.style.removeProperty('--yt-spec-base-background');
  }

  function createImmersiveBackground() {
    if (immersiveCanvas) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'astra-immersive-bg';
    canvas.width = 320;
    canvas.height = 568;
    document.documentElement.appendChild(canvas);

    immersiveCanvas = canvas;
    immersiveCtx = canvas.getContext('2d', { alpha: false });

    forceImmersiveTransparency();
  }

  function destroyImmersiveBackground() {
    if (immersiveAnimFrame) {
      cancelAnimationFrame(immersiveAnimFrame);
      immersiveAnimFrame = null;
    }
    if (immersiveCanvas) {
      immersiveCanvas.remove();
      immersiveCanvas = null;
      immersiveCtx = null;
    }
    immersiveVideo = null;

    removeImmersiveTransparency();
  }

  function startImmersiveLoop(video) {
    if (!settings.immersiveMode) return;
    if (!immersiveCanvas) createImmersiveBackground();
    immersiveVideo = video;

    // Match canvas to a reasonable render size (low res = better perf since it's blurred anyway)
    immersiveCanvas.width = 320;
    immersiveCanvas.height = Math.round(320 * (video.videoHeight / (video.videoWidth || 1))) || 568;

    let frameCount = 0;

    function draw() {
      if (!settings.immersiveMode || !immersiveVideo || !immersiveCanvas) {
        immersiveAnimFrame = null;
        return;
      }

      if (!immersiveVideo.paused && immersiveVideo.readyState >= 2) {
        try {
          immersiveCtx.drawImage(immersiveVideo, 0, 0, immersiveCanvas.width, immersiveCanvas.height);
        } catch (e) {
          // Cross-origin or detached video — silently ignore
        }
      }

      // Re-apply transparency every ~2s to counter YouTube re-painting backgrounds
      frameCount++;
      if (frameCount % 120 === 0) {
        forceImmersiveTransparency();
      }

      immersiveAnimFrame = requestAnimationFrame(draw);
    }

    if (immersiveAnimFrame) cancelAnimationFrame(immersiveAnimFrame);
    immersiveAnimFrame = requestAnimationFrame(draw);
  }

  function stopImmersiveLoop() {
    if (immersiveAnimFrame) {
      cancelAnimationFrame(immersiveAnimFrame);
      immersiveAnimFrame = null;
    }
    immersiveVideo = null;
  }

  function syncImmersiveMode() {
    if (settings.immersiveMode && currentVideo && isShortsPage()) {
      createImmersiveBackground();
      startImmersiveLoop(currentVideo);
    } else {
      destroyImmersiveBackground();
    }
  }

  function positionController() {
    if (!controllerEl || isDragging) return;

    const width = controllerEl.offsetWidth || 300;
    const height = controllerEl.offsetHeight || 44;

    // If the user manually dragged to a free position, keep it
    if (savedPosition?.mode === 'free' && Number.isFinite(savedPosition.x) && Number.isFinite(savedPosition.y)) {
      const next = clampWithinViewport(savedPosition.x, savedPosition.y, width, height);
      controllerEl.style.left = `${next.left}px`;
      controllerEl.style.top = `${next.top}px`;
      return;
    }

    // Default: center within the video container
    const placement = computeCenteredPlacement(width, height);
    controllerEl.style.left = `${placement.left}px`;
    controllerEl.style.top = `${placement.top}px`;
    if (!savedPosition) savedPosition = placement.pref;
  }

  function makeControllerDraggable(el) {

    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartLeft = 0;
    let dragStartTop = 0;

    function onDragStart(event) {
      // Allow drag from drag handles or the controller background
      let node = event.target;
      let fromHandle = false;
      while (node && node !== el) {
        if (node.classList && node.classList.contains('astra-drag-handle')) {
          fromHandle = true;
          break;
        }
        const tag = node.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' ||
          (node.classList && (node.classList.contains('astra-progress-wrap') || node.classList.contains('astra-speed-wrap')))) return;
        node = node.parentElement;
      }

      event.preventDefault();
      isDragging = true;
      el.classList.add('astra-dragging');
      wakeController();

      const point = event.touches ? event.touches[0] : event;
      dragStartX = point.clientX;
      dragStartY = point.clientY;
      dragStartLeft = el.offsetLeft;
      dragStartTop = el.offsetTop;

      document.addEventListener('mousemove', onDragMove);
      document.addEventListener('mouseup', onDragEnd);
      document.addEventListener('touchmove', onDragMove, { passive: false });
      document.addEventListener('touchend', onDragEnd);
    }

    function onDragMove(event) {
      if (!isDragging) return;
      event.preventDefault();

      const point = event.touches ? event.touches[0] : event;
      const dx = point.clientX - dragStartX;
      const dy = point.clientY - dragStartY;
      const nextLeft = dragStartLeft + dx;
      const nextTop = dragStartTop + dy;

      el.style.left = `${nextLeft}px`;
      el.style.top = `${nextTop}px`;
      wakeController();
    }

    function onDragEnd() {
      if (!isDragging) return;

      isDragging = false;
      el.classList.remove('astra-dragging');

      document.removeEventListener('mousemove', onDragMove);
      document.removeEventListener('mouseup', onDragEnd);
      document.removeEventListener('touchmove', onDragMove);
      document.removeEventListener('touchend', onDragEnd);

      const left = Number.parseInt(el.style.left, 10) || 0;
      const top = Number.parseInt(el.style.top, 10) || 0;

      savedPosition = { mode: 'free', x: left, y: top };

      chrome.storage.local.set({ controllerPosition: savedPosition }).catch(() => { });
      showToast('Position saved');
      refreshIdleTimer();
    }

    el.addEventListener('mousedown', onDragStart);
    el.addEventListener('touchstart', onDragStart, { passive: false });
  }

  function speedToSliderIndex(speed) {
    const idx = SPEED_STEPS.findIndex(s => Math.abs(s - speed) < 0.01);
    return idx >= 0 ? idx : SPEED_STEPS.indexOf(1);
  }

  function createController() {
    if (controllerEl) return;

    const el = document.createElement('div');
    el.id = 'astra-shorts-controller';
    const logoUrl = chrome.runtime.getURL('icons/icon32.png');
    el.innerHTML = `
      <div class="astra-drag-handle astra-drag-handle-left" aria-hidden="true">${ICONS.dragHandle}</div>
      <div class="astra-logo-badge" data-tooltip="ASTRO"><img src="${logoUrl}" alt="ASTRO" /></div>
      <button class="astra-btn" data-action="playPause" data-tooltip="Play / Pause" aria-label="Play or pause">
        ${ICONS.pause}
      </button>
      <div class="astra-volume-wrap">
        <button class="astra-btn" data-action="mute" data-tooltip="Volume" aria-label="Mute or unmute">
          ${ICONS.volumeUp}
        </button>
        <div class="astra-volume-flyout">
          <span class="astra-volume-value">100%</span>
          <input type="range" class="astra-volume-slider" min="0" max="100" step="1" value="100" orient="vertical" aria-label="Volume">
          <span class="astra-volume-min">0%</span>
        </div>
      </div>
      <hr class="astra-divider ">
      <button class="astra-btn " data-action="rewind" data-tooltip="Rewind ${settings.skipSeconds}s" aria-label="Rewind">
        ${ICONS.rewind}
      </button>
      <button class="astra-btn " data-action="forward" data-tooltip="Forward ${settings.skipSeconds}s" aria-label="Forward">
        ${ICONS.forward}
      </button>
      <hr class="astra-divider ">
      <button class="astra-btn " data-action="prev" data-tooltip="Previous" aria-label="Previous">
        ${ICONS.prev}
      </button>
      <button class="astra-btn" data-action="next" data-tooltip="Next" aria-label="Next">
        ${ICONS.next}
        <span class="astra-countdown"></span>
      </button>
      <hr class="astra-divider ">
      <button class="astra-btn" data-action="loop" data-tooltip="Loop" aria-label="Loop current video">
        ${ICONS.loop}
      </button>
      <button class="astra-btn" data-action="pip" data-tooltip="Picture-in-Picture" aria-label="Picture in picture">
        ${ICONS.pip}
      </button>
      <button class="astra-btn${settings.immersiveMode ? ' astra-active' : ''}" data-action="immersive" data-tooltip="Immersive mode" aria-label="Immersive mode">
        ${ICONS.immersive}
      </button>
      <hr class="astra-divider ">
      <div class="astra-speed-wrap ">
        <button class="astra-btn astra-speed-btn" data-tooltip="Playback speed" aria-label="Playback speed">
          <span class="astra-speed-label">${settings.playbackSpeed}x</span>
        </button>
        <div class="astra-speed-flyout">
          <span class="astra-speed-value">${settings.playbackSpeed}x</span>
          <input type="range" class="astra-speed-slider" min="0" max="${SPEED_STEPS.length - 1}" step="1" value="${speedToSliderIndex(settings.playbackSpeed)}" orient="vertical" aria-label="Playback speed">
          <span class="astra-speed-min">0.25x</span>
        </div>
      </div>
      <div class="astra-drag-handle astra-drag-handle-right" aria-hidden="true">${ICONS.dragHandle}</div>
      <div class="astra-progress-wrap" aria-label="Seek">
        <div class="astra-progress-fill"></div>
      </div>
      <div class="astra-toast" aria-live="polite"></div>
    `;



    el.querySelector('[data-action="playPause"]').addEventListener('click', () => {
      if (!isDragging) togglePlayPause();
    });
    el.querySelector('[data-action="rewind"]').addEventListener('click', () => {
      if (!isDragging) skipBackward();
    });
    el.querySelector('[data-action="forward"]').addEventListener('click', () => {
      if (!isDragging) skipForward();
    });
    el.querySelector('[data-action="prev"]').addEventListener('click', () => {
      if (!isDragging) scrollToPrev();
    });
    el.querySelector('[data-action="next"]').addEventListener('click', () => {
      if (!isDragging) scrollToNext();
    });
    el.querySelector('[data-action="loop"]').addEventListener('click', () => {
      if (!isDragging) toggleLoop();
    });
    el.querySelector('[data-action="pip"]').addEventListener('click', () => {
      if (!isDragging) togglePiP();
    });
    el.querySelector('[data-action="immersive"]').addEventListener('click', () => {
      if (!isDragging) toggleImmersive();
    });
    el.querySelector('[data-action="mute"]').addEventListener('click', () => {
      if (!isDragging) toggleMute();
    });

    const volumeSlider = el.querySelector('.astra-volume-slider');
    const volumeValueLabel = el.querySelector('.astra-volume-value');

    // Initialize volume slider from current video
    const initVideo = getActiveVideo();
    if (initVideo) {
      const vol = Math.round(initVideo.volume * 100);
      volumeSlider.value = initVideo.muted ? 0 : vol;
      volumeValueLabel.textContent = initVideo.muted ? '0%' : `${vol}%`;
    }

    volumeSlider.addEventListener('input', () => {
      const video = getActiveVideo();
      if (!video) return;
      const val = Number(volumeSlider.value);
      video.volume = val / 100;
      if (val === 0) {
        video.muted = true;
      } else if (video.muted) {
        video.muted = false;
      }
      volumeValueLabel.textContent = `${val}%`;
      updateMuteIcon();
      refreshIdleTimer();
    });
    el.querySelector('.astra-progress-wrap').addEventListener('click', (e) => {
      seekFromProgressBar(e);
    });

    const speedSlider = el.querySelector('.astra-speed-slider');
    const speedValueLabel = el.querySelector('.astra-speed-value');

    speedSlider.addEventListener('input', () => {
      const speed = SPEED_STEPS[Number(speedSlider.value)];
      if (speed !== undefined) {
        speedValueLabel.textContent = `${speed}x`;
        setSpeed(speed, false, { silentToast: true, skipAnalytics: true });
      }
      refreshIdleTimer();
    });

    speedSlider.addEventListener('change', () => {
      const speed = SPEED_STEPS[Number(speedSlider.value)];
      if (speed !== undefined) {
        setSpeed(speed, true);
      }
      refreshIdleTimer();
    });

    el.addEventListener('mouseenter', () => {
      refreshIdleTimer();
    });

    el.addEventListener('focusin', () => {
      refreshIdleTimer();
    });

    el.addEventListener('pointerdown', () => {
      refreshIdleTimer();
    });

    document.body.appendChild(el);
    controllerEl = el;

    makeControllerDraggable(el);

    updateControllerA11y();
    positionController();
    updateControllerUi();
  }

  function updatePlayPauseIcon() {
    const btn = controllerEl?.querySelector('[data-action="playPause"]');
    const video = getActiveVideo();
    if (!btn || !video) return;
    const svg = btn.querySelector('svg');
    if (svg) {
      const tmp = document.createElement('div');
      tmp.innerHTML = video.paused ? ICONS.play : ICONS.pause;
      const newSvg = tmp.querySelector('svg');
      if (newSvg) svg.replaceWith(newSvg);
    }
  }

  function updateSpeedUI() {
    if (!controllerEl) return;

    const slider = controllerEl.querySelector('.astra-speed-slider');
    const valueLabel = controllerEl.querySelector('.astra-speed-value');
    const btnLabel = controllerEl.querySelector('.astra-speed-label');
    if (slider) {
      slider.value = speedToSliderIndex(settings.playbackSpeed);
    }
    if (valueLabel) {
      valueLabel.textContent = `${settings.playbackSpeed}x`;
    }
    if (btnLabel) {
      btnLabel.textContent = `${settings.playbackSpeed}x`;
    }
  }

  function updateControllerUi() {
    if (!controllerEl) return;

    const rewind = controllerEl.querySelector('[data-action="rewind"]');
    const forward = controllerEl.querySelector('[data-action="forward"]');
    if (rewind) rewind.setAttribute('data-tooltip', `Rewind ${settings.skipSeconds}s`);
    if (forward) forward.setAttribute('data-tooltip', `Forward ${settings.skipSeconds}s`);

    updatePlayPauseIcon();

    // Sync loop button
    const loopBtn = controllerEl.querySelector('[data-action="loop"]');
    if (loopBtn) loopBtn.classList.toggle('astra-active', loopEnabled);

    // Sync mute button
    updateMuteIcon();

    // Sync PiP button (Document PiP or legacy)
    const pipBtnActive = (pipWindow && !pipWindow.closed) || !!document.pictureInPictureElement;
    const pipBtn = controllerEl.querySelector('[data-action="pip"]');
    if (pipBtn) pipBtn.classList.toggle('astra-active', pipBtnActive);

    // Sync immersive button
    const immersiveBtn = controllerEl.querySelector('[data-action="immersive"]');
    if (immersiveBtn) immersiveBtn.classList.toggle('astra-active', settings.immersiveMode);

    updateSpeedUI();
    updateControllerA11y();
  }

  function showController() {
    createController();
    if (!controllerEl) return;

    controllerEl.classList.add('astra-visible');
    controllerEl.classList.remove('astra-idle');
    isVisible = true;
    positionController();
    refreshIdleTimer();
  }

  function hideController() {
    if (!controllerEl) return;
    controllerEl.classList.remove('astra-visible');
    controllerEl.classList.remove('astra-idle');
    controllerEl.querySelector('.astra-toast')?.classList.remove('astra-toast-visible');
    isVisible = false;
    if (idleTimer) clearTimeout(idleTimer);
    if (boostHoldTimer) clearTimeout(boostHoldTimer);
    deactivateSpeedBoost(true);
    clearAutoNextTimer();
  }

  function attachVideoListeners() {
    // When Document PiP is active, the current video lives in the PiP window's
    // document and won't be found by getActiveVideo() (which searches the main
    // document). Skip reassignment so the timeupdate / ended listeners on the
    // PiP video stay intact — this keeps auto-next working while in PiP.
    if (pipActive && currentVideo) return;

    const video = getActiveVideo();
    if (!video || video === currentVideo) return;

    if (currentVideo) {
      currentVideo.removeEventListener('ended', onVideoEnded);
      currentVideo.removeEventListener('play', onVideoPlay);
      currentVideo.removeEventListener('pause', onVideoPause);
      currentVideo.removeEventListener('timeupdate', onTimeUpdate);
      currentVideo.removeEventListener('enterpictureinpicture', onPiPChange);
      currentVideo.removeEventListener('leavepictureinpicture', onPiPChange);
    }

    currentVideo = video;
    currentVideo.playbackRate = Number(settings.playbackSpeed) || 1;

    currentVideo.addEventListener('ended', onVideoEnded);
    currentVideo.addEventListener('play', onVideoPlay);
    currentVideo.addEventListener('pause', onVideoPause);
    currentVideo.addEventListener('timeupdate', onTimeUpdate);
    currentVideo.addEventListener('enterpictureinpicture', onPiPChange);
    currentVideo.addEventListener('leavepictureinpicture', onPiPChange);

    chrome.runtime.sendMessage({
      type: 'TRACK_ANALYTICS',
      payload: { kind: 'SPEED_SAMPLE', speed: Number(settings.playbackSpeed) || 1 }
    }).catch(() => { });

    videoEndTriggered = false;
    lastVideoTime = 0;
    loopEnabled = false;
    clearAutoNextTimer();
    updateControllerUi();
    syncImmersiveMode();

  }

  function onVideoEnded() {
    if (loopEnabled) {
      const video = getActiveVideo();
      if (video) {
        video.currentTime = 0;
        video.play().catch(() => { });
      }
      return;
    }
    if (settings.autoNextEnabled && !videoEndTriggered) {
      videoEndTriggered = true;
      startAutoNextCountdown();
    }
    updatePlayPauseIcon();

  }

  function onTimeUpdate() {
    const video = currentVideo;
    if (!video) return;

    const duration = video.duration;
    const time = video.currentTime;

    updateProgressBar();

    // Loop mode: if the video loops naturally, restart it
    if (loopEnabled) {
      if (lastVideoTime > duration * 0.85 && time < duration * 0.12) {
        video.currentTime = 0;
        video.play().catch(() => { });
      }
      lastVideoTime = time;
      return;
    }

    if (settings.autoNextEnabled && Number.isFinite(duration) && duration > 0) {
      const delay = Math.max(1, Number(settings.autoNextDelay) || 1);
      const countdownStart = Math.max(duration - delay, duration * 0.5);

      if (time >= countdownStart && !videoEndTriggered) {
        videoEndTriggered = true;
        startAutoNextCountdown();
      }

      if (lastVideoTime > duration * 0.85 && time < duration * 0.12 && !videoEndTriggered) {
        videoEndTriggered = true;
        triggerAutoNext();
      }
    }

    lastVideoTime = time;
  }

  function onVideoPlay() {
    if (!countdownInterval) {
      videoEndTriggered = false;
      lastVideoTime = 0;
    }
    if (currentVideo) {
      currentVideo.playbackRate = Number(settings.playbackSpeed) || 1;
    }
    updatePlayPauseIcon();

  }

  function onVideoPause() {
    updatePlayPauseIcon();

  }

  function onPiPChange() {
    // Handle legacy PiP events (Document PiP is handled in togglePiP/cleanupPip)
    const isLegacyPip = !!document.pictureInPictureElement;
    const isDocPip = pipWindow && !pipWindow.closed;
    pipActive = isLegacyPip || isDocPip;
    const btn = controllerEl?.querySelector('[data-action="pip"]');
    if (btn) btn.classList.toggle('astra-active', pipActive);
    if (!isDocPip) {
      showToast(isLegacyPip ? 'PiP on' : 'PiP off');
      addRipple('pip');
    }
  }

  function extractShortId() {
    if (!isShortsPage()) return null;
    const parts = location.pathname.split('/').filter(Boolean);
    return parts[1] || null;
  }

  function trackShortView() {
    const shortId = extractShortId();
    if (!shortId || shortId === lastShortId) return;

    lastShortId = shortId;
    chrome.runtime.sendMessage({
      type: 'TRACK_ANALYTICS',
      payload: { kind: 'SHORT_VIEW', shortId }
    }).catch(() => { });
  }

  function handleCommandAction(action) {
    if (!isSupportedPageByPath()) return;
    if (isCurrentChannelExcluded()) return;
    refreshIdleTimer();

    switch (action) {
      case 'playPause':
        togglePlayPause();
        break;
      case 'next':
        scrollToNext();
        break;
      case 'prev':
        scrollToPrev();
        break;
      case 'speedUp':
        stepSpeed(1);
        break;
      case 'speedDown':
        stepSpeed(-1);
        break;
      default:
        break;
    }
  }

  function evaluateVisibilityAndVideo() {
    const onSupportedPage = isSupportedPageByPath() && !isCurrentChannelExcluded();
    const shouldRun = onSupportedPage && settings.shortsControllerEnabled
      && (settings.siteMode !== 'all' || hasAnyVideoElement());

    if (shouldRun) {
      showController();
      attachVideoListeners();
      trackShortView();
    } else {
      hideController();
    }

    // Immersive mode runs independently of the controller toggle
    if (onSupportedPage && settings.immersiveMode) {
      // Ensure we have a video reference even if controller is off
      if (!currentVideo) {
        const video = getActiveVideo();
        if (video) {
          currentVideo = video;
        }
      }
      syncImmersiveMode();
    } else {
      destroyImmersiveBackground();
    }

    if (isVisible) {
      positionController();
    }
  }

  function startObservers() {
    if (routeInterval) clearInterval(routeInterval);
    if (observer) observer.disconnect();

    routeInterval = setInterval(() => {
      const pathChanged = location.pathname !== lastPathname;
      if (pathChanged) {
        lastPathname = location.pathname;
        videoEndTriggered = false;
        lastVideoTime = 0;
        clearAutoNextTimer();
      }
      evaluateVisibilityAndVideo();
    }, 700);

    observer = new MutationObserver(() => {
      if (!shouldControllerRun()) return;
      attachVideoListeners();
      positionController();
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function updateSettings(incoming) {
    const previousSpeed = Number(settings.playbackSpeed) || 1;
    settings = { ...settings, ...incoming };
    applyLayoutClasses();

    if ('playbackSpeed' in incoming && Number(settings.playbackSpeed) !== previousSpeed) {
      lastSelectedSpeed = previousSpeed;
    }

    if (controllerEl) {
      updateControllerUi();
    }

    if (currentVideo) {
      currentVideo.playbackRate = Number(settings.playbackSpeed) || 1;
    }

    if (!settings.autoNextEnabled) {
      clearAutoNextTimer();
      videoEndTriggered = false;
    }

    if ('immersiveMode' in incoming) {
      const immersiveBtn = controllerEl?.querySelector('[data-action="immersive"]');
      if (immersiveBtn) immersiveBtn.classList.toggle('astra-active', settings.immersiveMode);
      syncImmersiveMode();
    }

    syncDebugPanel();
    evaluateVisibilityAndVideo();
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'RESET_POSITION') {
      savedPosition = null;
      if (controllerEl) {
        controllerEl.style.left = '';
        controllerEl.style.top = '';
        controllerEl.style.bottom = '';
        controllerEl.style.transform = '';
        positionController();
      }
      return false;
    }

    if (message.type === 'SETTINGS_UPDATED') {
      updateSettings(message.settings || {});
      return false;
    }

    if (message.type === 'TOGGLE_LAYOUT') {
      updateSettings({
        hideSidebar: message.hideSidebar ?? settings.hideSidebar,
        hideNavbar: message.hideNavbar ?? settings.hideNavbar
      });
      return false;
    }

    if (message.type === 'COMMAND_ACTION') {
      handleCommandAction(message.action);
      return false;
    }

    if (message.type === 'GET_DIAGNOSTICS') {
      sendResponse({
        ...diagnostics,
        siteMode: settings.siteMode,
        resilienceMode: settings.resilienceMode,
        channelTokens: getChannelTokens(),
        excluded: isCurrentChannelExcluded()
      });
      return false;
    }

    if (message.type === 'GET_CHANNEL_INFO') {
      sendResponse({
        tokens: getChannelTokens(),
        excluded: isCurrentChannelExcluded()
      });
      return false;
    }

    return false;
  });

  async function init() {
    await loadSettings();
    applyLayoutClasses();
    bindActivityListeners();

    if (shouldControllerRun()) {
      showController();
      attachVideoListeners();
      trackShortView();
    }

    startObservers();
    syncDebugPanel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
