// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
export const sat = (x) => Math.min(1, Math.max(0, x));
export const ramp = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const beat = (a, b, c, d, x) => ramp(a, b, x) * (1 - ramp(c, d, x));

// The ledger and animation use the same three instants. The light first
// gathers at altitude; the fast pressure front is the end of each wind-up.
export const moonMarks = Object.freeze([1.235, 0.525]);
export const moonBeats = Object.freeze([0, 0.631, 1.824]);
export const moonWindup = Object.freeze([moonMarks[1], 0.479, 0.626]);
export const moonDive = Object.freeze([0.223, 0.254, 0.373]);
export function lunarCue(s, j) {
  return (j === 2 ? s.last : s.first + moonBeats[j]) - moonWindup[j];
}
// Lift the two sleeves in succession. Hold both high as the full moon gathers
// light and bring them down with the final accelerated descent.
export function moonPose(s, lag = 0) {
  const t = s.t - lag,
    first = s.fire,
    back = lunarCue(s, 1),
    down = s.last - 0.293;
  return {
    bow: beat(0.01, 0.255, 0.29, 0.651, t),
    lift: beat(0.168, 0.96, down - 0.022, down + 0.46, t),
    cradle: beat(0.237, 0.887, first - 0.165, first + 0.157, t),
    reach: beat(first - 0.16, first + 0.028, first + 0.102, back - 0.016, t),
    turn: beat(back - 0.195, back + 0.069, back + 0.137, down - 0.279, t),
    draw: beat(back + 0.101, down - 0.228, down - 0.125, down + 0.132, t),
    cut: beat(down - 0.146, down + 0.058, down + 0.244, down + 0.824, t),
    drift: beat(down + 0.152, down + 0.44, down + 0.55, down + 1.142, t),
    spring:
      Math.sin(Math.max(0, t - down - 0.1) * 11) *
      Math.exp(-4.03 * Math.max(0, t - down - 0.1)) *
      ramp(down + 0.1, down + 0.22, t),
  };
}
export function moonSleeves(a, s, side, phase) {
  const { bow, lift, cradle, reach, turn, draw, cut, drift, spring } = moonPose(s);
  const spine = a.spine,
    head = a.head;
  spine.rotation.x += 0.192 * bow - 0.083 * lift + 0.199 * reach - 0.15 * draw + 0.355 * cut - 0.078 * drift;
  spine.rotation.y += side * (-0.135 * cradle + 0.193 * reach - 0.231 * turn + 0.235 * cut - 0.088 * spring);
  spine.rotation.z += side * (0.117 * cradle - 0.164 * reach + 0.137 * turn - 0.092 * cut);
  spine.position.y = 0.22 + 0.021 * Math.sin(phase) - 0.044 * bow + 0.029 * lift - 0.04 * cut;
  head.rotation.x +=
    0.217 * bow - 0.143 * cradle - 0.206 * draw - 0.092 * lift + 0.246 * cut - 0.115 * spring;
  head.rotation.z += side * (-0.108 * cradle + 0.081 * reach - 0.106 * turn + 0.093 * draw - 0.057 * drift);
  head.rotation.y += side * (0.214 * cradle - 0.144 * reach + 0.255 * turn + 0.174 * draw - 0.102 * cut);
  const sleeves = [a.leftSleeve, a.rightSleeve];
  for (const j of [-1, 1]) {
    const b = sleeves[j < 0 ? 0 : 1];
    if (!b) continue;
    const lead = j === side,
      p = moonPose(s, lead ? 0.036 : 0.089);
    const sweep = lead ? p.reach : p.turn,
      follow = lead ? p.turn : p.reach;
    b.rotation.z +=
      j *
      (0.108 +
        0.083 * Math.cos(phase - 0.52 * j) +
        0.299 * p.cradle +
        0.508 * sweep +
        0.227 * follow +
        0.762 * p.draw +
        0.089 * p.cut +
        0.104 * p.spring);
    b.rotation.y += j * (0.183 * p.cradle - 0.281 * sweep + 0.221 * follow - 0.222 * p.draw + 0.287 * p.cut);
    b.rotation.x =
      0.21 * p.bow +
      (lead ? -0.394 : 0.12) * p.cradle +
      0.357 * sweep -
      0.291 * follow -
      0.449 * p.draw +
      0.395 * p.cut -
      0.139 * p.spring;
  }
}

// A downward impact plants the root, compresses the crown and only then
// releases the body. Upper-body joints lag the root by a few frames.
export function moonRecoil(base, s, side, stillness) {
  const heavy = s.w === 2,
    h = heavy ? 1 : s.w === 1 ? 0.711 : 0.56,
    t = s.age;
  const k = h * (1 - 0.894 * stillness);
  const dip = k * beat(0.0, 0.058, 0.081, 0.201, t);
  const kick = k * beat(0.084, 0.19, 0.211, heavy ? 0.434 : 0.361, t);
  const wobble = k * beat(0.242, 0.32, 0.362, 0.511, t);
  const torque = s.w === 1 ? -1 : 1;
  base.scale.y *= 1 - 0.183 * dip + 0.061 * kick - 0.023 * wobble;
  base.scale.x *= 1 + 0.047 * dip - 0.017 * kick;
  base.scale.z *= 1 + 0.038 * dip - 0.021 * kick;
  base.position.x -= side * torque * (0.104 * dip + 0.146 * kick + 0.041 * wobble);
  base.position.z += torque * (0.052 * dip + 0.048 * kick);
  base.position.y += 0.151 * kick;
  base.rotation.x += 0.161 * dip - 0.117 * kick + 0.039 * wobble;
  base.rotation.y += side * torque * (0.139 * dip + 0.055 * kick);
  base.rotation.z += side * torque * (0.154 * dip - 0.053 * kick + 0.028 * wobble);
}
export function moonReaction(a, s, side, frozen) {
  if (!a.spine || !a.head || frozen || s.age > 0.548 || s.age < 0) return;
  const t = s.age,
    k = s.w === 2 ? 0.26 : s.w === 1 ? 0.19 : 0.147;
  const dip = beat(0.024, 0.082, 0.103, 0.245, t),
    release = beat(0.088, 0.222, 0.251, 0.471, t);
  const sway = Math.sin((t - 0.06) * 17.56) * Math.exp(-5.4 * t) * beat(0.034, 0.106, 0.22, 0.548, t);
  a.spine.rotation.x += k * (0.145 * dip - 0.078 * release);
  a.head.rotation.x += k * (0.19 * dip - 0.078 * release + 0.063 * sway);
  a.head.rotation.z += k * side * (s.w === 1 ? -1 : 1) * (0.096 * dip - 0.128 * sway);
}

const { sin } = Math;
export function moonClock(t) {
  if (!Number.isFinite(t)) throw new RangeError('Invalid animation time');
  const fire = moonMarks[0],
    first = fire + moonMarks[1];
  const w = moonBeats.findLastIndex((offset) => t >= first + offset);
  return { t, fire, first, last: first + moonBeats.at(-1), w, age: w < 0 ? -1 : t - (first + moonBeats[w]) };
}

// Plain objects for tests, curve editors or an engine adapter. Rebuild the
// frame from neutral every time, including when time moves backwards.
export function gestureAt(t, side = 1, stillness = 0) {
  if (![-1, 1].includes(side) || !Number.isFinite(stillness))
    throw new RangeError('Invalid facing or weight');
  const s = moonClock(t);
  const joint = () => ({
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  });
  const actor = { spine: joint(), head: joint(), leftSleeve: joint(), rightSleeve: joint() };
  const target = { base: joint(), spine: joint(), head: joint() };
  moonSleeves(actor, s, side, 1.3 * t);
  if (s.w >= 0) {
    moonRecoil(target.base, s, -side, sat(stillness));
    moonReaction(target, s, -side, stillness >= 1);
  }
  return { actor, target, clock: s };
}
// Quiet breathing lives in the shoulders. Blinks close the lids alone.
// Offset duplicate plants and vary the interval without per-frame randomness.
export function blinkAt(id, t, slot = 0) {
  const x = t + id * 0.711 + slot * 1.421;
  const q = x / 4.83,
    cycle = Math.floor(q);
  const centre = 2.412 + 1.286 * sin(4.17 * cycle + id * 0.71) + 0.417 * sin(2.07 * cycle + slot * 0.46);
  const age = 4.83 * (q - cycle) - centre;
  return beat(-0.081, -0.008, 0.017, 0.146, age);
}
