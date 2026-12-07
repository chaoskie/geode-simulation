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

// Candidate seed at cell i: 0 = none, else 1 + channel, where channel = 2 * slot + (0 primary, 1 secondary). Each active crystal slot has
// two channels with their own probability; the probabilities add in slot order, one hash decides whether a seed appears and where in the
// sum it falls decides the channel. Silica crystals seed with a probability that grows with the excess over their solubility, track
// crystals with the stage track (docs/sim-model.md "Nucleation"). The substrate masks, spacing and cones come from the slot.
fn candidate(i: u32) -> u32 {
  if (mat(cell[i]) != M_FLUID) { return 0u; }
  let cc = conc[i];
  let layAllowed = u.mnLayer < MN_SLOTS;
  let lay = layAllowed && chooseLayer(i, cc, u.mn[min(u.mnLayer, MN_SLOTS - 1u)].ceq);
  if (lay) { return 0u; }
  var pr = array<f32, MN_CHANNELS>();
  var sum = 0.0;
  for (var s = 0u; s < MN_SLOTS; s++) {
    let m = u.mn[s].mineral;
    if (m == MIN_NONE) { break; }
    if (MINERAL_LAYER[m] != 0u) { continue; }
    var p0 = 0.0;
    var p1 = 0.0;
    if (MINERAL_SOLUTE[m] == SOL_TRACK) {
      if (u.mn[s].drive > 0.0) { p0 = u.mn[s].nucP * u.mn[s].vel * u.mn[s].drive; }
    } else if (cc > u.mn[s].ceq) {
      let ceq = u.mn[s].ceq;
      p0 = u.mn[s].nucP * u.mn[s].vel * (cc - ceq) / REF_DRIVE;
      // secondary nucleation on crystal surfaces only above S = sqzS (sugary quartz, ArduinRode2025; Sunagawa1999: at high driving force nucleation recurs in front of the tips)
      p1 = u.mn[s].nucS * u.mn[s].vel * max(cc - ceq * u.mn[s].sqzS, 0.0) / REF_DRIVE
         + u.mn[s].nucL * u.mn[s].vel * (cc - ceq) / REF_DRIVE;   // late channel: a low rate at any S above 1, so new points keep appearing between the first ones (power-law secondary nucleation, Garside and Davey 1980)
    }
    pr[2u * s] = p0;
    pr[2u * s + 1u] = p1;
    sum += p0;
    sum += p1;
  }
  if (sum <= 0.0) { return 0u; }
  let h = hash3(i, u.step, u.seed);
  if (u01(h) >= sum) { return 0u; }
  let pick = u01(pcg(h ^ 0x68bc21ebu)) * sum;
  var ch = MN_CHANNELS;
  var last = 0u;
  var acc = 0.0;
  for (var c = 0u; c < MN_CHANNELS; c++) {
    if (pr[c] > 0.0) { last = c; }
    acc += pr[c];
    if (ch == MN_CHANNELS && pick < acc) { ch = c; }
  }
  if (ch == MN_CHANNELS) { ch = last; }
  let s = ch / 2u;
  let secondary = (ch & 1u) != 0u;
  let m = u.mn[s].mineral;
  let sub = select(u.mn[s].subP, u.mn[s].subS, secondary);
  let c = coordOf(i);
  var nb = 0u;           // bit m set: a face neighbour has material m
  var onCrystal = false;
  for (var k = 0u; k < 6u; k++) {
    let q = c + NB6[k];
    if (!inBounds(q)) { continue; }
    let v = cell[ilin(q)];
    let nm = mat(v);
    if (nm < 32u) { nb |= 1u << nm; }
    if ((v >> 8u) != 0u) { onCrystal = true; }
  }
  if ((nb & sub) == 0u) { return 0u; }
  // a bare-wall channel (wall quartz) seeds only where no crystal touches the cell
  if (!secondary && MINERAL_BARE[m] != 0u && onCrystal) { return 0u; }
  // sparse minerals (late calcite, no gap filling): no other crystal of the material within `spacing` cells
  let r = i32(u.mn[s].spacing);
  if (r > 0) {
    let own = SHAPE_MATERIAL[shapeRow(u.mn[s].form)];
    for (var dz = -r; dz <= r; dz++) { for (var dy = -r; dy <= r; dy++) { for (var dx = -r; dx <= r; dx++) {
      let q = c + vec3i(dx, dy, dz);
      if (!inBounds(q)) { continue; }
      if (mat(cell[ilin(q)]) == own && dx * dx + dy * dy + dz * dz <= r * r) { return 0u; }
    }}}
  }
  return 1u + ch;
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
    let code = candidate(i);
    if (code == 0u) { continue; }
    let id = firstId + rank;
    rank++;
    if (id >= MAX_CRYSTALS) { continue; }
    let ch = code - 1u;
    let slot = ch / 2u;
    let secondary = (ch & 1u) != 0u;
    let kind = u.mn[slot].form;   // shape id of the crystal: the habit the stage picked for the mineral
    let bare = !secondary && MINERAL_BARE[u.mn[slot].mineral] != 0u;
    let c = coordOf(i);
    let h = hash3(i, u.step ^ 0x5bd1e995u, u.seed);
    let nIn = wallNormal(c, !bare);
    let q = cAxisQuat(nIn, select(u.mn[slot].coneS, u.mn[slot].coneP, !secondary), h, pcg(h + 1u), pcg(h + 2u));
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
    delta[i] = packCell(shapeMaterial(kind), id);
    born[i] = u.time + u.dt;
    thick[i] = newThick(c, true);
  }
}
