/**
 * AuraFlow — Shared UI Controller for Popup & Full-Page Theme Studio
 */
(function () {
  const mode = document.body.dataset.mode || 'popup';
  const isStudio = mode === 'studio';

  let state = null;
  let currentTabHost = null;
  let activePreviewObjectUrl = null;
  let currentPreviewMediaKey = '';
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function showToast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function applyUiAccent(_preset) {
    // Keep the extension UI palette clean, bright, and consistent (no neon overrides)
  }

  // ---------------------------------------------------------------------------
  // Preview Media & Studio Live Mockup Renderer
  // ---------------------------------------------------------------------------
  async function renderWallpaperPreviews(preset) {
    const wp = preset.wallpaper || { type: 'gradient' };
    const v = { ...AWT.DEFAULT_VISUAL, ...(preset.visual || {}) };
    const c = { ...AWT.DEFAULT_COLORS, ...(preset.colors || {}) };
    const stops = wp.gradientStops || ['#0d1026', '#1f1647', '#0e2c4a', '#2b133d'];

    const miniBox = $('wp-mini-preview');
    const miniVideo = $('wp-mini-video');
    const miniImg = $('wp-mini-img');
    const miniLabel = $('wp-mini-label');

    const gradCss = `linear-gradient(135deg, ${stops[0]}, ${stops[1]}, ${stops[2]})`;
    if (miniBox) miniBox.style.background = gradCss;

    const studioBg = $('preview-bg');
    const studioVideo = $('preview-video');
    const studioImg = $('preview-img');
    const studioDim = $('preview-dim');
    const studioFrame = $('studio-preview-frame');

    if (studioBg) studioBg.style.background = gradCss;

    // Update live mockup CSS vars in Studio
    if (studioFrame) {
      const accentRgb = AWT.hexToRgb(c.accent);
      const surfRgb = AWT.hexToRgb(c.surfaceTint);
      const borderRgb = AWT.hexToRgb(c.borderTint);
      const bubbleRgb = AWT.hexToRgb(c.userBubbleTint);
      const isLight = c.baseTone === 'light';

      studioFrame.style.setProperty('--p-accent', c.accent);
      studioFrame.style.setProperty('--p-accent-2', c.accentSecondary);
      studioFrame.style.setProperty('--p-accent-soft', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.22)`);
      studioFrame.style.setProperty('--p-surface', `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${v.surfaceOpacity})`);
      studioFrame.style.setProperty('--p-surface-soft', `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.max(0.12, v.surfaceOpacity - 0.18)})`);
      studioFrame.style.setProperty('--p-sidebar', `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${v.sidebarOpacity})`);
      studioFrame.style.setProperty('--p-composer', `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.9, v.surfaceOpacity + 0.12)})`);
      studioFrame.style.setProperty('--p-code-bg', isLight ? 'rgba(235, 240, 250, 0.88)' : 'rgba(8, 10, 20, 0.84)');
      studioFrame.style.setProperty('--p-border', `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, 0.3)`);
      studioFrame.style.setProperty('--p-text-primary', c.textPrimary);
      studioFrame.style.setProperty('--p-text-secondary', c.textSecondary);
      studioFrame.style.setProperty('--p-user-bubble', `rgba(${bubbleRgb.r}, ${bubbleRgb.g}, ${bubbleRgb.b}, ${Math.min(0.88, v.surfaceOpacity + 0.14)})`);
      studioFrame.style.setProperty('--p-blur', `${v.glassBlur}px`);

      const dimBase = isLight ? '248, 250, 252' : '6, 8, 16';
      if (studioDim) studioDim.style.background = `rgba(${dimBase}, ${v.videoDim})`;

      const codeAccent = $('preview-code-accent');
      if (codeAccent) codeAccent.textContent = c.accent;
      const modeBadge = $('preview-mode-badge');
      if (modeBadge) {
        modeBadge.textContent = preset.themeMode === 'auto'
          ? (preset.liveVideoSync ? 'Auto + Live Sync' : 'Auto Theme')
          : 'Manual Theme';
      }
    }

    const filterCss = `brightness(${v.videoBrightness}) saturate(${v.videoSaturation}) contrast(${v.videoContrast})`;
    [miniVideo, miniImg, studioVideo, studioImg].forEach((el) => {
      if (el) el.style.filter = filterCss;
    });
    [miniVideo, studioVideo].forEach((el) => {
      if (el && el.readyState >= 1) {
        try { el.playbackRate = v.playbackRate || 1.0; } catch (_) {}
      }
    });

    const mediaKey = `${wp.type}|${wp.mediaId || ''}|${wp.mediaKind || ''}|${wp.url || ''}`;
    if (mediaKey === currentPreviewMediaKey) return;
    currentPreviewMediaKey = mediaKey;

    if (activePreviewObjectUrl) {
      URL.revokeObjectURL(activePreviewObjectUrl);
      activePreviewObjectUrl = null;
    }

    const hideAll = () => {
      if (miniVideo) { miniVideo.classList.add('hidden'); miniVideo.pause(); miniVideo.removeAttribute('src'); }
      if (miniImg) { miniImg.classList.add('hidden'); miniImg.removeAttribute('src'); }
      if (studioVideo) { studioVideo.classList.remove('is-visible'); studioVideo.pause(); studioVideo.removeAttribute('src'); }
      if (studioImg) { studioImg.classList.remove('is-visible'); studioImg.removeAttribute('src'); }
    };
    hideAll();

    if (wp.type === 'local' && wp.mediaId) {
      const record = await AWT.idb.getMedia(wp.mediaId);
      if (!record || !record.blob) {
        if (miniLabel) miniLabel.textContent = 'Không tìm thấy file nền cục bộ — dùng Gradient';
        return;
      }
      activePreviewObjectUrl = URL.createObjectURL(record.blob);
      const isImg = wp.mediaKind === 'image' || record.kind === 'image';
      if (miniLabel) {
        miniLabel.textContent = `${record.name || wp.fileName || 'Local Media'} (${formatBytes(record.size)})`;
      }
      if (isImg) {
        if (miniImg) { miniImg.src = activePreviewObjectUrl; miniImg.classList.remove('hidden'); }
        if (studioImg) { studioImg.src = activePreviewObjectUrl; studioImg.classList.add('is-visible'); }
      } else {
        if (miniVideo) {
          miniVideo.src = activePreviewObjectUrl;
          miniVideo.classList.remove('hidden');
          miniVideo.play().catch(() => {});
        }
        if (studioVideo) {
          studioVideo.src = activePreviewObjectUrl;
          studioVideo.classList.add('is-visible');
          studioVideo.onloadeddata = () => {
            try { studioVideo.playbackRate = v.playbackRate || 1.0; } catch (_) {}
          };
          studioVideo.play().catch(() => {});
        }
      }
    } else if (wp.type === 'url' && wp.url) {
      const isImg = wp.mediaKind === 'image' || /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(wp.url);
      if (miniLabel) miniLabel.textContent = wp.url;
      if (isImg) {
        if (miniImg) { miniImg.src = wp.url; miniImg.classList.remove('hidden'); }
        if (studioImg) { studioImg.src = wp.url; studioImg.classList.add('is-visible'); }
      } else {
        if (miniVideo) {
          miniVideo.src = wp.url;
          miniVideo.classList.remove('hidden');
          miniVideo.play().catch(() => {});
        }
        if (studioVideo) {
          studioVideo.src = wp.url;
          studioVideo.classList.add('is-visible');
          studioVideo.play().catch(() => {});
        }
      }
    } else {
      if (miniLabel) miniLabel.textContent = 'Gradient động';
    }
  }

  // ---------------------------------------------------------------------------
  // Render Sections
  // ---------------------------------------------------------------------------
  function renderCurrentSiteCard() {
    if (isStudio) return;
    const hostEl = $('current-site-host');
    const badgeEl = $('current-site-badge');
    const statusEl = $('current-site-status');
    const toggleEl = $('toggle-current-site');
    const presetRow = $('current-site-preset-row');
    const presetSel = $('select-current-site-preset');
    const perfBtn = $('btn-current-site-perf');

    if (!currentTabHost) {
      hostEl.textContent = 'Trang hệ thống trình duyệt';
      statusEl.textContent = 'Không áp dụng trên chrome:// hoặc trang nội bộ';
      toggleEl.checked = false;
      toggleEl.disabled = true;
      badgeEl.classList.add('hidden');
      presetRow.classList.add('hidden');
      return;
    }

    const resolved = AWT.storage.resolveForHost(state, currentTabHost);
    const siteType = AWT.detectSiteType(currentTabHost);

    hostEl.textContent = currentTabHost;
    toggleEl.disabled = !state.globalEnabled;
    toggleEl.checked = resolved.enabled;

    if (siteType !== 'generic') {
      badgeEl.textContent = 'AI';
      badgeEl.className = 'badge badge-green';
    } else {
      badgeEl.textContent = 'Web';
      badgeEl.className = 'badge badge-muted';
    }

    statusEl.textContent = !state.globalEnabled
      ? 'Tiện ích đang tắt'
      : resolved.enabled
        ? `Đang dùng: ${resolved.preset ? resolved.preset.name : ''}${resolved.perfMode ? ' · Mượt' : ''}`
        : 'Đang tắt trên trang này';

    // Populate per-site theme override dropdown & smooth mode button
    presetRow.classList.remove('hidden');
    const currentOverride = (state.sites[currentTabHost] && state.sites[currentTabHost].presetId) || '';
    presetSel.innerHTML = '';
    const optGlobal = document.createElement('option');
    optGlobal.value = '';
    optGlobal.textContent = `Mặc định (${AWT.storage.getActivePreset(state).name})`;
    presetSel.appendChild(optGlobal);
    for (const p of state.presets) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      presetSel.appendChild(opt);
    }
    presetSel.value = currentOverride;

    if (perfBtn) {
      perfBtn.classList.toggle('is-on', Boolean(resolved.perfMode));
      perfBtn.textContent = resolved.perfMode ? 'Mượt: Bật' : 'Mượt';
      perfBtn.disabled = !state.globalEnabled || !resolved.enabled;
    }
  }

  function renderThemeTab() {
    const preset = AWT.storage.getActivePreset(state);
    applyUiAccent(preset);

    $('toggle-global').checked = state.globalEnabled;
    $('active-preset-pill').textContent = preset.name;
    $('input-wallpaper-url').value = preset.wallpaper.type === 'url' ? (preset.wallpaper.url || '') : '';

    // Mode segmented buttons
    document.querySelectorAll('#theme-mode-switch .seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.themeMode === preset.themeMode);
    });

    const autoBox = $('auto-mode-box');
    const manualBox = $('manual-mode-box');
    autoBox.classList.toggle('hidden', preset.themeMode !== 'auto');
    manualBox.classList.toggle('hidden', preset.themeMode !== 'manual');

    // Auto mode controls
    $('toggle-live-sync').checked = Boolean(preset.liveVideoSync);
    document.querySelectorAll('#auto-tone-switch .seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tone === preset.colors.baseTone);
    });

    // Swatches
    const swatchContainer = $('extracted-swatches');
    swatchContainer.innerHTML = '';
    const paletteList = preset.extractedPalette && preset.extractedPalette.length
      ? preset.extractedPalette
      : [preset.colors.accent, preset.colors.accentSecondary, preset.colors.surfaceTint];

    for (const hex of paletteList) {
      const btn = document.createElement('button');
      btn.className = 'swatch' + (hex.toLowerCase() === (preset.colors.accent || '').toLowerCase() ? ' is-selected' : '');
      btn.style.background = hex;
      btn.title = `Chọn màu nhấn ${hex}`;
      btn.addEventListener('click', async () => {
        const harmonized = AWT.palette.buildFromAccentHex(hex, preset.colors.baseTone, paletteList);
        state = await AWT.storage.updateActivePreset((p) => {
          p.colors = harmonized.colors;
          p.wallpaper.gradientStops = harmonized.gradientStops;
        });
        renderAll();
        showToast(`Đã phối màu theo ${hex}`);
      });
      swatchContainer.appendChild(btn);
    }

    // Manual mode controls
    document.querySelectorAll('#manual-tone-switch .seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tone === preset.colors.baseTone);
    });

    document.querySelectorAll('input[data-color-key]').forEach((input) => {
      const key = input.dataset.colorKey;
      const val = preset.colors[key] || AWT.DEFAULT_COLORS[key];
      input.value = val;
      const hexLabel = document.querySelector(`[data-hex-for="${key}"]`);
      if (hexLabel) hexLabel.textContent = val;
    });

    // Visual sliders
    const v = { ...AWT.DEFAULT_VISUAL, ...(preset.visual || {}) };
    const setSlider = (key, valText) => {
      const el = $(`range-${key}`);
      const lbl = $(`val-${key}`);
      if (el) el.value = v[key];
      if (lbl) lbl.textContent = valText;
    };

    setSlider('glassBlur', `${Math.round(v.glassBlur)}px`);
    setSlider('surfaceOpacity', `${Math.round(v.surfaceOpacity * 100)}%`);
    setSlider('sidebarOpacity', `${Math.round(v.sidebarOpacity * 100)}%`);
    setSlider('videoDim', `${Math.round(v.videoDim * 100)}%`);
    setSlider('videoBrightness', `${Math.round(v.videoBrightness * 100)}%`);
    setSlider('videoSaturation', `${Math.round(v.videoSaturation * 100)}%`);
    setSlider('playbackRate', `${Number(v.playbackRate).toFixed(2)}x`);
    $('toggle-pause-hidden').checked = v.pauseWhenHidden !== false;

    renderWallpaperPreviews(preset);
  }

  function renderPresetsTab() {
    const list = $('preset-list');
    const countBadge = $('preset-count-badge');
    countBadge.textContent = String(state.presets.length);
    list.innerHTML = '';

    for (const p of state.presets) {
      const isActive = p.id === state.activePresetId;
      const card = document.createElement('div');
      card.className = 'preset-card' + (isActive ? ' is-active' : '');

      const wpBadgeText =
        p.wallpaper.type === 'local'
          ? (p.wallpaper.mediaKind === 'image' ? 'Ảnh máy' : 'Video máy')
          : p.wallpaper.type === 'url'
            ? 'URL'
            : 'Gradient';

      card.innerHTML = `
        <div class="preset-top">
          <div class="preset-name-row">
            <span class="preset-name"></span>
            <span class="badge ${p.themeMode === 'auto' ? 'badge-green' : 'badge-muted'}">${p.themeMode === 'auto' ? 'Auto' : 'Manual'}</span>
            <span class="badge badge-muted">${wpBadgeText}</span>
          </div>
          <div class="preset-dots">
            <span class="preset-dot" style="background:${p.colors.accent}"></span>
            <span class="preset-dot" style="background:${p.colors.accentSecondary}"></span>
            <span class="preset-dot" style="background:${p.colors.surfaceTint}"></span>
          </div>
        </div>
        <div class="preset-actions">
          <button class="btn btn-xs ${isActive ? 'btn-primary' : ''}" data-action="apply">${isActive ? 'Đang dùng' : 'Áp dụng'}</button>
          <button class="btn btn-xs" data-action="duplicate">Nhân bản</button>
          <button class="btn btn-xs" data-action="export">Xuất</button>
          ${state.presets.length > 1 ? '<button class="btn btn-xs btn-danger" data-action="delete">Xóa</button>' : ''}
        </div>
      `;

      card.querySelector('.preset-name').textContent = p.name;

      card.querySelector('[data-action="apply"]').addEventListener('click', async () => {
        state.activePresetId = p.id;
        state = await AWT.storage.saveState(state);
        currentPreviewMediaKey = '';
        renderAll();
        showToast(`Đã áp dụng theme "${p.name}"`);
      });

      card.querySelector('[data-action="duplicate"]').addEventListener('click', async () => {
        state.activePresetId = p.id;
        await AWT.storage.saveState(state);
        state = await AWT.storage.createPresetFromCurrent(`${p.name} (Copy)`, p.description);
        renderAll();
        showToast(`Đã nhân bản "${p.name}"`);
      });

      card.querySelector('[data-action="export"]').addEventListener('click', async () => {
        const includeMedia = $('check-embed-media').checked;
        const { payload, skippedMediaNames } = await AWT.storage.exportThemes({
          presetId: p.id,
          includeSites: false,
          includeMedia
        });
        const safeName = p.name.toLowerCase().replace(/[^a-z0-9-_]+/gi, '-');
        downloadJson(payload, `auraflow-theme-${safeName}.json`);
        if (skippedMediaNames.length > 0) {
          showToast(`Đã xuất theme (bỏ qua media >15MB: ${skippedMediaNames[0]})`);
        } else {
          showToast(`Đã xuất theme "${p.name}"`);
        }
      });

      const delBtn = card.querySelector('[data-action="delete"]');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          state = await AWT.storage.deletePreset(p.id);
          currentPreviewMediaKey = '';
          renderAll();
          showToast(`Đã xóa theme "${p.name}"`);
        });
      }

      list.appendChild(card);
    }
  }

  function buildSitePresetSelect(selectedPresetId, onChange) {
    const sel = document.createElement('select');
    sel.className = 'select site-preset-select';
    sel.title = 'Chọn theme riêng cho trang này';

    const optDefault = document.createElement('option');
    optDefault.value = '';
    optDefault.textContent = 'Theme chung';
    sel.appendChild(optDefault);

    for (const p of state.presets) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      sel.appendChild(opt);
    }
    sel.value = selectedPresetId || '';
    sel.addEventListener('change', () => onChange(sel.value || null));
    return sel;
  }

  function renderSitesTab() {
    $('toggle-default-other-sites').checked = Boolean(state.defaultEnableOtherSites);
    const globalPerfEl = $('toggle-global-perf-mode');
    if (globalPerfEl) globalPerfEl.checked = Boolean(state.globalPerfMode);

    const aiList = $('ai-site-list');
    aiList.innerHTML = '';

    const aiHostsSet = new Set();

    for (const site of AWT.POPULAR_AI_SITES) {
      site.aliases.forEach((a) => aiHostsSet.add(a));
      const entry = state.sites[site.host] || { enabled: site.defaultEnabled, presetId: null, perfMode: null };
      const isPerfOn = typeof entry.perfMode === 'boolean' ? entry.perfMode : Boolean(state.globalPerfMode);

      const row = document.createElement('div');
      row.className = 'site-row';
      row.innerHTML = `
        <div class="site-row-left">
          <div class="site-icon">${site.icon}</div>
          <div class="site-row-info">
            <span class="site-row-name">${site.name}</span>
            <span class="site-row-host">${site.host}</span>
          </div>
        </div>
        <div class="site-row-right"></div>
      `;

      const right = row.querySelector('.site-row-right');
      const perfBtn = document.createElement('button');
      perfBtn.type = 'button';
      perfBtn.className = 'perf-chip' + (isPerfOn ? ' is-on' : '');
      perfBtn.textContent = 'Mượt';
      perfBtn.title = isPerfOn ? 'Đang bật chế độ mượt (bấm để về Full công suất)' : 'Đang Full công suất (bấm để bật chế độ mượt)';
      perfBtn.addEventListener('click', async () => {
        const nextVal = !isPerfOn;
        for (const alias of site.aliases) {
          state = await AWT.storage.setSitePerfMode(alias, nextVal, site.name);
        }
        renderAll();
        showToast(nextVal ? `Đã bật chế độ mượt cho ${site.name}` : `Đã tắt chế độ mượt cho ${site.name}`);
      });
      right.appendChild(perfBtn);

      const sel = buildSitePresetSelect(entry.presetId, async (presetId) => {
        for (const alias of site.aliases) {
          state = await AWT.storage.setSitePresetOverride(alias, presetId);
        }
        renderCurrentSiteCard();
        showToast(`Đã cập nhật theme cho ${site.name}`);
      });
      right.appendChild(sel);

      const label = document.createElement('label');
      label.className = 'switch';
      label.innerHTML = `<input type="checkbox" ${entry.enabled ? 'checked' : ''} /><span class="switch-track"></span>`;
      label.querySelector('input').addEventListener('change', async (e) => {
        for (const alias of site.aliases) {
          state = await AWT.storage.setSiteEnabled(alias, e.target.checked, site.name);
        }
        renderCurrentSiteCard();
      });
      right.appendChild(label);

      aiList.appendChild(row);
    }

    // Custom sites
    const customList = $('custom-site-list');
    customList.innerHTML = '';
    const customEntries = Object.entries(state.sites).filter(([host]) => !aiHostsSet.has(host));

    if (customEntries.length === 0) {
      customList.innerHTML = '<div class="hint">Chưa có trang web tùy chỉnh nào.</div>';
      return;
    }

    for (const [host, entry] of customEntries) {
      const isPerfOn = typeof entry.perfMode === 'boolean' ? entry.perfMode : Boolean(state.globalPerfMode);
      const row = document.createElement('div');
      row.className = 'site-row';
      row.innerHTML = `
        <div class="site-row-left">
          <div class="site-icon">W</div>
          <div class="site-row-info">
            <span class="site-row-name"></span>
            <span class="site-row-host">${entry.enabled ? 'Đang bật' : 'Đang tắt'}</span>
          </div>
        </div>
        <div class="site-row-right"></div>
      `;
      row.querySelector('.site-row-name').textContent = host;

      const right = row.querySelector('.site-row-right');
      const perfBtn = document.createElement('button');
      perfBtn.type = 'button';
      perfBtn.className = 'perf-chip' + (isPerfOn ? ' is-on' : '');
      perfBtn.textContent = 'Mượt';
      perfBtn.title = isPerfOn ? 'Đang bật chế độ mượt' : 'Bật chế độ mượt cho trang này';
      perfBtn.addEventListener('click', async () => {
        const nextVal = !isPerfOn;
        state = await AWT.storage.setSitePerfMode(host, nextVal, host);
        renderAll();
        showToast(nextVal ? `Đã bật chế độ mượt cho ${host}` : `Đã tắt chế độ mượt cho ${host}`);
      });
      right.appendChild(perfBtn);

      const sel = buildSitePresetSelect(entry.presetId, async (presetId) => {
        state = await AWT.storage.setSitePresetOverride(host, presetId);
        renderCurrentSiteCard();
      });
      right.appendChild(sel);

      const sw = document.createElement('label');
      sw.className = 'switch';
      sw.innerHTML = `<input type="checkbox" ${entry.enabled ? 'checked' : ''} /><span class="switch-track"></span>`;
      sw.querySelector('input').addEventListener('change', async (e) => {
        state = await AWT.storage.setSiteEnabled(host, e.target.checked, host);
        renderSitesTab();
        renderCurrentSiteCard();
      });
      right.appendChild(sw);

      const rmBtn = document.createElement('button');
      rmBtn.className = 'btn btn-xs btn-danger';
      rmBtn.textContent = '✕';
      rmBtn.title = 'Xóa khỏi danh sách';
      rmBtn.addEventListener('click', async () => {
        state = await AWT.storage.removeSiteRule(host);
        renderSitesTab();
        renderCurrentSiteCard();
      });
      right.appendChild(rmBtn);

      customList.appendChild(row);
    }
  }

  function renderAll() {
    if (!state) return;
    renderCurrentSiteCard();
    renderThemeTab();
    renderPresetsTab();
    renderSitesTab();
  }

  // ---------------------------------------------------------------------------
  // Media Upload & Auto Palette Extraction
  // ---------------------------------------------------------------------------
  async function extractAndApplyPaletteFromActive(preferredTone = 'auto', forceApplyColors = true) {
    const preset = AWT.storage.getActivePreset(state);
    const wp = preset.wallpaper || {};
    let sourceUrl = null;
    let shouldRevoke = false;
    let isImage = false;

    try {
      if (wp.type === 'local' && wp.mediaId) {
        const rec = await AWT.idb.getMedia(wp.mediaId);
        if (!rec || !rec.blob) {
          showToast('Chưa có video/ảnh để quét màu');
          return;
        }
        sourceUrl = URL.createObjectURL(rec.blob);
        shouldRevoke = true;
        isImage = wp.mediaKind === 'image' || rec.kind === 'image';
      } else if (wp.type === 'url' && wp.url) {
        sourceUrl = wp.url;
        isImage = wp.mediaKind === 'image' || /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(wp.url);
      } else {
        showToast('Hãy chọn video hoặc ảnh trước khi quét màu');
        return;
      }

      showToast('Đang phân tích màu từ wallpaper...');
      const result = isImage
        ? await AWT.palette.extractFromImageSource(sourceUrl, preferredTone)
        : await AWT.palette.extractFromVideoSource(sourceUrl, preferredTone);

      state = await AWT.storage.updateActivePreset((p) => {
        p.extractedPalette = result.extractedPalette;
        p.wallpaper.gradientStops = result.gradientStops;
        if (forceApplyColors || p.themeMode === 'auto') {
          p.colors = result.colors;
        }
      });

      renderAll();
      showToast('✨ Đã tự động phối màu theme theo video!');
    } catch (err) {
      showToast(err && err.message ? err.message : 'Không thể quét màu từ nguồn này');
    } finally {
      if (shouldRevoke && sourceUrl) URL.revokeObjectURL(sourceUrl);
    }
  }

  async function handleLocalMediaFile(file) {
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      showToast('Vui lòng chọn file video (.mp4, .webm, .mov) hoặc ảnh (.png, .jpg, .gif, .webp)');
      return;
    }

    try {
      showToast(`Đang lưu ${file.name} (${formatBytes(file.size)})...`);
      const mediaId = 'media-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      const kind = isImage ? 'image' : 'video';
      await AWT.idb.saveMedia(mediaId, file, {
        name: file.name,
        mimeType: file.type,
        kind
      });

      // Extract palette immediately from the selected file
      const tempUrl = URL.createObjectURL(file);
      let paletteResult = null;
      try {
        paletteResult = isImage
          ? await AWT.palette.extractFromImageSource(tempUrl, 'auto')
          : await AWT.palette.extractFromVideoSource(tempUrl, 'auto');
      } catch (_) {
        paletteResult = null;
      } finally {
        URL.revokeObjectURL(tempUrl);
      }

      state = await AWT.storage.updateActivePreset((p) => {
        p.wallpaper.type = 'local';
        p.wallpaper.mediaId = mediaId;
        p.wallpaper.mediaKind = kind;
        p.wallpaper.fileName = file.name;
        p.wallpaper.url = '';
        if (paletteResult) {
          p.extractedPalette = paletteResult.extractedPalette;
          p.wallpaper.gradientStops = paletteResult.gradientStops;
          if (p.themeMode === 'auto') {
            p.colors = paletteResult.colors;
          }
        }
      });

      // Clean up orphaned blobs
      const usedIds = new Set(state.presets.map((p) => p.wallpaper && p.wallpaper.mediaId).filter(Boolean));
      AWT.idb.cleanupUnusedMedia(usedIds).catch(() => {});

      currentPreviewMediaKey = '';
      renderAll();
      showToast(
        paletteResult && AWT.storage.getActivePreset(state).themeMode === 'auto'
          ? '🎬 Đã đặt wallpaper & tự động phối màu theme!'
          : '🎬 Đã đặt wallpaper mới!'
      );
    } catch (err) {
      showToast('Lỗi khi lưu file: ' + (err.message || err));
    }
  }

  async function handleImportJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await AWT.storage.importThemes(parsed, { importSites: false, activateFirst: true });
      state = res.state;
      currentPreviewMediaKey = '';
      renderAll();
      if (res.missingLocalMediaCount > 0) {
        showToast(`Đã nhập ${res.importedCount} theme (${res.missingLocalMediaCount} theme cần gắn lại video gốc)`);
      } else {
        showToast(`✨ Đã nhập thành công ${res.importedCount} theme!`);
      }
    } catch (err) {
      showToast('Lỗi nhập file JSON: ' + (err.message || err));
    }
  }

  // ---------------------------------------------------------------------------
  // Event Bindings
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${target}`));
      });
    });

    // Open Studio button (popup only)
    const openStudioBtn = $('btn-open-studio');
    if (openStudioBtn) {
      openStudioBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'OPEN_STUDIO' });
      });
    }

    // Master toggle
    $('toggle-global').addEventListener('change', async (e) => {
      state.globalEnabled = e.target.checked;
      state = await AWT.storage.saveState(state);
      renderCurrentSiteCard();
      showToast(state.globalEnabled ? 'Đã bật AuraFlow' : 'Đã tắt toàn bộ AuraFlow');
    });

    // Current site toggle & preset override (popup)
    const toggleCurrentSite = $('toggle-current-site');
    if (toggleCurrentSite) {
      toggleCurrentSite.addEventListener('change', async (e) => {
        if (!currentTabHost) return;
        state = await AWT.storage.setSiteEnabled(currentTabHost, e.target.checked, currentTabHost);
        renderAll();
        showToast(e.target.checked ? `Đã bật nền cho ${currentTabHost}` : `Đã tắt nền cho ${currentTabHost}`);
      });
    }

    const selectCurrentSitePreset = $('select-current-site-preset');
    if (selectCurrentSitePreset) {
      selectCurrentSitePreset.addEventListener('change', async (e) => {
        if (!currentTabHost) return;
        state = await AWT.storage.setSitePresetOverride(currentTabHost, e.target.value || null);
        renderAll();
        showToast(`Đã đổi theme cho ${currentTabHost}`);
      });
    }

    const btnCurrentSitePerf = $('btn-current-site-perf');
    if (btnCurrentSitePerf) {
      btnCurrentSitePerf.addEventListener('click', async () => {
        if (!currentTabHost) return;
        const resolved = AWT.storage.resolveForHost(state, currentTabHost);
        const nextVal = !resolved.perfMode;
        const matchedAi = AWT.POPULAR_AI_SITES.find((s) => s.aliases.includes(currentTabHost));
        if (matchedAi) {
          for (const alias of matchedAi.aliases) {
            state = await AWT.storage.setSitePerfMode(alias, nextVal, matchedAi.name);
          }
        } else {
          state = await AWT.storage.setSitePerfMode(currentTabHost, nextVal, currentTabHost);
        }
        renderAll();
        showToast(nextVal ? `Đã bật chế độ mượt cho ${currentTabHost}` : `Đã tắt chế độ mượt cho ${currentTabHost}`);
      });
    }

    // Wallpaper file picker (on Windows Popup, open Studio so file dialog never closes popup)
    const mediaInput = $('input-media-file');
    $('btn-pick-media').addEventListener('click', () => {
      if (!isStudio) {
        chrome.runtime.sendMessage({ type: 'OPEN_STUDIO', query: 'action=upload' });
        return;
      }
      mediaInput.value = '';
      mediaInput.click();
    });

    mediaInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleLocalMediaFile(file);
    });

    // Drag & Drop works in BOTH Popup and Studio!
    const dropzone = $('wallpaper-dropzone');
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleLocalMediaFile(file);
    });

    // Clear media -> Animated Gradient
    $('btn-clear-media').addEventListener('click', async () => {
      state = await AWT.storage.updateActivePreset((p) => {
        p.wallpaper.type = 'gradient';
        p.wallpaper.mediaId = null;
        p.wallpaper.mediaKind = null;
        p.wallpaper.fileName = null;
        p.wallpaper.url = '';
      });
      currentPreviewMediaKey = '';
      renderAll();
      showToast('Đã chuyển sang nền Gradient động');
    });

    // Apply URL wallpaper
    $('btn-apply-url').addEventListener('click', async () => {
      const url = $('input-wallpaper-url').value.trim();
      if (!url || !/^https?:\/\//i.test(url)) {
        showToast('Vui lòng nhập đường dẫn http:// hoặc https:// hợp lệ');
        return;
      }
      const isImg = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(url);
      state = await AWT.storage.updateActivePreset((p) => {
        p.wallpaper.type = 'url';
        p.wallpaper.url = url;
        p.wallpaper.mediaId = null;
        p.wallpaper.mediaKind = isImg ? 'image' : 'video';
        p.wallpaper.fileName = null;
      });
      currentPreviewMediaKey = '';
      renderAll();
      if (AWT.storage.getActivePreset(state).themeMode === 'auto') {
        extractAndApplyPaletteFromActive('auto', true);
      } else {
        showToast('Đã áp dụng wallpaper từ URL');
      }
    });

    // Theme mode switch (Auto vs Manual)
    document.querySelectorAll('#theme-mode-switch .seg-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextMode = btn.dataset.themeMode;
        state = await AWT.storage.updateActivePreset((p) => {
          p.themeMode = nextMode;
        });
        renderAll();
        if (nextMode === 'auto') {
          const wp = AWT.storage.getActivePreset(state).wallpaper;
          if (wp.type === 'local' || wp.type === 'url') {
            extractAndApplyPaletteFromActive('auto', true);
          }
        }
      });
    });

    // Auto mode: Live sync toggle
    $('toggle-live-sync').addEventListener('change', async (e) => {
      state = await AWT.storage.updateActivePreset((p) => {
        p.liveVideoSync = e.target.checked;
      });
      renderAll();
      showToast(e.target.checked ? 'Đã bật đồng bộ màu động theo cảnh video' : 'Đã tắt đồng bộ màu động');
    });

    // Auto mode: Rescan palette
    $('btn-rescan-palette').addEventListener('click', () => {
      extractAndApplyPaletteFromActive('auto', true);
    });

    // Auto tone switch
    document.querySelectorAll('#auto-tone-switch .seg-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tone = btn.dataset.tone;
        const preset = AWT.storage.getActivePreset(state);
        if (preset.wallpaper.type === 'local' || preset.wallpaper.type === 'url') {
          await extractAndApplyPaletteFromActive(tone, true);
        } else {
          const effectiveTone = tone === 'auto' ? 'dark' : tone;
          const harmonized = AWT.palette.buildFromAccentHex(preset.colors.accent, effectiveTone, preset.extractedPalette);
          state = await AWT.storage.updateActivePreset((p) => {
            p.colors = harmonized.colors;
            p.wallpaper.gradientStops = harmonized.gradientStops;
          });
          renderAll();
        }
      });
    });

    // Manual tone switch
    document.querySelectorAll('#manual-tone-switch .seg-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tone = btn.dataset.tone;
        state = await AWT.storage.updateActivePreset((p) => {
          p.colors.baseTone = tone;
          if (tone === 'light') {
            p.colors.surfaceTint = '#f8fafc';
            p.colors.textPrimary = '#0f172a';
            p.colors.textSecondary = '#334155';
            p.colors.userBubbleTint = '#dbeafe';
          } else {
            p.colors.surfaceTint = '#101326';
            p.colors.textPrimary = '#f1f5f9';
            p.colors.textSecondary = '#cbd5e1';
            p.colors.userBubbleTint = '#2a2254';
          }
        });
        renderAll();
      });
    });

    // Manual color inputs
    let colorDebounce = null;
    document.querySelectorAll('input[data-color-key]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.colorKey;
        const val = input.value;
        const hexLabel = document.querySelector(`[data-hex-for="${key}"]`);
        if (hexLabel) hexLabel.textContent = val;

        clearTimeout(colorDebounce);
        colorDebounce = setTimeout(async () => {
          state = await AWT.storage.updateActivePreset((p) => {
            p.colors[key] = val;
          });
          renderAll();
        }, 60);
      });
    });

    // Manual: pull suggestions from current video
    $('btn-manual-sync-from-video').addEventListener('click', () => {
      const tone = AWT.storage.getActivePreset(state).colors.baseTone || 'dark';
      extractAndApplyPaletteFromActive(tone, true);
    });

    // Visual sliders (live throttled)
    let sliderTimer = null;
    document.querySelectorAll('input[data-visual-key]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.dataset.visualKey;
        const numVal = parseFloat(slider.value);
        const lbl = $(`val-${key}`);
        if (lbl) {
          if (key === 'glassBlur') lbl.textContent = `${Math.round(numVal)}px`;
          else if (key === 'playbackRate') lbl.textContent = `${numVal.toFixed(2)}x`;
          else lbl.textContent = `${Math.round(numVal * 100)}%`;
        }

        // Immediate preview update inside Studio
        const active = AWT.storage.getActivePreset(state);
        if (active) {
          active.visual[key] = numVal;
          renderWallpaperPreviews(active);
        }

        clearTimeout(sliderTimer);
        sliderTimer = setTimeout(async () => {
          state = await AWT.storage.updateActivePreset((p) => {
            p.visual[key] = numVal;
          });
        }, 70);
      });
    });

    // Pause when hidden
    $('toggle-pause-hidden').addEventListener('change', async (e) => {
      state = await AWT.storage.updateActivePreset((p) => {
        p.visual.pauseWhenHidden = e.target.checked;
      });
    });

    // Presets: Save new (clone current)
    $('btn-save-new-preset').addEventListener('click', async () => {
      const input = $('input-new-preset-name');
      const name = input.value.trim();
      if (!name) {
        showToast('Hãy nhập tên cho Theme mới');
        input.focus();
        return;
      }
      state = await AWT.storage.createPresetFromCurrent(name);
      input.value = '';
      renderAll();
      showToast(`Đã lưu theme "${name}"`);
    });

    // Presets: Create blank theme
    const blankBtn = $('btn-create-blank-preset');
    if (blankBtn) {
      blankBtn.addEventListener('click', async () => {
        const input = $('input-new-preset-name');
        const name = input ? input.value.trim() : '';
        state = await AWT.storage.createBlankPreset(name);
        if (input) input.value = '';
        currentPreviewMediaKey = '';
        renderAll();
        const active = AWT.storage.getActivePreset(state);
        // Switch back to Theme tab so user can immediately drop wallpaper & customize
        const themeTabBtn = document.querySelector('.tab-btn[data-tab="theme"]');
        if (themeTabBtn) themeTabBtn.click();
        showToast(`Đã tạo "${active ? active.name : 'Theme trống'}"`);
      });
    }

    // Presets: Export all
    $('btn-export-all').addEventListener('click', async () => {
      const includeMedia = $('check-embed-media').checked;
      const { payload, skippedMediaNames } = await AWT.storage.exportThemes({
        presetId: null,
        includeSites: true,
        includeMedia
      });
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJson(payload, `auraflow-all-themes-${stamp}.json`);
      if (skippedMediaNames.length > 0) {
        showToast(`Đã xuất file (bỏ qua ${skippedMediaNames.length} video >15MB)`);
      } else {
        showToast('⬇️ Đã xuất toàn bộ kho Theme (.json)');
      }
    });

    // Presets: Import JSON
    const importInput = $('input-import-file');
    $('btn-import-json').addEventListener('click', () => {
      if (!isStudio) {
        chrome.runtime.sendMessage({ type: 'OPEN_STUDIO', query: 'action=import' });
        return;
      }
      importInput.value = '';
      importInput.click();
    });

    importInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportJsonFile(file);
    });

    // Sites: Default other sites toggle
    $('toggle-default-other-sites').addEventListener('change', async (e) => {
      state.defaultEnableOtherSites = e.target.checked;
      state = await AWT.storage.saveState(state);
      renderCurrentSiteCard();
      showToast(e.target.checked ? 'Đã bật mặc định cho mọi trang web' : 'Chỉ bật cho trang AI & trang tùy chỉnh');
    });

    // Sites: Global smooth / performance mode toggle
    const globalPerfToggle = $('toggle-global-perf-mode');
    if (globalPerfToggle) {
      globalPerfToggle.addEventListener('change', async (e) => {
        state = await AWT.storage.setGlobalPerfMode(e.target.checked);
        renderAll();
        showToast(e.target.checked ? 'Đã bật chế độ mượt cho tất cả trang' : 'Đã tắt chế độ mượt (Full công suất)');
      });
    }

    // Sites: Add custom domain
    $('btn-add-custom-host').addEventListener('click', async () => {
      const input = $('input-custom-host');
      const host = AWT.normalizeHost(input.value);
      if (!host || !host.includes('.')) {
        showToast('Nhập tên miền hợp lệ (VD: github.com)');
        return;
      }
      state = await AWT.storage.setSiteEnabled(host, true, host);
      input.value = '';
      renderAll();
      showToast(`Đã thêm và bật nền cho ${host}`);
    });

    // Studio mockup preview app switcher
    document.querySelectorAll('#preview-site-switch .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#preview-site-switch .seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        const app = btn.dataset.previewApp;
        const icons = { Gemini: '✦ Google Gemini', ChatGPT: '◎ ChatGPT', Claude: '✳ Claude' };
        const nameEl = $('preview-app-name');
        if (nameEl) nameEl.textContent = icons[app] || app;
      });
    });

    // Keep UI synced if another popup/studio tab modifies storage
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[AWT.STORAGE_KEY]) {
        AWT.storage.loadState().then((fresh) => {
          state = fresh;
          renderAll();
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  async function init() {
    state = await AWT.storage.ensureInitialized();

    if (!isStudio) {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.url && /^https?:\/\//i.test(tab.url)) {
          currentTabHost = new URL(tab.url).hostname.toLowerCase();
        }
      } catch (_) {}
    }

    bindEvents();
    renderAll();

    // Handle quick redirect actions from Popup -> Studio
    if (isStudio) {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'upload') {
        showToast('Bấm "Chọn Video / Ảnh từ máy" hoặc kéo thả file vào khung bên trái!');
      } else if (action === 'import') {
        document.querySelector('.tab-btn[data-tab="presets"]').click();
        showToast('Bấm "Nhập Theme (.json)" để nạp bộ theme của bạn!');
      }
    }
  }

  init();
})();
