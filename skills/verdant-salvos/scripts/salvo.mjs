// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
// The room owns both the target order and all HP changes. Roll against a
// shrinking list, so later crystals never seek a KO, even in a replay.
export const storm = 'crystalStorm';
// Four simultaneous launches. Within a salvo the shorter and faster
// crystals land a few frames apart. Damage retains its own contact time.
export const salvoSize = 4;
export const salvoStart = (wave) => wave - (wave % salvoSize);
export const salvoTimes = Object.freeze([0, 1.193, 2.305, 3.361]);
export const stormTimes = Object.freeze(salvoTimes.flatMap((t) => [t, t + 0.035, t + 0.068, t + 0.104]));

// Equipment, on-attack talents, ailments and received energy are resolved
// once per action/recipient. Shield depletion and overflow are per shard.
// Work on temporary health pools so applyHit can commit each victim once.
export function stormPlan(pool, random, defense, strike) {
  const open = pool.map((v) => ({ v, body: { ...v }, volley: [] }));
  const targets = [],
    ledgers = new Map();
  for (let wave = 0; wave < stormTimes.length && open.length; wave++) {
    const j = Math.min(open.length - 1, Math.floor(random() * open.length));
    const slot = open[j],
      { v, body, volley } = slot;
    if (!ledgers.has(v.i)) {
      slot.test = defense(v);
      body.effects = v.effects;
      ledgers.set(v.i, slot);
    }
    targets.push(v.i);
    const { immune, miss } = slot.test;
    if (immune || miss) {
      volley.push({ wave, shield: 0, spent: 0, direct: 0, loss: 0 });
      continue;
    }
    const incoming = strike(body);
    const shield = Math.min(body.shield, incoming.dmg);
    const direct = Math.min(body.hp, incoming.dmg - shield);
    body.shield -= shield;
    body.hp -= direct;
    if (incoming.shatter) body.frozen = 0;
    if (!body.hp) open.splice(j, 1);
    const sum = (slot.sum ??= { ...incoming, dmg: 0, ward: 0, saved: 0, backwash: 0, shatter: 0 });
    sum.capped ||= incoming.capped;
    sum.dmg += direct + shield;
    sum.ward += incoming.ward;
    sum.saved += incoming.saved;
    sum.backwash += incoming.backwash;
    sum.shatter ||= incoming.shatter;
    volley.push({
      wave,
      direct,
      shield,
      spent: v.shield - body.shield,
      loss: v.hp - body.hp,
      breaks: !!shield && !body.shield,
      ward: incoming.ward,
      backwash: incoming.backwash,
      shatter: incoming.shatter,
    });
  }
  return { targets, ledgers };
}

// Damage, target selection and resistance have already been rolled. Keep
// these rolls separate so a freeze never redirects the rest of a salvo.
export const crystalFreezeChance = 0.1;
export function freezeContact(volley, random) {
  return volley.find((tap) => tap.direct > 0 && random() < crystalFreezeChance)?.wave;
}

// An integer budget is optional. A game with per-crystal scaling can call
// stormPlan directly. Here each of the sixteen contacts gets its own time.
export function schedule({ budget = 1600, charge = 0.59, travel = 0.38 } = {}) {
  if (
    !Number.isSafeInteger(budget) ||
    budget < 0 ||
    ![charge, travel].every(Number.isFinite) ||
    charge < 0 ||
    travel <= 0
  )
    throw new RangeError('Invalid cast timing or budget');
  const n = stormTimes.length;
  return stormTimes.map((offset, wave) => ({
    wave,
    salvo: Math.floor(wave / salvoSize),
    launch: charge + salvoTimes[Math.floor(wave / salvoSize)],
    contact: charge + travel + offset,
    damage: Math.floor(budget / n) + Number(wave < budget % n),
  }));
}
