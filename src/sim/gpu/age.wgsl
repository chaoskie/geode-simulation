// Ageing of opal-A to opal-CT (issue 59, src/sim/opal.ts): every opal-A cell born before u.ageBorn is more than half converted and becomes
// opal-CT. The cut-off is computed on the CPU (the temperature is uniform over the grid). Only the name changes: both are porous layers.
@group(0) @binding(1) var<storage, read_write> cell: array<u32>;
@group(0) @binding(3) var<storage, read_write> born: array<f32>;

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n * u.n * u.n) { return; }
  if (mat(cell[i]) == M_OPALA && born[i] < u.ageBorn) { cell[i] = packCell(M_OPALCT, 0u); }
}
