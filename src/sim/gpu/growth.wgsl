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
  var floorSolid = false;
  var ceilSolid = false;
  for (var k = 0u; k < 6u; k++) {
    let q = p + NB6[k];
    if (!inBounds(q)) { continue; }
    let c = cell[ilin(q)];
    if (isSolid(mat(c))) {
      nSolid++;
      if (k == 3u) { floorSolid = true; }
      if (k == 2u) { ceilSolid = true; }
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

  if (lay) {
    // Rough interface: fibrous layer growth, rate set by the excess over amorphous saturation (Rimstidt and Barnes).
    var r = min(u.mn[ls].vel * max(cc - ceqA, 0.0) / REF_DRIVE, 0.5);
    let sAm = cc / ceqA;
    // Flat-band gate (issue 52, docs/sim-model.md "Flat-band gate"): u.settleW is computed per step on the CPU from the supplied fluid
    // (fluid.ts flatBandWeight): a sol above S_crit(T, pH), flocculated (F), dilute enough to settle, weighted by its colloid mass. It is
    // exactly 0 for a stage without a fluid block, which leaves the rules below as identities.
    let settleW = u.settleW;
    // water-level bands: settled sol collects in the lowest point of its surroundings, so a floor cell with no fluid cell below-and-beside
    // it (a pit, or the flat top of a pool of earlier deposit) takes extra deposit, and the other layer cells of such a stage withhold a
    // fraction of theirs (slopes, walls and ceilings wait until the pool surface reaches them). Both scale with the gate weight, so in a
    // pulse above S_crit each lobe fills flat from the bottom, and between pulses (S_am below S_crit) the walls grow parallel as before.
    if (u.levelBands != 0u) {
      if (floorSolid && isSink(p)) { r *= 1.0 + u.settle * settleW; } else { r *= 1.0 - u.settleWall * settleW; }
    }
    if (u.gravity > 0.0) {
      // gravity layering: the older orientation rule, more deposit on floors and less under ceilings, with the same gate weight
      let g = u.gravity * settleW;
      if (floorSolid) { r *= 1.0 + 2.0 * g; }
      else if (ceilSolid) { r *= 1.0 - 0.8 * g; }
    }
    r *= sqrt(f32(nSolid));
    let before = fillb[i];
    let after = before + r;
    let deposit = min(r, 1.0 - before);
    if (after >= 1.0) {
      // low material, or the high one (opal-CT) above the band threshold of the slot (see mineralSlots)
      var m = u.mn[ls].form & 255u;
      if (sAm > u.mn[ls].bandHi) { m = (u.mn[ls].form >> 8u) & 255u; }
      delta[i] = packCell(m, 0u);
      born[i] = u.time + u.dt * clamp((1.0 - before) / max(r, 1e-9), 0.0, 1.0);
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
