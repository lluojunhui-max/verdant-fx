// Interpret independent environment lifetimes without coupling the hero's
// exposure to an opaque full-screen transition. A higher priority occupies
// a fraction of the remaining picture, revealing the layer below on exit.
const sat = (x) => Math.max(0, Math.min(1, x));
const ease = (v) => {
  const x = sat(v);
  return x * x * (3 - 2 * x);
};
export function stageMix(layers, t) {
  if (!Number.isFinite(t)) throw new RangeError('Invalid time');
  const ids = new Set(['base']);
  for (const { id, start, end, priority = 0, enter = 0.6, exit = 0.6 } of layers) {
    if (
      typeof id !== 'string' ||
      !id ||
      ids.has(id) ||
      ![start, end, priority, enter, exit].every(Number.isFinite) ||
      end <= start ||
      enter < 0 ||
      exit < 0
    )
      throw new RangeError('Invalid stage layer');
    ids.add(id);
  }
  const order = [...layers].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || b.start - a.start);
  const weights = Object.create(null);
  let free = 1;
  for (const { id, start, end, enter = 0.6, exit = 0.6 } of order) {
    const amount =
      t < start || t >= end
        ? 0
        : (enter ? ease((t - start) / enter) : 1) * (exit ? ease((end - t) / exit) : 1);
    const share = free * amount;
    weights[id] = share;
    free -= share;
  }
  weights.base = free;
  return weights;
}

// Supply linear RGB vectors, or other vectors in a single consistent space.
export function blendVector(weights, palette) {
  const result = palette.base.map(() => 0);
  for (const [id, weight] of Object.entries(weights)) {
    const v = palette[id];
    if (!Array.isArray(v) || v.length !== result.length || !v.every(Number.isFinite))
      throw new Error('Missing layer ' + id);
    for (let k = 0; k < result.length; k++) result[k] += v[k] * weight;
  }
  return result;
}
