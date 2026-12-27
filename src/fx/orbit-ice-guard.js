// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
import * as T from 'three';
import { icePlates, plateGeometry, damageNetwork, fractureGeometry, splinters } from './orbit-ice-plates.js';
import { icePlate, iceMist, iceRelief, iceChips } from './orbit-ice-optics.js';

let iceVolume;
export function frostNoise() {
  if (iceVolume) return iceVolume;
  let state = 1543789;
  const data = new Uint8Array(48 ** 3);
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = state >>> 24;
  }
  iceVolume = new T.Data3DTexture(data, 48, 48, 48);
  iceVolume.format = T.RedFormat;
  iceVolume.minFilter = iceVolume.magFilter = T.LinearFilter;
  iceVolume.wrapS = iceVolume.wrapT = iceVolume.wrapR = T.RepeatWrapping;
  iceVolume.needsUpdate = true;
  return iceVolume;
}

const localContact = (h) => h.p.clone().sub(h.body.p).divide(h.body.r).normalize();
const copy = (out, v, w) => out.set(v.x, v.y, v.z, w);

// The damage ledger belongs to the shield, not the current move. The
// transient hits are retained by the parent only for sound/flash lifetimes.
export function crystalGuard(parent, slot, shared) {
  const net = icePlates(slot);
  const root = new T.Group();
  root.name = 'Frost mirror';
  parent.add(root);
  const uniforms = {
    sceneMap: shared.sceneMap,
    screenSize: shared.screenSize,
    seed: shared.seed,
    iceVolume: { value: frostNoise() },
    now: { value: 0 },
    clock: { value: 0 },
    coverage: { value: 0 },
    casting: { value: 1 },
    stress: { value: 0 },
    contacts: { value: Array.from({ length: 3 }, () => new T.Vector4(0, 0, 0, -1)) },
    failure: { value: new T.Vector4(0, 0, 0, -1) },
  };
  function mesh(g, shader, order, name) {
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...shader,
        uniforms,
        depthWrite: false,
        transparent: true,
        side: shader === iceRelief ? T.DoubleSide : T.FrontSide,
        forceSinglePass: true,
      })
    );
    m.renderOrder = order;
    m.frustumCulled = false;
    m.name = name;
    root.add(m);
    return m;
  }
  const shell = mesh(plateGeometry(net), icePlate, 4, 'Glacial plates');
  const faults = mesh(new T.BufferGeometry(), iceRelief, 5, 'Persistent fractures');
  mesh(new T.SphereGeometry(1.54, 40, 28), iceMist, 6, 'Cold air');
  const spray = mesh(splinters(), iceChips, 7, 'Flying ice chips');
  let damage, lastCast;
  function reset() {
    root.visible = false;
    damage = damageNetwork(net, slot);
    faults.visible = spray.visible = false;
    lastCast = null;
    uniforms.clock.value = 0;
    uniforms.failure.value.w = -1;
    shell.userData.contacts = 0;
  }
  reset();
  function draw(t, dt, entry, level, library, cast) {
    if (cast && cast !== lastCast) {
      reset();
      lastCast = cast;
      // A previous cast can still have a short-lived spark in the parent.
      for (const h of library) if (h.chip) h.superseded = true;
    }
    root.visible = true;
    uniforms.now.value = t;
    uniforms.casting.value = entry;
    uniforms.clock.value += dt;
    const hits = library.filter((h) => h.chip && !h.superseded);
    const broken = hits.find((h) => h.breaks);
    spray.visible = hits.some((h) => h.age < 0.55);
    let changed = false;
    for (const h of hits) {
      if (!h.cleaved && !broken?.cleaved) {
        damage.impact(localContact(h), uniforms.clock.value - h.age, h.breaks);
        h.cleaved = true;
        changed = true;
      }
    }
    if (changed) {
      faults.geometry.dispose();
      faults.geometry = fractureGeometry(damage);
      faults.visible = true;
      shell.userData.contacts = damage.hits;
      uniforms.stress.value = Math.min(1, damage.hits * 0.19);
    }
    if (!damage.hits) uniforms.stress.value = 0;
    for (let k = 0; k < 3; k++) {
      const h = hits.at(-1 - k),
        contact = uniforms.contacts.value[k];
      if (h) copy(contact, localContact(h), h.age);
      else contact.w = -1;
    }
    if (broken) copy(uniforms.failure.value, localContact(broken), broken.age);
    else uniforms.failure.value.w = -1;
    uniforms.coverage.value = broken ? 1 : level;
  }
  return { root, draw, reset };
}
