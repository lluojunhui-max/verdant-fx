import * as T from 'three';
import { contactFrame } from './shield.js';
import { ramp } from './fx/panel.js';

// Use local +Y for the forward direction. The final point of this double
// pyramid, not its center, reaches the shell at the recorded contact time.
function quartz() {
  const p = [];
  const edge = (j) => [Math.sin((j * Math.PI) / 3) * 0.1, -0.52, Math.cos((j * Math.PI) / 3) * 0.1];
  for (let j = 0; j < 6; j++) {
    p.push(...edge(j), ...edge(j + 1), 0, 0, 0, ...edge(j + 1), ...edge(j), 0, -0.78, 0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const up = new T.Vector3(0, 1, 0);
export function flight(scene, body) {
  const root = new T.Group(),
    g = quartz();
  root.renderOrder = 8;
  scene.add(root);
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying float f;varying float y;void main(){vec3 n=normalMatrix*normal;
      f=abs(dot(n,normalize(vec3(-.4,.6,.9))));y=-position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float f;varying float y;void main(){
      vec3 c=mix(vec3(.23,.62,1.),vec3(.93,1.,1.),f);
      gl_FragColor=vec4(c+vec3(.23,.32,.61)*pow(1.-y,4.),1.);}`,
  });
  const plume = new T.ConeGeometry(0.092, 1.85, 12, 1, true);
  plume.rotateZ(Math.PI);
  plume.translate(0, -1.28, 0);
  const trail = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying float opacity;void main(){opacity=uv.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float opacity;void main(){gl_FragColor=vec4(.19,.65,1.,opacity*opacity*.77);}`,
  });
  const missiles = Array.from({ length: 4 }, () => {
    const unit = new T.Group();
    const shard = new T.Mesh(g, material),
      tail = new T.Mesh(plume, trail);
    unit.add(shard, tail);
    root.add(unit);
    return { unit, tail };
  });
  let prepared, tracks;
  function prepare(seq) {
    prepared = seq;
    tracks = seq.impacts.map((h) => {
      const { p, n } = contactFrame(body, h.normal);
      const spin = ((h.i % 4) * Math.PI) / 2 + 0.41;
      const path = n.clone().multiplyScalar(2.36);
      path.x += (n.x < 0 ? -1 : 1) * (1.3 + Math.cos(spin) * 0.86);
      path.y += (n.y < -0.17 ? -1 : 1) * (0.95 + 0.76 * Math.sin(spin));
      path.z -= 1.17;
      // Ensure grazing shots start outside the tangent plane.
      path.addScaledVector(n, Math.max(0, 0.42 - n.dot(path)));
      return { h, p, path, q: new T.Quaternion().setFromUnitVectors(up, path.clone().normalize().negate()) };
    });
  }
  return function draw(seq, t) {
    if (prepared !== seq) prepare(seq);
    missiles.forEach((o) => (o.unit.visible = false));
    let i = 0;
    for (const { h, p, path, q } of tracks) {
      if (t < h.launch - 0.39 || t >= h.at) continue;
      const { unit, tail } = missiles[i++];
      unit.visible = true;
      const u = ramp(h.launch - 0.39, h.launch - 0.03, t);
      const a = Math.max(0, (t - h.launch) / (h.at - h.launch));
      unit.position.copy(p).addScaledVector(path, 1 - a * (0.78 + 0.22 * a));
      unit.quaternion.copy(q);
      unit.rotateY(t * 6 + h.i);
      unit.scale.setScalar(u * (seq.pattern === 'heavy' ? 1.54 : seq.pattern === 'storm' ? 0.64 : 1.05));
      tail.visible = t >= h.launch;
    }
  };
}
