// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
export const sat = (x) => Math.min(1, Math.max(0, x));
export const ramp = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const beat = (a, b, c, d, x) => ramp(a, b, x) * (1 - ramp(c, d, x));

export const shockSpeed = 17.5;
export const bindSpeed = 21.0;
export function iceSeal(e, i) {
  return !!e?.skips?.includes(i);
}

// Most actions settle at the last contact. A successful storm shard
// starts the ice on its own impact frame, including wave zero.
export function sealAge(e, i, s) {
  if (!s) return -1;
  const w = e?.crystals ? e.hits.find((h) => h.i === i)?.freezeWave : undefined;
  return w == null ? s.after : s.t - (s.first + e.beats[w]);
}

// The binding front rushes inward. Breaking it sends the returning front
// out of the same contact point. Delay scales with real distance, not slot.
export function pressureAt(events, x, z) {
  let bind = 0,
    shatter = 0,
    delay = 5;
  for (const ev of events) {
    const d = Math.hypot(ev.x - x, ev.z - z);
    if (ev.broken) {
      const age = ev.age - d / shockSpeed;
      const k = ramp(-0.045, 0.058, age) * (1 - ramp(0.063, 0.38, age)) * ramp(0, 0.055, ev.age);
      if (k > shatter) {
        shatter = k;
        delay = age;
      }
    } else {
      const age = ev.age + d / bindSpeed - 0.33;
      bind = Math.max(bind, ramp(-0.166, 0.02, age) * (1 - ramp(0.067, 0.348, age)) * ramp(0, 0.07, ev.age));
    }
  }
  return { bind, shatter, delay };
}

// Caster side is -1 on the left, +1 on the right. With z pointing toward
// the viewer, the rear boundary curves back before reaching the other side.
export function fieldAt(
  { side, enemy = true, start = 0, end = 7, reach = 5.5, depth = 3.4 },
  events,
  t,
  x,
  z
) {
  if (
    ![t, x, z, start, end, reach, depth].every(Number.isFinite) ||
    end <= start ||
    reach <= 0 ||
    depth <= 0 ||
    (side !== -1 && side !== 1)
  )
    throw new RangeError('Invalid field');
  const own = side * (enemy ? -1 : 1);
  const zone = (x, z) => x * own > 0 && x * own < reach && Math.abs(z) < depth;
  if (t < start || t >= end || !zone(x, z)) return { coverage: 0, bind: 0, shatter: 0 };
  const u = own * x;
  const shore = 0.07 + 0.055 * z * z;
  const front = (t - start) * 10.4;
  const mask =
    ramp(shore, shore + 0.56, u) *
    (1 - ramp(reach - 0.65, reach, u)) *
    (1 - ramp(depth - 0.57, depth, Math.abs(z)));
  const coverage = mask * ramp(-0.45, 0.8, front - u) * (1 - ramp(Math.max(start, end - 0.55), end, t));
  const active = events
    .filter((ev) => ev.at >= start && ev.at <= t && t - ev.at < 1.8 && zone(ev.x, ev.z))
    .map((ev) => ({ ...ev, age: t - ev.at }));
  const { bind, shatter } = pressureAt(active, x, z);
  return { coverage, bind: coverage * bind, shatter: coverage * shatter };
}
