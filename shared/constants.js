/**
 * AuraFlow — Shared Constants, Default AI Sites, and Built-in Theme Presets
 */
(function (root) {
  const AWT = (root.AWT = root.AWT || {});

  AWT.STORAGE_KEY = 'auraflow_state_v1';
  AWT.EXPORT_SCHEMA = 'auraflow-theme-v1';
  AWT.MAX_EMBED_MEDIA_BYTES = 15 * 1024 * 1024; // 15 MB optional inline export limit

  // Popular AI websites enabled by default
  AWT.POPULAR_AI_SITES = [
    {
      id: 'gemini',
      name: 'Google Gemini',
      host: 'gemini.google.com',
      aliases: ['gemini.google.com'],
      defaultEnabled: true,
      icon: '✦'
    },
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      host: 'chatgpt.com',
      aliases: ['chatgpt.com', 'chat.openai.com'],
      defaultEnabled: true,
      icon: '◎'
    },
    {
      id: 'claude',
      name: 'Claude',
      host: 'claude.ai',
      aliases: ['claude.ai'],
      defaultEnabled: true,
      icon: '✳'
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      host: 'chat.deepseek.com',
      aliases: ['chat.deepseek.com'],
      defaultEnabled: true,
      icon: '◈'
    },
    {
      id: 'perplexity',
      name: 'Perplexity',
      host: 'www.perplexity.ai',
      aliases: ['www.perplexity.ai', 'perplexity.ai'],
      defaultEnabled: true,
      icon: '❖'
    },
    {
      id: 'grok',
      name: 'Grok',
      host: 'grok.com',
      aliases: ['grok.com'],
      defaultEnabled: true,
      icon: '✕'
    },
    {
      id: 'aistudio',
      name: 'Google AI Studio',
      host: 'aistudio.google.com',
      aliases: ['aistudio.google.com'],
      defaultEnabled: true,
      icon: '◇'
    },
    {
      id: 'copilot',
      name: 'Microsoft Copilot',
      host: 'copilot.microsoft.com',
      aliases: ['copilot.microsoft.com'],
      defaultEnabled: true,
      icon: '◐'
    },
    {
      id: 'poe',
      name: 'Poe',
      host: 'poe.com',
      aliases: ['poe.com'],
      defaultEnabled: true,
      icon: '◉'
    }
  ];

  AWT.DEFAULT_VISUAL = {
    glassBlur: 18,          // px (0 - 40)
    surfaceOpacity: 0.62,   // 0.15 - 0.92
    sidebarOpacity: 0.72,   // 0.15 - 0.95
    videoDim: 0.36,         // 0 - 0.85 overlay darkness
    videoBrightness: 1.0,   // 0.4 - 1.5
    videoSaturation: 1.08,  // 0.4 - 1.8
    videoContrast: 1.02,    // 0.6 - 1.5
    playbackRate: 1.0,      // 0.25 - 2.0
    pauseWhenHidden: true,
    animatedGradientFallback: true
  };

  AWT.DEFAULT_COLORS = {
    baseTone: 'dark',           // 'dark' | 'light'
    accent: '#7c6cff',
    accentSecondary: '#38bdf8',
    surfaceTint: '#111322',
    borderTint: '#8b7dff',
    textPrimary: '#f1f5f9',
    textSecondary: '#cbd5e1',
    userBubbleTint: '#2b2458'
  };

  AWT.BUILTIN_PRESETS = [
    {
      id: 'preset-neon-nebula',
      name: 'Neon Nebula',
      builtin: true,
      description: 'Kính tối huyền ảo ánh tím xanh (mặc định)',
      themeMode: 'auto',        // 'auto' | 'manual'
      liveVideoSync: false,
      wallpaper: {
        type: 'gradient',       // 'gradient' | 'local' | 'url'
        mediaId: null,
        mediaKind: null,        // 'video' | 'image'
        fileName: null,
        url: '',
        gradientStops: ['#0d1026', '#1f1647', '#0e2c4a', '#2b133d']
      },
      extractedPalette: ['#7c6cff', '#38bdf8', '#c084fc', '#1a1b3a', '#0f2942'],
      colors: {
        baseTone: 'dark',
        accent: '#7c6cff',
        accentSecondary: '#38bdf8',
        surfaceTint: '#101326',
        borderTint: '#8b7dff',
        textPrimary: '#f1f5f9',
        textSecondary: '#cbd5e1',
        userBubbleTint: '#2a2254'
      },
      visual: { ...AWT.DEFAULT_VISUAL },
      createdAt: 1735000000000,
      updatedAt: 1735000000000
    },
    {
      id: 'preset-sakura-dusk',
      name: 'Sakura Dusk',
      builtin: true,
      description: 'Tông hồng hoàng hôn dịu mắt',
      themeMode: 'manual',
      liveVideoSync: false,
      wallpaper: {
        type: 'gradient',
        mediaId: null,
        mediaKind: null,
        fileName: null,
        url: '',
        gradientStops: ['#1f1024', '#3b1533', '#271338', '#4a1c3b']
      },
      extractedPalette: ['#f472b6', '#fb7185', '#c084fc', '#2b1329', '#4a1d3d'],
      colors: {
        baseTone: 'dark',
        accent: '#f472b6',
        accentSecondary: '#fb923c',
        surfaceTint: '#1d1120',
        borderTint: '#f472b6',
        textPrimary: '#fdf2f8',
        textSecondary: '#e5c1d6',
        userBubbleTint: '#481b3d'
      },
      visual: { ...AWT.DEFAULT_VISUAL, glassBlur: 20, surfaceOpacity: 0.60, videoDim: 0.32 },
      createdAt: 1735000000001,
      updatedAt: 1735000000001
    },
    {
      id: 'preset-emerald-forest',
      name: 'Emerald Cyber',
      builtin: true,
      description: 'Tông ngọc lục bảo mát mẻ, dễ đọc code',
      themeMode: 'manual',
      liveVideoSync: false,
      wallpaper: {
        type: 'gradient',
        mediaId: null,
        mediaKind: null,
        fileName: null,
        url: '',
        gradientStops: ['#071a19', '#0c2d2a', '#0a2233', '#10332b']
      },
      extractedPalette: ['#10b981', '#2dd4bf', '#34d399', '#0b2220', '#123632'],
      colors: {
        baseTone: 'dark',
        accent: '#10b981',
        accentSecondary: '#2dd4bf',
        surfaceTint: '#0a1c1b',
        borderTint: '#34d399',
        textPrimary: '#ecfdf5',
        textSecondary: '#a7d7c8',
        userBubbleTint: '#113a33'
      },
      visual: { ...AWT.DEFAULT_VISUAL, glassBlur: 18, surfaceOpacity: 0.65, videoDim: 0.38 },
      createdAt: 1735000000002,
      updatedAt: 1735000000002
    },
    {
      id: 'preset-warm-amber',
      name: 'Warm Amber',
      builtin: true,
      description: 'Tông hổ phách ấm áp hợp với giao diện Claude',
      themeMode: 'manual',
      liveVideoSync: false,
      wallpaper: {
        type: 'gradient',
        mediaId: null,
        mediaKind: null,
        fileName: null,
        url: '',
        gradientStops: ['#1c140e', '#332014', '#261812', '#3d2517']
      },
      extractedPalette: ['#f59e0b', '#fb923c', '#eab308', '#261a12', '#3d281a'],
      colors: {
        baseTone: 'dark',
        accent: '#f59e0b',
        accentSecondary: '#fb923c',
        surfaceTint: '#1b140f',
        borderTint: '#f59e0b',
        textPrimary: '#fefce8',
        textSecondary: '#dfd0b8',
        userBubbleTint: '#3e2916'
      },
      visual: { ...AWT.DEFAULT_VISUAL, glassBlur: 16, surfaceOpacity: 0.66, videoDim: 0.36 },
      createdAt: 1735000000003,
      updatedAt: 1735000000003
    },
    {
      id: 'preset-frosted-daylight',
      name: 'Frosted Daylight',
      builtin: true,
      description: 'Kính sáng trong trẻo cho video nền sáng',
      themeMode: 'manual',
      liveVideoSync: false,
      wallpaper: {
        type: 'gradient',
        mediaId: null,
        mediaKind: null,
        fileName: null,
        url: '',
        gradientStops: ['#dbeafe', '#e0e7ff', '#fce7f3', '#cffafe']
      },
      extractedPalette: ['#2563eb', '#7c3aed', '#0891b2', '#e0e7ff', '#f1f5f9'],
      colors: {
        baseTone: 'light',
        accent: '#2563eb',
        accentSecondary: '#7c3aed',
        surfaceTint: '#f8fafc',
        borderTint: '#3b82f6',
        textPrimary: '#0f172a',
        textSecondary: '#334155',
        userBubbleTint: '#dbeafe'
      },
      visual: { ...AWT.DEFAULT_VISUAL, glassBlur: 22, surfaceOpacity: 0.72, sidebarOpacity: 0.78, videoDim: 0.12 },
      createdAt: 1735000000004,
      updatedAt: 1735000000004
    }
  ];

  AWT.buildDefaultSitesMap = function () {
    const sites = {};
    for (const site of AWT.POPULAR_AI_SITES) {
      for (const alias of site.aliases) {
        sites[alias] = {
          enabled: site.defaultEnabled,
          presetId: null, // null = follow active global preset; or specific presetId per site
          perfMode: null, // null = follow globalPerfMode (default false = full power); true/false = per-site override
          isPopularAI: true,
          label: site.name
        };
      }
    }
    return sites;
  };

  AWT.createDefaultState = function () {
    return {
      version: 1,
      globalEnabled: true,
      globalPerfMode: false, // Default false = full visual quality; true = smooth/low-CPU-GPU mode
      defaultEnableOtherSites: false,
      activePresetId: AWT.BUILTIN_PRESETS[0].id,
      sites: AWT.buildDefaultSitesMap(),
      presets: AWT.BUILTIN_PRESETS.map((p) => JSON.parse(JSON.stringify(p)))
    };
  };

  AWT.detectSiteType = function (hostname) {
    if (!hostname) return 'generic';
    const host = hostname.toLowerCase();
    for (const site of AWT.POPULAR_AI_SITES) {
      if (site.aliases.some((a) => host === a || host.endsWith('.' + a))) {
        return site.id;
      }
    }
    return 'generic';
  };

  AWT.normalizeHost = function (input) {
    if (!input) return '';
    let s = String(input).trim().toLowerCase();
    if (!s) return '';
    try {
      if (s.includes('://')) {
        return new URL(s).hostname.toLowerCase();
      }
      if (s.includes('/')) {
        return new URL('https://' + s).hostname.toLowerCase();
      }
      return s.replace(/^\.+|\.+$/g, '');
    } catch (_) {
      return s.replace(/^https?:\/\//, '').split('/')[0].trim();
    }
  };

  // Color conversion helpers shared across content, wallpaper, palette, and UI
  AWT.hexToRgb = function (hex) {
    if (!hex || typeof hex !== 'string') return { r: 124, g: 108, b: 255 };
    let clean = hex.trim().replace('#', '');
    if (clean.length === 3) {
      clean = clean.split('').map((c) => c + c).join('');
    }
    if (clean.length !== 6) return { r: 124, g: 108, b: 255 };
    const num = parseInt(clean, 16);
    if (Number.isNaN(num)) return { r: 124, g: 108, b: 255 };
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  };

  AWT.rgbToHex = function (r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
    );
  };

  AWT.rgbToHsl = function (r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  };

  AWT.hslToRgb = function (h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;

    if (s === 0) {
      const val = Math.round(l * 255);
      return { r: val, g: val, b: val };
    }
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hue2rgb(p, q, h) * 255),
      b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
    };
  };

  AWT.hexToRgba = function (hex, alpha) {
    const { r, g, b } = AWT.hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  AWT.hexToHslChannels = function (hex) {
    const { r, g, b } = AWT.hexToRgb(hex);
    const { h, s, l } = AWT.rgbToHsl(r, g, b);
    return `${Math.round(h)} ${s.toFixed(1)}% ${l.toFixed(1)}%`;
  };

  AWT.relativeLuminance = function (r, g, b) {
    const toLinear = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
