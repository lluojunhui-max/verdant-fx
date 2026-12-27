import assert from 'node:assert/strict';
import { stageMix, blendVector } from './blend.mjs';
const layers = [
  { id: 'frost', start: 0, end: 8, priority: 1, enter: 1, exit: 1 },
  { id: 'eclipse', start: 2, end: 5, priority: 2, enter: 1, exit: 1 },
];
const sky = { base: [0.32, 0.16, 0.07], frost: [0.08, 0.23, 0.45], eclipse: [0.025, 0.01, 0.073] };
const samples = [0, 1, 2.5, 3, 4.5, 5, 8].map((t) => {
  const weights = stageMix(layers, t);
  assert.ok(Math.abs(Object.values(weights).reduce((a, b) => a + b) - 1) < 1e-12);
  return { t, ...weights, sky: blendVector(weights, sky) };
});
assert.deepEqual(samples[3].sky, sky.eclipse);
assert.deepEqual(samples[5].sky, sky.frost);
assert.deepEqual(samples[6].sky, sky.base);
console.table(samples);
