// Step 5, crystal size growth: the prism half width grows with the mean supersaturation sampled at the
// crystal's frontier cells (fluid cells that touch it). The other faces keep their rate ratios.
// Word 14 is the crystal's iron record (see layout.ts, CRYSTAL_FE_*): the Fe of the fluid it grew from, averaged over its growth.
@group(0) @binding(9) var<storage, read_write> cry: array<u32>;
@group(0) @binding(10) var<storage, read_write> accum: array<atomic<u32>>;
@group(0) @binding(11) var<storage, read_write> ccount: array<atomic<u32>>;

// 16 bit fixed point 1..65535 (0 means "no record"), see layout.ts
fn feUnpack(w: u32) -> f32 { return f32(w - 1u) / 65534.0; }
fn fePack(f: f32) -> u32 { return 1u + u32(clamp(f, 0.0, 1.0) * 65534.0 + 0.5); }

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
  if (cntGrow == 0u) { return; }   // not growing: the iron record (word 14) stays as it is
  let mean = f32(sum) / 16.0 / f32(cntGrow);
  // the rate and the per-crystal dispersion come from the slot of the crystal's mineral (a growing crystal always has one)
  let slot = slotOf(shapeMineral(cry[b + 3u]));
  if (slot == MN_SLOTS) { return; }
  let gf = growthFactor(id, u.mn[slot].disp);   // per-crystal rate factor (sigma 0 for minerals without dispersion, see common.wgsl)
  let dm = min(u.mn[slot].vel * mean / REF_DRIVE * gf, 0.4);
  let m0 = bitcast<f32>(cry[b + 8u]);
  let m = min(m0 + dm, 90.0);
  // iron record: the layers laid down this step carry the Fe of the fluid now (u.chem low byte). `mean` weights every layer by the
  // radial growth it added (running mean over the prism half width); `front` forgets older layers faster (weight twice as large),
  // so it follows the outermost third of the radius, the tip region of the crystal.
  let fe = f32(u.chem & 255u) / 255.0;
  let rec = cry[b + 14u];
  var front = fe;
  var avg = fe;
  if (rec != 0u) {
    front = feUnpack(rec & 0xffffu);
    avg = feUnpack(rec >> 16u);
    let a = (m - m0) / max(m, 0.5);
    front += (fe - front) * min(2.0 * a, 1.0);
    avg += (fe - avg) * min(a, 1.0);
  }
  cry[b + 14u] = fePack(front) | (fePack(avg) << 16u);
  let s = crystalSizes(m, cry[b + 3u]);
  cry[b + 8u] = bitcast<u32>(s.x);
  cry[b + 9u] = bitcast<u32>(s.y);
  cry[b + 10u] = bitcast<u32>(s.z);
}
