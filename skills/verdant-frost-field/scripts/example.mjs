import assert from 'node:assert/strict';
import { fieldAt } from './field.mjs';
const field = { side: -1, enemy: true, end: 4 };
const events = [
  { at: 1, x: 2, z: 0 },
  { at: 2, x: 2, z: 0, broken: true },
];
const sample = (t, x) => fieldAt(field, events, t, x, 0);
assert.equal(sample(1.34, -2).coverage, 0);
assert.ok(sample(1.34, 2).bind > 0.95);
assert.ok(sample(2.06, 2).shatter > sample(2.06, 3.75).shatter);
assert.ok(sample(2.16, 2).shatter < sample(2.16, 3.75).shatter);
assert.equal(sample(4, 2).coverage, 0);
console.table(
  [1, 1.34, 2.06, 2.16, 4].map((t) => ({ t, ...sample(t, 2), distantShock: sample(t, 3.75).shatter }))
);
