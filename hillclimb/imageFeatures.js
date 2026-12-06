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
  async function features(dataUrl, opts = {}) {
    let { w, h, px } = await decode(dataUrl);
    if (opts.crop) {
      const [a, b, c, d] = opts.crop;
      const x0 = Math.floor(a * w), y0 = Math.floor(b * h), x1 = Math.ceil(c * w), y1 = Math.ceil(d * h);
      const nw = x1 - x0, nh = y1 - y0, out = new Uint8ClampedArray(nw * nh * 4);
      for (let y = 0; y < nh; y++) out.set(px.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x1) * 4), y * nw * 4);
      w = nw; h = nh; px = out;
    }
    const n = w * h;
    const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) { const lab = rgbToLab(px[4 * i], px[4 * i + 1], px[4 * i + 2]); L[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2]; }

    // background = median Lab of the border; foreground = clearly different from it
    const border = [];
    for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
    const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };
    const bg = [med(border.map((i) => L[i])), med(border.map((i) => A[i])), med(border.map((i) => B[i]))];
    const fg = new Uint8Array(n);
    let area = 0, cx = 0, cy = 0;
    const thr = opts.bgThreshold ?? 14;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(L[i] - bg[0], A[i] - bg[1], B[i] - bg[2]);
      if (d > thr) { fg[i] = 1; area++; cx += i % w; cy += (i / w) | 0; }
    }
    if (area < 50) { fg.fill(1); area = n; cx = (w - 1) / 2 * n; cy = (h - 1) / 2 * n; }
    cx /= area; cy /= area;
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

    // sparkle: bright pixels well above their 5x5 neighbourhood; texture: mean gradient magnitude
    let sparkle = 0, grad = 0;
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      let s = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) s += L[i + v * w + u];
      if (L[i] > 70 && L[i] - s / 25 > 20) sparkle++;
      grad += Math.hypot(L[i + 1] - L[i - 1], L[i + w] - L[i - w]) / 2;
    }
    sparkle /= area; grad /= area;

    return { w, h, coverage: area / n, bg, mean: [mL, mA, mB], chroma: mC, stdL: sL, hL: [...hL], hAB: [...hAB], radL: [...radL], radC: [...radC], band, sparkle, grad };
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
