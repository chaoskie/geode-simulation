// Steps 3 to 5: regime, layer growth (celadonite, chalcedony, opal-CT) and kinetic Wulff growth of crystals.
// Reads the cell snapshot; every change is written to `delta` and applied after the kernel, so the result never
// depends on the order in which cells are processed. Crystal competition is decided per cell by a pure rule
// (deepest inside the polyhedron, then lowest crystal id), never by atomics.
@group(0) @binding(1) var<storage, read> cell: array<u32>;
@group(0) @binding(2) var<storage, read_write> delta: array<u32>;
@group(0) @binding(3) var<storage, read_write> born: array<f32>;
@group(0) @binding(4) var<storage, read_write> fillb: array<f32>;
@group(0) @binding(5) var<storage, read_write> thick: array<f32>;
@group(0) @binding(6) var<storage, read_write> conc: array<f32>;
@group(0) @binding(9) var<storage, read> cry: array<u32>;
@group(0) @binding(10) var<storage, read_write> accum: array<atomic<u32>>;   // per crystal: sum, count all, count growing, -
// Sediment ledger of the bulk colloid reservoir (issue 79), integer words only (no float atomics, so the result is the same in any order),
// kept after the per-crystal words of `accum` (a kernel module may bind at most 8 storage buffers; the per-step clear of accum stops
// before it): SED_NFLUID, SED_NELIG counts of this step; SED_POOL sediment waiting to be laid down (carried between steps); SED_SHARE per
// eligible cell this step; SED_DEPOSITED laid down so far (wraps at 2^32); SED_BUDGET_HI, _LO every budget handed in so far (64 bit).
// Amounts are in cells times SED_FIX.
const SED_BASE: u32 = MAX_CRYSTALS * 4u;
const SED_FIX: f32 = 1024.0;
const SED_NFLUID: u32 = 0u;
const SED_NELIG: u32 = 1u;
const SED_POOL: u32 = 2u;
const SED_SHARE: u32 = 3u;
const SED_DEPOSITED: u32 = 4u;
const SED_BUDGET_HI: u32 = 5u;
const SED_BUDGET_LO: u32 = 6u;

// Lining thickness (path length through solid cells from the host, in cells) of a cell that turns solid now.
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

// True when no fluid cell lies diagonally or sideways below p (its 8 horizontal neighbours one cell down are solid or outside).
fn isSink(p: vec3i) -> bool {
  for (var dz = -1; dz <= 1; dz++) {
    for (var dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dz == 0) { continue; }
      let q = p + vec3i(dx, -1, dz);
      if (inBounds(q) && mat(cell[ilin(q)]) == M_FLUID) { return false; }
    }
  }
  return true;
}

// True when a track layer (the carbonate fringe) takes the fluid cell p this step: the first branch of main.
fn trackLayerTakes(p: vec3i) -> bool {
  for (var s = 0u; s < MN_SLOTS; s++) {
    let m = u.mn[s].mineral;
    if (m == MIN_NONE) { break; }
    let trackLayer = MINERAL_LAYER[m] != 0u && MINERAL_SOLUTE[m] == SOL_TRACK;
    if (!trackLayer || !(u.mn[s].drive > 0.0)) { continue; }
    for (var k = 0u; k < 6u; k++) {
      let q = p + NB6[k];
      if (inBounds(q) && isWall(mat(cell[ilin(q)]))) { return true; }
    }
  }
  return false;
}

// A cell that receives settled sol (issue 79, docs/sim-model.md "Bulk colloid inventory"): a fluid cell not seeded this step, with a solid
// cell directly below, in a stage with a silica layer phase (the sediment needs a layer material), not taken by a track layer; in a
// levelBands stage only a sink (no fluid below-and-beside, so the sol cannot roll further down). sedCount and main use this one rule.
fn sedEligible(p: vec3i, i: u32) -> bool {
  if (u.bulk == 0u || u.mnLayer >= MN_SLOTS) { return false; }
  if (mat(cell[i]) != M_FLUID || delta[i] != 0u) { return false; }
  let b = p + vec3i(0, -1, 0);
  if (!inBounds(b) || !isSolid(mat(cell[ilin(b)]))) { return false; }
  if (u.levelBands != 0u && !isSink(p)) { return false; }
  return !trackLayerTakes(p);
}

var<workgroup> wgFluid: atomic<u32>;
var<workgroup> wgElig: atomic<u32>;

// Count the fluid cells (the reservoir volume) and the cells that can take sediment this step. Integer sums, so the order of the
// workgroups does not matter. Runs after nucleation, on the same snapshot as main.
@compute @workgroup_size(8, 4, 4)
fn sedCount(@builtin(global_invocation_id) g: vec3u, @builtin(local_invocation_index) li: u32) {
  if (li == 0u) { atomicStore(&wgFluid, 0u); atomicStore(&wgElig, 0u); }
  workgroupBarrier();
  if (all(g < vec3u(u.n))) {
    let p = vec3i(g);
    let i = ilin(p);
    if (mat(cell[i]) == M_FLUID) { atomicAdd(&wgFluid, 1u); }
    if (sedEligible(p, i)) { atomicAdd(&wgElig, 1u); }
  }
  workgroupBarrier();
  if (li == 0u) {
    let f = atomicLoad(&wgFluid);
    let e = atomicLoad(&wgElig);
    if (f > 0u) { atomicAdd(&accum[SED_BASE + SED_NFLUID], f); }
    if (e > 0u) { atomicAdd(&accum[SED_BASE + SED_NELIG], e); }
  }
}

// One thread: this step's budget (silica settled in the reservoir, u.sedPpm, times the reservoir volume in cells, times the sediment
// volume per ppm, u.sedVol) joins the pool, and the pool is split equally over the eligible cells. The integer remainder and, with no
// eligible cell, the whole pool are carried to the next step. The counts are reset for the next step.
@compute @workgroup_size(1)
fn sedPrep() {
  let nF = atomicLoad(&accum[SED_BASE + SED_NFLUID]);
  let nE = atomicLoad(&accum[SED_BASE + SED_NELIG]);
  let budget = u32(clamp(floor(max(u.sedPpm, 0.0) * f32(nF) * u.sedVol * SED_FIX), 0.0, 1073741824.0));
  let lo = atomicLoad(&accum[SED_BASE + SED_BUDGET_LO]);
  let lo2 = lo + budget;
  if (lo2 < lo) { atomicAdd(&accum[SED_BASE + SED_BUDGET_HI], 1u); }
  atomicStore(&accum[SED_BASE + SED_BUDGET_LO], lo2);
  let pool = atomicLoad(&accum[SED_BASE + SED_POOL]) + budget;
  if (nE > 0u) {
    let share = pool / nE;
    atomicStore(&accum[SED_BASE + SED_SHARE], share);
    atomicStore(&accum[SED_BASE + SED_POOL], pool - share * nE);
  } else {
    atomicStore(&accum[SED_BASE + SED_SHARE], 0u);
    atomicStore(&accum[SED_BASE + SED_POOL], pool);
  }
  atomicStore(&accum[SED_BASE + SED_NFLUID], 0u);
  atomicStore(&accum[SED_BASE + SED_NELIG], 0u);
}

@compute @workgroup_size(8, 4, 4)
fn main(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let p = vec3i(g);
  let i = ilin(p);
  if (mat(cell[i]) != M_FLUID) { return; }
  if (delta[i] != 0u) { return; }   // seeded by nucleation this step

  var nSolid = 0u;
  var ids = array<u32, 6>(0u, 0u, 0u, 0u, 0u, 0u);
  var nIds = 0u;
  for (var k = 0u; k < 6u; k++) {
    let q = p + NB6[k];
    if (!inBounds(q)) { continue; }
    let c = cell[ilin(q)];
    if (isSolid(mat(c))) {
      nSolid++;
      let id = c >> 8u;
      if (id != 0u) {
        var seen = false;
        for (var a = 0u; a < nIds; a++) { if (ids[a] == id) { seen = true; } }
        if (!seen) { ids[nIds] = id; nIds++; }
      }
    }
  }
  if (nSolid == 0u) { return; }

  // Track layers (the carbonate fringe): a fluid cell that touches a wall (host, lining or fringe, not a crystal face) lays down the layer
  // mineral like a layer. Rate vel * drive * sqrt(wall neighbours): the driving force is the stage's track for the mineral (relative
  // supersaturation), so the cell fills at the mineral's rate with no transport and no depletion (the track is the supply,
  // docs/sim-model.md). A track layer takes the cell before the silica regimes.
  for (var s = 0u; s < MN_SLOTS; s++) {
    let m = u.mn[s].mineral;
    if (m == MIN_NONE) { break; }
    if (MINERAL_LAYER[m] == 0u || MINERAL_SOLUTE[m] != SOL_TRACK || u.mn[s].drive <= 0.0) { continue; }
    var nWall = 0u;
    for (var k = 0u; k < 6u; k++) {
      let q = p + NB6[k];
      if (inBounds(q) && isWall(mat(cell[ilin(q)]))) { nWall++; }
    }
    if (nWall > 0u) {
      let r = min(u.mn[s].vel * u.mn[s].drive * sqrt(f32(nWall)), 0.5);
      let before = fillb[i];
      if (before + r >= 1.0) {
        delta[i] = packCell(MINERAL_MATERIAL[m], 0u);
        born[i] = u.time + u.dt * clamp((1.0 - before) / max(r, 1e-9), 0.0, 1.0);
        thick[i] = newThick(p, false);
        fillb[i] = 1.0;
      } else {
        fillb[i] = before + r;
      }
      return;
    }
  }

  // The silica layer slot (chalcedony, celadonite, opal-CT share one solute): amorphous silica solubility and deposit rate.
  var cc = conc[i];
  let layAllowed = u.mnLayer < MN_SLOTS;
  let ls = min(u.mnLayer, MN_SLOTS - 1u);
  let ceqA = u.mn[ls].ceq;
  let lay = layAllowed && chooseLayer(i, cc, ceqA);
  // Settled sol (issue 79): the bulk reservoir (bulkFluid.ts) settles silica out of its colloid pool; the GPU lays that mass on the cells
  // of sedEligible, an equal share each, whatever the dissolved silica of the cell (so a floor at saturation still receives it). The
  // dissolved supply u.cin is the reservoir's monomer, so the settled silica is not counted again by the local rate below.
  var shareFix = 0u;
  if (sedEligible(p, i)) { shareFix = atomicLoad(&accum[SED_BASE + SED_SHARE]); }

  if (lay || shareFix > 0u) {
    // Rough interface: fibrous layer growth, rate set by the excess over amorphous saturation (Rimstidt and Barnes).
    var r = 0.0;
    if (lay) { r = min(u.mn[ls].vel * max(cc - ceqA, 0.0) / REF_DRIVE, 0.5) * sqrt(f32(nSolid)); }
    let sAm = cc / ceqA;
    let before = fillb[i];
    // the sediment fills what the local growth leaves of the cell; what does not fit goes back to the pool (fixed point, so the ledger
    // adds up exactly: deposited + pool = every budget handed in)
    var s = 0.0;
    if (shareFix > 0u) {
      let room = max(1.0 - before - r, 0.0);
      let usedFix = min(shareFix, u32(ceil(room * SED_FIX)));
      if (shareFix > usedFix) { atomicAdd(&accum[SED_BASE + SED_POOL], shareFix - usedFix); }
      if (usedFix > 0u) { atomicAdd(&accum[SED_BASE + SED_DEPOSITED], usedFix); }
      s = f32(usedFix) / SED_FIX;
    }
    let rate = r + s;
    let after = before + rate;
    let deposit = min(r, 1.0 - before);
    if (after >= 1.0) {
      // low material, or the high one (opal-CT) above the band threshold of the slot (see mineralSlots)
      var m = u.mn[ls].form & 255u;
      if (sAm > u.mn[ls].bandHi) { m = (u.mn[ls].form >> 8u) & 255u; }
      delta[i] = packCell(m, 0u);
      born[i] = u.time + u.dt * clamp((1.0 - before) / max(rate, 1e-9), 0.0, 1.0);
      thick[i] = newThick(p, false);
      fillb[i] = 1.0;
    } else {
      fillb[i] = after;
    }
    conc[i] = max(cc - u.depletion * deposit, min(cc, ceqA));
    return;
  }

  // Faceted regime: only existing crystals grow. A crystal grows when its mineral is in the stage's slots and the drive is positive:
  // a silica crystal by the excess of the fluid over its solubility (and it depletes the fluid), a track crystal by the stage track.
  if (nIds == 0u) { return; }
  let pos = vec3f(p) + vec3f(0.5);
  var best = 0u;
  var bestG = 1e30;
  var depSlot = MN_SLOTS;
  var depExc = 0.0;
  for (var a = 0u; a < nIds; a++) {
    let id = ids[a];
    let b = id * CW;
    let kind = cry[b + 3u];
    atomicAdd(&accum[id * 4u + 1u], 1u);
    var drive = 0.0;
    let mineral = shapeMineral(kind);
    let s = slotOf(mineral);
    if (s == MN_SLOTS) { continue; }
    if (MINERAL_SOLUTE[mineral] == SOL_TRACK) {
      if (u.mn[s].drive > 0.0) { drive = u.mn[s].drive * REF_DRIVE; }
    } else {
      let exc = cc - u.mn[s].ceq;
      if (exc > 0.0) { drive = exc; depSlot = s; depExc = exc; }
    }
    if (drive <= 0.0) { continue; }
    atomicAdd(&accum[id * 4u], u32(drive * 16.0));
    atomicAdd(&accum[id * 4u + 2u], 1u);
    let seed = vec3f(bitcast<f32>(cry[b]), bitcast<f32>(cry[b + 1u]), bitcast<f32>(cry[b + 2u]));
    let q = vec4f(bitcast<f32>(cry[b + 4u]), bitcast<f32>(cry[b + 5u]), bitcast<f32>(cry[b + 6u]), bitcast<f32>(cry[b + 7u]));
    let sizes = vec3f(bitcast<f32>(cry[b + 8u]), bitcast<f32>(cry[b + 9u]), bitcast<f32>(cry[b + 10u]));
    let gauge = crystalGauge(kind, quatRotateInv(q, pos - seed), sizes);
    if (gauge <= 0.0 && (gauge < bestG || (gauge == bestG && id < best))) { best = id; bestG = gauge; }
  }
  if (depSlot < MN_SLOTS) {
    conc[i] = max(cc - u.depletion * (u.mn[depSlot].vel * depExc / REF_DRIVE), min(cc, u.mn[depSlot].ceq));
  }
  if (best != 0u) {
    let kind = cry[best * CW + 3u];
    delta[i] = packCell(shapeMaterial(kind), best);
    born[i] = u.time + u.dt;
    thick[i] = newThick(p, true);
  }
}
