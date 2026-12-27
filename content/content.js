/**
 * AuraFlow — Content Script
 * Resolves per-site activation, injects CSP-safe wallpaper iframe,
 * applies dynamic CSS theme tokens, and reacts live to storage & video color changes.
 */
(function () {
  // Never run inside our own extension iframe
  const extOrigin = chrome.runtime.getURL('').replace(/\/$/, '');
  if (window.location.origin === extOrigin) return;
  // Avoid running inside nested third-party iframes (only top-level pages)
  if (window.top !== window) return;

  const IFRAME_ID = 'awt-wallpaper-iframe';
  let currentResolution = null;
  let iframeEl = null;
  let iframeReady = false;
  let domObserver = null;

  function applyColorVariables(colors, visual) {
    const root = document.documentElement;
    const c = { ...AWT.DEFAULT_COLORS, ...(colors || {}) };
    const v = { ...AWT.DEFAULT_VISUAL, ...(visual || {}) };

    const accentRgb = AWT.hexToRgb(c.accent);
    const accent2Rgb = AWT.hexToRgb(c.accentSecondary);
    const surfRgb = AWT.hexToRgb(c.surfaceTint);
    const borderRgb = AWT.hexToRgb(c.borderTint);
    const bubbleRgb = AWT.hexToRgb(c.userBubbleTint);

    const surfAlpha = Math.max(0.12, Math.min(0.95, v.surfaceOpacity));
    const sideAlpha = Math.max(0.15, Math.min(0.96, v.sidebarOpacity));
    const strongAlpha = Math.min(0.94, surfAlpha + 0.16);
    const softAlpha = Math.max(0.12, surfAlpha - 0.16);
    const isLight = c.baseTone === 'light';

    root.classList.toggle('awt-tone-light', isLight);
    root.classList.toggle('awt-tone-dark', !isLight);

    const vars = {
      '--awt-accent': c.accent,
      '--awt-accent-rgb': `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`,
      '--awt-accent-hsl': AWT.hexToHslChannels(c.accent),
      '--awt-accent-soft': `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${isLight ? 0.16 : 0.22})`,
      '--awt-accent-glow': `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${isLight ? 0.28 : 0.42})`,
      '--awt-accent-2': c.accentSecondary,
      '--awt-accent-2-rgb': `${accent2Rgb.r}, ${accent2Rgb.g}, ${accent2Rgb.b}`,

      '--awt-surface-rgb': `${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}`,
      '--awt-surface': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${surfAlpha.toFixed(2)})`,
      '--awt-surface-strong': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${strongAlpha.toFixed(2)})`,
      '--awt-surface-soft': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${softAlpha.toFixed(2)})`,
      '--awt-sidebar': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${sideAlpha.toFixed(2)})`,
      '--awt-composer': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.9, surfAlpha + 0.12).toFixed(2)})`,
      '--awt-code-bg': isLight
        ? `rgba(${Math.max(0, surfRgb.r - 12)}, ${Math.max(0, surfRgb.g - 12)}, ${Math.max(0, surfRgb.b - 10)}, 0.88)`
        : `rgba(${Math.max(0, surfRgb.r - 6)}, ${Math.max(0, surfRgb.g - 6)}, ${Math.max(0, surfRgb.b - 6)}, 0.84)`,
      '--awt-overlay-bg': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, 0.92)`,

      '--awt-border': `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${isLight ? 0.28 : 0.26})`,
      '--awt-border-strong': `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${isLight ? 0.48 : 0.48})`,

      '--awt-text-primary': c.textPrimary,
      '--awt-text-secondary': c.textSecondary,
      '--awt-user-bubble': `rgba(${bubbleRgb.r}, ${bubbleRgb.g}, ${bubbleRgb.b}, ${Math.min(0.88, surfAlpha + 0.14).toFixed(2)})`,
      '--awt-blur': `${Math.max(0, Math.min(40, v.glassBlur))}px`
    };

    for (const [key, val] of Object.entries(vars)) {
      root.style.setProperty(key, val);
    }
  }

  function clearColorVariables() {
    const root = document.documentElement;
    const keys = [
      '--awt-accent', '--awt-accent-rgb', '--awt-accent-hsl', '--awt-accent-soft', '--awt-accent-glow',
      '--awt-accent-2', '--awt-accent-2-rgb', '--awt-surface-rgb', '--awt-surface', '--awt-surface-strong',
      '--awt-surface-soft', '--awt-sidebar', '--awt-composer', '--awt-code-bg', '--awt-overlay-bg',
      '--awt-border', '--awt-border-strong', '--awt-text-primary', '--awt-text-secondary',
      '--awt-user-bubble', '--awt-blur'
    ];
    for (const k of keys) {
      root.style.removeProperty(k);
    }
  }

  function postToIframe(payload) {
    if (iframeEl && iframeEl.contentWindow) {
      try {
        iframeEl.contentWindow.postMessage(payload, extOrigin);
      } catch (_) {}
    }
  }

  function ensureIframe(preset) {
    const root = document.documentElement;
    if (!root) return;

    let existing = document.getElementById(IFRAME_ID);
    if (!existing) {
      existing = document.createElement('iframe');
      existing.id = IFRAME_ID;
      existing.setAttribute('aria-hidden', 'true');
      existing.setAttribute('tabindex', '-1');
      existing.allow = 'autoplay';
      existing.src = chrome.runtime.getURL(`wallpaper/wallpaper.html?presetId=${encodeURIComponent(preset.id)}`);
      iframeReady = false;
      existing.addEventListener('load', () => {
        iframeReady = true;
        if (currentResolution && currentResolution.enabled && currentResolution.preset) {
          postToIframe({ type: 'AWT_APPLY_PRESET', preset: currentResolution.preset });
          postToIframe({ type: 'AWT_VISIBILITY', hidden: document.hidden });
        }
      });
      root.prepend(existing);
    }
    iframeEl = existing;
    if (iframeReady) {
      postToIframe({ type: 'AWT_APPLY_PRESET', preset });
    }
  }

  function removeIframe() {
    const existing = document.getElementById(IFRAME_ID);
    if (existing) existing.remove();
    iframeEl = null;
    iframeReady = false;
  }

  function startObserver() {
    if (domObserver) return;
    domObserver = new MutationObserver(() => {
      if (currentResolution && currentResolution.enabled && currentResolution.preset) {
        if (!document.getElementById(IFRAME_ID)) {
          ensureIframe(currentResolution.preset);
        }
      }
    });
    if (document.documentElement) {
      domObserver.observe(document.documentElement, { childList: true });
    }
  }

  function stopObserver() {
    if (domObserver) {
      domObserver.disconnect();
      domObserver = null;
    }
  }

  function setSiteClasses(active, siteType) {
    const root = document.documentElement;
    if (!root) return;
    const toRemove = [...root.classList].filter((cls) => cls.startsWith('awt-site-'));
    toRemove.forEach((cls) => root.classList.remove(cls));

    if (active) {
      root.classList.add('awt-active');
      root.classList.add(`awt-site-${siteType || 'generic'}`);
    } else {
      root.classList.remove('awt-active', 'awt-tone-dark', 'awt-tone-light');
    }
  }

  function applyResolution(resolution) {
    currentResolution = resolution;
    if (!resolution || !resolution.enabled || !resolution.preset) {
      stopObserver();
      setSiteClasses(false, null);
      clearColorVariables();
      removeIframe();
      return;
    }

    setSiteClasses(true, resolution.siteType);
    applyColorVariables(resolution.preset.colors, resolution.preset.visual);
    ensureIframe(resolution.preset);
    startObserver();
  }

  async function refreshFromStorage() {
    try {
      const state = await AWT.storage.loadState();
      const resolution = AWT.storage.resolveForHost(state, window.location.hostname);
      applyResolution(resolution);
    } catch (_) {}
  }

  // Receive live-synced video frame colors and ready handshake from wallpaper iframe
  window.addEventListener('message', (event) => {
    if (event.origin !== extOrigin) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'AWT_WALLPAPER_READY') {
      iframeReady = true;
      if (currentResolution && currentResolution.enabled && currentResolution.preset) {
        postToIframe({ type: 'AWT_APPLY_PRESET', preset: currentResolution.preset });
        postToIframe({ type: 'AWT_VISIBILITY', hidden: document.hidden });
      }
    } else if (data.type === 'AWT_LIVE_COLORS' && data.colors) {
      if (currentResolution && currentResolution.enabled && currentResolution.preset) {
        applyColorVariables(data.colors, currentResolution.preset.visual);
      }
    }
  });

  // Sync tab visibility so video pauses cleanly when tab is hidden
  document.addEventListener('visibilitychange', () => {
    postToIframe({ type: 'AWT_VISIBILITY', hidden: document.hidden });
  });

  // React immediately when user toggles settings, sliders, or presets in Popup/Studio
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[AWT.STORAGE_KEY]) {
      refreshFromStorage();
    }
  });

  // Allow direct preview messages from Popup/Studio if needed
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (msg.type === 'AWT_PING') {
      sendResponse({
        ok: true,
        host: window.location.hostname,
        enabled: Boolean(currentResolution && currentResolution.enabled),
        siteType: currentResolution ? currentResolution.siteType : AWT.detectSiteType(window.location.hostname)
      });
    }
  });

  refreshFromStorage();
})();
