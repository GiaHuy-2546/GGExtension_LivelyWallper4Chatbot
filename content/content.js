/**
 * AuraFlow — Content Script
 * Resolves per-site activation, injects CSP-safe wallpaper iframe,
 * protects dynamic CSS theme tokens against SPA hydration,
 * and applies universal geometry + semantic glassmorphism tagging across
 * ChatGPT, Claude, Gemini, and other AI chat web apps.
 */
(function () {
  // Never run inside our own extension iframe
  const extOrigin = chrome.runtime.getURL('').replace(/\/$/, '');
  if (window.location.origin === extOrigin) return;
  // Avoid running inside nested third-party iframes (only top-level pages)
  if (window.top !== window) return;

  const IFRAME_ID = 'awt-wallpaper-iframe';
  const ENHANCED_SITES = new Set(['chatgpt', 'gemini', 'claude', 'deepseek', 'perplexity', 'grok', 'aistudio', 'copilot', 'poe']);

  let currentResolution = null;
  let iframeEl = null;
  let iframeReady = false;
  let rootObserver = null;
  let bodyObserver = null;
  let isMutatingRoot = false;
  let enhanceTimer = null;
  let settleTimer1 = null;
  let settleTimer2 = null;
  let scrollThrottle = null;
  let lastAppliedColors = null;
  let lastAppliedVisual = null;

  function applyColorVariables(colors, visual) {
    const root = document.documentElement;
    if (!root) return;
    const c = { ...AWT.DEFAULT_COLORS, ...(colors || {}) };
    const v = { ...AWT.DEFAULT_VISUAL, ...(visual || {}) };
    lastAppliedColors = c;
    lastAppliedVisual = v;

    const accentRgb = AWT.hexToRgb(c.accent);
    const accent2Rgb = AWT.hexToRgb(c.accentSecondary);
    const surfRgb = AWT.hexToRgb(c.surfaceTint);
    const borderRgb = AWT.hexToRgb(c.borderTint);
    const bubbleRgb = AWT.hexToRgb(c.userBubbleTint);

    const surfAlpha = Math.max(0.15, Math.min(0.95, v.surfaceOpacity));
    const sideAlpha = Math.max(0.15, Math.min(0.96, v.sidebarOpacity));
    const strongAlpha = Math.min(0.94, surfAlpha + 0.16);
    const softAlpha = Math.max(0.14, surfAlpha - 0.16);
    const headerAlpha = Math.max(0.12, Math.min(0.42, surfAlpha * 0.44));
    const isLight = c.baseTone === 'light';

    isMutatingRoot = true;
    try {
      root.classList.toggle('awt-tone-light', isLight);
      root.classList.toggle('awt-tone-dark', !isLight);
      root.setAttribute('data-awt-tone', isLight ? 'light' : 'dark');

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
        '--awt-surface-perf': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.92, surfAlpha + 0.14).toFixed(2)})`,
        '--awt-surface-strong': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${strongAlpha.toFixed(2)})`,
        '--awt-surface-soft': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${softAlpha.toFixed(2)})`,
        '--awt-header-bg': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${headerAlpha.toFixed(2)})`,
        '--awt-sidebar': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${sideAlpha.toFixed(2)})`,
        '--awt-sidebar-perf': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.94, sideAlpha + 0.10).toFixed(2)})`,
        '--awt-composer': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.9, surfAlpha + 0.12).toFixed(2)})`,
        '--awt-composer-perf': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, ${Math.min(0.94, surfAlpha + 0.20).toFixed(2)})`,
        '--awt-code-bg': isLight
          ? `rgba(${Math.max(0, surfRgb.r - 12)}, ${Math.max(0, surfRgb.g - 12)}, ${Math.max(0, surfRgb.b - 10)}, 0.88)`
          : `rgba(${Math.max(0, surfRgb.r - 8)}, ${Math.max(0, surfRgb.g - 8)}, ${Math.max(0, surfRgb.b - 6)}, 0.84)`,
        '--awt-overlay-bg': `rgba(${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}, 0.92)`,

        '--awt-border': `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${isLight ? 0.28 : 0.30})`,
        '--awt-border-strong': `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${isLight ? 0.48 : 0.52})`,

        '--awt-text-primary': c.textPrimary,
        '--awt-text-secondary': c.textSecondary,
        '--awt-user-bubble': `rgba(${bubbleRgb.r}, ${bubbleRgb.g}, ${bubbleRgb.b}, ${Math.min(0.88, surfAlpha + 0.14).toFixed(2)})`,
        '--awt-user-bubble-perf': `rgba(${bubbleRgb.r}, ${bubbleRgb.g}, ${bubbleRgb.b}, ${Math.min(0.92, surfAlpha + 0.22).toFixed(2)})`,
        '--awt-blur': `${Math.max(0, Math.min(40, v.glassBlur))}px`
      };

      for (const [key, val] of Object.entries(vars)) {
        root.style.setProperty(key, val);
      }
    } finally {
      isMutatingRoot = false;
    }
  }

  function clearColorVariables() {
    const root = document.documentElement;
    if (!root) return;
    lastAppliedColors = null;
    lastAppliedVisual = null;
    const keys = [
      '--awt-accent', '--awt-accent-rgb', '--awt-accent-hsl', '--awt-accent-soft', '--awt-accent-glow',
      '--awt-accent-2', '--awt-accent-2-rgb', '--awt-surface-rgb', '--awt-surface', '--awt-surface-strong',
      '--awt-surface-soft', '--awt-header-bg', '--awt-sidebar', '--awt-composer', '--awt-code-bg',
      '--awt-overlay-bg', '--awt-border', '--awt-border-strong', '--awt-text-primary', '--awt-text-secondary',
      '--awt-user-bubble', '--awt-blur'
    ];
    isMutatingRoot = true;
    try {
      for (const k of keys) {
        root.style.removeProperty(k);
      }
      root.removeAttribute('data-awt-tone');
    } finally {
      isMutatingRoot = false;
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
          postToIframe({ type: 'AWT_APPLY_PRESET', preset: currentResolution.preset, perfMode: Boolean(currentResolution.perfMode) });
          postToIframe({ type: 'AWT_VISIBILITY', hidden: document.hidden });
        }
      });
      root.prepend(existing);
    }
    iframeEl = existing;
    if (iframeReady) {
      postToIframe({ type: 'AWT_APPLY_PRESET', preset, perfMode: Boolean(currentResolution && currentResolution.perfMode) });
    }
  }

  function removeIframe() {
    const existing = document.getElementById(IFRAME_ID);
    if (existing) existing.remove();
    iframeEl = null;
    iframeReady = false;
  }

  // ---------------------------------------------------------------------------
  // Universal Geometry + Semantic Glassmorphism Engine
  // Works reliably even when ChatGPT, Claude, or Gemini refactor class names.
  // ---------------------------------------------------------------------------
  function clearDomTags() {
    document
      .querySelectorAll('[data-awt-role], [data-awt-clear-bg], [data-awt-bottom-clear], [data-awt-inner-clear], [data-awt-sidebar-inner], [data-awt-turn-parent]')
      .forEach((el) => {
        el.removeAttribute('data-awt-role');
        el.removeAttribute('data-awt-clear-bg');
        el.removeAttribute('data-awt-bottom-clear');
        el.removeAttribute('data-awt-inner-clear');
        el.removeAttribute('data-awt-sidebar-inner');
        el.removeAttribute('data-awt-turn-parent');
      });
  }

  function parseBgAlpha(bgStr) {
    if (!bgStr || bgStr === 'transparent' || bgStr === 'rgba(0, 0, 0, 0)') return 0;
    const m = bgStr.match(/rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*([\d.]+))?\s*\)/);
    if (!m) {
      // Handle modern rgb(r g b / a) or oklch/lab/color(...)
      const slash = bgStr.match(/\/\s*([\d.]+)%?\s*\)/);
      if (slash) {
        const val = parseFloat(slash[1]);
        return slash[0].includes('%') ? val / 100 : val;
      }
      return bgStr !== 'none' ? 1 : 0;
    }
    return m[1] === undefined ? 1 : parseFloat(m[1]);
  }

  function hasBlockingBg(el, minAlpha = 0.55, checkPseudos = false) {
    try {
      const cs = window.getComputedStyle(el);
      if (parseBgAlpha(cs.backgroundColor) >= minAlpha) return true;
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && cs.backgroundImage.includes('gradient(')) {
        return true;
      }
      if (checkPseudos) {
        for (const pseudo of ['::before', '::after']) {
          const pcs = window.getComputedStyle(el, pseudo);
          if (!pcs || pcs.content === 'none' || pcs.content === '') continue;
          if (parseBgAlpha(pcs.backgroundColor) >= minAlpha) return true;
          if (pcs.backgroundImage && pcs.backgroundImage !== 'none' && pcs.backgroundImage.includes('gradient(')) {
            return true;
          }
        }
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  function isOverlayEl(el) {
    if (!el || !el.closest) return false;
    return Boolean(
      el.closest(
        '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-radix-popper-content-wrapper], [data-floating-ui-portal], .cdk-overlay-pane, dialog'
      )
    );
  }

  function isVisibleRect(rect, minW = 8, minH = 8) {
    return rect && rect.width >= minW && rect.height >= minH;
  }

  function markAncestorsTransparent(el, stopAt) {
    let cur = el ? el.parentElement : null;
    while (cur && cur !== stopAt && cur !== document.body && cur !== document.documentElement) {
      if (!cur.hasAttribute('data-awt-role') && !isOverlayEl(cur)) {
        cur.setAttribute('data-awt-clear-bg', 'true');
      }
      cur = cur.parentElement;
    }
  }

  function clearInnerOpaque(container, { minWidth = 0, minHeight = 0, preserveCode = false, preserveRows = false } = {}) {
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const skipTags = new Set([
      'BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT', 'SVG', 'PATH', 'IMG', 'VIDEO', 'CANVAS',
      'CODE', 'PRE', 'KBD', 'HR', 'IFRAME', 'STYLE', 'SCRIPT'
    ]);

    const nodes = container.querySelectorAll('*');
    for (const el of nodes) {
      if (skipTags.has(el.tagName)) continue;
      if (el.hasAttribute('data-awt-role')) continue;
      if (el.closest('button, a, pre, code, [role="button"], [role="menuitem"], [role="tab"], [role="menu"], [role="dialog"], [role="listbox"]')) {
        continue;
      }
      const role = el.getAttribute('role');
      if (role === 'button' || role === 'menuitem' || role === 'tab' || role === 'switch' || role === 'option') {
        continue;
      }
      if (el.getAttribute('aria-current') || el.getAttribute('aria-selected') === 'true') {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (!isVisibleRect(rect, 20, 16)) continue;

      if (preserveCode) {
        // Don't clear code block frames that wrap <pre>
        if (el.tagName.toLowerCase() === 'code-block' || el.classList.contains('code-block')) continue;
        const pre = el.querySelector('pre');
        if (pre) {
          const preRect = pre.getBoundingClientRect();
          if (preRect.width > 0 && Math.abs(rect.width - preRect.width) <= 44 && rect.height <= preRect.height + 76) {
            continue;
          }
        }
      }

      if (preserveRows) {
        // Inside sidebar: preserve small single-row pills/active chat items (height <= 50)
        // UNLESS they span the full sidebar width at the very top/bottom edge (logo header / profile footer)
        const spansSidebar = rect.width >= containerRect.width - 26;
        const isEdgeBar = rect.top <= containerRect.top + 14 || rect.bottom >= containerRect.bottom - 14;
        if (rect.height <= 52 && !(spansSidebar && isEdgeBar)) {
          continue;
        }
      }

      if (rect.width < minWidth && rect.height < minHeight) continue;

      if (hasBlockingBg(el, 0.45)) {
        el.setAttribute('data-awt-inner-clear', 'true');
      }
    }
  }

  function findSidebar(siteType, vw, vh) {
    const existing = document.querySelector('[data-awt-role="sidebar"]');
    if (existing && !isOverlayEl(existing)) {
      const er = existing.getBoundingClientRect();
      if (er.left <= 16 && er.height >= vh * 0.65 && er.width >= 48 && er.width <= Math.min(420, vw * 0.36)) {
        return existing;
      }
    }

    const selectorsBySite = {
      chatgpt: ['#stage-slideover-sidebar', '#stage-popover-sidebar', '[data-testid="sidebar"]', 'aside'],
      gemini: ['bard-sidenav', 'mat-sidenav', 'mat-drawer', 'side-navigation-v2', '[data-test-id="side-nav"]', 'aside'],
      claude: ['[data-testid="sidebar"]', 'nav[aria-label]', 'aside']
    };

    const siteSelectors = selectorsBySite[siteType] || ['aside', 'nav[aria-label]'];
    let best = null;

    for (const sel of siteSelectors) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (isOverlayEl(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.left <= 16 && r.height >= vh * 0.65 && r.width >= 48 && r.width <= Math.min(420, vw * 0.36)) {
          best = el;
          break;
        }
      }
      if (best) break;
    }

    // Geometry fallback: finds left full-height navigation rail on ANY refactored SPA
    if (!best) {
      const probe = document.querySelectorAll(
        'aside, nav, [role="navigation"], body > div > div, body > div > div > div, body > div > div > div > div, chat-app *, bard-sidenav-container *'
      );
      for (const el of probe) {
        if (isOverlayEl(el) || el.tagName === 'MAIN') continue;
        const r = el.getBoundingClientRect();
        if (
          r.left <= 14 &&
          r.top <= 16 &&
          r.height >= vh * 0.72 &&
          r.width >= 56 &&
          r.width <= Math.min(400, vw * 0.34) &&
          !el.querySelector('main, textarea, [contenteditable="true"], [role="textbox"]')
        ) {
          if (el.querySelector('a, button')) {
            best = el;
            break;
          }
        }
      }
    }

    // Climb to outermost wrapper that still strictly matches sidebar bounds
    while (best && best.parentElement && best.parentElement !== document.body) {
      const p = best.parentElement;
      if (p.tagName === 'MAIN' || p.querySelector('main')) break;
      const pr = p.getBoundingClientRect();
      const br = best.getBoundingClientRect();
      if (
        pr.left <= 14 &&
        pr.height >= vh * 0.68 &&
        pr.width <= Math.min(420, vw * 0.36) &&
        Math.abs(pr.width - br.width) <= 24
      ) {
        best = p;
      } else {
        break;
      }
    }

    return best;
  }

  function findComposer(vw, vh, paneLeft, paneW) {
    // Locate the active prompt textbox inside the main pane
    const inputs = document.querySelectorAll(
      '#prompt-textarea, rich-textarea, [role="textbox"], [contenteditable="true"], textarea'
    );
    let bestInput = null;
    let bestScore = -1;

    for (const el of inputs) {
      if (isOverlayEl(el)) continue;
      if (el.closest('[data-awt-role="sidebar"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 100 || r.height < 14) continue;
      if (r.left < paneLeft - 24) continue;
      // Prefer lower / wider prompt box
      const score = r.bottom * 0.8 + r.width * 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestInput = el;
      }
    }

    if (!bestInput) return null;

    // Climb up from the textbox to the floating rounded composer pill
    let pill = null;
    let cur = bestInput.parentElement;
    const maxPillWidth = Math.min(paneW * 0.90, 1020);

    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.tagName === 'MAIN') break;
      const r = cur.getBoundingClientRect();
      if (r.width > maxPillWidth || r.height > 360) break;

      const cs = window.getComputedStyle(cur);
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      const hasBtn = Boolean(cur.querySelector('button, [role="button"]'));
      const cls = typeof cur.className === 'string' ? cur.className : '';
      const isNamedComposer =
        cur.id === 'composer-background' ||
        cur.getAttribute('data-composer-surface') === 'true' ||
        cur.tagName === 'FIELDSET' ||
        cls.includes('input-area-container') ||
        cls.includes('text-input-field-with-actions') ||
        cls.includes('composer-surface');

      const looksLikePill =
        isNamedComposer ||
        (hasBtn && r.width >= 260 && r.height >= 42 && (radius >= 10 || hasBlockingBg(cur, 0.35) || parseFloat(cs.borderTopWidth) > 0));

      if (looksLikePill) {
        if (!pill) {
          pill = cur;
        } else {
          // Only expand to parent if it's still a tight rounded outer shell of the pill (not the full-width bottom bar!)
          const pr = pill.getBoundingClientRect();
          const tightWidth = r.width <= pr.width + 44 && r.width <= maxPillWidth;
          const tightHeight = r.height <= pr.height + 48;
          if (tightWidth && tightHeight && (radius >= 10 || isNamedComposer)) {
            pill = cur;
          } else {
            break;
          }
        }
      }

      cur = cur.parentElement;
    }

    return pill || bestInput.closest('form, fieldset') || bestInput.parentElement;
  }

  function findHeader(siteType, vw, vh, paneLeft, paneW) {
    const existing = document.querySelector('[data-awt-role="header"]');
    if (existing && !isOverlayEl(existing) && !existing.closest('[data-awt-role="sidebar"]')) {
      const er = existing.getBoundingClientRect();
      if (er.top <= 16 && er.height >= 32 && er.height <= 88 && er.width >= paneW * 0.55) {
        return existing;
      }
    }

    const named =
      document.getElementById('page-header') ||
      document.querySelector('[data-testid="page-header"]') ||
      Array.from(document.querySelectorAll('header')).find((h) => {
        if (isOverlayEl(h) || h.closest('[data-awt-role="sidebar"]')) return false;
        const r = h.getBoundingClientRect();
        return r.top <= 16 && r.height >= 32 && r.height <= 88 && r.width >= paneW * 0.55;
      });
    if (named) return named;

    // Geometry fallback for Claude / ChatGPT / Gemini sticky top bars
    const candidates = document.querySelectorAll(
      'main > div, main > div > div, body > div > div > div, top-bar-actions, .sticky, [class*="sticky"], [class*="header"], [class*="topbar"]'
    );
    for (const el of candidates) {
      if (isOverlayEl(el) || el.closest('[data-awt-role="sidebar"]')) continue;
      if (el.hasAttribute('data-awt-role')) continue;
      const r = el.getBoundingClientRect();
      if (
        r.top <= 10 &&
        r.left >= paneLeft - 14 &&
        r.width >= paneW * 0.72 &&
        r.height >= 36 &&
        r.height <= 80 &&
        hasBlockingBg(el, 0.4)
      ) {
        return el;
      }
    }
    return null;
  }

  function clearBottomStripSiblings(composer, vh, paneLeft, paneW) {
    if (!composer) return;
    // Mark ancestors of composer up to <main> as bottom-clear (strips solid bg + ::before/::after masks)
    let cur = composer;
    for (let depth = 0; depth < 8 && cur && cur.parentElement && cur.parentElement !== document.body; depth++) {
      const parent = cur.parentElement;
      if (parent.hasAttribute('data-awt-role')) break;
      const pr = parent.getBoundingClientRect();
      if (pr.bottom >= vh - 200 && pr.height <= 320) {
        parent.setAttribute('data-awt-clear-bg', 'true');
        parent.setAttribute('data-awt-bottom-clear', 'true');
      } else if (hasBlockingBg(parent, 0.25, true) && parent.tagName !== 'MAIN') {
        parent.setAttribute('data-awt-bottom-clear', 'true');
      }
      for (const sib of parent.children) {
        if (sib === cur || sib.hasAttribute('data-awt-role') || isOverlayEl(sib)) continue;
        if (sib.tagName === 'BUTTON' || sib.tagName === 'A') continue;
        const r = sib.getBoundingClientRect();
        if (r.bottom >= vh - 200 && r.height <= 240 && r.width >= paneW * 0.35) {
          if (hasBlockingBg(sib, 0.2, true)) {
            sib.setAttribute('data-awt-clear-bg', 'true');
            sib.setAttribute('data-awt-bottom-clear', 'true');
          }
          sib.querySelectorAll('div, footer, section, form').forEach((child) => {
            if (child.hasAttribute('data-awt-role') || isOverlayEl(child)) return;
            if (child.closest('button, a, [data-awt-role="composer"]')) return;
            const cr = child.getBoundingClientRect();
            if (cr.width >= paneW * 0.35 && cr.height <= 220 && hasBlockingBg(child, 0.2, true)) {
              child.setAttribute('data-awt-clear-bg', 'true');
              child.setAttribute('data-awt-bottom-clear', 'true');
            }
          });
        }
      }
      if (parent.tagName === 'MAIN') break;
      cur = parent;
    }

    // Extra sweep specifically for any bottom-edge black mask / pseudo-element strip (e.g. ChatGPT dark mode bottom bar)
    const bottomNodes = document.querySelectorAll('main div, main form, main footer, main section, #thread-bottom-container, #thread-bottom, [class*="composer-parent"] div');
    for (const el of bottomNodes) {
      if (el.hasAttribute('data-awt-role') || isOverlayEl(el)) continue;
      if (el.closest('[data-awt-role="sidebar"], [data-awt-role="composer"], [data-awt-role="assistant-card"], [data-awt-role="user-bubble"], button, a')) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width >= paneW * 0.45 && r.height >= 12 && r.height <= 210 && r.bottom >= vh - 16 && r.top >= vh - 220) {
        if (hasBlockingBg(el, 0.2, true)) {
          el.setAttribute('data-awt-clear-bg', 'true');
          el.setAttribute('data-awt-bottom-clear', 'true');
        }
      }
    }
  }

  function clearFullPaneCanvases(vw, vh, paneLeft, paneW) {
    // Clear any large non-modal wrapper spanning the chat area or top/bottom edge with a solid/gradient bg
    const minFullWidth = Math.max(paneW * 0.70, vw * 0.45);
    const elements = document.querySelectorAll('main, section, div, form, footer, chat-app, chat-window, chat-window-content, bard-sidenav-container, bard-sidenav-content, mat-sidenav-container, mat-sidenav-content, infinite-scroller, input-container');

    for (const el of elements) {
      if (el.hasAttribute('data-awt-role') || el.hasAttribute('data-awt-clear-bg')) continue;
      if (el.closest('[data-awt-role="sidebar"], [data-awt-role="composer"], [data-awt-role="assistant-card"], [data-awt-role="user-bubble"], [data-awt-role="header"]')) {
        continue;
      }
      if (isOverlayEl(el)) continue;

      const r = el.getBoundingClientRect();
      if (r.width < minFullWidth || r.height < 24) continue;
      if (r.left < paneLeft - 30 && r.width < vw * 0.92) continue;

      const isLargeCanvas = r.height >= vh * 0.28;
      const isTopOrBottomBand = (r.top <= 16 && r.height <= 100) || (r.bottom >= vh - 16 && r.height <= 210);

      if ((isLargeCanvas || isTopOrBottomBand) && hasBlockingBg(el, 0.35)) {
        el.setAttribute('data-awt-clear-bg', 'true');
      }
    }
  }

  function tagUserBubbles(siteType, paneLeft, paneRight, paneW) {
    const bubbleCandidates = new Set();

    // 1. Direct semantic selectors across ChatGPT, Gemini, Claude
    const userSelectors = [
      '[data-message-author-role="user"] .user-message-bubble-color',
      '[data-message-author-role="user"]',
      '[data-turn="user"]',
      '[data-testid="user-message"]',
      '[data-is-user="true"]',
      '.user-query-bubble-with-background',
      'user-query-content .query-text',
      'user-query',
      '[data-test-id="user-query"]',
      '[class*="user-query-bubble"]'
    ];

    for (const sel of userSelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (isOverlayEl(el) || el.closest('[data-awt-role="sidebar"], [data-awt-role="composer"]')) return;
        bubbleCandidates.add(el);
      });
    }

    // Refine user-turn wrappers down to the actual tight rounded bubble pill
    const finalBubbles = [];
    for (const el of bubbleCandidates) {
      if (el.closest('[data-awt-role="user-bubble"]')) continue;
      const r = el.getBoundingClientRect();
      if (!isVisibleRect(r, 24, 20)) continue;

      let target = el;
      const namedInner = el.querySelector(
        '.user-message-bubble-color, .user-query-bubble-with-background, [data-testid="user-message"]'
      );
      if (namedInner && namedInner !== el && isVisibleRect(namedInner.getBoundingClientRect(), 24, 20)) {
        target = namedInner;
      } else {
        // Check if el is a wide row container wrapping a tighter rounded/backgrounded user bubble
        const innerPill = Array.from(el.querySelectorAll('div, span')).find((child) => {
          if (child.closest('button, a')) return false;
          const cr = child.getBoundingClientRect();
          if (cr.width < 36 || cr.height < 28 || cr.width >= r.width - 24) return false;
          if (cr.width > paneW * 0.72) return false;
          const cs = window.getComputedStyle(child);
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          return rad >= 10 || hasBlockingBg(child, 0.35);
        });
        if (innerPill) target = innerPill;
      }
      finalBubbles.push(target);
    }

    // 2. Geometry fallback for right-aligned rounded user bubbles (catches Gemini 2026 & refactored SPAs!)
    if (finalBubbles.length === 0) {
      const paneMidX = paneLeft + paneW * 0.42;
      const divs = document.querySelectorAll('main div, chat-window div, infinite-scroller div, user-query *, [class*="query"] *');
      for (const el of divs) {
        if (isOverlayEl(el)) continue;
        if (el.closest('[data-awt-role="sidebar"], [data-awt-role="composer"], [data-awt-role="header"], button, a, pre, code')) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 48 || r.width > paneW * 0.68 || r.height < 32 || r.height > 420) continue;
        if (r.bottom < 20 || r.top > window.innerHeight - 50) continue;
        if (r.left < paneMidX || r.right > paneRight + 8) continue;

        const cs = window.getComputedStyle(el);
        if (cs.position === 'fixed') continue;
        const rad = parseFloat(cs.borderTopLeftRadius) || 0;
        if (rad < 12 || !hasBlockingBg(el, 0.5)) continue;

        const txt = (el.innerText || '').trim();
        if (txt.length < 2 || txt.length > 4000) continue;
        if (el.querySelector('textarea, [contenteditable="true"], pre')) continue;

        // Avoid tiny chips/buttons like "Auto v" or "Gói Free · Nâng cấp"
        if (el.querySelectorAll('button').length >= 2 && txt.length < 30) continue;

        finalBubbles.push(el);
      }
    }

    // Deduplicate nested bubbles (prefer outer rounded bubble; never nest inside existing bubble)
    for (const el of finalBubbles) {
      if (el.closest('[data-awt-role="user-bubble"]')) continue;
      if (finalBubbles.some((other) => other !== el && other.contains(el))) continue;
      el.querySelectorAll('[data-awt-role="user-bubble"]').forEach((inner) => inner.removeAttribute('data-awt-role'));
      el.setAttribute('data-awt-role', 'user-bubble');
      el.removeAttribute('data-awt-clear-bg');
      markAncestorsTransparent(el, document.body);
      clearInnerOpaque(el, { minWidth: 24, minHeight: 16 });
    }
  }

  function climbToResponseCard(node, paneW, composer) {
    let cur = node;
    const maxCardWidth = Math.min(paneW * 0.84, 980);

    while (cur && cur.parentElement && cur.parentElement !== document.body && cur.parentElement !== document.documentElement) {
      const parent = cur.parentElement;
      // If an ancestor is ALREADY tagged as an assistant-card, return that existing card instead of nesting a child card!
      if (parent.getAttribute('data-awt-role') === 'assistant-card') {
        return parent;
      }
      if (parent.tagName === 'MAIN' || parent.hasAttribute('data-awt-role')) break;
      if (composer && (parent === composer || parent.contains(composer))) break;
      if (parent.querySelector('[data-awt-role="user-bubble"]')) break;

      const ps = window.getComputedStyle(parent);
      if (ps.overflowY === 'auto' || ps.overflowY === 'scroll') break;

      const cr = cur.getBoundingClientRect();
      const pr = parent.getBoundingClientRect();

      // Stop if parent is a list of multiple conversation turns
      const turnChildren = Array.from(parent.children).filter((ch) => {
        if (ch.tagName === 'SCRIPT' || ch.tagName === 'STYLE') return false;
        const r = ch.getBoundingClientRect();
        return r.height >= 28 && r.width >= 120;
      });
      if (turnChildren.length >= 2) {
        // Only treat a sibling as another conversation turn if it is a genuine turn wrapper or contains a user/author message.
        // NEVER treat code-card, table, ul, p, or h3 inside a single response as separate turns!
        const hasOtherTurn = turnChildren.some(
          (ch) =>
            ch !== cur &&
            (ch.hasAttribute('data-turn') ||
              ch.getAttribute('data-testid')?.startsWith('conversation-turn-') ||
              ch.tagName === 'ARTICLE' ||
              ch.tagName === 'USER-QUERY' ||
              ch.tagName === 'MODEL-RESPONSE' ||
              ch.getAttribute('data-awt-role') === 'user-bubble' ||
              ch.querySelector('[data-awt-role="user-bubble"], [data-message-author-role], user-query, model-response'))
        );
        if (hasOtherTurn) break;
      }

      // Stop right before expanding from a centered response column into a full-viewport row
      if (cr.width >= 260 && cr.width <= maxCardWidth && pr.width > maxCardWidth + 40) {
        break;
      }

      // Stop if parent itself exceeds maxCardWidth when cur is already a clean message block
      if (pr.width > maxCardWidth + 40 && cr.width >= 220) {
        break;
      }

      cur = parent;
    }

    return cur;
  }

  function tagAssistantCards(siteType, paneLeft, paneRight, paneW, composer) {
    // First, clean up any accidental nested assistant-cards if DOM shifted
    document.querySelectorAll('[data-awt-role="assistant-card"] [data-awt-role="assistant-card"]').forEach((nested) => {
      nested.removeAttribute('data-awt-role');
    });

    const rawSeeds = new Set();

    // 1. Broad semantic selectors covering ChatGPT (2024-2026), Gemini (2024-2026), Claude (2024-2026)
    const assistantSelectors = [
      '[data-message-author-role="assistant"]',
      '[data-turn="assistant"] .markdown',
      '[data-turn="assistant"] .prose',
      '[data-turn="assistant"]',
      '.agent-turn',
      'model-response .response-container',
      'model-response .presented-response-container',
      'model-response',
      'response-container',
      '.response-container',
      '.presented-response-container',
      'message-content',
      '.markdown-main-panel',
      '.model-response-text',
      '.font-claude-response',
      '.font-claude-message',
      '.standard-markdown',
      '.progressive-markdown',
      'main .markdown',
      'main .prose',
      '[class*="markdown"]'
    ];

    for (const sel of assistantSelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (isOverlayEl(el)) return;
        // CRITICAL: Never re-seed anything already inside an assistant-card!
        if (el.closest('[data-awt-role="assistant-card"], [data-awt-role="sidebar"], [data-awt-role="composer"], [data-awt-role="header"], [data-awt-role="user-bubble"]')) {
          return;
        }
        if (el.querySelector('[data-awt-role="assistant-card"]')) return;
        if (composer && el.contains(composer)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 20) return;
        if (r.left < paneLeft - 24) return;
        rawSeeds.add(el);
      });
    }

    const maxCardWidth = Math.min(paneW * 0.86, 1020);
    const vh = window.innerHeight || 800;

    // 2. Also sweep any untagged visible response content (e.g. older scrolled turns or obfuscated DOM)
    const contentNodes = document.querySelectorAll('p, ul, ol, pre, table');
    for (const el of contentNodes) {
      if (isOverlayEl(el)) continue;
      if (
        el.closest(
          '[data-awt-role="assistant-card"], [data-awt-role="sidebar"], [data-awt-role="composer"], [data-awt-role="header"], [data-awt-role="user-bubble"], nav, aside, header, footer, form'
        )
      ) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 200 || r.height < 18) continue;
      if (r.left < paneLeft - 10 || r.right > paneRight + 10) continue;
      if (r.bottom < 30 || r.top > vh - 30) continue;
      const txt = (el.innerText || '').trim();
      if (txt.length < 32 && el.tagName !== 'PRE' && el.tagName !== 'TABLE') continue;
      if (/can make mistakes|có thể mắc lỗi|dùng thử|nhận ưu đãi/i.test(txt) && txt.length < 130) continue;
      rawSeeds.add(el);
    }

    const LEAF_TAGS = new Set(['P', 'UL', 'OL', 'TABLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

    // Refresh inner opaque clearing on existing visible assistant-cards (catches streamed Canvas/document cards)
    document.querySelectorAll('[data-awt-role="assistant-card"]').forEach((existingCard) => {
      const er = existingCard.getBoundingClientRect();
      if (er.bottom > 0 && er.top < vh) {
        clearInnerOpaque(existingCard, { minWidth: 160, minHeight: 36, preserveCode: true });
      }
    });

    const cardSet = new Set();
    for (const seed of rawSeeds) {
      if (seed.closest('[data-awt-role="assistant-card"]')) continue;
      let start = seed;

      // If seed is a leaf element (p, ul, table, pre), lift it to its enclosing markdown/message block first
      if (LEAF_TAGS.has(start.tagName)) {
        const enclosing = start.closest(
          '.markdown, .prose, [data-message-author-role="assistant"], .agent-turn, model-response, .response-container, .font-claude-response, .font-claude-message'
        );
        if (enclosing && (!composer || !enclosing.contains(composer)) && !enclosing.querySelector('[data-awt-role="user-bubble"]')) {
          start = enclosing;
        } else if (start.parentElement && start.parentElement.tagName !== 'MAIN' && start.parentElement !== document.body) {
          start = start.parentElement;
        }
      }

      const sr = start.getBoundingClientRect();
      if (sr.width > maxCardWidth) {
        const centered =
          start.querySelector('[class*="max-w-(--thread-content-max-width)"], [class*="max-w-"][class*="mx-auto"], .group\\/turn-messages, .agent-turn, .response-container, .markdown, .prose') ||
          Array.from(start.querySelectorAll('div')).find((d) => {
            const dr = d.getBoundingClientRect();
            return dr.width >= 280 && dr.width <= maxCardWidth && dr.height >= 28;
          });
        if (centered) start = centered;
      }

      const card = climbToResponseCard(start, paneW, composer);
      if (!card || card === document.body || card.tagName === 'MAIN') continue;
      // Never tag a bare leaf element (p/ul/table) directly as a standalone card
      if (LEAF_TAGS.has(card.tagName)) continue;
      if (card.getAttribute('data-awt-role') === 'assistant-card') continue;
      if (card.hasAttribute('data-awt-role')) continue;
      if (card.closest('[data-awt-role="assistant-card"]')) continue;
      if (composer && card.contains(composer)) continue;
      if (card.querySelector('[data-awt-role="user-bubble"]')) continue;

      const cr = card.getBoundingClientRect();
      if (cr.width < 160 || cr.height < 24) continue;
      if (cr.width >= paneW * 0.96 && cr.height >= vh * 0.82) continue;
      cardSet.add(card);
    }

    // Deduplicate nested cards: keep only the outermost valid card per assistant reply
    const cards = Array.from(cardSet);
    for (const card of cards) {
      if (card.closest('[data-awt-role="assistant-card"]')) continue;
      if (cards.some((other) => other !== card && other.contains(card))) continue;
      // Remove any stale inner assistant-card tags if an outer unified card supersedes them
      card.querySelectorAll('[data-awt-role="assistant-card"]').forEach((inner) => inner.removeAttribute('data-awt-role'));

      card.setAttribute('data-awt-role', 'assistant-card');
      card.removeAttribute('data-awt-clear-bg');
      markAncestorsTransparent(card, document.body);
      if (card.parentElement && card.parentElement !== document.body) {
        card.parentElement.setAttribute('data-awt-turn-parent', 'true');
      }

      // Clear opaque inner wrappers inside card while keeping code blocks, inline code, & action buttons clean
      clearInnerOpaque(card, { minWidth: 160, minHeight: 36, preserveCode: true });

      // Style code block containers inside the card cleanly (including language header bar)
      card.querySelectorAll('pre').forEach((pre) => {
        let target = pre;
        let cur = pre.parentElement;
        for (let depth = 0; depth < 3 && cur && cur !== card; depth++) {
          if (
            cur.querySelectorAll('pre').length === 1 &&
            cur.clientHeight <= pre.clientHeight + 96 &&
            cur.clientWidth <= pre.clientWidth + 56
          ) {
            target = cur;
            cur = cur.parentElement;
          } else {
            break;
          }
        }
        target.setAttribute('data-awt-role', 'code-card');
        if (target !== pre) {
          target.querySelectorAll('div, header').forEach((d) => {
            if (!d.closest('button, a') && hasBlockingBg(d, 0.35)) {
              d.setAttribute('data-awt-inner-clear', 'true');
            }
          });
        }
      });
    }
  }

  function enhanceAiSiteDom(siteType) {
    if (!document.body) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;

    // 1. Sidebar
    const sidebar = findSidebar(siteType, vw, vh);
    let sidebarRight = 0;
    if (sidebar) {
      sidebar.setAttribute('data-awt-role', 'sidebar');
      sidebar.removeAttribute('data-awt-clear-bg');
      markAncestorsTransparent(sidebar, document.body);
      clearInnerOpaque(sidebar, { preserveRows: true });
      sidebarRight = Math.round(sidebar.getBoundingClientRect().right);
    }

    const paneLeft = sidebarRight;
    const paneRight = vw;
    const paneW = Math.max(320, paneRight - paneLeft);

    // 2. Main container transparent
    const main = document.querySelector('main');
    if (main) {
      main.setAttribute('data-awt-clear-bg', 'true');
      markAncestorsTransparent(main, document.body);
    }

    // 3. Top Header Bar
    const header = findHeader(siteType, vw, vh, paneLeft, paneW);
    if (header) {
      header.setAttribute('data-awt-role', 'header');
      header.removeAttribute('data-awt-clear-bg');
      markAncestorsTransparent(header, document.body);
      clearInnerOpaque(header, { minWidth: 80, minHeight: 24 });
    }

    // 4. Floating Composer Pill + transparent bottom strip
    const composer = findComposer(vw, vh, paneLeft, paneW);
    if (composer) {
      composer.setAttribute('data-awt-role', 'composer');
      composer.removeAttribute('data-awt-clear-bg');
      markAncestorsTransparent(composer, document.body);
      clearInnerOpaque(composer, { minWidth: 60, minHeight: 20 });
      clearBottomStripSiblings(composer, vh, paneLeft, paneW);
    }

    // 5. User Message Bubbles & Assistant Response Cards
    tagUserBubbles(siteType, paneLeft, paneRight, paneW);
    tagAssistantCards(siteType, paneLeft, paneRight, paneW, composer);

    // 6. Sweep any remaining full-pane opaque dark/light wrappers & bottom/top strips
    clearFullPaneCanvases(vw, vh, paneLeft, paneW);
  }

  function runSiteEnhancer() {
    enhanceTimer = null;
    if (!currentResolution || !currentResolution.enabled) return;
    const siteType = currentResolution.siteType;
    if (ENHANCED_SITES.has(siteType)) {
      enhanceAiSiteDom(siteType);
    }
  }

  function scheduleEnhance(withSettle = false) {
    const isPerf = Boolean(currentResolution && currentResolution.perfMode);
    const delay = isPerf ? 380 : 120;
    if (!enhanceTimer) {
      enhanceTimer = setTimeout(() => {
        requestAnimationFrame(runSiteEnhancer);
      }, delay);
    }
    if (withSettle) {
      clearTimeout(settleTimer1);
      clearTimeout(settleTimer2);
      settleTimer1 = setTimeout(runSiteEnhancer, isPerf ? 500 : 280);
      settleTimer2 = setTimeout(runSiteEnhancer, isPerf ? 1100 : 800);
    }
  }

  function onScrollCapture() {
    if (!currentResolution || !currentResolution.enabled) return;
    if (scrollThrottle) return;
    const waitMs = currentResolution.perfMode ? 320 : 180;
    scrollThrottle = setTimeout(() => {
      scrollThrottle = null;
      scheduleEnhance(false);
    }, waitMs);
  }

  function onResizeOrNav() {
    if (!currentResolution || !currentResolution.enabled) return;
    scheduleEnhance(true);
  }

  function startObservers() {
    const root = document.documentElement;
    if (!rootObserver && root) {
      rootObserver = new MutationObserver(() => {
        if (isMutatingRoot) return;
        if (!currentResolution || !currentResolution.enabled || !currentResolution.preset) return;

        if (!document.getElementById(IFRAME_ID)) {
          ensureIframe(currentResolution.preset);
        }

        const expectedSiteClass = `awt-site-${currentResolution.siteType || 'generic'}`;
        const expectedPerf = Boolean(currentResolution.perfMode);
        if (
          !root.classList.contains('awt-active') ||
          !root.classList.contains(expectedSiteClass) ||
          root.classList.contains('awt-perf-mode') !== expectedPerf
        ) {
          setSiteClasses(true, currentResolution.siteType, expectedPerf);
        }
        if (!root.style.getPropertyValue('--awt-surface') && lastAppliedColors) {
          applyColorVariables(lastAppliedColors, lastAppliedVisual);
        }
      });
      rootObserver.observe(root, { childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    }

    if (!bodyObserver && document.body) {
      bodyObserver = new MutationObserver(() => {
        scheduleEnhance(true);
      });
      bodyObserver.observe(document.body, { childList: true, subtree: true });
      document.addEventListener('scroll', onScrollCapture, true);
      window.addEventListener('resize', onResizeOrNav);
      window.addEventListener('popstate', onResizeOrNav);
      scheduleEnhance(true);
    } else if (!bodyObserver) {
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          if (currentResolution && currentResolution.enabled) {
            startObservers();
          }
        },
        { once: true }
      );
    }
  }

  function stopObservers() {
    clearTimeout(enhanceTimer);
    enhanceTimer = null;
    clearTimeout(settleTimer1);
    clearTimeout(settleTimer2);
    clearTimeout(scrollThrottle);
    scrollThrottle = null;
    if (rootObserver) {
      rootObserver.disconnect();
      rootObserver = null;
    }
    if (bodyObserver) {
      bodyObserver.disconnect();
      bodyObserver = null;
    }
    document.removeEventListener('scroll', onScrollCapture, true);
    window.removeEventListener('resize', onResizeOrNav);
    window.removeEventListener('popstate', onResizeOrNav);
  }

  function setSiteClasses(active, siteType, perfMode = false) {
    const root = document.documentElement;
    if (!root) return;
    isMutatingRoot = true;
    try {
      const toRemove = [...root.classList].filter((cls) => cls.startsWith('awt-site-'));
      toRemove.forEach((cls) => root.classList.remove(cls));

      if (active) {
        const site = siteType || 'generic';
        root.classList.add('awt-active');
        root.classList.add(`awt-site-${site}`);
        root.classList.toggle('awt-perf-mode', Boolean(perfMode));
        root.setAttribute('data-awt-active', 'true');
        root.setAttribute('data-awt-site', site);
        if (perfMode) root.setAttribute('data-awt-perf', 'true');
        else root.removeAttribute('data-awt-perf');
      } else {
        root.classList.remove('awt-active', 'awt-tone-dark', 'awt-tone-light', 'awt-perf-mode');
        root.removeAttribute('data-awt-active');
        root.removeAttribute('data-awt-site');
        root.removeAttribute('data-awt-perf');
      }
    } finally {
      isMutatingRoot = false;
    }
  }

  function applyResolution(resolution) {
    currentResolution = resolution;
    if (!resolution || !resolution.enabled || !resolution.preset) {
      stopObservers();
      setSiteClasses(false, null, false);
      clearColorVariables();
      clearDomTags();
      removeIframe();
      return;
    }

    setSiteClasses(true, resolution.siteType, Boolean(resolution.perfMode));
    applyColorVariables(resolution.preset.colors, resolution.preset.visual);
    ensureIframe(resolution.preset);
    startObservers();
    scheduleEnhance(true);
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
        postToIframe({ type: 'AWT_APPLY_PRESET', preset: currentResolution.preset, perfMode: Boolean(currentResolution.perfMode) });
        postToIframe({ type: 'AWT_VISIBILITY', hidden: document.hidden });
      }
    } else if (data.type === 'AWT_LIVE_COLORS' && data.colors) {
      if (currentResolution && currentResolution.enabled && currentResolution.preset && !currentResolution.perfMode) {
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
