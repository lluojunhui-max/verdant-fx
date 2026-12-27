#!/usr/bin/env node
// No engine imports. Copy this folder into another project and keep the check.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';

export function checkTrace(trace) {
  const { shield, budget, cues } = trace;
  const amount = (x) => Number.isSafeInteger(x) && x >= 0;
  assert(amount(shield) && amount(budget), 'shield and budget must be nonnegative integers');
  assert(Array.isArray(cues) && cues.length && cues.length < 20000, 'invalid cue count');
  assert(cues[0].type === 'cast' && cues[0].at === 0, 'first cue must be a cast at t=0');
  let remaining = shield,
    applied = 0,
    time = -1,
    count = 0,
    broken = false,
    expected = null;
  const releases = new Map();
  const seen = new Set();
  for (const [i, c] of cues.entries()) {
    const why = 'cue ' + i + ' · ';
    assert(Number.isFinite(c.at) && c.at >= time, why + 'time moved backwards');
    time = c.at;
    if (!i) continue;
    if (expected) {
      assert(
        c.type === 'break' && c.i === expected.i && c.at === expected.at,
        why + 'break must follow its causal contact at the same instant'
      );
      broken = true;
      expected = null;
      continue;
    }
    if (c.type === 'release') {
      assert(amount(c.salvo) && !releases.has(c.salvo), why + 'invalid or duplicate release');
      releases.set(c.salvo, c.at);
      continue;
    }
    assert(c.type === 'contact', why + 'unexpected event ' + c.type);
    assert(c.i === count++, why + 'missing or duplicate contact');
    assert(
      releases.has(c.salvo) && releases.get(c.salvo) === c.launch && c.at >= c.launch,
      why + 'contact lacks matching release'
    );
    seen.add(c.salvo);
    assert(
      Array.isArray(c.normal) &&
        c.normal.length === 3 &&
        c.normal.every(Number.isFinite) &&
        Math.abs(1 - Math.hypot(...c.normal)) < 1e-5,
      why + 'invalid surface direction'
    );
    assert(amount(c.damage) && amount(c.absorbed) && amount(c.direct), why + 'invalid amount');
    assert(
      c.absorbed === Math.min(remaining, c.damage) && c.direct === c.damage - c.absorbed,
      why + 'incorrect overflow'
    );
    remaining -= c.absorbed;
    applied += c.damage;
    assert(c.remaining === remaining, why + 'shield ledger drift');
    assert(c.breaks === (c.absorbed > 0 && remaining === 0), why + 'wrong break flag');
    if (c.breaks) expected = c;
  }
  assert(!expected, 'missing final break');
  assert(seen.size === releases.size && count > 0, 'release without contact');
  assert(applied === budget, 'damage budget mismatch');
  return {
    salvos: seen.size,
    contacts: count,
    damage: applied,
    absorbed: shield - remaining,
    direct: applied - shield + remaining,
    remaining,
    broken,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    assert(process.argv.length === 3, 'Usage: node check-trace.mjs file.json');
    console.log(JSON.stringify(checkTrace(JSON.parse(await readFile(process.argv[2], 'utf8')))));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
