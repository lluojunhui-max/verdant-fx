import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { plan, playhead, distribute, sample, crossed } from '../src/timeline.js';
import { stormTimes, stormPlan, freezeContact } from '../src/fx/orbit-storm.js';
import { checkTrace } from '../skills/verdant-battle-fx/scripts/check-trace.mjs';

for (const [kind, size] of [
  ['heavy', 1],
  ['cascade', 4],
  ['storm', 16],
]) {
  test(kind + ' keeps the integer damage budget across all shield levels', () => {
    for (const budget of [0, 1, 100, 1600, 1601, 7999])
      for (const shield of [0, 1, 20, 1600, 2600]) {
        const seq = plan(kind, { budget, shield });
        assert.equal(seq.impacts.length, size);
        assert.equal(
          seq.impacts.reduce((sum, h) => sum + h.damage, 0),
          budget
        );
        assert.equal(
          seq.cues.filter((e) => e.type === 'break').length,
          Number(budget >= shield && shield > 0)
        );
        const result = checkTrace(seq);
        assert.equal(result.direct, Math.max(0, budget - shield));
        assert.equal(result.remaining, Math.max(0, shield - budget));
        assert.equal(result.contacts, size);
      }
  });
  test(kind + ' preserves cue order at 30, 60, 144 Hz and during a hitch', () => {
    const seq = plan(kind);
    for (const fps of [2, 30, 60, 144]) {
      const received = [];
      const p = playhead(seq, (e) => received.push(e));
      for (let i = 0; i < seq.duration * fps; i++) {
        if (i / fps > 0.7 && i / fps < 1.24) continue;
        p.advance(i / fps);
        p.advance(i / fps);
      }
      p.advance(99);
      assert.deepEqual(received, seq.cues);
      assert.throws(() => p.advance(0));
      p.seek(0);
      p.seek(seq.duration);
      p.advance(20);
      assert.deepEqual(received, seq.cues);
      p.reset();
      p.advance(20);
      assert.deepEqual(received, [...seq.cues, ...seq.cues]);
    }
  });
}
test('four simultaneous launches with separate game contact offsets', () => {
  const seq = plan('storm');
  assert.deepEqual(
    seq.impacts.map((x) => x.at),
    stormTimes.map((t) => 0.97 + t)
  );
  assert.equal(new Set(seq.impacts.map((x) => x.launch)).size, 4);
  assert.equal(crossed(seq, 0.969, 1.075).length, 4);
  assert.equal(sample(seq, seq.stop).count, 16);
  assert.equal(sample(seq, seq.stop - 1e-5).remaining, 100);
  assert.equal(sample(seq, seq.stop).remaining, 0);
  assert.equal(seq.cues.at(-1).type, 'break');
});
test('the portable trace matches the viewer and rejects displaced events', async () => {
  const trace = JSON.parse(await readFile(new URL('../examples/storm.json', import.meta.url)));
  assert.deepEqual(trace.cues, plan('storm').cues);
  assert.equal(checkTrace(trace).contacts, 16);
  for (const change of [
    (t) => t.cues.pop(),
    (t) => t.cues.splice(4, 1),
    (t) => (t.cues[2].at = -1),
    (t) => (t.cues[2].direct = 19),
    (t) => (t.cues[3].normal = [0, 0, 0]),
    (t) => (t.cues[4].launch = 100),
    (t) => t.cues.push(t.cues.at(-1)),
    (t) => t.budget--,
  ]) {
    const t = structuredClone(trace);
    change(t);
    assert.throws(() => checkTrace(t));
  }
});
test('input contracts reject invalid normals, budgets, timestamps and unknown skills', () => {
  for (const bad of [NaN, -1, 1.5, Infinity]) assert.throws(() => distribute(bad, 4));
  assert.throws(() => plan('toString'));
  assert.throws(() => plan('storm', { target: [0, 0, 2] }));
  assert.throws(() => sample(plan(), NaN));
  const v = [0, 1, 0],
    p = plan('heavy', { target: v });
  v[1] = 0;
  assert.equal(p.impacts[0].normal[1], 1);
});
test('the combat planner excludes KOs and rolls defense once per victim', () => {
  const pool = [
    { i: 3, hp: 120, shield: 30 },
    { i: 4, hp: 300, shield: 0 },
  ];
  const original = structuredClone(pool);
  let tests = 0;
  const out = stormPlan(
    pool,
    () => 0,
    () => {
      tests++;
      return {};
    },
    () => ({ dmg: 100, ward: 0, saved: 0, backwash: 0 })
  );
  assert.deepEqual(out.targets, [3, 3, 4, 4, 4]);
  assert.equal(tests, 2);
  assert.deepEqual(pool, original);
  const shots = out.ledgers.get(3).volley;
  assert.equal(shots[0].shield, 30);
  assert.equal(shots[0].direct, 70);
  assert.equal(shots[1].direct, 50);
  assert.equal(shots[0].breaks, true);
  assert.equal(
    freezeContact(shots, () => 0.1),
    undefined
  );
  assert.equal(
    freezeContact(shots, () => 0.099),
    0
  );
});
test('fully absorbed, immune or missed hits cannot freeze', () => {
  for (const test of [{ immune: true }, { miss: true }, {}]) {
    const out = stormPlan(
      [{ i: 5, shield: 1600, hp: 1 }],
      () => 0,
      () => test,
      () => ({ dmg: 100, ward: 0, saved: 0, backwash: 0 })
    );
    assert.equal(
      freezeContact(out.ledgers.get(5).volley, () => 0),
      undefined
    );
  }
});
