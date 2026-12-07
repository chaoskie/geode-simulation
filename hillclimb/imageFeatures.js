// Image features for comparing a render with a reference photo. Runs in a browser page
// (decode via canvas), so it works for PNG and JPEG without native dependencies.
// Exposes globalThis.geodeFeatures(dataUrl, opts) -> features, globalThis.geodeDistance(a, b) -> scores.

(() => {
  const MAX = 512;

  function srgbToLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  function rgbToLab(r, g, b) {
    const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
    let x = (0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047;
    let y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B;
    let z = (0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883;
    const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  // ---- Specimen masks (pure functions, unit-tested in tests/imageMask.test.ts) ----

  // Fill polygons (even-odd, pixel centres) given as lists of [x, y] in 0..1 image fractions.
  // `exclude` polygons are cut out again (hands, stands). Returns a Uint8Array(w * h), 1 = specimen.
  function rasterizePolygons(w, h, polygons, exclude = []) {
    const out = new Uint8Array(w * h);
    const fill = (polys, v) => {
      for (const poly of polys) {
        const n = poly.length;
        if (n < 3) continue;
        for (let y = 0; y < h; y++) {
          const py = y + 0.5, xs = [];
          for (let i = 0; i < n; i++) {
            const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % n];
            const y0 = ay * h, y1 = by * h;
            if ((y0 <= py && y1 > py) || (y1 <= py && y0 > py)) xs.push((ax + (py - y0) / (y1 - y0) * (bx - ax)) * w);
          }
          xs.sort((a, b) => a - b);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(w - 1, Math.ceil(xs[k + 1] - 0.5) - 1);
            for (let x = xa; x <= xb; x++) out[y * w + x] = v;
          }
        }
      }
    };
    fill(polygons, 1);
    fill(exclude, 0);
    return out;
  }

  // Specimen of a render on a flat background: every pixel that is not connected to the image border through
  // pixels within `thr` (CIELAB distance) of the border median. The cavity inside the stone can be as dark as the
  // background and still counts as specimen, because it is not connected to the border. L, A, B are Float32Arrays.
  function floodBackground(L, A, B, w, h, thr = 6) {
    const n = w * h, border = [];
    for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
    const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };
    const bg = [med(border.map((i) => L[i])), med(border.map((i) => A[i])), med(border.map((i) => B[i]))];
    const isBg = (i) => Math.hypot(L[i] - bg[0], A[i] - bg[1], B[i] - bg[2]) < thr;
    const seen = new Uint8Array(n), stack = [];
    for (const i of border) if (!seen[i] && isBg(i)) { seen[i] = 1; stack.push(i); }
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      if (x > 0 && !seen[i - 1] && isBg(i - 1)) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && !seen[i + 1] && isBg(i + 1)) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && !seen[i - w] && isBg(i - w)) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && !seen[i + w] && isBg(i + w)) { seen[i + w] = 1; stack.push(i + w); }
    }
    const fg = new Uint8Array(n);
    for (let i = 0; i < n; i++) fg[i] = seen[i] ? 0 : 1;
    return fg;
  }

  // Crop a w-wide mask to the pixel box [x0, y0) .. [x1, y1).
  function cropMask(mask, w, x0, y0, x1, y1) {
    const nw = x1 - x0, nh = y1 - y0, out = new Uint8Array(nw * nh);
    for (let y = 0; y < nh; y++) out.set(mask.subarray((y + y0) * w + x0, (y + y0) * w + x1), y * nw);
    return out;
  }

  // Mask of the pixels whose whole (2r+1)^2 neighbourhood is specimen: local features (gradient, sparkle) are
  // taken there so that the step between specimen and background does not count as texture.
  function interior(mask, w, h, r) {
    const out = new Uint8Array(w * h);
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      let ok = 1;
      for (let v = -r; v <= r && ok; v++) for (let u = -r; u <= r; u++) if (!mask[(y + v) * w + x + u]) { ok = 0; break; }
      out[y * w + x] = ok;
    }
    return out;
  }

  // Drop connected pieces of the mask smaller than `minFrac` of the largest piece (4-connected). A crop of a render that
  // cuts into the neighbouring half leaves a sliver of it at the edge; that is framing, not specimen.
  function dropSpecks(mask, w, h, minFrac = 0.05) {
    const label = new Int32Array(w * h), sizes = [0];
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || label[s]) continue;
      const id = sizes.length, stack = [s];
      label[s] = id;
      let size = 0;
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i / w) | 0;
        size++;
        if (x > 0 && mask[i - 1] && !label[i - 1]) { label[i - 1] = id; stack.push(i - 1); }
        if (x < w - 1 && mask[i + 1] && !label[i + 1]) { label[i + 1] = id; stack.push(i + 1); }
        if (y > 0 && mask[i - w] && !label[i - w]) { label[i - w] = id; stack.push(i - w); }
        if (y < h - 1 && mask[i + w] && !label[i + w]) { label[i + w] = id; stack.push(i + w); }
      }
      sizes.push(size);
    }
    const out = new Uint8Array(w * h), big = Math.max(0, ...sizes);
    for (let i = 0; i < w * h; i++) if (label[i] && sizes[label[i]] >= minFrac * big) out[i] = 1;
    return out;
  }

  globalThis.geodeMask = { rasterizePolygons, floodBackground, cropMask, interior, dropSpecks };

  async function decode(dataUrl) {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const s = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return { w, h, px: ctx.getImageData(0, 0, w, h).data };
  }

  // opts.crop = [x0, y0, x1, y1] in 0..1 image fractions, to compare one region (e.g. one geode half).
  // Specimen mask, in order of preference (the crop is applied to the mask as well):
  //   opts.mask = { polygons, exclude } in 0..1 fractions of the whole image (photos, hillclimb/masks/<ref>.json);
  //   opts.auto = 'flood' (renders on a flat background, see floodBackground);
  //   neither: the legacy rule, pixels clearly different from the median colour of the (cropped) border.
  // opts.debug = true also returns `debugPng`, the cropped image with everything outside the mask tinted magenta.
  async function features(dataUrl, opts = {}) {
    let { w, h, px } = await decode(dataUrl);
    let given = null;
    if (opts.mask) given = rasterizePolygons(w, h, opts.mask.polygons, opts.mask.exclude || []);
    else if (opts.auto === 'flood') {
      const m = w * h, L0 = new Float32Array(m), A0 = new Float32Array(m), B0 = new Float32Array(m);
      for (let i = 0; i < m; i++) { const lab = rgbToLab(px[4 * i], px[4 * i + 1], px[4 * i + 2]); L0[i] = lab[0]; A0[i] = lab[1]; B0[i] = lab[2]; }
      given = floodBackground(L0, A0, B0, w, h, opts.floodThreshold ?? 6);
    }
    if (opts.crop) {
      const [a, b, c, d] = opts.crop;
      const x0 = Math.floor(a * w), y0 = Math.floor(b * h), x1 = Math.ceil(c * w), y1 = Math.ceil(d * h);
      const nw = x1 - x0, nh = y1 - y0, out = new Uint8ClampedArray(nw * nh * 4);
      for (let y = 0; y < nh; y++) out.set(px.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x1) * 4), y * nw * 4);
      if (given) given = cropMask(given, w, x0, y0, x1, y1);
      w = nw; h = nh; px = out;
    }
    if (given && opts.auto === 'flood') given = dropSpecks(given, w, h, 0.05);
    const n = w * h;
    const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) { const lab = rgbToLab(px[4 * i], px[4 * i + 1], px[4 * i + 2]); L[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2]; }

    let fg, area = 0, cx = 0, cy = 0, bg = [0, 0, 0];
    if (given) {
      fg = given;
      for (let i = 0; i < n; i++) if (fg[i]) { area++; cx += i % w; cy += (i / w) | 0; }
    } else {
      // legacy: background = median Lab of the border; foreground = clearly different from it
      const border = [];
      for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
      for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
      const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };
      bg = [med(border.map((i) => L[i])), med(border.map((i) => A[i])), med(border.map((i) => B[i]))];
      fg = new Uint8Array(n);
      const thr = opts.bgThreshold ?? 14;
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(L[i] - bg[0], A[i] - bg[1], B[i] - bg[2]);
        if (d > thr) { fg[i] = 1; area++; cx += i % w; cy += (i / w) | 0; }
      }
    }
    if (area < 50) { fg = new Uint8Array(n).fill(1); area = n; cx = 0; cy = 0; for (let i = 0; i < n; i++) { cx += i % w; cy += (i / w) | 0; } }
    cx /= area; cy /= area;
    // the specimen's own centre (centroid of the mask) and radius (of the disc with the same area): every radial
    // feature below is relative to these, so framing and zoom differences do not matter
    const rEq = Math.sqrt(area / Math.PI);

    // histograms
    const hL = new Float32Array(16), hAB = new Float32Array(144);
    let mL = 0, mA = 0, mB = 0, mC = 0;
    for (let i = 0; i < n; i++) if (fg[i]) {
      hL[Math.min(15, Math.max(0, Math.floor(L[i] / 100 * 16)))]++;
      const ai = Math.min(11, Math.max(0, Math.floor((A[i] + 60) / 10))), bi = Math.min(11, Math.max(0, Math.floor((B[i] + 60) / 10)));
      hAB[bi * 12 + ai]++;
      mL += L[i]; mA += A[i]; mB += B[i]; mC += Math.hypot(A[i], B[i]);
    }
    for (let i = 0; i < 16; i++) hL[i] /= area;
    for (let i = 0; i < 144; i++) hAB[i] /= area;
    mL /= area; mA /= area; mB /= area; mC /= area;
    let sL = 0; for (let i = 0; i < n; i++) if (fg[i]) sL += (L[i] - mL) ** 2; sL = Math.sqrt(sL / area);

    // radial profile of L and chroma from the foreground centroid, radius normalised by rEq
    const RB = 24, radL = new Float32Array(RB), radC = new Float32Array(RB), radN = new Float32Array(RB);
    for (let i = 0; i < n; i++) if (fg[i]) {
      const r = Math.hypot(i % w - cx, ((i / w) | 0) - cy) / rEq;
      const k = Math.min(RB - 1, Math.floor(r / 1.2 * RB));
      radL[k] += L[i]; radC[k] += Math.hypot(A[i], B[i]); radN[k]++;
    }
    for (let k = 0; k < RB; k++) if (radN[k]) { radL[k] /= radN[k]; radC[k] /= radN[k]; }

    // banding: mean |second difference| of L along 64 radial rays, per unit radius
    let band = 0, bandN = 0;
    const steps = Math.max(8, Math.floor(rEq));
    for (let a = 0; a < 64; a++) {
      const dx = Math.cos(a / 64 * 2 * Math.PI), dy = Math.sin(a / 64 * 2 * Math.PI);
      let p2 = null, p1 = null;
      for (let s = 0; s < steps; s++) {
        const x = Math.round(cx + dx * s), y = Math.round(cy + dy * s);
        if (x < 0 || y < 0 || x >= w || y >= h) break;
        const i = y * w + x;
        if (!fg[i]) { p2 = p1 = null; continue; }
        if (p2 !== null) { band += Math.abs(L[i] - 2 * p1 + p2); bandN++; }
        p2 = p1; p1 = L[i];
      }
    }
    band = bandN ? band / bandN : 0;

    // sparkle: bright pixels well above their 5x5 neighbourhood; texture: mean gradient magnitude.
    // Only where the whole 5x5 neighbourhood is specimen (the mask edge is not texture).
    const inner = given ? interior(fg, w, h, 2) : fg;
    let sparkle = 0, grad = 0, nInner = 0;
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (!inner[i]) continue;
      nInner++;
      let s = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) s += L[i + v * w + u];
      if (L[i] > 70 && L[i] - s / 25 > 20) sparkle++;
      grad += Math.hypot(L[i + 1] - L[i - 1], L[i + w] - L[i - w]) / 2;
    }
    if (given) { if (nInner) { sparkle /= nInner; grad /= nInner; } } else { sparkle /= area; grad /= area; }

    let debugPng;
    if (opts.debug) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
      for (let i = 0; i < n; i++) {
        const k = fg[i] ? 0 : 0.6;
        img.data[4 * i] = px[4 * i] * (1 - k) + 255 * k; img.data[4 * i + 1] = px[4 * i + 1] * (1 - k); img.data[4 * i + 2] = px[4 * i + 2] * (1 - k) + 255 * k; img.data[4 * i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      debugPng = cv.toDataURL('image/png');
    }

    return { w, h, coverage: area / n, bg, mean: [mL, mA, mB], chroma: mC, stdL: sL, hL: [...hL], hAB: [...hAB], radL: [...radL], radC: [...radC], band, sparkle, grad, debugPng };
  }

  const chi2 = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) { const d = p[i] + q[i]; if (d > 0) s += (p[i] - q[i]) ** 2 / d; } return s / 2; };
  const l1 = (p, q) => { let s = 0, c = 0; for (let i = 0; i < p.length; i++) if (p[i] || q[i]) { s += Math.abs(p[i] - q[i]); c++; } return c ? s / c : 0; };
  const logRatio = (a, b) => Math.abs(Math.log((a + 1e-3) / (b + 1e-3)));

  // Lower is closer. Terms are scaled to roughly 0..1 so the weights mean something.
  function distance(a, b, weights = {}) {
    const W = { lum: 1, color: 2, radial: 1, radialChroma: 1, band: 1, sparkle: 0.5, texture: 0.5, ...weights };
    const t = {
      lum: chi2(a.hL, b.hL),
      color: chi2(a.hAB, b.hAB),
      radial: l1(a.radL, b.radL) / 50,
      radialChroma: l1(a.radC, b.radC) / 40,
      band: logRatio(a.band, b.band) / 2,
      sparkle: logRatio(a.sparkle, b.sparkle) / 4,
      texture: logRatio(a.grad, b.grad) / 2,
    };
    let total = 0, wsum = 0;
    for (const k of Object.keys(t)) { total += W[k] * t[k]; wsum += W[k]; }
    return { total: total / wsum, terms: t };
  }

  globalThis.geodeFeatures = features;
  globalThis.geodeDistance = distance;
})();
