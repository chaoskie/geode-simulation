// Step 1, recharge: per fluid cell, the permeability of the wall it touches (0 when it touches none).
@group(0) @binding(1) var<storage, read> cell: array<u32>;
@group(0) @binding(5) var<storage, read> thick: array<f32>;
@group(0) @binding(8) var<storage, read_write> supply: array<f32>;

@compute @workgroup_size(8, 4, 4)
fn main(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(u.n))) { return; }
  let p = vec3i(g);
  let i = ilin(p);
  var s = 0.0;
  if (mat(cell[i]) == M_FLUID) {
    for (var k = 0u; k < 6u; k++) {
      let q = p + NB6[k];
      if (!inBounds(q)) { continue; }
      let j = ilin(q);
      if (isWall(mat(cell[j]))) { s = max(s, perm(thick[j])); }
    }
  }
  supply[i] = s;
}
