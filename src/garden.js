import * as T from 'three';

// Full-screen sky and lake. The glints meet a projected waterline, so the
// camera can reframe the flower on a phone without stretching the reflection.
const sky = `
varying vec2 coord;
uniform vec2 viewport,foot;
uniform float time,shock;
uniform vec3 hue;
float rnd(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 u=fract(p),v=floor(p);u=u*u*(3.-2.*u);
  return mix(mix(rnd(v),rnd(v+vec2(1,0)),u.x),
    mix(rnd(v+vec2(0,1)),rnd(v+vec2(1)),u.x),u.y);
}
float fbm(vec2 p){
  float f=.0;
  mat2 m=mat2(1.59,1.22,-1.22,1.59);
  float a=.57;
  for(int i=0;i<4;i++){f+=noise(p)*a;p=m*p+8.2;a*=.47;}
  return f;
}
void main(){
  float size=min(viewport.x,viewport.y);
  vec2 uv=(coord-foot)*viewport/size;
  float t=time;
  float h=uv.y-.134;
  vec3 c;
  if(h>0.){
    float ridge=fbm(vec2(uv.x*6.2,2.3));
    float vapor=fbm(vec2(uv.x*2.8+t*.016,h*5.5));
    float haze=exp(-h*4.);
    c=mix(vec3(.016,.029,.078),vec3(.11,.22,.32),haze);
    c+=vec3(.078,.139,.20)*pow(vapor,2.)*exp(-pow(abs(h-.16)*3.3,2.));
    c+=hue*vec3(.072,.129,.2)*exp(-4.*length(vec2(uv.x+.21,h-.25)))*vapor;
    float upper=.125*ridge+.092*abs(uv.x)-.016;
    c=mix(c,vec3(.051,.093,.16)+haze*vec3(.043,.084,.101),1.-smoothstep(upper,upper+.003,h));
    float lower=.132*fbm(vec2(uv.x*5.9,8.1))+.045*abs(uv.x)-.04;
    c=mix(c,vec3(.024,.056,.106)+.047*vapor,1.-smoothstep(lower,lower+.002,h));
    vec2 tile=uv*108.; float key=rnd(floor(tile));
    vec2 point=fract(tile)-.5;
    float star=exp(-dot(point,point)*(48.+420.*key))*step(.962,key);
    c+=star*(.53+.34*sin(t*1.8+530.*key))*smoothstep(.10,.28,h)*vec3(.81,.89,.99);
    c+=.047*exp(-abs(h)*73.);
  }else{
    float z=max(.01,.022-h);
    vec2 xz=vec2(uv.x*.41,1.04)/z;
    float n=fbm(xz*vec2(1.2,4.)+vec2(.097,-.55)*t);
    float glint=fbm(xz*vec2(3.,9.)+vec2(-.08,-.91)*t);
    float r=length(vec2(uv.x,uv.y*4.4))+.033*n+.012*glint;
    float ridge=sin(r*51.-2.12*t+.6*n);
    c=mix(vec3(.022,.042,.087),vec3(.089,.162,.226),exp(14.*h));
    float light=exp(-4.7*abs(uv.x))*exp(-abs(uv.y)*5.);
    c+=(.18+.65*light)*vec3(.08,.158,.217)*n;
    c+=vec3(.72,.41,.4)*light*light*pow(n+.05,4.);
    c+=hue*light*(.051+.16*pow(.5+.5*ridge,7.)+.48*pow(glint,6.));
    c+=vec3(.73,.87,.86)*pow(.5+.5*ridge,51.)*pow(n,4.)*exp(-r*1.76);
    c+=hue*shock*.13*light;
  }
  c+=hue*exp(-6.*length(uv-vec2(0,.20)))*(.086+shock*.12);
  c*=1.-.7*smoothstep(.11,.67,length((coord-.5)*vec2(1.,1.27)));
  c+=(rnd(gl_FragCoord.xy)-.5)/290.;
  gl_FragColor=vec4(c,1.);
}`;

const petalVertex = `
varying vec2 p;
varying vec3 n,view;
varying float ring;
attribute float layer;
uniform float time,shock;
void main(){
  p=uv; ring=layer;
  vec3 a=position;
  a.y+=p.y*p.y*(.023*sin(1.4*time+layer*3.+position.x*2.)-.066*shock);
  n=normalize(normalMatrix*normal);
  vec4 mv=modelViewMatrix*vec4(a,1.);
  view=normalize(-mv.xyz);
  gl_Position=projectionMatrix*mv;
}`;
const petalColor = `
varying vec2 p;
varying vec3 n,view;
varying float ring;
uniform float shock;
void main(){
  float height=p.y,x=p.x*2.-1.;
  vec3 norm=normalize(n); if (!gl_FrontFacing) norm=-norm;
  float incidence=abs(dot(norm,normalize(view)));
  float light=.52+.48*dot(norm,normalize(vec3(-.4,.83,.49)));
  float vein=.5+.5*sin(81.*x+2.4*sin(x*9.)+height*2.96);
  float thread=pow(vein,8.)*(.22+.78*height)*(1.-smoothstep(.9,1.,height));
  float edge=pow(abs(x),16.)+pow(height,18.);
  float inner=pow(1.-height,2.5);
  vec3 high=mix(vec3(.88,.24,.47),vec3(1.,.89,.71),ring*.68+height*.31);
  vec3 col=mix(vec3(.25,.015,.17),high,smoothstep(.12,.96,height));
  col*=.41+.59*light;
  col+=vec3(.8,.4,.25)*(inner*(ring+.16)+.075*thread+.35*edge);
  col+=vec3(1.,.59,.38)*.24*pow(height,4.)+vec3(.34,.18,.18)*pow(abs(x),3.);
  col+=vec3(.96,.72,.55)*(.29*pow(1.-incidence,2.8)+.19*shock+.055*pow(1.-abs(x),16.));
  gl_FragColor=vec4(col,1.);
}`;

// A single indexed mesh. Each whorl has a different opening angle; the
// central spine, cupped margins and slight twist are modeled in 3D.
function corolla() {
  const positions = [],
    uvs = [],
    indices = [],
    layers = [];
  const rows = 36,
    cols = 18;
  const rings = [
    [9, 1.23, 0.14, 0.45],
    [8, 1.02, 0.48, 0.44],
    [7, 0.74, 0.74, 0.36],
    [6, 0.4, 0.92, 0.225],
  ];
  rings.forEach(([count, rise, tip, width], j) => {
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count + j * 2.39;
      const origin = positions.length / 3;
      for (let y = 0; y <= rows; y++) {
        const t = y / rows;
        const a = angle + 0.145 * t + 0.042 * Math.sin(i * 3 + j);
        for (let x = 0; x <= cols; x++) {
          const s = (x / cols) * 2 - 1;
          const w = width * Math.pow(Math.max(0.0001, Math.sin(Math.PI * t)), 0.51) * (0.9 + 0.19 * t);
          const radius =
            0.079 +
            rise * (0.17 * t + 0.83 * Math.pow(t, 1.68)) * (1 + 0.084 * Math.cos(4.3 * i + j)) -
            0.42 * w * s * s;
          const side = s * w + 0.145 * Math.sin(2.7 * t) * Math.sin(i * 2.6 + j);
          const height =
            -0.59 +
            1.08 * t -
            0.58 * Math.pow(t, 3) +
            tip * t * t +
            0.36 * w * s * s +
            0.093 * Math.sin(i * 7 + 2.9 * t) * t +
            0.052 * w * Math.cos(6 * s) +
            0.27 * s * w;
          positions.push(
            radius * Math.cos(a) - side * Math.sin(a),
            height,
            radius * Math.sin(a) + side * Math.cos(a)
          );
          uvs.push(x / cols, t);
          layers.push(j / 3);
          const v = origin + y * (cols + 1) + x;
          if (y < rows && x < cols) indices.push(v, v + 1, v + cols + 1, v + 1, v + cols + 2, v + cols + 1);
        }
      }
    }
  });
  const g = new T.BufferGeometry();
  for (const [key, data, k] of [
    ['position', positions, 3],
    ['uv', uvs, 2],
    ['layer', layers, 1],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, k));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function moonGarden(scene, body, pass) {
  const u = {
    time: { value: 0 },
    hue: { value: new T.Vector3() },
    shock: { value: 0 },
    foot: { value: new T.Vector2() },
    viewport: pass.screenSize,
  };
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: sky,
      depthWrite: false,
      depthTest: false,
    })
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);
  const lotus = new T.Group();
  lotus.add(
    new T.Mesh(
      corolla(),
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: petalVertex,
        fragmentShader: petalColor,
      })
    )
  );
  scene.add(lotus);
  // The cluster of fireflies is back-to-front stable under additive blending.
  const g = new T.BufferGeometry(),
    coords = [];
  for (let j = 0; j < 495; j++) {
    const r = 0.21 + Math.pow((j * 0.382) % 1, 0.8) * (j < 104 ? 1.02 : 5.35);
    coords.push(
      r * Math.cos(2.4 * j),
      ((j * 1.38461) % 1) * (j < 104 ? 1.64 : 4.3),
      r * Math.sin(2.4 * j) * 0.64
    );
  }
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  const points = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float time;uniform vec2 viewport; varying float f;
      void main(){
        vec3 a=position;float tag=a.x*2.73+a.z*2.43;
        a.x+=.092*sin(tag+time*1.1);a.y+=.138*cos(tag*.46+time);
        vec4 mv=modelViewMatrix*vec4(a,1.);
        f=pow(.5+.5*cos(tag*9.+time*(1.+.44*fract(tag))),2.)*smoothstep(.04,.42,a.y);
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp(viewport.y*(.045+.067*f)/(-mv.z),1.,24.);
      }`,
      fragmentShader: `varying float f;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p);
       gl_FragColor=vec4(1.,.72,.32,f*(.32*exp(-14.*r)+1.42*exp(-169.*r)));}`,
    })
  );
  points.position.y = 0.35;
  scene.add(points);
  const base = new T.Vector3();
  return function draw(camera, t, react, kind) {
    u.time.value = t;
    u.shock.value = react;
    u.hue.value.set(...{ water: [0.2, 0.81, 0.86], light: [1, 0.56, 0.22], ice: [0.37, 0.62, 1] }[kind]);
    base.copy(body.p);
    base.y -= body.r.y * 0.94;
    base.project(camera);
    u.foot.value.set(base.x * 0.5 + 0.5, base.y * 0.5 + 0.5);
    lotus.position.copy(body.p);
    lotus.position.y += 0.056 * Math.sin(1.67 * t) - 0.046 * react;
    lotus.rotation.set(0.16, 0.28 * t, 0.028 * Math.sin(1.2 * t));
  };
}
