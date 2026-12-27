import * as T from 'three';
import { panel, seeds, reboundingDrops, ramp, beat } from './fx/panel.js';
import { sample } from './timeline.js';

const kinds = { water: '水', light: '光', ice: '冰' };

/** The normal in a trace is a unit point on an undeformed sphere.
 *  Convert that point and its normal separately for nonuniform radii. */
export function contactFrame(body, xyz) {
  const local = new T.Vector3(...xyz).normalize();
  return { p: local.clone().multiply(body.r).add(body.p), n: local.clone().divide(body.r).normalize() };
}

export function shieldLayer(scene, body, pass) {
  const root = new T.Group();
  scene.add(root);
  const globe = new T.SphereGeometry(1, 112, 68);
  const cloud = seeds();
  const pane = panel(root, globe, cloud, pass);
  const spray = reboundingDrops(root, pass);
  let sequence,
    material,
    previous = 0,
    read = 0;
  function restart(seq, kind) {
    pane.clearIce();
    pane.memory.length = 0;
    sequence = seq;
    material = kind;
    previous = read = 0;
  }
  function paint(seq, kind, t) {
    if (!Object.hasOwn(kinds, kind)) throw new RangeError('Unknown shield');
    if (material !== kind || sequence !== seq || previous > t) restart(seq, kind);
    const frame = sample(seq, t);
    // Each object lives across frames. The ice ledger marks consumed contacts.
    while (read < frame.count) {
      const h = seq.impacts[read++];
      if (!h.absorbed) continue;
      pane.memory.push({
        ...contactFrame(body, h.normal),
        body,
        group: false,
        water: kind === 'water',
        chip: kind === 'ice',
        ripple: true,
        scale: seq.pattern === 'storm' ? 0.59 : 1,
        i: 0,
        w: h.i,
        at: h.at,
        breaks: h.breaks,
        gain: seq.pattern === 'heavy' ? 1.45 : seq.pattern === 'storm' ? 0.72 : 1.12,
      });
    }
    const gone = frame.fracture && t - frame.fracture.at > 1.21;
    if (gone) pane.memory.length = 0;
    for (const h of pane.memory) h.age = t - h.at;
    const life = frame.remaining > 0 ? ramp(-0.14, 0.42, t) : 0;
    const dedicated = pane.paint(
      t,
      life,
      kinds[kind],
      beat(0, 0.19, 0.31, 0.9, t),
      body,
      t,
      t - previous,
      null
    );
    if (!dedicated) for (const h of pane.memory) spray.emit(h);
    spray.end();
    previous = t;
    return frame;
  }
  function dispose() {
    scene.remove(root);
    const resources = new Set([globe, cloud]);
    root.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    for (const resource of resources) resource.dispose();
    pane.release();
  }
  return { root, paint, dispose };
}
