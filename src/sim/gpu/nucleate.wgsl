// Step 6, nucleation. Candidate cells are chosen by a hash of (cell, step, seed), so the choice does not depend on
// scheduling. New crystal ids are handed out in cell index order with a three pass stream compaction
// (count per workgroup, scan of the counts, write), so ids are identical on every run and never depend on atomic order.
@group(0) @binding(1) var<storage, read> cell: array<u32>;
@group(0) @binding(2) var<storage, read_write> delta: array<u32>;
@group(0) @binding(3) var<storage, read_write> born: array<f32>;
@group(0) @binding(5) var<storage, read_write> thick: array<f32>;
@group(0) @binding(6) var<storage, read> conc: array<f32>;
@group(0) @binding(9) var<storage, read_write> cry: array<u32>;
@group(0) @binding(11) var<storage, read_write> ccount: array<atomic<u32>>;   // [0] crystals so far, [1] base id of this step, [2] new this step
@group(0) @binding(12) var<storage, read_write> wgSums: array<u32>;

fn fePack(f: f32) -> u32 { return 1u + u32(clamp(f, 0.0, 1.0) * 65534.0 + 0.5); }

const CPT: u32 = 16u;          // cells per thread
const WG: u32 = 256u;
var<workgroup> sh: array<u32, 256>;

// 0 = no seed here, 1 = quartz seed on the wall, 2 = secondary quartz seed on a crystal, 3 = calcite seed.
fn candidate(i: u32) -> u32 {
  if (mat(cell[i]) != M_FLUID) { return 0u; }
  let cc = conc[i];
  let layAllowed = (u.phases & (PH_CEL | PH_CHAL | PH_OPAL)) != 0u;
  let lay = layAllowed && chooseLayer(i, cc);
  if (lay) { return 0u; }
  var pQ = 0.0;
  var pS = 0.0;
  var pC = 0.0;
  if ((u.phases & PH_QUARTZ) != 0u && cc > u.ceqQ) {
    pQ = u.nucDensity * u.velQ * (cc - u.ceqQ) / REF_DRIVE;
    // secondary nucleation on crystal surfaces only above S_qz = secSqz (sugary quartz, ArduinRode2025; Sunagawa1999: at high driving force nucleation recurs in front of the tips)
    pS = u.secNuc * u.velQ * max(cc - u.ceqQ * u.secSqz, 0.0) / REF_DRIVE
       + u.lateNuc * u.velQ * (cc - u.ceqQ) / REF_DRIVE;   // late channel: a low rate at any S_qz above 1, so new points keep appearing between the first ones (power-law secondary nucleation, Garside and Davey 1980)
  }
  if ((u.phases & PH_CALCITE) != 0u && u.calciteDrive > 0.0) { pC = u.calNuc * u.velCal * u.calciteDrive; }
  let p = pQ + pS + pC;
  if (p <= 0.0) { return 0u; }
  let h = hash3(i, u.step, u.seed);
  if (u01(h) >= p) { return 0u; }
  let pick = u01(pcg(h ^ 0x68bc21ebu)) * p;
  let kind = select(select(2u, 1u, pick < pQ + pS), 0u, pick < pQ);   // 0 wall quartz, 1 secondary quartz, 2 calcite
  let c = coordOf(i);
  var sub = false;
  var onCrystal = false;
  var onQuartzCrystal = false;
  var onWall = false;
  for (var k = 0u; k < 6u; k++) {
    let q = c + NB6[k];
    if (!inBounds(q)) { continue; }
    let v = cell[ilin(q)];
    let m = mat(v);
    if (kind == 0u && isWall(m)) { sub = true; }
    if (isWall(m)) { onWall = true; }
    if ((v >> 8u) != 0u) { onCrystal = true; if (m == M_QUARTZ) { onQuartzCrystal = true; } }
  }
  if (kind == 1u) { return select(0u, 2u, onQuartzCrystal); }
  if (kind == 2u) {
    // late calcite sits on quartz and stays sparse: no other calcite within calSpacing cells (no gap filling)
    if (!onQuartzCrystal && !(u.calWall != 0u && onWall)) { return 0u; }   // stage calciteSubstrate 'wall': also on wall and fringe surfaces
    let r = i32(u.calSpacing);
    for (var dz = -r; dz <= r; dz++) { for (var dy = -r; dy <= r; dy++) { for (var dx = -r; dx <= r; dx++) {
      let q = c + vec3i(dx, dy, dz);
      if (!inBounds(q)) { continue; }
      if (mat(cell[ilin(q)]) == M_CALCITE && dx * dx + dy * dy + dz * dz <= r * r) { return 0u; }
    }}}
    return 3u;
  }
  if (!sub) { return 0u; }
  if (onCrystal) { return 0u; }
  return 1u;
}

@compute @workgroup_size(256)
fn count(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let total = u.n * u.n * u.n;
  let base = (wg.x * WG + li) * CPT;
  var cnt = 0u;
  for (var j = 0u; j < CPT; j++) {
    let i = base + j;
    if (i < total && candidate(i) != 0u) { cnt++; }
  }
  sh[li] = cnt;
  workgroupBarrier();
  for (var s = 128u; s > 0u; s = s >> 1u) {
    if (li < s) { sh[li] += sh[li + s]; }
    workgroupBarrier();
  }
  if (li == 0u) { wgSums[wg.x] = sh[0]; }
}

@compute @workgroup_size(256)
fn scan(@builtin(local_invocation_index) li: u32) {
  let per = (u.numWG + WG - 1u) / WG;
  let s0 = li * per;
  var sum = 0u;
  for (var j = 0u; j < per; j++) { if (s0 + j < u.numWG) { sum += wgSums[s0 + j]; } }
  sh[li] = sum;
  workgroupBarrier();
  for (var off = 1u; off < WG; off = off << 1u) {
    var v = sh[li];
    if (li >= off) { v += sh[li - off]; }
    workgroupBarrier();
    sh[li] = v;
    workgroupBarrier();
  }
  var run = sh[li] - sum;
  for (var j = 0u; j < per; j++) {
    if (s0 + j < u.numWG) {
      let v = wgSums[s0 + j];
      wgSums[s0 + j] = run;
      run += v;
    }
  }
  if (li == WG - 1u) {
    let base = atomicLoad(&ccount[0]);
    let total = sh[WG - 1u];
    atomicStore(&ccount[1], base);
    atomicStore(&ccount[2], total);
    atomicStore(&ccount[0], min(base + total, MAX_CRYSTALS - 1u));
  }
}

fn wallNormal(c: vec3i, solidOnly: bool) -> vec3f {
  var g = vec3f(0.0);
  for (var dz = -2; dz <= 2; dz++) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        let d = vec3i(dx, dy, dz);
        let l2 = dx * dx + dy * dy + dz * dz;
        if (l2 == 0 || l2 > 5) { continue; }
        let q = c + d;
        if (!inBounds(q)) { continue; }
        let m = mat(cell[ilin(q)]);
        if ((solidOnly && isSolid(m)) || (!solidOnly && isWall(m))) { g += vec3f(d); }
      }
    }
  }
  if (length(g) < 1e-3) { return vec3f(0.0, 1.0, 0.0); }
  return -normalize(g);
}

fn cAxisQuat(nIn: vec3f, coneCos: f32, h1: u32, h2: u32, h3: u32) -> vec4f {
  let cosT = 1.0 - u01(h1) * (1.0 - coneCos);
  let sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
  let phi = 6.2831853 * u01(h2);
  let helper = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(nIn.y) > 0.9);
  let t1 = normalize(cross(nIn, helper));
  let t2 = cross(nIn, t1);
  let d = nIn * cosT + (t1 * cos(phi) + t2 * sin(phi)) * sinT;
  var q0 = vec4f(1.0, 0.0, 0.0, 0.0);
  if (d.z > -0.9999) { q0 = normalize(vec4f(-d.y, d.x, 0.0, 1.0 + d.z)); }
  let psi = 6.2831853 * u01(h3);
  let qr = vec4f(d * sin(psi * 0.5), cos(psi * 0.5));
  return normalize(quatMul(qr, q0));
}

fn newThick(p: vec3i, crystal: bool) -> f32 {
  let w = select(1.0, DRUSE_PATH, crystal);
  var best = 1e9;
  for (var dz = -1; dz <= 1; dz++) {
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        if (dx == 0 && dy == 0 && dz == 0) { continue; }
        let d = vec3i(dx, dy, dz);
        let q = p + d;
        if (!inBounds(q)) { continue; }
        let j = ilin(q);
        if (isSolid(mat(cell[j]))) { best = min(best, thick[j] + w * length(vec3f(d))); }
      }
    }
  }
  if (best > 1e8) { best = 1.0; }
  return best;
}

@compute @workgroup_size(256)
fn write(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let total = u.n * u.n * u.n;
  let base = (wg.x * WG + li) * CPT;
  var cnt = 0u;
  for (var j = 0u; j < CPT; j++) {
    let i = base + j;
    if (i < total && candidate(i) != 0u) { cnt++; }
  }
  sh[li] = cnt;
  workgroupBarrier();
  for (var off = 1u; off < WG; off = off << 1u) {
    var v = sh[li];
    if (li >= off) { v += sh[li - off]; }
    workgroupBarrier();
    sh[li] = v;
    workgroupBarrier();
  }
  var rank = wgSums[wg.x] + sh[li] - cnt;
  let firstId = atomicLoad(&ccount[1]) + 1u;
  for (var j = 0u; j < CPT; j++) {
    let i = base + j;
    if (i >= total) { break; }
    let kind1 = candidate(i);
    if (kind1 == 0u) { continue; }
    let id = firstId + rank;
    rank++;
    if (id >= MAX_CRYSTALS) { continue; }
    let kind = select(0u, 1u + u.calHabit, kind1 == 3u);   // crystal kind: 0 quartz, 1 calcite rhombohedron, 2 scalenohedron
    let c = coordOf(i);
    let h = hash3(i, u.step ^ 0x5bd1e995u, u.seed);
    let nIn = wallNormal(c, kind1 != 1u);
    let q = cAxisQuat(nIn, select(u.coneCos, u.coneCos2, kind1 != 1u), h, pcg(h + 1u), pcg(h + 2u));
    let sizes = crystalSizes(SEED_SIZE, kind);
    let b = id * CW;
    let pos = vec3f(c) + vec3f(0.5);
    cry[b] = bitcast<u32>(pos.x);
    cry[b + 1u] = bitcast<u32>(pos.y);
    cry[b + 2u] = bitcast<u32>(pos.z);
    cry[b + 3u] = kind;
    cry[b + 4u] = bitcast<u32>(q.x);
    cry[b + 5u] = bitcast<u32>(q.y);
    cry[b + 6u] = bitcast<u32>(q.z);
    cry[b + 7u] = bitcast<u32>(q.w);
    cry[b + 8u] = bitcast<u32>(sizes.x);
    cry[b + 9u] = bitcast<u32>(sizes.y);
    cry[b + 10u] = bitcast<u32>(sizes.z);
    cry[b + 11u] = bitcast<u32>(u.time + u.dt);
    cry[b + 12u] = u.chem;
    cry[b + 13u] = 1u;
    let fe0 = fePack(f32(u.chem & 255u) / 255.0);
    cry[b + 14u] = fe0 | (fe0 << 16u);   // iron record: front and mean start at the nucleation Fe (crystal.wgsl updates it)
    cry[b + 15u] = 0u;
    delta[i] = packCell(select(M_QUARTZ, M_CALCITE, kind >= 1u), id);
    born[i] = u.time + u.dt;
    thick[i] = newThick(c, true);
  }
}
