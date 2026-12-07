// Step 1, recharge: per fluid cell, the permeability of the wall it touches (0 when it touches none). Fluid that touches a
// crystal (quartz, calcite) is fed through the druse: the permeability of the lining under it times `druse`
// (grain boundaries and inclusions between the crystals, numerical), so a druse does not cut off its own supply.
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
      let mj = mat(cell[j]);
      if (isWall(mj)) { s = max(s, perm(thick[j])); }
      else if (isCrystalMat(mj)) { s = max(s, u.druse * perm(thick[j])); }
    }
  }
  supply[i] = s;
}
