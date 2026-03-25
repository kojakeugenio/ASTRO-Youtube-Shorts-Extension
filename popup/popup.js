// ASTRO for YouTube™ — Shorts Auto Scroll & Controller (Popup Script)

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

const PROFILE_PRESETS = {
  normal: {
    shortsControllerEnabled: true,
    hideSidebar: false,
    hideNavbar: false,
    immersiveMode: false,
    siteMode: 'shorts'
  },
  focus: {
    shortsControllerEnabled: true,
    hideSidebar: true,
    hideNavbar: true,
    immersiveMode: false,
    siteMode: 'shorts'
  },
  immersive: {
    shortsControllerEnabled: true,
    hideSidebar: true,
    hideNavbar: true,
    immersiveMode: true,
    siteMode: 'shorts'
  }
};

let state = null;
const refs = {};

function t(key) {
  const localized = chrome.i18n?.getMessage(key);
  return localized || '';
}

function localizeDocument() {
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    const text = t(key);
    if (text) node.textContent = text;
  });
}

function formatSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  if (mins < 60) return `${mins}m ${rem}s`;
  const hours = Math.floor(mins / 60);
  const leftMins = mins % 60;
  return `${hours}h ${leftMins}m`;
}

function formatSession(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0m';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const leftMins = mins % 60;
  return `${hours}h ${leftMins}m`;
}

function getElements() {
  refs.shortsControllerEnabled = document.getElementById('shortsControllerEnabled');
  refs.autoNextEnabled = document.getElementById('autoNextEnabled');
  refs.hideSidebar = document.getElementById('hideSidebar');
  refs.hideNavbar = document.getElementById('hideNavbar');
  refs.resilienceMode = document.getElementById('resilienceMode');
  refs.accessibilityMode = document.getElementById('accessibilityMode');
  refs.immersiveMode = document.getElementById('immersiveMode');

  refs.autoNextDelayRange = document.getElementById('autoNextDelayRange');
  refs.autoNextDelayInput = document.getElementById('autoNextDelayInput');
  refs.skipSecondsRange = document.getElementById('skipSecondsRange');
  refs.skipSecondsInput = document.getElementById('skipSecondsInput');

  refs.videoScaleRange = document.getElementById('videoScaleRange');
  refs.videoScaleValue = document.getElementById('videoScaleValue');
  refs.immersiveBlurRange = document.getElementById('immersiveBlurRange');
  refs.immersiveBlurValue = document.getElementById('immersiveBlurValue');

  refs.speedPreset1 = document.getElementById('speedPreset1');
  refs.speedPreset2 = document.getElementById('speedPreset2');
  refs.speedPreset3 = document.getElementById('speedPreset3');

  refs.siteModeShorts = document.getElementById('siteModeShorts');
  refs.siteModeAll = document.getElementById('siteModeAll');

  refs.channelExclusions = document.getElementById('channelExclusions');
  refs.saveExclusions = document.getElementById('saveExclusions');
  refs.resetSettings = document.getElementById('resetSettings');
  refs.resetAnalytics = document.getElementById('resetAnalytics');

  refs.metricToday = document.getElementById('metricToday');
  refs.metricShorts = document.getElementById('metricShorts');
  refs.metricSpeed = document.getElementById('metricSpeed');
  refs.metricSession = document.getElementById('metricSession');
}

function createSpeedOption(speed) {
  const option = document.createElement('option');
  option.value = String(speed);
  option.textContent = `${speed}x`;
  return option;
}

function renderSpeedOptions() {
  [refs.speedPreset1, refs.speedPreset2, refs.speedPreset3].forEach((select) => {
    select.innerHTML = '';
    SPEED_OPTIONS.forEach((speed) => {
      select.appendChild(createSpeedOption(speed));
    });
  });
}

function syncRangePair(rangeInput, numberInput, value) {
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) return;
  rangeInput.value = String(parsed);
  numberInput.value = String(parsed);
}

function currentPresetArray() {
  return [refs.speedPreset1, refs.speedPreset2, refs.speedPreset3]
    .map((select) => Number.parseFloat(select.value))
    .filter((value) => Number.isFinite(value));
}

function normalizeExclusionsText(value) {
  const list = String(value || '')
    .split(/\n|,/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(list)];
}

async function updateSettings(partial) {
  state = { ...state, ...partial };
  await chrome.runtime.sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: partial
  });
}

function hydrateSettingsToUi() {
  if (!state) return;

  refs.shortsControllerEnabled.checked = state.shortsControllerEnabled === true;
  refs.autoNextEnabled.checked = state.autoNextEnabled === true;
  refs.hideSidebar.checked = state.hideSidebar === true;
  refs.hideNavbar.checked = state.hideNavbar === true;
  refs.resilienceMode.checked = state.resilienceMode !== false;
  refs.accessibilityMode.checked = state.accessibilityMode === true;
  refs.immersiveMode.checked = state.immersiveMode === true;

  syncRangePair(refs.autoNextDelayRange, refs.autoNextDelayInput, state.autoNextDelay || 3);
  syncRangePair(refs.skipSecondsRange, refs.skipSecondsInput, state.skipSeconds || 5);

  const scale = Number(state.videoScale) || 1;
  refs.videoScaleRange.value = String(scale);
  refs.videoScaleValue.textContent = scale.toFixed(2);

  const blur = Number(state.immersiveBlur) || 50;
  refs.immersiveBlurRange.value = String(blur);
  refs.immersiveBlurValue.textContent = String(blur);

  const presets = Array.isArray(state.speedPresets) && state.speedPresets.length > 0
    ? state.speedPresets
    : [1, 1.25, 1.5];

  refs.speedPreset1.value = String(presets[0] ?? 1);
  refs.speedPreset2.value = String(presets[1] ?? presets[0] ?? 1.25);
  refs.speedPreset3.value = String(presets[2] ?? presets[1] ?? 1.5);

  refs.siteModeShorts.checked = state.siteMode !== 'all';
  refs.siteModeAll.checked = state.siteMode === 'all';

  refs.channelExclusions.value = (state.excludedChannels || []).join('\n');

  updateProfileActiveState();
}

function updateProfileActiveState() {
  const profileButtons = document.querySelectorAll('.profile-btn');

  profileButtons.forEach((btn) => {
    const preset = PROFILE_PRESETS[btn.dataset.profile];
    if (!preset) {
      btn.classList.remove('active');
      return;
    }

    const matches = Object.keys(preset).every(
      (key) => state[key] === preset[key]
    );
    btn.classList.toggle('active', matches);
  });
}

async function refreshAnalytics() {
  try {
    const metrics = await chrome.runtime.sendMessage({ type: 'GET_ANALYTICS' });
    refs.metricToday.textContent = String(metrics?.watchedToday || 0);
    refs.metricShorts.textContent = String(metrics?.shortsWatched || 0);
    refs.metricSpeed.textContent = `${Number(metrics?.avgSpeed || 1).toFixed(2)}x`;
    refs.metricSession.textContent = formatSession(metrics?.sessionSeconds || 0);
  } catch {
    refs.metricToday.textContent = '-';
    refs.metricShorts.textContent = '-';
    refs.metricSpeed.textContent = '-';
    refs.metricSession.textContent = '-';
  }
}

function setupCollapsiblePanels() {
  document.querySelectorAll('.panel-toggle').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const panel = toggle.closest('.collapsible');
      if (!panel) return;
      const isOpen = panel.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
  });
}

function bindEvents() {
  refs.shortsControllerEnabled.addEventListener('change', async () => {
    await updateSettings({ shortsControllerEnabled: refs.shortsControllerEnabled.checked });
  });

  refs.autoNextEnabled.addEventListener('change', async () => {
    await updateSettings({ autoNextEnabled: refs.autoNextEnabled.checked });
  });

  refs.hideSidebar.addEventListener('change', async () => {
    await updateSettings({ hideSidebar: refs.hideSidebar.checked });
  });

  refs.hideNavbar.addEventListener('change', async () => {
    await updateSettings({ hideNavbar: refs.hideNavbar.checked });
  });

  refs.resilienceMode.addEventListener('change', async () => {
    await updateSettings({ resilienceMode: refs.resilienceMode.checked });
  });

  refs.accessibilityMode.addEventListener('change', async () => {
    await updateSettings({ accessibilityMode: refs.accessibilityMode.checked });
  });

  refs.immersiveMode.addEventListener('change', async () => {
    await updateSettings({ immersiveMode: refs.immersiveMode.checked });
  });

  // Auto-next delay
  refs.autoNextDelayRange.addEventListener('input', () => {
    refs.autoNextDelayInput.value = refs.autoNextDelayRange.value;
  });
  refs.autoNextDelayRange.addEventListener('change', async () => {
    const value = Number.parseInt(refs.autoNextDelayRange.value, 10) || 3;
    await updateSettings({ autoNextDelay: value });
  });
  refs.autoNextDelayInput.addEventListener('change', async () => {
    let value = Number.parseInt(refs.autoNextDelayInput.value, 10) || 3;
    value = Math.max(1, Math.min(15, value));
    syncRangePair(refs.autoNextDelayRange, refs.autoNextDelayInput, value);
    await updateSettings({ autoNextDelay: value });
  });

  // Skip seconds
  refs.skipSecondsRange.addEventListener('input', () => {
    refs.skipSecondsInput.value = refs.skipSecondsRange.value;
  });
  refs.skipSecondsRange.addEventListener('change', async () => {
    const value = Number.parseInt(refs.skipSecondsRange.value, 10) || 5;
    await updateSettings({ skipSeconds: value });
  });
  refs.skipSecondsInput.addEventListener('change', async () => {
    let value = Number.parseInt(refs.skipSecondsInput.value, 10) || 5;
    value = Math.max(1, Math.min(60, value));
    syncRangePair(refs.skipSecondsRange, refs.skipSecondsInput, value);
    await updateSettings({ skipSeconds: value });
  });

  // Video scale
  refs.videoScaleRange.addEventListener('input', () => {
    refs.videoScaleValue.textContent = Number(refs.videoScaleRange.value).toFixed(2);
  });
  refs.videoScaleRange.addEventListener('change', async () => {
    const value = Number(refs.videoScaleRange.value) || 1;
    await updateSettings({ videoScale: value });
  });

  // Immersive blur
  refs.immersiveBlurRange.addEventListener('input', () => {
    refs.immersiveBlurValue.textContent = String(Math.round(Number(refs.immersiveBlurRange.value)));
  });
  refs.immersiveBlurRange.addEventListener('change', async () => {
    const value = Math.round(Number(refs.immersiveBlurRange.value)) || 50;
    await updateSettings({ immersiveBlur: value });
  });

  // Speed presets
  [refs.speedPreset1, refs.speedPreset2, refs.speedPreset3].forEach((select) => {
    select.addEventListener('change', async () => {
      const presets = currentPresetArray();
      await updateSettings({ speedPresets: presets });
      state.speedPresets = presets;
      updateProfileActiveState();
    });
  });

  // Site mode
  refs.siteModeShorts.addEventListener('change', async () => {
    if (!refs.siteModeShorts.checked) return;
    await updateSettings({ siteMode: 'shorts' });
    updateProfileActiveState();
  });

  refs.siteModeAll.addEventListener('change', async () => {
    if (!refs.siteModeAll.checked) return;
    await updateSettings({ siteMode: 'all' });
    updateProfileActiveState();
  });

  // Exclusions
  refs.saveExclusions.addEventListener('click', async () => {
    const exclusions = normalizeExclusionsText(refs.channelExclusions.value);
    await updateSettings({ excludedChannels: exclusions });
    state.excludedChannels = exclusions;
    refs.channelExclusions.value = exclusions.join('\n');
  });

  // Profiles
  document.querySelectorAll('.profile-btn').forEach((button) => {
    button.addEventListener('click', async () => {
      const preset = PROFILE_PRESETS[button.dataset.profile];
      if (!preset) return;
      await updateSettings(preset);
      state = { ...state, ...preset };
      hydrateSettingsToUi();
    });
  });

  // Reset
  refs.resetSettings.addEventListener('click', async () => {
    if (!confirm('Reset all settings to defaults?')) return;
    const response = await chrome.runtime.sendMessage({ type: 'RESET_SETTINGS' });
    if (response?.success && response.settings) {
      state = { ...state, ...response.settings };
      hydrateSettingsToUi();
    }
  });

  refs.resetAnalytics.addEventListener('click', async () => {
    if (!confirm('Reset all analytics data?')) return;
    await chrome.runtime.sendMessage({ type: 'RESET_ANALYTICS' });
    await refreshAnalytics();
  });

  // About link - open in new tab
  document.querySelectorAll('.dev-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: link.href });
    });
  });
}

async function init() {
  localizeDocument();
  getElements();
  renderSpeedOptions();
  setupCollapsiblePanels();

  state = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
  hydrateSettingsToUi();
  bindEvents();

  await refreshAnalytics();
}

document.addEventListener('DOMContentLoaded', () => {
  init().catch(() => { });
});
