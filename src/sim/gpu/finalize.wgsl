// Step 7, end of growth. `measure` also runs on its own for the metrics (seal test during the run).
// measure: wall permeability seen by the fluid and the number of fluid cells per layer (Y is up).
// decide:  sealed if the mean wall permeability is below the threshold (or nothing is left): the remaining
//          fluid stays as water with a vapour bubble at the top (enhydro), otherwise it drains to air.
// endApply: turns the fluid cells into gas according to that decision.
@group(0) @binding(1) var<storage, read_write> cell: array<u32>;
@group(0) @binding(5) var<storage, read> thick: array<f32>;
@group(0) @binding(13) var<storage, read_write> stats: array<atomic<u32>>;

@compute @workgroup_size(8, 4, 4)
fn measure(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let p = vec3i(g);
  let i = ilin(p);
  if (mat(cell[i]) != M_FLUID) { return; }
  atomicAdd(&stats[S_FLUID], 1u);
  atomicAdd(&stats[S_LAYER + g.y], 1u);
  var s = -1.0;
  for (var k = 0u; k < 6u; k++) {
    let q = p + NB6[k];
    if (!inBounds(q)) { continue; }
    let j = ilin(q);
    if (isWall(mat(cell[j]))) { s = max(s, perm(thick[j])); }
  }
  if (s >= 0.0) {
    atomicAdd(&stats[S_WALL], 1u);
    atomicAdd(&stats[S_PERM], u32(s * 1024.0));
  }
}

@compute @workgroup_size(1)
fn decide() {
  let fluid = atomicLoad(&stats[S_FLUID]);
  let wall = atomicLoad(&stats[S_WALL]);
  var meanPerm = 0.0;
  if (wall > 0u) { meanPerm = f32(atomicLoad(&stats[S_PERM])) / 1024.0 / f32(wall); }
  let sealed = fluid == 0u || meanPerm < u.sealThr;
  var mode = 0u;
  if (u.endMode == 2u) { mode = 1u; }
  else if (u.endMode == 0u && sealed && fluid >= 64u) { mode = 1u; }
  var cutY = u.n;
  if (mode == 1u) {
    let bubble = u32(u.bubbleFrac * f32(fluid) + 0.5);
    if (bubble > 0u) {
      var acc = 0u;
      for (var y = i32(u.n) - 1; y >= 0; y--) {
        acc += atomicLoad(&stats[S_LAYER + u32(y)]);
        if (acc >= bubble) { cutY = u32(y); break; }
      }
    }
  }
  atomicStore(&stats[S_MODE], mode);
  atomicStore(&stats[S_CUTY], cutY);
  atomicStore(&stats[S_SEALED], select(0u, 1u, sealed));
  atomicStore(&stats[S_MEANPERM], bitcast<u32>(meanPerm));
  atomicStore(&stats[S_NFLUID], fluid);
}

@compute @workgroup_size(8, 4, 4)
fn endApply(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let i = ilin(vec3i(g));
  if (mat(cell[i]) != M_FLUID) { return; }
  let mode = atomicLoad(&stats[S_MODE]);
  if (mode == 0u || g.y >= atomicLoad(&stats[S_CUTY])) { cell[i] = packCell(M_GAS, 0u); }
}
