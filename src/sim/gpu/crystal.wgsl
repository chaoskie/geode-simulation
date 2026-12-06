// Step 5, crystal size growth: the prism half width grows with the mean supersaturation sampled at the
// crystal's frontier cells (fluid cells that touch it). The other faces keep their rate ratios.
@group(0) @binding(9) var<storage, read_write> cry: array<u32>;
@group(0) @binding(10) var<storage, read_write> accum: array<atomic<u32>>;
@group(0) @binding(11) var<storage, read_write> ccount: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let id = g.x;
  if (id == 0u || id > atomicLoad(&ccount[0])) { return; }
  let b = id * CW;
  let sum = atomicLoad(&accum[id * 4u]);
  let cntAll = atomicLoad(&accum[id * 4u + 1u]);
  let cntGrow = atomicLoad(&accum[id * 4u + 2u]);
  cry[b + 15u] = cntAll;
  cry[b + 13u] = select(0u, 1u, cntAll > 0u);
  if (cntGrow == 0u) { cry[b + 14u] = bitcast<u32>(0.0); return; }
  let mean = f32(sum) / 16.0 / f32(cntGrow);
  cry[b + 14u] = bitcast<u32>(mean);
  let dm = min(u.velQ * mean / REF_DRIVE, 0.4);
  let m = min(bitcast<f32>(cry[b + 8u]) + dm, 90.0);
  let s = crystalSizes(m, cry[b + 3u]);
  cry[b + 8u] = bitcast<u32>(s.x);
  cry[b + 9u] = bitcast<u32>(s.y);
  cry[b + 10u] = bitcast<u32>(s.z);
}
