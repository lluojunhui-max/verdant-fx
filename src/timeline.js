// Time is always seconds. A burst has one release and several distinct contacts.
import { salvoTimes, stormTimes } from './fx/orbit-storm.js';

export const patterns = Object.freeze({ heavy: 1, cascade: 4, storm: 16 });
const normals = [
  [-0.71, 0.29],
  [0.39, 0.64],
  [-0.21, -0.48],
  [0.5, 0.02],
];

/** Divide integer damage without rounding the total away. */
export function distribute(budget, n) {
  if (!Number.isSafeInteger(budget) || budget < 0 || !Number.isSafeInteger(n) || n < 1 || n > 256)
    throw new RangeError('Expected a nonnegative safe integer and 1–256 hits');
  const floor = Math.floor(budget / n);
  return Array.from({ length: n }, (_, i) => floor + Number(i < budget % n));
}

export function plan(pattern = 'cascade', { budget = 1600, shield = 1600, target = null } = {}) {
  if (!Object.hasOwn(patterns, pattern)) throw new RangeError('Unknown pattern');
  if (!Number.isSafeInteger(shield) || shield < 0) throw new RangeError('Invalid shield');
  if (
    target &&
    (!Array.isArray(target) ||
      target.length !== 3 ||
      !target.every(Number.isFinite) ||
      Math.abs(Math.hypot(...target) - 1) > 0.00001)
  )
    throw new RangeError('Supply a unit vector');
  const amount = distribute(budget, patterns[pattern]);
  const burst = pattern === 'storm';
  const heavy = pattern === 'heavy';
  const first = heavy ? 1.43 : 0.97;
  const travel = heavy ? 0.56 : 0.38;
  let hp = shield;
  const cues = [{ at: 0, type: 'cast' }];
  const impacts = amount.map((damage, i) => {
    const salvo = burst ? Math.floor(i / 4) : i;
    const launch = first + salvoTimes[salvo] - travel;
    const at = first + (burst ? stormTimes[i] : salvoTimes[salvo]);
    if (!burst || i % 4 === 0) cues.push({ at: launch, type: 'release', salvo });
    const absorbed = Math.min(hp, damage);
    hp -= absorbed;
    const breaks = absorbed > 0 && hp === 0;
    let [x, y] = normals[heavy ? 0 : salvo];
    if (burst) {
      const angle = Math.PI * 0.5 * i + 0.4 + salvo;
      x += 0.155 * Math.cos(angle);
      y += 0.155 * Math.sin(angle);
    }
    const normal = Object.freeze(target ? target.slice() : [x, y, Math.sqrt(1 - x * x - y * y)]);
    const entry = Object.freeze({
      type: 'contact',
      at,
      i,
      salvo,
      launch,
      normal,
      damage,
      absorbed,
      direct: damage - absorbed,
      remaining: hp,
      breaks,
    });
    cues.push(entry);
    if (breaks) cues.push({ type: 'break', at, i });
    return entry;
  });
  const stop = impacts.at(-1).at;
  const duration = stop + 1.48;
  return Object.freeze({
    pattern,
    budget,
    shield,
    stop,
    duration,
    impacts: Object.freeze(impacts),
    cues: Object.freeze(cues.map(Object.freeze)),
  });
}

/** Pure sampling is safe while scrubbing. Never grant damage inside draw(). */
export function sample(seq, time) {
  if (!Number.isFinite(time)) throw new RangeError('Invalid timestamp');
  const t = Math.max(0, Math.min(seq.duration, time));
  const last = seq.impacts.findLast((h) => h.at <= t);
  const count = last ? last.i + 1 : 0;
  const next = seq.impacts[count];
  const fracture = seq.impacts.find((h) => h.breaks && h.at <= t);
  return {
    t,
    count,
    remaining: last?.remaining ?? seq.shield,
    last,
    next,
    fracture,
    phase: fracture
      ? 'break'
      : last && t - last.at < 0.31
        ? 'contact'
        : next && t >= next.launch
          ? 'release'
          : next
            ? 'charge'
            : 'rest',
  };
}

/** Half-open time window (previous, now]. Use -1 on a fresh cast. */
export function crossed(seq, previous, now) {
  return now <= previous ? [] : seq.cues.filter((cue) => cue.at > previous && cue.at <= now);
}

/** Forward playback emits once. Seek and reverse inspection are silent. */
export function playhead(seq, onCue = () => {}) {
  let cursor = -1;
  return {
    advance(now) {
      const frame = sample(seq, now);
      if (frame.t < cursor) throw new RangeError('Use seek() to rewind');
      const events = crossed(seq, cursor, frame.t);
      cursor = frame.t;
      for (const event of events) onCue(event);
      return frame;
    },
    seek(now) {
      const frame = sample(seq, now);
      cursor = frame.t;
      return frame;
    },
    reset() {
      cursor = -1;
    },
  };
}
