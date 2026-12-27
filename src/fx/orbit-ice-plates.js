// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
const seats = 3; // slots 0..2 face right, 3..5 face left
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';

const V = Vector3,
  tau = Math.PI * 2;
const crossed = (a, b) => new V().crossVectors(a, b).normalize();
const across = (n) => crossed(n, Math.abs(n.y) > 0.89 ? new V(1, 0, 0) : new V(0, 1, 0));
function sampler(seed) {
  let state = seed | 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Each triangular face of the seed hull is dual to a junction on the
// spherical shell. Adjacent plates share the actual chipped edge, including
// every intermediate point along it. More, smaller plates on the attack side.
export function icePlates(slot) {
  const rand = sampler(7139 + slot * 931);
  const sites = [],
    edges = [],
    junctions = [];
  for (let tries = 0; sites.length < 68 && tries < 900; tries++) {
    const dense = sites.length >= 46;
    const x = (dense ? 0.24 + 0.76 * rand() : 2 * rand() - 1) * (slot < seats ? 1 : -1);
    const r = Math.sqrt(1 - x * x),
      t = tau * rand();
    const p = new V(x, r * Math.cos(t), r * Math.sin(t));
    if (sites.some((s) => s.distanceToSquared(p) < (dense ? 0.028 : 0.103))) continue;
    sites.push(p);
  }
  const hull = new ConvexHull().setFromPoints(sites);
  const plates = sites.map((site, index) => ({ site, index, vertices: [], seed: rand() }));
  for (const face of hull.faces) {
    const v = { p: face.normal.clone(), links: new Map(), index: junctions.length };
    junctions.push(v);
    let edge = face.edge;
    for (let j = 0; j < 3; j++, edge = edge.next) plates[sites.indexOf(edge.head().point)].vertices.push(v);
  }
  for (const plate of plates) {
    const { vertices, site } = plate;
    const x = across(site),
      y = crossed(site, x);
    const angle = (v) => Math.atan2(v.p.dot(y), v.p.dot(x));
    vertices.sort((a, b) => angle(a) - angle(b));
    plate.rim = [];
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i],
        b = vertices[(i + 1) % vertices.length];
      let edge = a.links.get(b);
      if (!edge) {
        const d = a.p.distanceTo(b.p),
          normal = crossed(a.p, b.p);
        const steps = Math.max(1, Math.ceil(d / 0.086));
        const line = [a.p];
        for (let k = 1; k < steps; k++) {
          const t = (k + 0.38 * (rand() - 0.5)) / steps;
          const q = a.p.clone().lerp(b.p, t);
          q.addScaledVector(normal, Math.min(0.031, d * 0.14) * (rand() - 0.5)).normalize();
          line.push(q);
        }
        line.push(b.p);
        edge = { a, b, line, d, seed: rand(), id: edges.length };
        a.links.set(b, edge);
        b.links.set(a, edge);
        edges.push(edge);
      }
      const side = edge.a === a ? edge.line : edge.line.slice().reverse();
      plate.rim.push(...side.slice(0, -1));
    }
  }
  return { plates, edges, junctions };
}

// Thick, tessellated, closed curved shards. The side faces are revealed only
// on detachment. All vertices of a plate share the same angular velocity.
export function plateGeometry({ plates }) {
  const attr = { position: [], normal: [], plate: [], wall: [] };
  const vertex = (p, n, c, w, lip) => {
    attr.position.push(p.x, p.y, p.z);
    attr.normal.push(n.x, n.y, n.z);
    attr.plate.push(c.site.x, c.site.y, c.site.z, c.seed);
    attr.wall.push(w, lip);
  };
  for (const cell of plates) {
    const { site, rim, seed } = cell;
    const inset = 0.895 - 0.051 * seed;
    const inner = (p) =>
      p.clone().multiplyScalar(inset + 0.049 * Math.sin(12 * p.x + 8 * p.z - 7 * p.y + 18 * seed));
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length];
      const ma = site.clone().lerp(a, 0.58).normalize(),
        mb = site.clone().lerp(b, 0.58).normalize();
      // Winding of the inner surface is opposite to that of the outer shell.
      for (const [p, e] of [
        [site, 0],
        [ma, 0],
        [mb, 0],
        [ma, 0],
        [a, 1],
        [b, 1],
        [ma, 0],
        [b, 1],
        [mb, 0],
      ])
        vertex(p, p, cell, 0, e);
      for (const p of [inner(site), inner(b), inner(a)])
        vertex(p, p.clone().negate().normalize(), cell, 1, 0);
      const n = crossed(b, a);
      for (const [p, e] of [
        [a, 1],
        [inner(a), 0],
        [b, 1],
        [b, 1],
        [inner(a), 0],
        [inner(b), 0],
      ])
        vertex(p, n, cell, 2, e);
    }
  }
  const g = new BufferGeometry();
  for (const k of Object.keys(attr))
    g.setAttribute(k, new Float32BufferAttribute(attr[k], k === 'plate' ? 4 : k === 'wall' ? 2 : 3));
  return g;
}

// Least-cost paths along the true plate boundaries. A crack can run along
// an older seam to reach a new branch. An existing branch never restarts.
function paths(network, source, used) {
  const nodes = network.junctions;
  const open = new Set(nodes);
  const dist = new Map([[source, 0]]),
    prev = new Map();
  while (open.size) {
    let v,
      cost = Infinity;
    for (const n of open)
      if (dist.get(n) < cost) {
        v = n;
        cost = dist.get(n);
      }
    if (!v) break;
    open.delete(v);
    for (const [w, e] of v.links)
      if (open.has(w)) {
        const alt = cost + e.d * (used.has(e) ? 0.78 : 1 + e.seed * 0.38);
        if (!dist.has(w) || alt < dist.get(w)) {
          dist.set(w, alt);
          prev.set(w, v);
        }
      }
  }
  return (target) => {
    const chain = [];
    for (let w = target; prev.has(w); w = prev.get(w)) chain.push([prev.get(w), w]);
    return chain.reverse();
  };
}

const nearest = (set, p) => set.reduce((a, b) => (a.p.dot(p) > b.p.dot(p) ? a : b));

export function damageNetwork(net, slot) {
  const used = new Set(),
    segments = [],
    craters = [];
  let hits = 0;
  function impact(origin, time, fatal = false) {
    const mark = ++hits;
    const rand = sampler(1729 + slot * 913 + mark * 874939);
    const { junctions, edges } = net;
    craters.push({ origin, time, mark });
    const source = nearest(junctions, origin);
    const route = paths(net, source, used);
    const draw = (a, b, start, end, w, edge = null, tip = 1) => {
      segments.push({ a, b, start, end, w, mark, edge, tip });
    };
    const tangent = across(origin),
      up = crossed(origin, tangent);
    const split = origin.distanceTo(source.p) * 0.086;
    draw(origin, source.p, time, time + split, 1.28);
    // A small crush star is unique to each real point of entry, including
    // repeated hits on an already cracked plate.
    for (let i = 0; i < 6; i++) {
      const phi = ((i + rand() * 0.6) * tau) / 6;
      const d = 0.053 + rand() * 0.124;
      const dir = tangent.clone().multiplyScalar(Math.cos(phi)).addScaledVector(up, Math.sin(phi));
      const mid = origin
        .clone()
        .addScaledVector(dir, d * 0.48)
        .normalize();
      const end = origin
        .clone()
        .addScaledVector(dir, d)
        .addScaledVector(crossed(dir, origin), d * (rand() - 0.5) * 0.43)
        .normalize();
      draw(origin, mid, time, time + 0.011, 0.93);
      draw(mid, end, time + 0.011, time + 0.023, 0.46, null, 0.015);
    }
    function branch(a, b, at, weight, speed, terminal = false) {
      const edge = a.links.get(b);
      if (used.has(edge)) return at + edge.d * 0.023;
      used.add(edge);
      const line = edge.a === a ? edge.line : edge.line.slice().reverse();
      for (let k = 1; k < line.length; k++) {
        const u = line[k - 1],
          v = line[k];
        const duration = u.distanceTo(v) * speed;
        const tail = 1 - (k - 1) / (line.length - 1);
        const mass = terminal ? 0.19 + 0.81 * tail : 1;
        draw(
          u,
          v,
          at,
          at + duration,
          weight * mass * (0.62 + 0.61 * rand()),
          edge,
          !terminal ? 1 : k === line.length - 1 ? 0.034 : 0.71
        );
        at += duration;
        if (weight > 0.57 && rand() < 0.31) {
          const tip = v
            .clone()
            .sub(u)
            .normalize()
            .addScaledVector(crossed(v, u), rand() < 0.5 ? -0.91 : 1.12);
          const d = 0.053 + 0.11 * rand();
          const elbow = v
            .clone()
            .addScaledVector(tip, d * 0.48)
            .normalize();
          const end = v
            .clone()
            .addScaledVector(tip, d)
            .addScaledVector(crossed(v, u), d * (rand() - 0.5) * 1.1)
            .normalize();
          draw(v, elbow, at, at + 0.011, weight * 0.49);
          draw(elbow, end, at + 0.011, at + 0.024, weight * 0.31, null, 0.013);
        }
      }
      return at;
    }
    const count = fatal ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const angle =
        i === 0 && !fatal
          ? (slot >= seats ? Math.PI : 0) + [0.53, -0.54, 0.17, -1.1][(mark - 1) % 4]
          : 0.46 + (mark - 1) * 2.4 + (tau * (i + 0.12 * rand())) / count;
      const span = (fatal ? 1.61 : 0.84 + Math.min(0.55, 0.143 * mark)) * (0.84 + rand() * 0.36);
      const dir = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
      const target = origin.clone().multiplyScalar(Math.cos(span)).addScaledVector(dir, Math.sin(span));
      const path = route(nearest(junctions, target));
      let at = time + split;
      for (const [k, [a, b]] of path.entries())
        at = branch(
          a,
          b,
          at,
          (1.31 - (0.87 * k) / path.length) * (fatal ? 1.08 : 1),
          fatal ? 0.071 : 0.123,
          k === path.length - 1
        );
    }
    if (fatal)
      for (const edge of edges)
        if (!used.has(edge)) {
          const { a, b } = edge,
            da = origin.distanceTo(a.p),
            db = origin.distanceTo(b.p);
          branch(
            da < db ? a : b,
            da < db ? b : a,
            time + 0.042 + 0.085 * Math.min(da, db),
            0.44 + 0.31 * edge.seed,
            0.075
          );
        }
  }
  return {
    impact,
    segments,
    craters,
    used,
    get hits() {
      return hits;
    },
  };
}

// A fracture is a gouge through the outside of the plate. Build different
// cross sections along its length, including two broken lips, the sunken
// floor and small inclined planes of powdery ice. All widths are in local
// units, so even a grazing view sees a raised edge and foreshortened walls.
export function fractureGeometry({ segments, craters }) {
  const points = [],
    shades = [];
  function tri(a, b, c, kind, light) {
    for (const v of [a, b, c]) {
      points.push(v.p.x, v.p.y, v.p.z);
      shades.push(v.t, v.bevel, kind, light);
    }
  }
  for (const [i, { a, b, start, end, w, tip }] of segments.entries()) {
    if (a.distanceToSquared(b) < 1e-10) continue;
    const rand = sampler(Math.imul(i + 73, 76123));
    const side = crossed(a, b),
      dir = b.clone().sub(a).normalize();
    const radius = 0.0205 * w;
    const row = (k) => {
      const width = radius * (1 - (1 - tip) * k) * (0.62 + 0.79 * rand());
      const p = a
        .clone()
        .lerp(b, k)
        .addScaledVector(dir, (k - 0.5) * width * 0.76)
        .normalize();
      const depth = width * (0.76 + 0.59 * rand()),
        t = start + (end - start) * k;
      const skew = (rand() - 0.5) * 0.73;
      const at = (x, h, bevel) => ({
        p: p
          .clone()
          .addScaledVector(side, width * (x + skew))
          .normalize()
          .multiplyScalar(1 + depth * h),
        t,
        bevel,
      });
      return [
        at(-1.62 - 2.81 * rand(), 0.02, 0),
        at(-0.56 - 0.5 * rand(), 0.14 + 0.16 * rand(), 1),
        at(-0.13 - 0.11 * rand(), -0.51, 0),
        at(0.03 + 0.12 * rand(), -0.65, 0),
        at(0.31 + 0.44 * rand(), 0.22 + 0.16 * rand(), 1),
        at(1.31 + rand() * 2.65, 0.02, 0),
      ];
    };
    let prev = row(0);
    const count = Math.max(1, Math.ceil(a.distanceTo(b) / 0.048));
    for (let k = 1; k <= count; k++) {
      const next = row(k / count);
      for (let j = 0; j < 5; j++) {
        const tint = rand();
        tri(prev[j], next[j], next[j + 1], j, tint);
        tri(prev[j], next[j + 1], prev[j + 1], j, 0.42 * tint + 0.58 * rand());
      }
      prev = next;
    }
  }
  // An impact crushes the surface, leaving a recessed irregular cavity
  // surrounded by chipped wedges of frost that stay after the flash.
  for (const { origin, time, mark } of craters) {
    const rand = sampler(332987 * mark),
      x = across(origin),
      y = crossed(origin, x);
    const foot = { p: origin.clone().multiplyScalar(0.948), t: time, bevel: 0 };
    const rim = [],
      fringe = [];
    for (let i = 0; i < 19; i++) {
      const a = ((i + 0.7 * rand()) * tau) / 19;
      const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
      const d = 0.032 + 0.048 * rand();
      rim.push({
        p: origin
          .clone()
          .addScaledVector(n, d)
          .normalize()
          .multiplyScalar(1 + 0.039 * rand()),
        t: time + 0.012,
        bevel: 1,
      });
      fringe.push({
        p: origin
          .clone()
          .addScaledVector(n, d + 0.025 + 0.084 * rand())
          .normalize(),
        t: time + 0.025,
        bevel: 0,
      });
    }
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      tri(foot, rim[i], rim[j], 5, rand());
      tri(rim[i], fringe[i], rim[j], 6, rand());
      tri(rim[j], fringe[j], fringe[i], 6, rand());
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('relief', new Float32BufferAttribute(shades, 4));
  g.computeVertexNormals();
  return g;
}

// Small angular splinters ejected from an impact before the shell gives way.
// The three batches reuse geometry. Their clock and launch normal are taken
// directly from the corresponding projectile's contact.
export function splinters() {
  const rand = sampler(813468),
    points = [],
    params = [];
  for (let hit = 0; hit < 3; hit++)
    for (let j = 0; j < 14; j++) {
      const seed = rand(),
        angle = j * 2.4 + 0.72 * rand();
      const size = 0.011 + 0.034 * Math.pow(rand(), 1.47);
      const head = [0.51 * rand(), 0.36 * rand(), 0.52 + 0.91 * rand()];
      const base = [-0.42 * rand(), -0.31 * rand(), -0.59 - 0.64 * rand()];
      const ring = Array.from({ length: 4 }, (_, k) => {
        const t = ((k + rand() * 0.3) * tau) / 4;
        return [
          Math.cos(t) * (0.32 + 0.53 * rand()),
          Math.sin(t) * (0.26 + 0.43 * rand()),
          rand() * 0.44 - 0.21,
        ];
      });
      for (let k = 0; k < 4; k++) {
        const a = ring[k],
          b = ring[(k + 1) % 4];
        for (const p of [a, b, head, b, a, base]) {
          points.push(...p);
          params.push(hit, angle, seed, size);
        }
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('chip', new Float32BufferAttribute(params, 4));
  g.computeVertexNormals();
  return g;
}
