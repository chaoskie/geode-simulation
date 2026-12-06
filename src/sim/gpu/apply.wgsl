// Applies the changes collected in `delta` to the cell buffer and clears them.
@group(0) @binding(1) var<storage, read_write> cell: array<u32>;
@group(0) @binding(2) var<storage, read_write> delta: array<u32>;

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n * u.n * u.n) { return; }
  let d = delta[i];
  if (d != 0u) { cell[i] = d; delta[i] = 0u; }
}
