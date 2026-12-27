import assert from 'node:assert/strict';
import { gestureAt, moonClock } from './cast.mjs';
const { fire, first, last } = moonClock(0);
const samples = [0, fire, first, first + 0.06, last, last + 0.06, last + 0.19, last + 0.65].map((t) => {
  const { actor, target, clock } = gestureAt(t);
  return {
    t,
    impact: clock.w,
    left: actor.leftSleeve.rotation.z,
    right: actor.rightSleeve.rotation.z,
    rootYScale: target.base.scale.y,
    headPitch: target.head.rotation.x,
  };
});
assert.ok(samples[5].rootYScale < samples[3].rootYScale);
assert.equal(samples[7].rootYScale, 1);
assert.equal(gestureAt(last + 0.08, 1, 1).target.head.rotation.x, 0);
console.table(samples);
