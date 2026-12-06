// Step 2, diffusion: one Jacobi iteration of silica through fluid cells (no flux into solids), plus the recharge
// term that relaxes wall-adjacent fluid towards the inflowing concentration, scaled by wall permeability.
@group(0) @binding(1) var<storage, read> cell: array<u32>;
@group(0) @binding(6) var<storage, read> src: array<f32>;
@group(0) @binding(7) var<storage, read_write> dst: array<f32>;
@group(0) @binding(8) var<storage, read> supply: array<f32>;

@compute @workgroup_size(8, 4, 4)
fn main(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let p = vec3i(g);
  let i = ilin(p);
  if (mat(cell[i]) != M_FLUID) { dst[i] = 0.0; return; }
  let c = src[i];
  var acc = 0.0;
  for (var k = 0u; k < 6u; k++) {
    let q = p + NB6[k];
    if (!inBounds(q)) { continue; }
    let j = ilin(q);
    if (mat(cell[j]) == M_FLUID) { acc += src[j] - c; }
  }
  var out = c + u.alpha * acc;
  out += (u.recharge / f32(u.iters)) * supply[i] * (u.cin - c);
  dst[i] = max(out, 0.0);
}
