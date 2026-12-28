/**
 * AuraFlow — Extension-Origin Wallpaper Renderer
 * Directly reads local Blob from IndexedDB without host-page CSP issues,
 * manages video playback/pause, and streams optional Live Sync color updates.
 */
(function () {
  const auroraEl = document.getElementById('awt-aurora');
  const videoEl = document.getElementById('awt-video');
  const imageEl = document.getElementById('awt-image');
  const dimEl = document.getElementById('awt-dim');

  let currentPreset = null;
  let currentPerfMode = false;
  let currentObjectUrl = null;
  let currentMediaSignature = '';
  let parentHidden = false;
  let liveSyncTimer = null;

  function revokeObjectUrl() {
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  }

  function clearMedia() {
    videoEl.classList.remove('is-visible');
    imageEl.classList.remove('is-visible');
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    imageEl.removeAttribute('src');
    revokeObjectUrl();
    currentMediaSignature = '';
  }

  function applyVisualFilters(preset) {
    const v = { ...AWT.DEFAULT_VISUAL, ...(preset.visual || {}) };
    const c = { ...AWT.DEFAULT_COLORS, ...(preset.colors || {}) };
    const stops = (preset.wallpaper && preset.wallpaper.gradientStops) || ['#0d1026', '#1f1647', '#0e2c4a', '#2b133d'];

    auroraEl.style.setProperty('--g0', stops[0] || '#0d1026');
    auroraEl.style.setProperty('--g1', stops[1] || '#1f1647');
    auroraEl.style.setProperty('--g2', stops[2] || '#0e2c4a');
    auroraEl.style.setProperty('--g3', stops[3] || '#2b133d');
    auroraEl.classList.toggle('is-animated', !currentPerfMode && v.animatedGradientFallback !== false);

    // In Smooth/Performance mode, skip full-frame GPU CSS filter shader when near default
    const isNearDefaultFilter =
      Math.abs(v.videoBrightness - 1) < 0.05 &&
      Math.abs(v.videoSaturation - 1) < 0.12 &&
      Math.abs(v.videoContrast - 1) < 0.05;
    const filterCss =
      currentPerfMode && isNearDefaultFilter
        ? 'none'
        : `brightness(${v.videoBrightness}) saturate(${v.videoSaturation}) contrast(${v.videoContrast})`;
    videoEl.style.filter = filterCss;
    imageEl.style.filter = filterCss;

    const dimBase = c.baseTone === 'light' ? '248, 250, 252' : '6, 8, 16';
    dimEl.style.background = `rgba(${dimBase}, ${Math.max(0, Math.min(0.9, v.videoDim))})`;

    if (videoEl.readyState >= 1) {
      try {
        videoEl.playbackRate = Math.max(0.25, Math.min(2.0, v.playbackRate || 1.0));
      } catch (_) {}
    }

    syncPlaybackState();
  }

  function syncPlaybackState() {
    if (!currentPreset) return;
    const pauseWhenHidden = currentPreset.visual ? currentPreset.visual.pauseWhenHidden !== false : true;
    const isHidden = parentHidden || document.hidden;

    if (videoEl.classList.contains('is-visible')) {
      if (pauseWhenHidden && isHidden) {
        if (!videoEl.paused) videoEl.pause();
      } else {
        if (videoEl.paused) {
          videoEl.play().catch(() => {});
        }
      }
    }
  }

  function stopLiveSync() {
    if (liveSyncTimer) {
      clearInterval(liveSyncTimer);
      liveSyncTimer = null;
    }
  }

  function syncLiveColorSampling() {
    stopLiveSync();
    if (!currentPreset || currentPerfMode) return;
    if (currentPreset.themeMode !== 'auto' || !currentPreset.liveVideoSync) return;

    const sampleNow = () => {
      if (parentHidden || document.hidden) return;
      if (!videoEl.classList.contains('is-visible') || videoEl.paused || videoEl.readyState < 2) return;
      const baseTone = (currentPreset.colors && currentPreset.colors.baseTone) || 'dark';
      const extracted = AWT.palette.extractFromElement(videoEl, baseTone);
      if (extracted && extracted.colors && window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'AWT_LIVE_COLORS',
            colors: extracted.colors
          },
          '*'
        );
      }
    };

    liveSyncTimer = setInterval(sampleNow, 2400);
    setTimeout(sampleNow, 600);
  }

  async function applyWallpaperMedia(preset) {
    const wp = preset.wallpaper || { type: 'gradient' };
    const sig = `${wp.type}|${wp.mediaId || ''}|${wp.mediaKind || ''}|${wp.url || ''}`;
    if (sig === currentMediaSignature) {
      applyVisualFilters(preset);
      syncLiveColorSampling();
      return;
    }

    clearMedia();
    currentMediaSignature = sig;
    applyVisualFilters(preset);

    if (wp.type === 'local' && wp.mediaId) {
      try {
        const record = await AWT.idb.getMedia(wp.mediaId);
        if (!record || !record.blob) {
          return; // Falls back gracefully to animated aurora gradient
        }
        currentObjectUrl = URL.createObjectURL(record.blob);
        const kind = wp.mediaKind || record.kind || (record.mimeType && record.mimeType.startsWith('image/') ? 'image' : 'video');
        if (kind === 'image') {
          imageEl.onload = () => imageEl.classList.add('is-visible');
          imageEl.src = currentObjectUrl;
        } else {
          videoEl.muted = true;
          videoEl.loop = true;
          videoEl.playsInline = true;
          videoEl.onloadeddata = () => {
            videoEl.classList.add('is-visible');
            applyVisualFilters(preset);
            syncPlaybackState();
            syncLiveColorSampling();
          };
          videoEl.src = currentObjectUrl;
          videoEl.load();
          videoEl.play().catch(() => {});
        }
      } catch (_) {
        // Fallback to aurora
      }
    } else if (wp.type === 'url' && wp.url) {
      const url = wp.url.trim();
      const isImage = wp.mediaKind === 'image' || /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(url);
      if (isImage) {
        imageEl.onload = () => imageEl.classList.add('is-visible');
        imageEl.src = url;
      } else {
        videoEl.muted = true;
        videoEl.loop = true;
        videoEl.playsInline = true;
        videoEl.crossOrigin = 'anonymous';
        videoEl.onerror = () => {
          // Retry without crossOrigin if server rejects CORS anonymous requests
          if (videoEl.crossOrigin) {
            videoEl.removeAttribute('crossorigin');
            videoEl.src = url;
            videoEl.load();
            videoEl.play().catch(() => {});
          }
        };
        videoEl.onloadeddata = () => {
          videoEl.classList.add('is-visible');
          applyVisualFilters(preset);
          syncPlaybackState();
          syncLiveColorSampling();
        };
        videoEl.src = url;
        videoEl.load();
        videoEl.play().catch(() => {});
      }
    }

    syncLiveColorSampling();
  }

  function applyPreset(preset, perfMode = false) {
    if (!preset) return;
    currentPreset = preset;
    currentPerfMode = Boolean(perfMode);
    applyWallpaperMedia(preset);
  }

  // Listen to parent content.js messages (preset updates & tab visibility)
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'AWT_APPLY_PRESET' && data.preset) {
      applyPreset(data.preset, Boolean(data.perfMode));
    } else if (data.type === 'AWT_VISIBILITY') {
      parentHidden = Boolean(data.hidden);
      syncPlaybackState();
    }
  });

  document.addEventListener('visibilitychange', syncPlaybackState);

  // Also bootstrap from chrome.storage.local directly using query param presetId
  async function bootstrap() {
    try {
      const params = new URLSearchParams(window.location.search);
      const presetId = params.get('presetId');
      const res = await new Promise((resolve) =>
        chrome.storage.local.get([AWT.STORAGE_KEY], (r) => resolve(r[AWT.STORAGE_KEY]))
      );
      if (res && Array.isArray(res.presets)) {
        const target =
          res.presets.find((p) => p.id === presetId) ||
          res.presets.find((p) => p.id === res.activePresetId) ||
          res.presets[0];
        if (target) applyPreset(target);
      }
    } catch (_) {}

    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'AWT_WALLPAPER_READY' }, '*');
    }
  }

  window.addEventListener('beforeunload', () => {
    stopLiveSync();
    revokeObjectUrl();
  });

  bootstrap();
})();
