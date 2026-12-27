import assert from 'node:assert/strict';
import { schedule, stormPlan, freezeContact } from './salvo.mjs';

const hits = schedule({ budget: 1603 });
assert.equal(new Set(hits.map((h) => h.launch)).size, 4);
assert.equal(hits.length, 16);
assert.equal(
  hits.reduce((n, h) => n + h.damage, 0),
  1603
);
const units = [
  { i: 0, hp: 60, shield: 20 },
  { i: 1, hp: 3000, shield: 0 },
];
const result = stormPlan(
  units,
  () => 0,
  () => ({ miss: false, immune: false }),
  () => ({ dmg: 100, ward: 0, saved: 0, backwash: 0, shatter: 0 })
);
assert.deepEqual(result.targets, [0, ...Array(15).fill(1)]);
assert.equal(result.ledgers.get(0).sum.dmg, 80);
assert.equal(
  freezeContact(result.ledgers.get(0).volley, () => 0.01),
  0
);
assert.equal(units[0].hp, 60);
console.table(hits);
console.log('4 releases, 16 contacts, 1603 total damage. Separate KO case passed.');
