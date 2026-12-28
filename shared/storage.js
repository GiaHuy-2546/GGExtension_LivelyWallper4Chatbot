/**
 * AuraFlow — Storage Manager, Per-Site Resolution, Preset CRUD, and Export/Import
 */
(function (root) {
  const AWT = (root.AWT = root.AWT || {});

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergePresetDefaults(preset) {
    return {
      id: preset.id || 'preset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: preset.name || 'Custom Theme',
      builtin: Boolean(preset.builtin),
      description: preset.description || '',
      themeMode: preset.themeMode === 'manual' ? 'manual' : 'auto',
      liveVideoSync: Boolean(preset.liveVideoSync),
      wallpaper: {
        type: 'gradient',
        mediaId: null,
        mediaKind: null,
        fileName: null,
        url: '',
        gradientStops: ['#0d1026', '#1f1647', '#0e2c4a', '#2b133d'],
        ...(preset.wallpaper || {})
      },
      extractedPalette: Array.isArray(preset.extractedPalette)
        ? preset.extractedPalette
        : ['#7c6cff', '#38bdf8', '#c084fc', '#1a1b3a'],
      colors: {
        ...AWT.DEFAULT_COLORS,
        ...(preset.colors || {})
      },
      visual: {
        ...AWT.DEFAULT_VISUAL,
        ...(preset.visual || {})
      },
      createdAt: preset.createdAt || Date.now(),
      updatedAt: preset.updatedAt || Date.now()
    };
  }

  function normalizeState(raw) {
    const base = AWT.createDefaultState();
    if (!raw || typeof raw !== 'object') return base;

    const mergedSites = { ...base.sites, ...(raw.sites || {}) };
    const presets = Array.isArray(raw.presets) && raw.presets.length > 0
      ? raw.presets.map(mergePresetDefaults)
      : base.presets;

    const activeExists = presets.some((p) => p.id === raw.activePresetId);

    return {
      version: 1,
      globalEnabled: typeof raw.globalEnabled === 'boolean' ? raw.globalEnabled : true,
      globalPerfMode: Boolean(raw.globalPerfMode),
      defaultEnableOtherSites: Boolean(raw.defaultEnableOtherSites),
      activePresetId: activeExists ? raw.activePresetId : presets[0].id,
      sites: mergedSites,
      presets
    };
  }

  AWT.storage = {
    async loadState() {
      return new Promise((resolve) => {
        chrome.storage.local.get([AWT.STORAGE_KEY], (res) => {
          resolve(normalizeState(res[AWT.STORAGE_KEY]));
        });
      });
    },

    async saveState(state) {
      const normalized = normalizeState(state);
      return new Promise((resolve, reject) => {
        chrome.storage.local.set({ [AWT.STORAGE_KEY]: normalized }, () => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(normalized);
          }
        });
      });
    },

    async ensureInitialized() {
      const existing = await new Promise((resolve) => {
        chrome.storage.local.get([AWT.STORAGE_KEY], (res) => resolve(res[AWT.STORAGE_KEY]));
      });
      if (!existing) {
        return this.saveState(AWT.createDefaultState());
      }
      return normalizeState(existing);
    },

    getActivePreset(state) {
      return state.presets.find((p) => p.id === state.activePresetId) || state.presets[0];
    },

    /**
     * Resolve whether a hostname is enabled and which preset applies to it
     */
    resolveForHost(state, hostname) {
      const host = AWT.normalizeHost(hostname);
      const siteType = AWT.detectSiteType(host);
      if (!state.globalEnabled || !host) {
        return { enabled: false, perfMode: false, siteType, host, preset: null, siteEntry: null };
      }

      // Direct host match or subdomain match against saved site rules
      let siteEntry = state.sites[host] || null;
      if (!siteEntry) {
        for (const [savedHost, entry] of Object.entries(state.sites)) {
          if (host.endsWith('.' + savedHost)) {
            siteEntry = entry;
            break;
          }
        }
      }

      const enabled = siteEntry ? Boolean(siteEntry.enabled) : Boolean(state.defaultEnableOtherSites);
      const perfMode =
        siteEntry && typeof siteEntry.perfMode === 'boolean'
          ? siteEntry.perfMode
          : Boolean(state.globalPerfMode);
      let preset = this.getActivePreset(state);
      if (siteEntry && siteEntry.presetId) {
        const specific = state.presets.find((p) => p.id === siteEntry.presetId);
        if (specific) preset = specific;
      }

      return { enabled, perfMode, siteType, host, preset, siteEntry };
    },

    async setGlobalPerfMode(enabled) {
      const state = await this.loadState();
      const val = Boolean(enabled);
      state.globalPerfMode = val;
      // Reset per-site overrides so toggling global applies cleanly to all apps
      for (const entry of Object.values(state.sites)) {
        entry.perfMode = null;
      }
      return this.saveState(state);
    },

    async setSitePerfMode(hostname, perfMode, label = '') {
      const state = await this.loadState();
      const host = AWT.normalizeHost(hostname);
      if (!host) return state;
      const existing = state.sites[host] || {};
      const siteType = AWT.detectSiteType(host);
      state.sites[host] = {
        ...existing,
        enabled: typeof existing.enabled === 'boolean' ? existing.enabled : Boolean(state.defaultEnableOtherSites || siteType !== 'generic'),
        presetId: existing.presetId || null,
        perfMode: typeof perfMode === 'boolean' ? perfMode : null,
        isPopularAI: existing.isPopularAI || siteType !== 'generic',
        label: existing.label || label || host
      };
      return this.saveState(state);
    },

    async setSiteEnabled(hostname, enabled, label = '') {
      const state = await this.loadState();
      const host = AWT.normalizeHost(hostname);
      if (!host) return state;

      const existing = state.sites[host] || {};
      const siteType = AWT.detectSiteType(host);
      state.sites[host] = {
        ...existing,
        enabled: Boolean(enabled),
        presetId: existing.presetId || null,
        isPopularAI: existing.isPopularAI || siteType !== 'generic',
        label: existing.label || label || host
      };
      return this.saveState(state);
    },

    async setSitePresetOverride(hostname, presetId) {
      const state = await this.loadState();
      const host = AWT.normalizeHost(hostname);
      if (!host) return state;
      const existing = state.sites[host] || { enabled: true, isPopularAI: false, label: host };
      state.sites[host] = {
        ...existing,
        presetId: presetId || null
      };
      return this.saveState(state);
    },

    async removeSiteRule(hostname) {
      const state = await this.loadState();
      const host = AWT.normalizeHost(hostname);
      if (state.sites[host] && !state.sites[host].isPopularAI) {
        delete state.sites[host];
      }
      return this.saveState(state);
    },

    async updateActivePreset(mutator) {
      const state = await this.loadState();
      const idx = state.presets.findIndex((p) => p.id === state.activePresetId);
      if (idx === -1) return state;
      const updated = deepClone(state.presets[idx]);
      mutator(updated);
      updated.updatedAt = Date.now();
      state.presets[idx] = mergePresetDefaults(updated);
      return this.saveState(state);
    },

    async createPresetFromCurrent(name, description = '') {
      const state = await this.loadState();
      const current = this.getActivePreset(state);
      const copy = deepClone(current);
      copy.id = 'preset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      copy.name = name.trim() || `Custom Theme ${state.presets.length + 1}`;
      copy.description = description.trim();
      copy.builtin = false;
      copy.createdAt = Date.now();
      copy.updatedAt = Date.now();

      // If current preset references a local media blob, keep referencing the same mediaId (shared cleanly)
      state.presets.unshift(mergePresetDefaults(copy));
      state.activePresetId = copy.id;
      return this.saveState(state);
    },

    async createBlankPreset(name = '') {
      const state = await this.loadState();
      const baseName = name.trim() || 'Theme trống';
      let finalName = baseName;
      let counter = 2;
      while (state.presets.some((p) => p.name.toLowerCase() === finalName.toLowerCase())) {
        finalName = `${baseName} ${counter++}`;
      }

      const blank = mergePresetDefaults({
        id: 'preset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        name: finalName,
        description: '',
        builtin: false,
        themeMode: 'auto',
        liveVideoSync: false,
        wallpaper: {
          type: 'gradient',
          mediaId: null,
          mediaKind: null,
          fileName: null,
          url: '',
          gradientStops: ['#111827', '#1e293b', '#0f172a', '#1e293b']
        },
        extractedPalette: ['#64748b', '#94a3b8', '#334155', '#1e293b'],
        colors: {
          baseTone: 'dark',
          accent: '#64748b',
          accentSecondary: '#94a3b8',
          surfaceTint: '#111318',
          borderTint: '#94a3b8',
          textPrimary: '#f8fafc',
          textSecondary: '#cbd5e1',
          userBubbleTint: '#1e2430'
        },
        visual: { ...AWT.DEFAULT_VISUAL },
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      state.presets.unshift(blank);
      state.activePresetId = blank.id;
      return this.saveState(state);
    },

    async deletePreset(presetId) {
      const state = await this.loadState();
      if (state.presets.length <= 1) return state;
      state.presets = state.presets.filter((p) => p.id !== presetId);
      if (state.activePresetId === presetId) {
        state.activePresetId = state.presets[0].id;
      }
      // Clear any per-site references to deleted preset
      for (const entry of Object.values(state.sites)) {
        if (entry.presetId === presetId) entry.presetId = null;
      }
      const saved = await this.saveState(state);

      // Clean up orphaned blobs in IndexedDB if available in this context
      if (AWT.idb) {
        const usedIds = new Set(
          saved.presets
            .map((p) => p.wallpaper && p.wallpaper.mediaId)
            .filter(Boolean)
        );
        AWT.idb.cleanupUnusedMedia(usedIds).catch(() => {});
      }
      return saved;
    },

    /**
     * Build portable JSON export payload for one preset or all presets + site rules
     */
    async exportThemes({ presetId = null, includeSites = true, includeMedia = false } = {}) {
      const state = await this.loadState();
      const targets = presetId
        ? state.presets.filter((p) => p.id === presetId)
        : state.presets;

      const exportedPresets = [];
      const skippedMediaNames = [];

      for (const p of targets) {
        const clone = deepClone(p);
        clone.builtin = false;
        let embeddedMedia = null;

        if (includeMedia && AWT.idb && clone.wallpaper && clone.wallpaper.type === 'local' && clone.wallpaper.mediaId) {
          const media = await AWT.idb.getMedia(clone.wallpaper.mediaId);
          if (media && media.blob) {
            if (media.blob.size <= AWT.MAX_EMBED_MEDIA_BYTES) {
              const dataUrl = await AWT.idb.blobToDataUrl(media.blob);
              embeddedMedia = {
                name: media.name,
                mimeType: media.mimeType,
                kind: media.kind,
                size: media.size,
                dataUrl
              };
            } else {
              skippedMediaNames.push(`${media.name} (${(media.blob.size / (1024 * 1024)).toFixed(1)} MB)`);
            }
          }
        }

        exportedPresets.push({
          preset: clone,
          embeddedMedia
        });
      }

      return {
        payload: {
          schema: AWT.EXPORT_SCHEMA,
          exportedAt: new Date().toISOString(),
          app: 'AuraFlow Video Wallpaper & Theme',
          sites: includeSites ? state.sites : undefined,
          items: exportedPresets
        },
        skippedMediaNames
      };
    },

    /**
     * Import portable JSON payload onto another browser or machine
     */
    async importThemes(payload, { importSites = false, activateFirst = true } = {}) {
      if (!payload || typeof payload !== 'object') {
        throw new Error('File JSON không hợp lệ.');
      }

      // Support both new AuraFlow bundle format and raw single preset object
      let items = [];
      if (Array.isArray(payload.items)) {
        items = payload.items;
      } else if (payload.preset) {
        items = [{ preset: payload.preset, embeddedMedia: payload.embeddedMedia || null }];
      } else if (payload.colors && payload.name) {
        items = [{ preset: payload, embeddedMedia: null }];
      } else {
        throw new Error('Không tìm thấy dữ liệu theme trong file JSON.');
      }

      const state = await this.loadState();
      let importedCount = 0;
      let missingLocalMediaCount = 0;
      let firstImportedId = null;

      for (const item of items) {
        if (!item || !item.preset) continue;
        const incoming = mergePresetDefaults(deepClone(item.preset));
        incoming.id = 'preset-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
        incoming.builtin = false;
        incoming.updatedAt = Date.now();

        if (item.embeddedMedia && item.embeddedMedia.dataUrl && AWT.idb) {
          const blob = await AWT.idb.dataUrlToBlob(item.embeddedMedia.dataUrl);
          const newMediaId = 'media-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
          await AWT.idb.saveMedia(newMediaId, blob, {
            name: item.embeddedMedia.name || incoming.wallpaper.fileName || 'imported-wallpaper',
            mimeType: item.embeddedMedia.mimeType || blob.type,
            kind: item.embeddedMedia.kind || (blob.type.startsWith('image/') ? 'image' : 'video')
          });
          incoming.wallpaper.type = 'local';
          incoming.wallpaper.mediaId = newMediaId;
          incoming.wallpaper.mediaKind = item.embeddedMedia.kind || (blob.type.startsWith('image/') ? 'image' : 'video');
          incoming.wallpaper.fileName = item.embeddedMedia.name || incoming.wallpaper.fileName;
        } else if (incoming.wallpaper.type === 'local') {
          // Local media wasn't embedded; check if same mediaId exists on this machine
          const existsLocally = AWT.idb && incoming.wallpaper.mediaId
            ? Boolean(await AWT.idb.getMedia(incoming.wallpaper.mediaId))
            : false;
          if (!existsLocally) {
            incoming.wallpaper.type = 'gradient';
            incoming.wallpaper.mediaId = null;
            missingLocalMediaCount++;
          }
        }

        state.presets.unshift(incoming);
        if (!firstImportedId) firstImportedId = incoming.id;
        importedCount++;
      }

      if (importSites && payload.sites && typeof payload.sites === 'object') {
        state.sites = { ...state.sites, ...payload.sites };
      }

      if (activateFirst && firstImportedId) {
        state.activePresetId = firstImportedId;
      }

      const saved = await this.saveState(state);
      return { state: saved, importedCount, missingLocalMediaCount };
    },

    mergePresetDefaults
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
