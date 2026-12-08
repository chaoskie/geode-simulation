// Cavity event (issue 55, docs/sim-model.md "Cavity events"): the cells whose bit of this step's events is set in `evt` open in one
// step. Host rock always opens; a deposit (layer or crystal) opens only for an event that cuts deposits. An opened cell becomes fluid at
// the stage silica, with no born time, lining thickness or fill. Outside cells never open.
@group(0) @binding(1) var<storage, read_write> cell: array<u32>;
@group(0) @binding(3) var<storage, read_write> born: array<f32>;
@group(0) @binding(4) var<storage, read_write> fillb: array<f32>;
@group(0) @binding(5) var<storage, read_write> thick: array<f32>;
@group(0) @binding(6) var<storage, read_write> concA: array<f32>;
@group(0) @binding(7) var<storage, read_write> concB: array<f32>;
@group(0) @binding(15) var<storage, read> evt: array<u32>;

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n * u.n * u.n) { return; }
  let bits = evt[i] & u.evBits;
  if (bits == 0u) { return; }
  let m = mat(cell[i]);
  if (!isSolid(m)) { return; }
  let deposit = isLayer(m) || isCrystalMat(m);
  if (deposit && (bits & u.evCuts) == 0u) { return; }
  cell[i] = packCell(M_FLUID, 0u);
  born[i] = -1.0;
  fillb[i] = 0.0;
  thick[i] = 0.0;
  concA[i] = u.cin;
  concB[i] = u.cin;
}
