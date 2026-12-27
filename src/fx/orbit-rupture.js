// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
import * as T from 'three';

// Map the tangent chart to a personal ellipsoid.
function surface(hit) {
  const { p, r } = hit.body;
  const n = hit.p.clone().sub(p).divide(r).normalize();
  const e = new T.Vector3()
    .crossVectors(n, Math.abs(n.y) > 0.92 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0))
    .normalize();
  const f = new T.Vector3().crossVectors(n, e);
  return (x, y) => {
    const theta = Math.hypot(x, y);
    if (theta > 2.87) return null;
    if (theta < 1e-8) return hit.p.clone();
    const s = Math.sin(theta) / theta;
    return n
      .clone()
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(e, x * s)
      .addScaledVector(f, y * s)
      .multiply(r)
      .add(p);
  };
}

// Fractures start at the real contact. Child tips inherit the exact time at
// which the parent reaches their fork. No disconnected flashes on the far side.
export function fracturePaths(hit) {
  const chart = surface(hit),
    edges = [];
  let seed = 2297 + hit.i * 31 + hit.w * 3571 + Math.round(hit.p.y * 61);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const twoPi = 2 * Math.PI;
  function branch(x, y, angle, len, born, weight, rank) {
    const steps = Math.max(3, Math.ceil(len / (rank === 0 ? 0.132 : 0.102)));
    let start = chart(x, y),
      heading = angle,
      when = born;
    if (!start) return;
    const speed = (rank === 0 ? 12.8 : 10.9) * (0.88 + 0.28 * rand());
    const direction = rand() < 0.5 ? -1 : 1;
    for (let j = 0; j < steps; j++) {
      const u = j / steps;
      const segment = (len / steps) * (0.66 + 0.62 * rand());
      heading += 0.49 * (angle - heading) + 0.81 * (rand() - 0.5);
      const a = heading + (rand() - 0.5) * (0.84 + 0.18 * rank);
      x += segment * Math.cos(a);
      y += segment * Math.sin(a);
      const end = chart(x, y);
      if (!end) break;
      const until = when + segment / speed;
      edges.push({ start, end, when, until, width: weight * (1 - u * 0.58) * (0.74 + 0.58 * rand()) });
      when = until;
      start = end;
      if (rank === 0 && (j === 1 || j === 4 || j === 8 || j === 12 || j === 15) && rand() > 0.15) {
        const side = j % 3 ? direction : -direction;
        branch(x, y, a + side * (0.65 + 1.02 * rand()), 0.34 + rand() * 0.78, when, weight * 0.59, 1);
      } else if (rank === 1 && j === 2 && rand() < 0.63) {
        branch(x, y, a + direction * (0.73 + rand() * 0.81), 0.18 + 0.25 * rand(), when, weight * 0.54, 2);
      }
    }
  }
  const start = rand() * twoPi;
  for (let k = 0; k < 9; k++) {
    const angle = start + (twoPi * (k + 0.44 * (rand() - 0.5))) / 9;
    branch(0, 0, angle, 1.53 + 1.39 * rand(), 0.008, 1.4 + rand() * 0.61, 0);
    if (rand() > 0.4) branch(0, 0, angle + 0.36, 0.19 + 0.26 * rand(), 0.01, 0.55, 2);
  }
  return edges;
}

const fissureVertex = `
 attribute vec3 opposite;
 attribute vec4 fracture;
 uniform vec2 screenSize;
 uniform float age;
 varying vec4 line;
 void main(){
   vec4 a=projectionMatrix*viewMatrix*vec4(position,1.);
   vec4 b=projectionMatrix*viewMatrix*vec4(opposite,1.);
   vec2 h=(b.xy/b.w-a.xy/a.w)*screenSize;
   vec2 axis=h*inversesqrt(.000001+dot(h,h));
   vec2 across=vec2(-axis.y,axis.x);
   float width=fracture.w*clamp(screenSize.y/780.,.83,1.55);
   float elapsed=age-mix(fracture.x,fracture.y,uv.x);
   float span=max(1.08,width*1.56);
   vec4 q=mix(a,b,uv.x);
   q.xy+=q.w*2./screenSize*(across*uv.y*span+axis*(uv.x-.5)*span*.43);
   gl_Position=q;
   line=vec4(uv.y,elapsed,width,fracture.z);
 }`;
const fissureFrag = `
 varying vec4 line;
 uniform float age;
 uniform vec3 tint,pearl;
 void main(){
   float x=line.x,dt=line.y,w=line.z;
   if(dt<0.)discard;
   float life=(1.-smoothstep(.192+.69*line.w,.283+.82*line.w,age))*min(1.,.36+w*.63);
   float core=exp(-x*x*9.25), spark=exp(-dt*32.);
   float lip=1.-smoothstep(.47,1.,abs(x));
   vec3 shade=mix(vec3(.012,.038,.087),tint*.64,smoothstep(.06,.53,x));
   vec3 color=shade+mix(tint,pearl,.76)*core*(1.22+1.08*spark)+pearl*spark*.54;
   gl_FragColor=vec4(color,lip*life*.96);
 }`;
function crackMeshData(hit) {
  const a = [],
    b = [],
    timing = [],
    uv = [];
  for (const { start, end, when, until, width } of fracturePaths(hit)) {
    for (const k of [0, 1, 2, 2, 1, 3]) {
      a.push(start.x, start.y, start.z);
      b.push(end.x, end.y, end.z);
      timing.push(when, until, when, width);
      uv.push(k >> 1, k % 2 ? 1 : -1);
    }
  }
  const g = new T.BufferGeometry();
  for (const [n, v, d] of [
    ['position', a, 3],
    ['opposite', b, 3],
    ['fracture', timing, 4],
    ['uv', uv, 2],
  ]) {
    g.setAttribute(n, new T.Float32BufferAttribute(v, d));
  }
  return g;
}

// Frosted edge and droplets share one travelling release time. Each bead
// starts on the membrane where and when that piece of film loses cohesion.
const timing = `
 uniform vec3 origin, blow;
 uniform float team, age, water, seed;
 float grain(vec3 q){
   return .50*sin(dot(q,vec3(5.,2.7,7.)))+.28*cos(dot(q,vec3(17.,-9.,4.5))+seed)+
          .22*sin(dot(q,vec3(8.9,16.,-12.)));
 }
 vec3 fractureTime(vec3 p) {
   float d=distance(p,origin);
   float reach=clamp(d*mix(.322,.112,team),0.,1.);
   float rip=grain(p);
   float start=.012+.175*reach+.019*reach*rip;
   float release=.202+.218*reach+.042*rip;
   return vec3(age-start,age-release,reach);
 }
 float bounds(vec3 p){
   return smoothstep(.01,.19,p.y)*(1.-team*smoothstep(3.33,4.24,p.y));
 }`;
const filmVert = `
 varying vec3 pos,nav;
 void main(){
   pos=(modelMatrix*vec4(position,1.)).xyz;
   nav=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 }`;
const filmFrag =
  timing +
  `
 varying vec3 pos,nav;
 uniform vec3 tint,pearl;
 uniform sampler2D sceneMap;
 uniform vec2 screenSize;
 void main(){
   vec3 tt=fractureTime(pos);
   if(tt.x<0.||tt.y>.063)discard;
   vec3 eye=normalize(cameraPosition-pos);
   float angle=dot(normalize(nav),eye);
   float fres=pow(1.-abs(angle),2.);
   float flick=grain(pos*1.86);
   float edge=smoothstep(-.049,.002,tt.y)*(1.-smoothstep(.0,.057,tt.y));
   float tip=exp(-29.*tt.x);
   float strength=bounds(pos)*smoothstep(0.,.034,tt.x)*(1.-smoothstep(.002,.065,tt.y));
   float transmission=mix(.65+.35*smoothstep(-.42,.18,angle),1.,team);
   float veil=(.056+.22*fres+.052*tip+.12*smoothstep(.14,.97,flick))*(1.-smoothstep(-.026,.036,tt.y));
   vec2 uv=gl_FragCoord.xy/screenSize;
   vec3 c=texture2D(sceneMap,clamp(uv+vec2(flick,grain(pos+1.41))*.012,.002,.998)).rgb;
   c=c*.76+mix(tint,pearl,.42)*(.26+.37*fres+.26*tip+.16*flick);
   c+=mix(tint,pearl,.72)*(.66+.46*flick)*edge;
   gl_FragColor=vec4(c,strength*transmission*(veil+.29*edge));
 }`;
const beadVert =
  timing +
  `
 attribute vec3 habit;
 uniform float px;
 varying vec3 ink;
 void main(){
   vec3 base=(modelMatrix*vec4(position,1.)).xyz;
   vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   vec3 tt=fractureTime(base);
   float t=tt.y+.029-.068*habit.z;
   float life=.315+.356*habit.x;
   float fade=bounds(base)*smoothstep(-.024,.036,t)*(1.-smoothstep(.061,life,t));
   if(fade<=.001){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;ink=vec3(0.);return;
   }
   t=max(0.,t);
   float a=habit.y*6.2831853;
   vec3 ref=abs(n.y)>.90?vec3(1.,0.,0.):vec3(0.,1.,0.);
   vec3 u=normalize(cross(n,ref)),v=cross(n,u);
   float glint=pow(habit.z,9.);
   vec3 velocity=n*(.82+habit.x*2.61)+blow*(.25+.64*habit.z);
   velocity+=(u*cos(a)+v*sin(a))*(.38+1.84*habit.z);
   velocity.y+=.72+1.08*habit.y;
   float travel=(1.-exp(-2.42*t))/2.42;
   vec3 p=base+velocity*travel+.18*t*u*sin(a+t*11.);
   p.y-=mix(3.62,5.58,water)*t*t;
   vec4 mv=viewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   float size=.97+1.58*habit.y+glint*4.64;
   gl_PointSize=clamp(px*size*17./max(4.5,-mv.z)*(1.-.43*t),1.,11.);
   float weight=mix(.68,.89,team)*fade*(.36+.57*habit.y+.61*glint);
   ink=vec3(habit.z,glint,weight*smoothstep(.004,.143,p.y));
 }`;
const beadFrag = `
 varying vec3 ink;
 uniform vec3 tint,pearl;
 void main(){
   vec2 a=gl_PointCoord*2.-1.;
   float r=dot(a,a);
   if(r>1.)discard;
   float shine=exp(-dot(a+vec2(.16,.16),a+vec2(.16,.16))*12.);
   float core=exp(-r*5.6)+.27*exp(-r*1.66);
   vec3 color=mix(tint,pearl,.14+.69*ink.x)+shine*ink.y*.49;
   gl_FragColor=vec4(color,ink.z*(core+shine*.29));
 }`;

export function ruptureEffect(group, geometry, points, shared) {
  const u = {
    ...shared,
    origin: { value: new T.Vector3() },
    blow: { value: new T.Vector3() },
    age: { value: 0 },
  };
  const common = {
    transparent: true,
    uniforms: u,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  };
  const film = new T.Mesh(
    geometry,
    new T.ShaderMaterial({ ...common, vertexShader: filmVert, fragmentShader: filmFrag })
  );
  const cracks = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({ ...common, vertexShader: fissureVertex, fragmentShader: fissureFrag })
  );
  const beads = new T.Points(
    points,
    new T.ShaderMaterial({
      ...common,
      vertexShader: beadVert,
      fragmentShader: beadFrag,
      blending: T.AdditiveBlending,
    })
  );
  const pieces = [film, cracks, beads];
  pieces.forEach((o, i) => {
    group.add(o);
    o.renderOrder = i + 5;
    o.visible = false;
    o.frustumCulled = false;
  });
  let prior;
  return function showRupture(hit, light = false) {
    if (!hit) {
      if (prior) {
        cracks.geometry.dispose();
        cracks.geometry = new T.BufferGeometry();
        prior = null;
      }
      for (const piece of pieces) piece.visible = false;
      return;
    }
    if (prior !== hit) {
      prior = hit;
      cracks.geometry.dispose();
      cracks.geometry = crackMeshData(hit);
      u.origin.value.copy(hit.p);
      u.blow.value.copy(hit.n);
    }
    u.age.value = hit.age;
    // Light uses the same connected fracture tree. Its seed particles
    // peel off in place, without a second sheet of glass or falling beads.
    cracks.visible = hit.age < 0.53;
    film.visible = !light && cracks.visible;
    beads.visible = !light && hit.age > 0.129 && hit.age < 1.16;
  };
}
