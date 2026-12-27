import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fieldAt, sealAge } from '../skills/verdant-frost-field/scripts/field.mjs';
import { stageMix, blendVector } from '../skills/verdant-stage-blend/scripts/blend.mjs';
import { schedule } from '../skills/verdant-salvos/scripts/salvo.mjs';
import { gestureAt, moonClock, blinkAt } from '../skills/verdant-cast-motion/scripts/cast.mjs';
import { plan } from '../src/timeline.js';

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-10, x + ' != ' + y);

test('the portable shield example and the repository example agree', async () => {
  const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url)));
  assert.deepEqual(
    await read('../examples/storm.json'),
    await read('../skills/verdant-battle-fx/references/storm.json')
  );
});
test('the standalone barrage matches the viewer at each contact', () => {
  for (const budget of [0, 3, 16, 97, 1603, Number.MAX_SAFE_INTEGER]) {
    const hits = schedule({ budget });
    const seq = plan('storm', { budget });
    assert.equal(hits.length, seq.impacts.length);
    for (const h of hits) {
      const shown = seq.impacts[h.wave];
      near(h.contact, shown.at);
      near(h.launch, shown.launch);
      assert.equal(h.damage, shown.damage);
      assert.equal(h.salvo, shown.salvo);
    }
  }
  for (const invalid of [{ budget: 10.1 }, { charge: -1 }, { travel: 0 }, { travel: NaN }])
    assert.throws(() => schedule(invalid), RangeError);
});
test('field stays on its team and has a finite lifetime', () => {
  for (const side of [-1, 1])
    for (const enemy of [true, false]) {
      const field = { side, enemy, start: 1, end: 5 };
      const x = side * (enemy ? -2 : 2);
      const hits = [{ at: 2, x, z: 0 }];
      const at = (t, u, v = 0) => fieldAt(field, hits, t, u, v);
      assert.equal(at(2.4, x).coverage, 1);
      for (const p of [at(1, x), at(5, x), at(2.4, -x), at(2.4, x, 4), at(2.4, 0)])
        assert.deepEqual(p, { coverage: 0, bind: 0, shatter: 0 });
      assert.equal(fieldAt(field, [{ at: 2, x: -x, z: 0 }], 2.2, x, 0).bind, 0);
    }
  assert.throws(() => fieldAt({ side: 0 }, [], 0, 0, 0));
});
test('ice pulls in, then breaks out from the same point', () => {
  const hits = [
    { x: 2, z: 0, at: 1 },
    { x: 2, z: 0, at: 2, broken: true },
  ];
  const at = (t, x = 2) => fieldAt({ side: -1 }, hits, t, x, 0);
  assert.ok(at(1.25, 4.1).bind > at(1.25).bind);
  assert.ok(at(1.41, 4.1).bind < at(1.41).bind);
  assert.equal(at(1.99).shatter, 0);
  assert.ok(at(2.06).shatter > at(2.06, 3.75).shatter);
  assert.ok(at(2.16).shatter < at(2.16, 3.75).shatter);
  near(
    sealAge({ crystals: true, hits: [{ i: 3, freezeWave: 0 }], beats: [0] }, 3, {
      t: 2,
      first: 1,
      after: -1,
    }),
    1
  );
});
const frost = { id: 'frost', start: 0, end: 8, priority: 1 };
const eclipse = { id: 'eclipse', start: 2, end: 6, priority: 3 };
test('the eclipse reveals the still-live layer with no flash of the base', () => {
  const both = [frost, eclipse];
  const half = stageMix(both, 2.3);
  near(half.eclipse, 0.5);
  near(half.frost, 0.5);
  near(half.base, 0);
  near(blendVector(half, { eclipse: [0], frost: [1], base: [0.2] })[0], 0.5);
  assert.equal(stageMix(both, 6).frost, 1);
  assert.equal(stageMix(both, 8).base, 1);
  assert.equal(stageMix([{ ...frost, end: 4 }, eclipse], 6).base, 1);
  const newer = { ...eclipse, priority: 1, enter: 0, exit: 0 };
  assert.equal(stageMix([newer, frost], 2).eclipse, 1);
  assert.equal(stageMix([newer, frost], 6).frost, 1);
  for (let i = -10; i <= 810; i++) {
    const values = Object.values(stageMix(both, i / 100));
    assert.ok(values.every((x) => x >= 0 && x <= 1));
    near(
      values.reduce((a, b) => a + b, 0),
      1
    );
  }
});
test('invalid stage ids, times and palette dimensions fail at the source', () => {
  for (const invalid of [
    [frost, frost],
    [{ ...frost, id: 'base' }],
    [{ ...frost, end: 0 }],
    [{ ...frost, enter: -1 }],
  ])
    assert.throws(() => stageMix(invalid, 1), RangeError);
  assert.throws(() => blendVector(stageMix([frost], 1), { base: [1], frost: [0, 1] }));
});
test('cast and recoil follow the same beat and leave no seek residue', () => {
  const { fire, first, last } = moonClock(0);
  near(fire, 1.235);
  near(first, 1.76);
  near(last, 3.584);
  assert.equal(moonClock(first - 0.001).w, -1);
  assert.equal(moonClock(first).w, 0);
  assert.equal(moonClock(first + 0.631).w, 1);
  assert.equal(moonClock(last).w, 2);
  const cut = gestureAt(last + 0.06);
  assert.ok(cut.target.base.scale.y < gestureAt(first + 0.06).target.base.scale.y);
  near(gestureAt(last + 0.06, -1).target.base.position.x, -cut.target.base.position.x);
  near(gestureAt(last + 0.06, 1, 1).target.head.rotation.x, 0);
  assert.deepEqual(gestureAt(last + 0.7).target, gestureAt(0).target);
  assert.deepEqual(gestureAt(last + 0.06), cut);
  assert.throws(() => gestureAt(Infinity));
  assert.throws(() => gestureAt(1, 0));
});
test('eyelids close independently for the same character in different slots', () => {
  assert.equal(blinkAt(0, 2.412, 0), 1);
  assert.equal(blinkAt(0, 2.412, 1), 0);
});
