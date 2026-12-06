// Read-back statistics: material histogram, lining thickness at the free surface, and per crystal
// exposure, owned cell count and extent along the c-axis. All accumulation is integer atomics (order independent).
@group(0) @binding(1) var<storage, read> cell: array<u32>;
@group(0) @binding(5) var<storage, read> thick: array<f32>;
@group(0) @binding(9) var<storage, read> cry: array<u32>;
@group(0) @binding(13) var<storage, read_write> stats: array<atomic<u32>>;
@group(0) @binding(14) var<storage, read_write> extra: array<atomic<u32>>;   // per crystal: exposed, max projection, cells, -

@compute @workgroup_size(8, 4, 4)
fn cellStats(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let p = vec3i(g);
  let c = cell[ilin(p)];
  let m = mat(c);
  atomicAdd(&stats[S_MAT + m], 1u);
  if (m == M_FLUID || m == M_HOST || m == M_OUT || m == M_GAS) { return; }
  var exposed = false;
  for (var k = 0u; k < 6u; k++) {
    let q = p + NB6[k];
    if (!inBounds(q)) { continue; }
    let mq = mat(cell[ilin(q)]);
    if (mq == M_FLUID || mq == M_GAS) { exposed = true; }
  }
  if (m >= M_CEL && m <= M_OPAL) {
    if (exposed) {
      atomicAdd(&stats[S_RIMCNT], 1u);
      let t = u32(thick[ilin(p)] * 16.0);
      atomicAdd(&stats[S_RIMSUM], t);
      atomicMax(&stats[S_RIMMAX], t);
    }
  }
  let id = c >> 8u;
  if (id != 0u) {
    atomicAdd(&extra[id * 4u + 2u], 1u);
    if (exposed) { atomicMax(&extra[id * 4u], 1u); }
    let b = id * CW;
    let seed = vec3f(bitcast<f32>(cry[b]), bitcast<f32>(cry[b + 1u]), bitcast<f32>(cry[b + 2u]));
    let q = vec4f(bitcast<f32>(cry[b + 4u]), bitcast<f32>(cry[b + 5u]), bitcast<f32>(cry[b + 6u]), bitcast<f32>(cry[b + 7u]));
    let axis = quatRotate(q, vec3f(0.0, 0.0, 1.0));
    let proj = dot(vec3f(p) + vec3f(0.5) - seed, axis);
    atomicMax(&extra[id * 4u + 1u], u32(clamp(proj + 64.0, 0.0, 1000.0) * 256.0));
  }
}
