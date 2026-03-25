// ASTRO for YouTube™ — Shorts Auto Scroll & Controller (Background Service Worker)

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

const LEGACY_SETTINGS_KEYS = ['autoSkipAds', 'adsSkipped'];
const ALLOWED_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const SETTINGS_KEYS = Object.keys(DEFAULT_SETTINGS);
const ANALYTICS_STORAGE_KEY = 'analyticsState';
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function getDayKey(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const sessionAnalytics = {
  startedAt: Date.now(),
  shortsWatched: 0,
  watchedToday: 0,
  todayKey: getDayKey(),
  speedSampleSum: 0,
  speedSampleCount: 0
};

let analyticsReadyPromise = null;

async function ensureDefaults() {
  const [localSettings, syncSettings] = await Promise.all([
    chrome.storage.local.get(SETTINGS_KEYS),
    chrome.storage.sync.get(SETTINGS_KEYS)
  ]);
  const merged = { ...DEFAULT_SETTINGS, ...syncSettings, ...localSettings };
  const normalized = normalizeSettings(merged);
  await chrome.storage.local.set(normalized);
  await Promise.all([
    chrome.storage.local.remove(LEGACY_SETTINGS_KEYS),
    chrome.storage.sync.remove([...SETTINGS_KEYS, ...LEGACY_SETTINGS_KEYS])
  ]);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeSpeedPresets(value) {
  const parsed = Array.isArray(value)
    ? value
    : String(value || '')
      .split(',')
      .map((item) => Number.parseFloat(item.trim()))
      .filter((num) => Number.isFinite(num));

  const filtered = parsed.filter((speed) => ALLOWED_SPEEDS.includes(speed));
  const unique = [...new Set(filtered)].slice(0, 6);
  return unique.length > 0 ? unique : DEFAULT_SETTINGS.speedPresets;
}

function normalizeExclusions(value) {
  if (!value) return [];
  const list = Array.isArray(value)
    ? value
    : String(value)
      .split(/[\n,]/)
      .map((item) => item.trim());

  return [...new Set(list
    .map((item) => item.toLowerCase())
    .filter(Boolean)
    .slice(0, 200))];
}

function normalizeSettings(input) {
  return {
    ...DEFAULT_SETTINGS,
    ...input,
    autoNextDelay: clamp(Number.parseInt(input.autoNextDelay, 10) || DEFAULT_SETTINGS.autoNextDelay, 1, 15),
    playbackSpeed: ALLOWED_SPEEDS.includes(Number(input.playbackSpeed))
      ? Number(input.playbackSpeed)
      : DEFAULT_SETTINGS.playbackSpeed,
    skipSeconds: clamp(Number.parseInt(input.skipSeconds, 10) || DEFAULT_SETTINGS.skipSeconds, 1, 60),
    speedPresets: normalizeSpeedPresets(input.speedPresets),
    hideSidebar: input.hideSidebar === true,
    hideNavbar: input.hideNavbar === true,
    siteMode: input.siteMode === 'all' ? 'all' : 'shorts',
    excludedChannels: normalizeExclusions(input.excludedChannels),
    resilienceMode: input.resilienceMode !== false,
    accessibilityMode: input.accessibilityMode === true,
    immersiveMode: input.immersiveMode === true,
    videoScale: clamp(Number(input.videoScale) || 1, 0.5, 1.5),
    hideMetadata: input.hideMetadata === true,
    immersiveBlur: clamp(Number(input.immersiveBlur) || 50, 10, 100)
  };
}

function normalizePartialSettings(partial) {
  const clean = {};

  if ('shortsControllerEnabled' in partial) clean.shortsControllerEnabled = partial.shortsControllerEnabled === true;
  if ('autoNextEnabled' in partial) clean.autoNextEnabled = partial.autoNextEnabled === true;
  if ('autoNextDelay' in partial) clean.autoNextDelay = clamp(Number.parseInt(partial.autoNextDelay, 10) || DEFAULT_SETTINGS.autoNextDelay, 1, 15);
  if ('playbackSpeed' in partial) clean.playbackSpeed = ALLOWED_SPEEDS.includes(Number(partial.playbackSpeed)) ? Number(partial.playbackSpeed) : DEFAULT_SETTINGS.playbackSpeed;
  if ('skipSeconds' in partial) clean.skipSeconds = clamp(Number.parseInt(partial.skipSeconds, 10) || DEFAULT_SETTINGS.skipSeconds, 1, 60);
  if ('speedPresets' in partial) clean.speedPresets = normalizeSpeedPresets(partial.speedPresets);
  if ('hideSidebar' in partial) clean.hideSidebar = partial.hideSidebar === true;
  if ('hideNavbar' in partial) clean.hideNavbar = partial.hideNavbar === true;
  if ('siteMode' in partial) clean.siteMode = partial.siteMode === 'all' ? 'all' : 'shorts';
  if ('excludedChannels' in partial) clean.excludedChannels = normalizeExclusions(partial.excludedChannels);
  if ('resilienceMode' in partial) clean.resilienceMode = partial.resilienceMode !== false;
  if ('accessibilityMode' in partial) clean.accessibilityMode = partial.accessibilityMode === true;
  if ('immersiveMode' in partial) clean.immersiveMode = partial.immersiveMode === true;
  if ('videoScale' in partial) clean.videoScale = clamp(Number(partial.videoScale) || 1, 0.5, 1.5);
  if ('hideMetadata' in partial) clean.hideMetadata = partial.hideMetadata === true;
  if ('immersiveBlur' in partial) clean.immersiveBlur = clamp(Number(partial.immersiveBlur) || 50, 10, 100);

  return clean;
}

function getLegacyAnalyticsTotals(watchHistory, todayKey) {
  if (!Array.isArray(watchHistory)) {
    return { legacyTotal: 0, legacyToday: 0 };
  }

  const todayStart = new Date(`${todayKey}T00:00:00`).getTime();
  let legacyTotal = 0;
  let legacyToday = 0;

  for (const item of watchHistory) {
    const shortId = typeof item?.shortId === 'string' ? item.shortId.trim() : '';
    if (!shortId) continue;

    legacyTotal += 1;

    const watchedAt = Number(item?.watchedAt);
    if (Number.isFinite(watchedAt) && watchedAt >= todayStart) {
      legacyToday += 1;
    }
  }

  return { legacyTotal, legacyToday };
}

function normalizeCount(value, fallback = 0) {
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  return fallback;
}

function normalizeAnalytics(input = {}) {
  const startedAtRaw = Number(input.startedAt);
  const startedAt = Number.isFinite(startedAtRaw) && startedAtRaw > 0
    ? Math.floor(startedAtRaw)
    : Date.now();

  const todayKey = DAY_KEY_PATTERN.test(String(input.todayKey || ''))
    ? String(input.todayKey)
    : getDayKey();
  const legacy = getLegacyAnalyticsTotals(input.watchHistory, todayKey);

  const speedSampleSumRaw = Number(input.speedSampleSum);
  const speedSampleCountRaw = Number(input.speedSampleCount);

  return {
    startedAt,
    shortsWatched: normalizeCount(
      input.shortsWatched ?? input.totalWatched,
      legacy.legacyTotal
    ),
    watchedToday: normalizeCount(input.watchedToday, legacy.legacyToday),
    todayKey,
    speedSampleSum: Number.isFinite(speedSampleSumRaw) && speedSampleSumRaw >= 0 ? speedSampleSumRaw : 0,
    speedSampleCount: Number.isFinite(speedSampleCountRaw) && speedSampleCountRaw >= 0
      ? Math.floor(speedSampleCountRaw)
      : 0
  };
}

function applyAnalyticsState(nextState) {
  sessionAnalytics.startedAt = nextState.startedAt;
  sessionAnalytics.shortsWatched = nextState.shortsWatched;
  sessionAnalytics.watchedToday = nextState.watchedToday;
  sessionAnalytics.todayKey = nextState.todayKey;
  sessionAnalytics.speedSampleSum = nextState.speedSampleSum;
  sessionAnalytics.speedSampleCount = nextState.speedSampleCount;
}

function rolloverAnalyticsDay(now = Date.now()) {
  const currentKey = getDayKey(now);
  if (sessionAnalytics.todayKey !== currentKey) {
    sessionAnalytics.todayKey = currentKey;
    sessionAnalytics.watchedToday = 0;
  }
}

async function loadAnalyticsFromStorage() {
  const data = await chrome.storage.local.get(ANALYTICS_STORAGE_KEY);
  const normalized = normalizeAnalytics(data[ANALYTICS_STORAGE_KEY] || {});
  applyAnalyticsState(normalized);
}

function ensureAnalyticsLoaded() {
  if (!analyticsReadyPromise) {
    analyticsReadyPromise = loadAnalyticsFromStorage().catch(() => {
      applyAnalyticsState(normalizeAnalytics({}));
    });
  }
  return analyticsReadyPromise;
}

function persistAnalytics() {
  const payload = {
    startedAt: sessionAnalytics.startedAt,
    shortsWatched: sessionAnalytics.shortsWatched,
    watchedToday: sessionAnalytics.watchedToday,
    todayKey: sessionAnalytics.todayKey,
    speedSampleSum: sessionAnalytics.speedSampleSum,
    speedSampleCount: sessionAnalytics.speedSampleCount
  };
  chrome.storage.local.set({ [ANALYTICS_STORAGE_KEY]: payload }).catch(() => { });
}

function getAnalyticsSnapshot() {
  rolloverAnalyticsDay();

  return {
    ...sessionAnalytics,
    avgSpeed: sessionAnalytics.speedSampleCount > 0
      ? sessionAnalytics.speedSampleSum / sessionAnalytics.speedSampleCount
      : 1,
    sessionSeconds: Math.floor((Date.now() - sessionAnalytics.startedAt) / 1000)
  };
}

function trackAnalytics(payload = {}) {
  if (!payload || typeof payload !== 'object') return;

  if (payload.kind === 'SHORT_VIEW') {
    rolloverAnalyticsDay();
    sessionAnalytics.shortsWatched += 1;
    sessionAnalytics.watchedToday += 1;
    persistAnalytics();
  }

  if (payload.kind === 'SPEED_SAMPLE') {
    const speed = Number(payload.speed);
    if (Number.isFinite(speed) && speed > 0) {
      sessionAnalytics.speedSampleSum += speed;
      sessionAnalytics.speedSampleCount += 1;
      persistAnalytics();
    }
  }
}

function sendSettingsToYoutubeTabs(settings) {
  chrome.tabs.query({ url: 'https://www.youtube.com/*' }, (tabs) => {
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, {
        type: 'SETTINGS_UPDATED',
        settings
      }).catch(() => { });
    }
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureDefaults();
  await ensureAnalyticsLoaded();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureDefaults();
  await ensureAnalyticsLoaded();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SETTINGS') {
    chrome.storage.local.get(SETTINGS_KEYS).then((settings) => {
      const normalized = normalizeSettings(settings);
      sendResponse(normalized);
    });
    return true;
  }

  if (message.type === 'UPDATE_SETTINGS') {
    const partial = normalizePartialSettings(message.settings || {});
    chrome.storage.local.set(partial).then(() => {
      sendSettingsToYoutubeTabs(partial);
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'TRACK_ANALYTICS') {
    ensureAnalyticsLoaded().then(() => {
      trackAnalytics(message.payload);
      sendResponse({ success: true });
    }).catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }

  if (message.type === 'GET_ANALYTICS') {
    ensureAnalyticsLoaded().then(() => {
      sendResponse(getAnalyticsSnapshot());
    }).catch(() => {
      sendResponse(getAnalyticsSnapshot());
    });
    return true;
  }

  if (message.type === 'RESET_ANALYTICS') {
    ensureAnalyticsLoaded().then(() => {
      sessionAnalytics.startedAt = Date.now();
      sessionAnalytics.shortsWatched = 0;
      sessionAnalytics.watchedToday = 0;
      sessionAnalytics.todayKey = getDayKey();
      sessionAnalytics.speedSampleSum = 0;
      sessionAnalytics.speedSampleCount = 0;
      persistAnalytics();
      sendResponse({ success: true });
    }).catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }

  if (message.type === 'RESET_SETTINGS') {
    chrome.storage.local.set(DEFAULT_SETTINGS).then(() => {
      // Also clear saved controller position
      chrome.storage.local.remove('controllerPosition').catch(() => { });
      sendSettingsToYoutubeTabs(DEFAULT_SETTINGS);
      // Tell content scripts to reset controller position
      chrome.tabs.query({ url: 'https://www.youtube.com/*' }, (tabs) => {
        for (const tab of tabs) {
          chrome.tabs.sendMessage(tab.id, { type: 'RESET_POSITION' }).catch(() => { });
        }
      });
      sendResponse({ success: true, settings: DEFAULT_SETTINGS });
    }).catch(() => {
      sendResponse({ success: false });
    });
    return true;
  }

  return false;
});
