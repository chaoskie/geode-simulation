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


  // ---- Local colour (pure functions, unit-tested in tests/imageColour.test.ts) ----
  // The global histograms say how much of each colour there is, not where. Two terms look at colour structure on the
  // masked specimen: a palette (k dominant CIELAB colours with their area shares, matched by earth mover's distance) and
  // a spatial colour grid (mean Lab per cell of a coarse polar grid around the specimen centre).

  // Colour difference used by both local terms, scaled so that about 40 units is "a different colour": lightness counts
  // half (a darker brown septum is still the same hue), a* and b* count fully. Result is capped at 1.
  const COLOUR_SCALE = 40, L_WEIGHT = 0.5;
  function colourDiff(p, q) {
    return Math.min(1, Math.hypot(L_WEIGHT * (p[0] - q[0]), p[1] - q[1], p[2] - q[2]) / COLOUR_SCALE);
  }

  // k-means in Lab (lightness scaled like colourDiff, so clusters split by hue before they split by lightness) on the masked pixels (at most `maxSamples` of them, evenly strided), deterministic: seeds are the
  // farthest-point picks starting from the median-lightness sample. Returns { colors: [[L,a,b]...], weights } with weights
  // summing to 1 (clusters left empty are dropped).
  function paletteLab(L, A, B, fg, k = 8, maxSamples = 6000, iters = 12) {
    const idx = [];
    for (let i = 0; i < fg.length; i++) if (fg[i]) idx.push(i);
    if (!idx.length) return { colors: [], weights: [] };
    const step = Math.max(1, Math.ceil(idx.length / maxSamples)), pts = [];
    for (let j = 0; j < idx.length; j += step) pts.push([L_WEIGHT * L[idx[j]], A[idx[j]], B[idx[j]]]);
    const n = pts.length, d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
    const byL = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0] || a - b);
    const cent = [pts[byL[n >> 1]].slice()];
    const near = new Float64Array(n).fill(Infinity);
    while (cent.length < Math.min(k, n)) {
      let best = -1, bd = 1e-9;
      const c = cent[cent.length - 1];
      for (let i = 0; i < n; i++) { near[i] = Math.min(near[i], d2(pts[i], c)); if (near[i] > bd) { bd = near[i]; best = i; } }
      if (best < 0) break;
      cent.push(pts[best].slice());
    }
    const assign = new Int32Array(n).fill(-1);
    for (let it = 0; it < iters; it++) {
      const sum = cent.map(() => [0, 0, 0, 0]);
      let moved = 0;
      for (let i = 0; i < n; i++) {
        let bj = 0, bd = Infinity;
        for (let j = 0; j < cent.length; j++) { const d = d2(pts[i], cent[j]); if (d < bd) { bd = d; bj = j; } }
        if (assign[i] !== bj) { assign[i] = bj; moved++; }
        const s = sum[bj]; s[0] += pts[i][0]; s[1] += pts[i][1]; s[2] += pts[i][2]; s[3]++;
      }
      for (let j = 0; j < cent.length; j++) if (sum[j][3]) cent[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
      if (!moved) break;
    }
    const cnt = new Float64Array(cent.length);
    for (let i = 0; i < n; i++) cnt[assign[i]]++;
    const colors = [], weights = [];
    for (let j = 0; j < cent.length; j++) if (cnt[j]) { colors.push([+(cent[j][0] / L_WEIGHT).toFixed(3), +cent[j][1].toFixed(3), +cent[j][2].toFixed(3)]); weights.push(cnt[j] / n); }
    return { colors, weights };
  }

  // Earth mover's distance between two weighted sets (each set's weights sum to 1) under cost(i, j): the cheapest way to
  // turn one distribution into the other. Min-cost flow by successive shortest augmenting paths on the small bipartite
  // graph (Bellman-Ford; a few dozen augmentations at most for k <= 8).
  function emd(wa, wb, cost) {
    const na = wa.length, nb = wb.length;
    if (!na || !nb) return 1;
    const sa = wa.slice(), sb = wb.slice(), flow = Array.from({ length: na }, () => new Float64Array(nb));
    const eps = 1e-12;
    for (let guard = 0; guard < 20 * (na + nb); guard++) {
      // nodes 0..na-1 are sources, na..na+nb-1 sinks; residual edges i->j at cost c, and j->i at -c where flow > 0
      const dist = new Float64Array(na + nb).fill(Infinity), prev = new Int32Array(na + nb).fill(-1);
      for (let i = 0; i < na; i++) if (sa[i] > eps) dist[i] = 0;
      for (let rep = 0; rep < 2 * (na + nb); rep++) {
        let changed = false;
        for (let i = 0; i < na; i++) if (dist[i] < Infinity) for (let j = 0; j < nb; j++) {
          const d = dist[i] + cost(i, j);
          if (d < dist[na + j] - 1e-12) { dist[na + j] = d; prev[na + j] = i; changed = true; }
        }
        for (let j = 0; j < nb; j++) if (dist[na + j] < Infinity) for (let i = 0; i < na; i++) if (flow[i][j] > eps) {
          const d = dist[na + j] - cost(i, j);
          if (d < dist[i] - 1e-12) { dist[i] = d; prev[i] = na + j; changed = true; }
        }
        if (!changed) break;
      }
      let end = -1, bd = Infinity;
      for (let j = 0; j < nb; j++) if (sb[j] > eps && dist[na + j] < bd) { bd = dist[na + j]; end = na + j; }
      if (end < 0) break;
      const path = [end];
      for (let at = end; prev[at] >= 0 && path.length <= 2 * (na + nb); at = prev[at]) path.push(prev[at]);
      path.reverse();
      let amt = Math.min(sa[path[0]], sb[end - na]);
      for (let p = 0; p + 1 < path.length; p++) if (path[p] >= na) amt = Math.min(amt, flow[path[p + 1]][path[p] - na]);
      if (!(amt > eps)) break;
      for (let p = 0; p + 1 < path.length; p++) {
        const u = path[p], v = path[p + 1];
        if (u < na) flow[u][v - na] += amt; else flow[v][u - na] -= amt;
      }
      sa[path[0]] -= amt; sb[end - na] -= amt;
    }
    let total = 0;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) total += flow[i][j] * cost(i, j);
    return total;
  }

  // Palette distance in 0..1: EMD between the two palettes under colourDiff.
  function paletteDistance(pa, pb) {
    return emd(pa.weights, pb.weights, (i, j) => colourDiff(pa.colors[i], pb.colors[j]));
  }

  // Colour of each cell of a polar grid around (cx, cy), twice: the mean Lab of the cell, and its accent, the mean Lab of
  // the most chromatic quarter of its pixels (so thin yellow septa in a grey host, or a coloured vein, are not averaged
  // away). Rings have equal area inside radius `rMax` (in units of rEq, the equivalent radius), sectors are equal angles
  // counted from the +x axis; pixels beyond rMax fall into the last ring.
  // Returns { nr, na, mean: [[L,a,b] | null], accent: [[L,a,b] | null], share } with share = specimen pixels of the cell
  // over all specimen pixels.
  function polarCells(L, A, B, fg, w, h, cx, cy, rEq, nr = 4, na = 8, rMax = 1.25) {
    const cells = nr * na, members = Array.from({ length: cells }, () => []);
    let area = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      area++;
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / rEq / rMax;
      const ri = Math.min(nr - 1, Math.floor(r * r * nr));
      let ang = Math.atan2(dy, dx); if (ang < 0) ang += 2 * Math.PI;
      members[ri * na + Math.min(na - 1, Math.floor(ang / (2 * Math.PI) * na))].push(i);
    }
    const avg = (list) => {
      let l = 0, a = 0, b = 0;
      for (const i of list) { l += L[i]; a += A[i]; b += B[i]; }
      return [l / list.length, a / list.length, b / list.length];
    };
    const mean = [], accent = [], share = [];
    for (let c = 0; c < cells; c++) {
      const m = members[c];
      share.push(area ? m.length / area : 0);
      if (!m.length) { mean.push(null); accent.push(null); continue; }
      mean.push(avg(m));
      const byChroma = m.slice().sort((p, q) => Math.hypot(A[q], B[q]) - Math.hypot(A[p], B[p]) || p - q);
      accent.push(avg(byChroma.slice(0, Math.max(1, Math.ceil(m.length / 4)))));
    }
    return { nr, na, mean, accent, share };
  }

  // Spatial colour distance in 0..1 between two cell grids. A cell is compared with the best of the same ring in its own
  // and the two neighbouring sectors of the other grid (mean and accent colour each, averaged) (a few degrees of rotation or misregistration do not count; a cell
  // does not hop rings). Both directions are averaged, weighted by the cell's share of the specimen. A cell that has
  // specimen in one grid and none nearby in the other costs 1 (the shapes differ); cells under `minShare` are ignored.
  function cellDistance(ga, gb, minShare = 0.01) {
    const one = (p, q) => {
      let s = 0, ws = 0;
      for (let r = 0; r < p.nr; r++) for (let a = 0; a < p.na; a++) {
        const c = r * p.na + a, m = p.mean[c];
        if (!m || p.share[c] < minShare) continue;
        let best = 1;
        for (const da of [-1, 0, 1]) {
          const o = (a + da + q.na) % q.na + r * q.na;
          if (q.mean[o]) best = Math.min(best, (colourDiff(m, q.mean[o]) + colourDiff(p.accent[c], q.accent[o])) / 2);
        }
        s += p.share[c] * best; ws += p.share[c];
      }
      return ws ? s / ws : 1;
    };
    return (one(ga, gb) + one(gb, ga)) / 2;
  }

  globalThis.geodeColour = { colourDiff, paletteLab, emd, paletteDistance, polarCells, cellDistance };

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

    const palette = paletteLab(L, A, B, fg, opts.paletteK ?? 8);
    const cells = polarCells(L, A, B, fg, w, h, cx, cy, rEq);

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

    return { w, h, coverage: area / n, bg, mean: [mL, mA, mB], chroma: mC, stdL: sL, hL: [...hL], hAB: [...hAB], radL: [...radL], radC: [...radC], band, sparkle, grad, palette, cells, debugPng };
  }

  const chi2 = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) { const d = p[i] + q[i]; if (d > 0) s += (p[i] - q[i]) ** 2 / d; } return s / 2; };
  const l1 = (p, q) => { let s = 0, c = 0; for (let i = 0; i < p.length; i++) if (p[i] || q[i]) { s += Math.abs(p[i] - q[i]); c++; } return c ? s / c : 0; };
  const logRatio = (a, b) => Math.abs(Math.log((a + 1e-3) / (b + 1e-3)));

  // Lower is closer. Terms are scaled to roughly 0..1 so the weights mean something. `palette` and `local` are the
  // local colour terms. OLD_WEIGHTS (both at 0) reproduce the scores made before they existed (`--old-metric` in
  // look.mjs and compare.mjs); DEFAULT_WEIGHTS are the current ones.
  const OLD_WEIGHTS = { lum: 1, color: 2, radial: 1, radialChroma: 1, band: 1, sparkle: 0.5, texture: 0.5, palette: 0, local: 0 };
  const DEFAULT_WEIGHTS = { lum: 0.5, color: 1, radial: 1, radialChroma: 1, band: 1, sparkle: 0.5, texture: 0.25, palette: 3, local: 3 };
  function distance(a, b, weights = {}) {
    const W = { ...DEFAULT_WEIGHTS, ...weights };
    const t = {
      lum: chi2(a.hL, b.hL),
      color: chi2(a.hAB, b.hAB),
      radial: l1(a.radL, b.radL) / 50,
      radialChroma: l1(a.radC, b.radC) / 40,
      band: logRatio(a.band, b.band) / 2,
      sparkle: logRatio(a.sparkle, b.sparkle) / 4,
      texture: logRatio(a.grad, b.grad) / 2,
      palette: paletteDistance(a.palette, b.palette),
      local: cellDistance(a.cells, b.cells),
    };
    let total = 0, wsum = 0;
    for (const k of Object.keys(t)) { total += W[k] * t[k]; wsum += W[k]; }
    return { total: total / wsum, terms: t };
  }

  globalThis.geodeFeatures = features;
  globalThis.geodeDistance = distance;
  globalThis.geodeWeights = { OLD_WEIGHTS, DEFAULT_WEIGHTS };
})();
