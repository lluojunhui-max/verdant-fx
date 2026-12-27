// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
import * as T from 'three';
import { particleShield } from './orbit-particle-shield.js';
import { lightShield, impactRays } from './orbit-light-shield.js';
import { crystalGuard } from './orbit-ice-guard.js';
import { liquidShield } from './orbit-liquid-shield.js';
import { ruptureEffect } from './orbit-rupture.js';

export const sat = (x) => Math.min(1, Math.max(0, x));
export const ramp = (a, b, x) => {
  const u = sat((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const beat = (a, b, c, d, x) => ramp(a, b, x) * (1 - ramp(c, d, x));

export function seeds() {
  const g = new T.BufferGeometry(),
    pos = [],
    norm = [],
    habit = [];
  let state = 382;
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const point = new T.Vector3();
  for (let j = 0; j < 10600; j++) {
    const y = rnd() * 2 - 1,
      z = Math.sqrt(1 - y * y),
      angle = rnd() * 2 * Math.PI;
    point.set(z * Math.cos(angle), y, z * Math.sin(angle));
    pos.push(point.x, point.y, point.z);
    norm.push(point.x, point.y, point.z);
    habit.push(rnd(), rnd(), rnd());
  }
  for (const [name, vals] of [
    ['position', pos],
    ['normal', norm],
    ['habit', habit],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(vals, 3));
  return g;
}

const materials = {
  水: [0x00b2c2, 0xaffffa],
  光: [0xffa134, 0xfff7ba],
  冰: [0x338aff, 0xd6fbff],
  圣: [0x9c8cfa, 0xfdefcd],
};
export function panel(root, geometry, points, pass) {
  const id = 0,
    team = false,
    defaultStyle = 'water',
    seats = 3;
  const u = {
    sceneMap: pass.sceneMap,
    screenSize: pass.screenSize,
    seed: { value: id * 5.115 },
    px: { value: 1 },
    team: { value: +team },
    tide: { value: 0 },
    inflow: { value: Array.from({ length: seats }, () => new T.Vector4()) },
    tint: { value: new T.Color() },
    pearl: { value: new T.Color() },
    now: { value: 0 },
    water: { value: 1 },
    fade: { value: 0 },
    show: { value: 0 },
    birth: { value: 1 },
    failure: { value: new T.Vector4(0, 0, 0, -1) },
    outward: { value: new T.Vector3() },
    count: { value: 0 },
    propagate: { value: new Float32Array(18) },
    strikes: { value: Array.from({ length: 18 }, () => new T.Vector4()) },
    impulse: { value: Array.from({ length: 18 }, () => new T.Vector4()) },
  };
  const group = new T.Group();
  root.add(group);
  const params = {
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  };
  const liquid = new T.ShaderMaterial({ ...params, ...liquidShield });
  const grains = new T.ShaderMaterial({
    ...params,
    vertexShader: particleShield.vertexShader,
    fragmentShader: particleShield.fragmentShader,
  });
  const foil =
    !team &&
    new T.ShaderMaterial({
      ...params,
      vertexShader: lightShield.vertexShader,
      fragmentShader: lightShield.fragmentShader,
    });
  const sparks =
    !team &&
    new T.ShaderMaterial({
      ...params,
      blending: T.AdditiveBlending,
      vertexShader: lightShield.dustVert,
      fragmentShader: lightShield.dustFrag,
    });
  const mesh = new T.Mesh(geometry, liquid);
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  const dots = new T.Points(
    points,
    new T.ShaderMaterial({
      ...params,
      blending: T.AdditiveBlending,
      vertexShader: particleShield.dustVert,
      fragmentShader: particleShield.dustFrag,
    })
  );
  const dust = dots.material;
  dots.renderOrder = 5;
  dots.frustumCulled = false;
  group.add(mesh, dots);
  const fracture = ruptureEffect(group, geometry, points, u);
  let rays;
  if (!team) {
    const coords = [];
    for (let hit = 0; hit < 18; hit++) for (let j = 0; j < 23; j++) coords.push(hit, j, 0);
    const slots = new T.BufferGeometry();
    slots.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    rays = new T.Points(
      slots,
      new T.ShaderMaterial({
        ...params,
        ...impactRays,
        blending: T.AdditiveBlending,
      })
    );
    rays.frustumCulled = rays.visible = false;
    rays.renderOrder = 8;
    group.add(rays);
  }
  const memory = [];
  let style = defaultStyle,
    crystal;
  return {
    group,
    memory,
    release() {
      for (const m of [liquid, grains, foil, sparks, dust]) m.dispose();
    },
    setStyle(fx = defaultStyle) {
      style = fx;
    },
    clearIce() {
      crystal?.reset();
    },
    paint(t, life, kind, show, body, birth, dt, cast) {
      const broken = memory.find((h) => h.breaks);
      const light = !team && kind === '光' && style !== 'particles';
      const ice = !team && kind === '冰' && style !== 'particles';
      fracture(ice ? null : broken, light);
      group.visible = !!broken || life > 0.001;
      if (rays) rays.visible = light && memory.some((a) => a.age < 0.39 && (a.ripple || a.breaks));
      if (crystal?.root.visible && (!group.visible || !ice)) crystal.reset();
      if (!group.visible) return;
      mesh.visible = !ice;
      dots.visible = light;
      mesh.material = light ? foil : dots.visible ? grains : liquid;
      dots.material = light ? sparks : dust;
      u.birth.value = birth;
      if (light && broken) {
        u.failure.value.set(broken.p.x, broken.p.y, broken.p.z, broken.age);
        u.outward.value.copy(broken.n);
      } else {
        u.failure.value.w = -1;
      }
      if (body) {
        group.position.copy(body.p);
        group.scale.copy(body.r);
      }
      if (ice) {
        crystal ??= crystalGuard(group, id, u);
        crystal.draw(t, dt, birth, life, memory, cast);
        return true; // All spray and fractures are handled by the ice volume.
      }
      const [base, edge] = materials[kind] || materials['光'];
      u.water.value = +(kind === '水');
      u.now.value = t;
      u.px.value = Math.min(1.55, Math.max(0.7, pass.screenSize.value.y / 774));
      u.tint.value.set(base);
      u.pearl.value.set(edge);
      u.fade.value = broken
        ? light
          ? 1 - ramp(0.96, 1.15, broken.age)
          : 1 - ramp(0.063, 0.236, broken.age)
        : life;
      u.show.value = show;
      const n = Math.min(18, memory.length);
      for (let j = 0; j < n; j++) {
        const hit = memory[memory.length - 1 - j],
          p = hit.p,
          N = hit.n;
        u.propagate.value[j] = +hit.ripple;
        u.strikes.value[j].set(p.x, p.y, p.z, hit.age);
        u.impulse.value[j].set(N.x, N.y, N.z, hit.gain * (hit.breaks ? -1 : 1));
      }
      u.count.value = n;
      return light;
    },
  };
}

// Ballistic droplets leave along the incident side with a short white
// specular head, faster spindrift first and then heavier falling beads.
export function reboundingDrops(root, pass) {
  const g = new T.BufferGeometry(),
    cap = 1650;
  const xyz = new T.BufferAttribute(new Float32Array(cap * 3), 3);
  const traits = new T.BufferAttribute(new Float32Array(cap * 4), 4);
  g.setAttribute('position', xyz);
  g.setAttribute('jet', traits);
  const m = new T.ShaderMaterial({
    vertexShader: `attribute vec4 jet;varying vec4 v;uniform vec2 screenSize;
     void main(){v=jet;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;
     gl_PointSize=clamp(jet.y*screenSize.y/max(4.,-q.z),1.,18.);}`,
    fragmentShader: `varying vec4 v;void main(){
     vec2 p=gl_PointCoord*2.-1.;float cs=cos(v.z),sn=sin(v.z);
     vec2 q=vec2(p.x*cs+p.y*sn,-p.x*sn+p.y*cs);
     q.y*=1.+1.6*v.y/.22;float r=dot(q,q);
     if(r>1.) discard;
     float gloss=exp(-dot(q+vec2(.13,.26),q+vec2(.13,.26))*11.);
     vec3 col=mix(vec3(1.28,.67,.13),vec3(.088,.779,1.1),v.w);
     gl_FragColor=vec4(col*(.31+.74*gloss+.74*smoothstep(.64,1.,r))+vec3(.83*gloss),v.x*(1.-smoothstep(.59,1.,r)));}`,
    uniforms: { screenSize: pass.screenSize },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const drops = new T.Points(g, m);
  drops.frustumCulled = false;
  drops.renderOrder = 7;
  root.add(drops);
  const hash = (j) => {
    const n = Math.sin(j * 19.1311) * 19347.338;
    return n - Math.floor(n);
  };
  const up = new T.Vector3(0, 1, 0),
    x = new T.Vector3(),
    y = new T.Vector3(),
    p = new T.Vector3();
  let n = 0;
  return {
    emit(hit) {
      if (hit.age > 0.693) return;
      x.crossVectors(hit.n, up).normalize();
      y.crossVectors(x, hit.n).normalize();
      const count = hit.breaks ? 38 : hit.group ? 31 : 23;
      for (let j = 0; j < count && n < cap; j++) {
        const k = j + hit.i * 181 + hit.w * 71;
        const b = hash(k + 4.31),
          c = hash(k * 2.2 + 1.11),
          a = hash(k + 33.73);
        const dt = hit.age - 0.064 * b,
          power = beat(0, 0.035, 0.115, 0.31 + 0.36 * c, dt);
        if (power < 0.01) continue;
        const theta = 2.39996 * j + 0.65 * a,
          speed = (1.25 + 2.91 * c) * (hit.breaks ? 1.41 : 1);
        const v = (1 - Math.exp(-2.65 * dt)) / 2.65;
        const vx = speed * Math.cos(theta),
          vy = speed * Math.sin(theta) + 1.35;
        p.copy(hit.p)
          .addScaledVector(x, v * vx)
          .addScaledVector(y, v * vy)
          .addScaledVector(hit.n, v * (0.81 + 3.36 * b));
        p.y -= 5.6 * dt * dt;
        if (p.y < 0.022) continue;
        xyz.setXYZ(n, p.x, p.y, p.z);
        traits.setXYZW(
          n,
          power * (0.32 + 0.69 * a) * hit.scale,
          0.038 + 0.135 * Math.pow(b, 4),
          -Math.atan2(vy - 9 * dt, vx * x.x + hit.n.x * 2),
          hit.water ? 1 : 0
        );
        n++;
      }
    },
    end() {
      g.setDrawRange(0, n);
      drops.visible = n > 0;
      if (n) {
        xyz.needsUpdate = traits.needsUpdate = true;
      }
      n = 0;
    },
  };
}
