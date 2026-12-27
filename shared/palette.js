/**
 * AuraFlow — Video & Image Palette Extraction + Harmonious Auto Theme Generator
 * Extracts representative color clusters from multiple video frames (or image)
 * and synthesizes a readable dark or light glassmorphic UI color scheme.
 */
(function (root) {
  const AWT = (root.AWT = root.AWT || {});

  function colorDistanceSq(a, b) {
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return dr * dr + dg * dg + db * db;
  }

  /**
   * Quantize and cluster RGB pixels using lightweight K-Means
   */
  function extractClustersFromImageData(imageData, k = 6) {
    const data = imageData.data;
    const samples = [];
    const step = 4 * 2; // sample every 2nd pixel on small canvas

    for (let i = 0; i < data.length; i += step) {
      const a = data[i + 3];
      if (a < 128) continue;
      samples.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
    }
    if (samples.length === 0) {
      return [
        { r: 124, g: 108, b: 255, count: 1 },
        { r: 56, g: 189, b: 248, count: 1 },
        { r: 20, g: 24, b: 48, count: 1 }
      ];
    }

    // Initialize centroids using evenly spaced samples sorted by hue/luminance
    const stride = Math.max(1, Math.floor(samples.length / k));
    const centroids = [];
    for (let i = 0; i < k && i * stride < samples.length; i++) {
      const p = samples[i * stride];
      centroids.push({ r: p.r, g: p.g, b: p.b, count: 0 });
    }

    // 8 iterations of k-means
    for (let iter = 0; iter < 8; iter++) {
      const sums = centroids.map(() => ({ r: 0, g: 0, b: 0, count: 0 }));
      for (let i = 0; i < samples.length; i++) {
        const p = samples[i];
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const d = colorDistanceSq(p, centroids[c]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = c;
          }
        }
        sums[bestIdx].r += p.r;
        sums[bestIdx].g += p.g;
        sums[bestIdx].b += p.b;
        sums[bestIdx].count += 1;
      }

      for (let c = 0; c < centroids.length; c++) {
        if (sums[c].count > 0) {
          centroids[c].r = sums[c].r / sums[c].count;
          centroids[c].g = sums[c].g / sums[c].count;
          centroids[c].b = sums[c].b / sums[c].count;
          centroids[c].count = sums[c].count;
        }
      }
    }

    return centroids
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Build a harmonious UI color palette from extracted clusters
   * @param {Array<{r,g,b,count}>} clusters
   * @param {'auto'|'dark'|'light'} preferredTone
   * @param {string|null} forcedAccentHex - Optional swatch selected by user
   */
  function buildThemeFromClusters(clusters, preferredTone = 'auto', forcedAccentHex = null) {
    const totalPixels = clusters.reduce((acc, c) => acc + c.count, 0) || 1;
    let avgLum = 0;

    const enriched = clusters.map((c) => {
      const hsl = AWT.rgbToHsl(c.r, c.g, c.b);
      const lum = AWT.relativeLuminance(c.r, c.g, c.b);
      const weight = c.count / totalPixels;
      avgLum += lum * weight;

      // Vibrancy score favors saturated, mid-lightness colors that aren't too tiny
      const lightnessFactor = 1 - Math.abs(hsl.l - 55) / 55;
      const satFactor = Math.pow(hsl.s / 100, 1.35);
      const vibrancy = satFactor * Math.max(0.15, lightnessFactor) * Math.pow(weight + 0.05, 0.35);

      return {
        ...c,
        hex: AWT.rgbToHex(c.r, c.g, c.b),
        hsl,
        lum,
        weight,
        vibrancy
      };
    });

    // Deduplicate very close swatches for UI display
    const swatches = [];
    for (const item of [...enriched].sort((a, b) => b.vibrancy - a.vibrancy)) {
      if (swatches.every((s) => colorDistanceSq(s, item) > 900)) {
        swatches.push(item);
      }
      if (swatches.length >= 6) break;
    }
    if (swatches.length < 4) {
      for (const item of enriched) {
        if (!swatches.includes(item)) swatches.push(item);
        if (swatches.length >= 5) break;
      }
    }

    // Decide dark vs light glass tone (bias slightly toward dark glass for video legibility)
    let baseTone = preferredTone;
    if (baseTone !== 'dark' && baseTone !== 'light') {
      baseTone = avgLum > 0.62 ? 'light' : 'dark';
    }

    // Dominant ambient hue
    const dominant = enriched[0] || { hsl: { h: 245, s: 45, l: 20 } };

    // Choose primary accent
    let accentHsl;
    if (forcedAccentHex) {
      const rgb = AWT.hexToRgb(forcedAccentHex);
      accentHsl = AWT.rgbToHsl(rgb.r, rgb.g, rgb.b);
    } else {
      const vibrantSorted = [...enriched].sort((a, b) => b.vibrancy - a.vibrancy);
      const best = vibrantSorted[0] || dominant;
      accentHsl = { ...best.hsl };
    }

    // Clamp accent saturation/lightness so buttons/links always look vivid & readable
    const accentL = baseTone === 'dark'
      ? Math.max(58, Math.min(74, accentHsl.l < 40 ? 64 : accentHsl.l))
      : Math.max(38, Math.min(52, accentHsl.l > 60 ? 45 : accentHsl.l));
    const accentS = Math.max(48, Math.min(92, accentHsl.s < 20 ? 58 : accentHsl.s));
    const accentRgb = AWT.hslToRgb(accentHsl.h, accentS, accentL);
    const accent = AWT.rgbToHex(accentRgb.r, accentRgb.g, accentRgb.b);

    // Choose secondary accent (distinct hue from primary)
    let secCandidate = swatches.find(
      (s) => Math.min(Math.abs(s.hsl.h - accentHsl.h), 360 - Math.abs(s.hsl.h - accentHsl.h)) > 35
    );
    let secHsl = secCandidate
      ? { ...secCandidate.hsl }
      : { h: (accentHsl.h + 42) % 360, s: accentS, l: accentL };
    const secRgb = AWT.hslToRgb(
      secHsl.h,
      Math.max(45, Math.min(88, secHsl.s)),
      baseTone === 'dark' ? Math.max(58, Math.min(76, secHsl.l || 65)) : Math.max(38, Math.min(54, secHsl.l || 46))
    );
    const accentSecondary = AWT.rgbToHex(secRgb.r, secRgb.g, secRgb.b);

    // Surface tint: subtly infused with the video's dominant hue
    const surfHue = dominant.hsl.s > 10 ? dominant.hsl.h : accentHsl.h;
    const surfSat = Math.min(34, Math.max(10, dominant.hsl.s * 0.42));
    const surfLight = baseTone === 'dark' ? 9.5 : 96.5;
    const surfRgb = AWT.hslToRgb(surfHue, surfSat, surfLight);
    const surfaceTint = AWT.rgbToHex(surfRgb.r, surfRgb.g, surfRgb.b);

    // Border tint: harmonious glow
    const borderRgb = AWT.hslToRgb(accentHsl.h, Math.min(85, accentS), baseTone === 'dark' ? 68 : 48);
    const borderTint = AWT.rgbToHex(borderRgb.r, borderRgb.g, borderRgb.b);

    // User bubble tint
    const bubbleRgb = AWT.hslToRgb(
      accentHsl.h,
      Math.min(55, Math.max(22, accentS * 0.65)),
      baseTone === 'dark' ? 22 : 89
    );
    const userBubbleTint = AWT.rgbToHex(bubbleRgb.r, bubbleRgb.g, bubbleRgb.b);

    // High-contrast readable text colors subtly tinted by dominant hue
    const textPrimaryRgb = baseTone === 'dark'
      ? AWT.hslToRgb(surfHue, 16, 95)
      : AWT.hslToRgb(surfHue, 26, 11);
    const textSecondaryRgb = baseTone === 'dark'
      ? AWT.hslToRgb(surfHue, 14, 78)
      : AWT.hslToRgb(surfHue, 18, 32);

    // Gradient fallback stops derived from the video's mood
    const gradientStops = [0, 1, 2, 3].map((idx) => {
      const src = enriched[idx % enriched.length] || dominant;
      const gRgb = AWT.hslToRgb(
        src.hsl.h,
        Math.min(60, Math.max(24, src.hsl.s * 0.75)),
        baseTone === 'dark' ? 14 + idx * 4 : 86 - idx * 3
      );
      return AWT.rgbToHex(gRgb.r, gRgb.g, gRgb.b);
    });

    return {
      extractedPalette: swatches.map((s) => s.hex),
      gradientStops,
      colors: {
        baseTone,
        accent,
        accentSecondary,
        surfaceTint,
        borderTint,
        textPrimary: AWT.rgbToHex(textPrimaryRgb.r, textPrimaryRgb.g, textPrimaryRgb.b),
        textSecondary: AWT.rgbToHex(textSecondaryRgb.r, textSecondaryRgb.g, textSecondaryRgb.b),
        userBubbleTint
      }
    };
  }

  /**
   * Extract palette directly from a currently playing <video> or loaded <img> element (fast, single-frame)
   */
  function extractFromElement(mediaEl, preferredTone = 'auto') {
    const canvas = document.createElement('canvas');
    const w = 48;
    const h = 28;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.drawImage(mediaEl, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const clusters = extractClustersFromImageData(imgData, 6);
      return buildThemeFromClusters(clusters, preferredTone);
    } catch (_) {
      // Cross-origin tainted canvas
      return null;
    }
  }

  /**
   * Sample multiple frames across a video Blob/URL for accurate overall palette extraction
   */
  async function extractFromVideoSource(sourceUrl, preferredTone = 'auto') {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      if (/^https?:\/\//i.test(sourceUrl)) {
        video.crossOrigin = 'anonymous';
      }

      const canvas = document.createElement('canvas');
      const w = 64;
      const h = 36;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      let settled = false;
      const finish = (err, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        video.pause();
        video.removeAttribute('src');
        video.load();
        if (err) reject(err);
        else resolve(result);
      };

      const timeoutId = setTimeout(() => {
        finish(new Error('Timeout khi phân tích màu video'));
      }, 12000);

      video.onerror = () => finish(new Error('Không thể đọc video để phân tích màu'));

      video.onloadedmetadata = async () => {
        try {
          const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
          const ratios = duration > 1.5 ? [0.1, 0.3, 0.5, 0.72, 0.88] : [0.2, 0.5];
          const allClusters = [];

          for (const ratio of ratios) {
            const targetTime = Math.min(duration - 0.05, Math.max(0, duration * ratio));
            await new Promise((res) => {
              const onSeeked = () => {
                video.removeEventListener('seeked', onSeeked);
                res();
              };
              video.addEventListener('seeked', onSeeked, { once: true });
              try {
                video.currentTime = targetTime;
              } catch (_) {
                res();
              }
              setTimeout(res, 1500);
            });

            ctx.drawImage(video, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const frameClusters = extractClustersFromImageData(imgData, 5);
            allClusters.push(...frameClusters);
          }

          // Merge clusters across frames by running a light pass over weighted centroids
          const merged = [];
          for (const c of allClusters) {
            const existing = merged.find((m) => colorDistanceSq(m, c) < 1200);
            if (existing) {
              const total = existing.count + c.count;
              existing.r = (existing.r * existing.count + c.r * c.count) / total;
              existing.g = (existing.g * existing.count + c.g * c.count) / total;
              existing.b = (existing.b * existing.count + c.b * c.count) / total;
              existing.count = total;
            } else {
              merged.push({ ...c });
            }
          }
          merged.sort((a, b) => b.count - a.count);
          finish(null, buildThemeFromClusters(merged, preferredTone));
        } catch (err) {
          finish(err);
        }
      };

      video.src = sourceUrl;
      video.load();
    });
  }

  /**
   * Extract palette from an Image Blob/URL
   */
  async function extractFromImageSource(sourceUrl, preferredTone = 'auto') {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (/^https?:\/\//i.test(sourceUrl)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        const result = extractFromElement(img, preferredTone);
        if (result) resolve(result);
        else reject(new Error('Không thể trích xuất màu từ ảnh (có thể do CORS)'));
      };
      img.onerror = () => reject(new Error('Không thể tải ảnh để phân tích màu'));
      img.src = sourceUrl;
    });
  }

  /**
   * Re-harmonize theme colors around a specific user-chosen accent hex
   */
  function buildFromAccentHex(accentHex, baseTone = 'dark', existingSwatches = []) {
    const rgb = AWT.hexToRgb(accentHex);
    const clusters = [{ r: rgb.r, g: rgb.g, b: rgb.b, count: 10 }];
    for (const hex of existingSwatches) {
      const sRgb = AWT.hexToRgb(hex);
      clusters.push({ r: sRgb.r, g: sRgb.g, b: sRgb.b, count: 4 });
    }
    return buildThemeFromClusters(clusters, baseTone, accentHex);
  }

  AWT.palette = {
    extractFromElement,
    extractFromVideoSource,
    extractFromImageSource,
    buildThemeFromClusters,
    buildFromAccentHex
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
