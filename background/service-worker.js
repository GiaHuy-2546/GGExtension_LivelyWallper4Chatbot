/**
 * AuraFlow — Manifest V3 Background Service Worker
 * Initializes default state, updates per-tab extension badge, and coordinates messages.
 */
importScripts('../shared/constants.js', '../shared/storage.js');

async function updateTabBadge(tabId, url) {
  if (!tabId || !url || !/^https?:\/\//i.test(url)) {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    return;
  }
  try {
    const hostname = new URL(url).hostname;
    const state = await AWT.storage.loadState();
    const resolved = AWT.storage.resolveForHost(state, hostname);

    if (resolved.enabled) {
      const accent = (resolved.preset && resolved.preset.colors && resolved.preset.colors.accent) || '#7c6cff';
      await chrome.action.setBadgeText({ tabId, text: 'ON' });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: accent });
    } else {
      await chrome.action.setBadgeText({ tabId, text: '' });
    }
  } catch (_) {
    // Ignore restricted tabs
  }
}

async function refreshAllTabBadges() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id && tab.url) {
        updateTabBadge(tab.id, tab.url);
      }
    }
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(async () => {
  await AWT.storage.ensureInitialized();
  await refreshAllTabBadges();
});

chrome.runtime.onStartup.addListener(async () => {
  await AWT.storage.ensureInitialized();
  await refreshAllTabBadges();
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    updateTabBadge(tabId, tab.url);
  } catch (_) {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    updateTabBadge(tabId, tab.url);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[AWT.STORAGE_KEY]) {
    refreshAllTabBadges();
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'OPEN_STUDIO') {
    const query = msg.query ? `?${msg.query}` : '';
    const studioUrl = chrome.runtime.getURL(`ui/studio.html${query}`);
    chrome.tabs.create({ url: studioUrl }, () => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'REFRESH_BADGES') {
    refreshAllTabBadges().then(() => sendResponse({ ok: true }));
    return true;
  }
});
