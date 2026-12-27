// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
// Light guard uses the archived particle field for every impact, including
// the per-projectile contact clock, compression limit and tangent gathering.
// Its filaments, spark trajectories and breakup all live on that same surface.
import { particleField, particleShield } from './orbit-particle-shield.js';

const filaments = `
 uniform vec4 failure;
 uniform vec3 outward;
 uniform float birth;

 // Two bands of charged dust share one slowly twisting current. Their
 // spacing and brightness vary with longitude. No poles or tiled UVs.
 vec4 strandField(vec3 n) {
   float t=now*.62+.49*seed;
   float a=.51*sin(.83*t)+.36*t;
   vec3 k=n;
   k.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*n.xz;
   float eddy=sin(3.74*k.x+1.93*k.z-t)+.68*cos(2.23*k.z-3.64*k.y+t*.78);
   float curl=.49*eddy+.51*sin(dot(k,vec3(-1.35,4.2,3.31))+.74*t);
   float base=k.y+.38*k.x-.28*k.z+.236*eddy+.056*sin(6.5*k.x+4.*k.z-.53*t);
   float sweep=sin(4.8*k.z-2.14*k.x+.91*t+.89*curl);
   float wisp=base-.19+.104*sweep;
   float arc=base+.41+.156*curl-.071*sweep;
   float glimmer=.48+.52*sin(dot(k,vec3(2.3,1.4,3.17))-t*1.73+.47*eddy);
   return vec4(wisp,arc,glimmer,curl);
 }
 // A small luminous concentration travels around a tilted, irregular path
 // in normal space, leaving a forked, tapering wake of individual motes.
 vec3 solarWind(vec3 n) {
   float a=1.51*now+seed+.23*sin(.92*now+seed);
   vec2 h=vec2(sin(a),cos(a));
   float behind=dot(n.xy,vec2(-h.y,h.x));
   float track=n.z-.29+.21*n.y-.14*sin(n.x*4.1-n.y*2.6+.76*now+seed);
   return vec3(track,behind,smoothstep(.14,.76,dot(n.xy,h)));
 }
 float interval(float x,float r){return exp(-square(x/r));}
 float train(vec4 s) {
   return max(interval(s.x,.13)*(.18+.82*s.z),interval(s.y,.113)*(.86-.58*s.z));
 }
 // The burn propagates from the shell that actually consumes the guard.
 // A second lightning contact can excite it but cannot move the origin.
 float releaseTime(vec3 p,vec3 n) {
   float reach=clamp(length(p-failure.xyz)*.317,0.,1.);
   return .123+.272*reach+.024*reach*sin(dot(n,vec3(6.21,5.7,-7.8))+seed);
 }
 vec3 spectrum(float x) {
   vec3 gold=mix(vec3(1.,.235,.032),vec3(1.,.74,.186),smoothstep(.0,.58,x));
   return mix(gold,vec3(1.,.973,.828),smoothstep(.54,1.,x));
 }
`;

const foil =
  particleField.slice(0, particleField.indexOf('void skin(')) +
  filaments +
  `
 // Integrate a narrow ribbon across the pixel footprint at battle distance.
 float fiber(float d, float width) {
    float w=clamp(fwidth(d)*.62,.001,.086);
    return interval(d,width+w)*min(.96,1.86*width/(width+w));
 }
 void main(){
   vec3 n=normalize(bendNormal), eye=normalize(cameraPosition-across);
   float view=dot(n,eye);
   float side=1.-smoothstep(.08,.82,abs(view));
   float rim=interval(view,.128);
   float farSide=.36+.64*smoothstep(-.48,.11,view);
   vec4 s=strandField(n);
   float breath=.82+.17*sin(1.87*now+seed+.63*s.w)+.06*s.w;
   float flare=.25+.75*smoothstep(-.25,.93,s.z);
   float wisps=train(s);
   float beam=fiber(s.x,.012)*(.27+.85*s.z)+fiber(s.y,.008)*(.92-.62*s.z);
   float fringe=fiber(s.x+.032+.049*s.w,.003)*s.z+
                fiber(s.y-.044-.035*s.w,.005)*(.83-.61*s.z);
   float edge=side*(.18+flare*.82);
   float contour=rim*(.11+.89*smoothstep(.13,.97,s.z+.31*s.w));
   float flash=interval(n.y-(-1.24+4.27*birth+.13*s.w),.194)*show;
   float heat=1.-exp(-lens.z*.79);
   float alive=1.-smoothstep(-.025,.037,failure.w-releaseTime(across,n));
   float mask=bank*fade*alive;
   float silent=breath*farSide*(.024+.98*side);
   // An oblique light travelling around the perimeter catches successive
   // threads. Split only the luminous tips into honey and ivory.
   vec3 sunDir=normalize(vec3(sin(now*1.56+seed),.87*cos(now*1.56+seed),.29));
   float sunlit=dot(sunDir,n);
   float lensRay=interval(view,.060)*smoothstep(.24,.95,sunlit+.26*s.w);
   float blaze=interval(sunlit-.53,.36);
   float weave=beam+.44*fringe;
   float silk=1.26*silent*weave*(.18+.82*blaze);
   vec3 trail=solarWind(n);
   float knot=trail.z*interval(trail.x,.044)*interval(trail.y,.064);
   float run=trail.z*smoothstep(-.06,.11,trail.y)*(1.-smoothstep(.18,.9,trail.y));
   float feather=run*(fiber(trail.x,.010)+.54*fiber(trail.x-.083*trail.y,.005));
   float gilt=farSide*breath*(.31*contour+.43*lensRay)+silk+.62*feather+knot;
   float accent=silent*(.61*weave+.26*wisps+.16*contour)+gilt;
   // Fast silver-gold branching rays on the contact hemisphere. The
   // tangential particle front is strongest where these rays emerge.
   float fan=0.,pin=0.;
   if(count>0) {
     vec3 d=across-strikes[0].xyz;
     float time=strikes[0].w, r=length(d);
     vec3 ax=impulse[0].xyz;
     vec3 up=abs(ax.y)>.87?vec3(.0,.0,1.):vec3(.0,1.,.0);
     vec3 u=normalize(cross(ax,up)),v=cross(ax,u);
     vec2 ray=vec2(dot(d,u),dot(d,v))/max(.012,r);
     float spoke=noise(ray*vec2(14.3,17.6)+seed+.47*s.w);
     float trace=smoothstep(.33,.98,spoke)*exp(-r*1.34);
     float bloom=exp(-time*6.3)*smoothstep(-.14,.16,1.-r/(.17+time*9.));
     fan=bloom*trace*smoothstep(-.18,.47,dot(n,ax));
     pin=exp(-r*r*18.-time*18.);
   }
   float dancing=heat*(.14+.55*wisps+.32*weave);
   float torn=lens.x*smoothstep(-.69,.82,s.w)*(.11+.18*side);
   float hush=.026*side+.063*edge+.028*farSide*wisps;
   float opacity=clamp(hush+accent*.83+flash*.46*side+show*.024+dancing*.27+fan*.78+pin*.86+torn,.0,.9);
   if(mask*opacity<.0015)discard;
   vec3 amber=spectrum(.03+.46*s.z+.35*weave);
   vec3 color=vec3(.074,.018,.062)+amber*(.25+.26*side+.21*wisps+.16*show);
   color+=spectrum(.72+.18*s.w)*(accent*1.34+.21*contour+.32*flash);
   color+=vec3(.71,.83,1.25)*knot+vec3(1.24,.85,.36)*gilt+.21*vec3(.58,.49,1.)*fringe;
   color+=vec3(1.,.44,.058)*dancing+.26*torn*pearl;
   color+=vec3(1.,.85,.49)*(1.94*fan+2.1*pin+.49*lens.y);
   gl_FragColor=vec4(color,opacity*mask);
 }
`;

const grains =
  particleField +
  filaments +
  `
 attribute vec3 habit;
 uniform float px;
 varying vec4 shine;
 varying vec3 cut;
 vec3 rotateOn(vec3 x,vec3 axis,float t) {
    return x*cos(t)+cross(axis,x)*sin(t)+axis*dot(axis,x)*(1.-cos(t));
 }
 void main(){
   // Advect the seeds on the unit surface before it is fitted to the actor.
   // The same seeds become the travelling fragments when the shield fails.
   float key=habit.y*6.283185+seed;
   float t=now-max(.0,failure.w);
   vec3 axis=normalize(vec3(.41+.091*sin(.76*t+seed),1.,-.36));
   vec3 site=rotateOn(position,axis,t*(.24+.11*habit.x)+.15*sin(key+.63*t));
   vec3 n=normalize((vec4(normalMatrix*site,0.)*viewMatrix).xyz);
   vec3 p=(modelMatrix*vec4(site,1.)).xyz;
   skin(p,n);
   vec4 s=strandField(n);
   float density=train(s);
   vec3 eye=normalize(cameraPosition-p);
   float view=dot(eye,n),side=1.-smoothstep(.013,.877,abs(view));
   float face=(.21+.79*smoothstep(-.34,.13,view));
   float flake=pow(habit.z,9.);
   float sparkle=pow(.5+.5*cos(key*8.43+now*(2.82+2.34*habit.x)),6.);
   float breath=.7+.3*sin(1.54*now+seed+1.15*s.w);
   float emit=pow(.5+.5*cos(s.w*2.14+key*1.86+now*1.42),2.);
   float wake=1.-exp(-lens.z*1.13);
   float focus=clamp(.82*lens.x+.61*wake+.47*lens.y,0.,1.);
   float distanceToFront=n.y+1.26-4.27*birth-.12*s.w;
   float create=interval(distanceToFront,.32)*show;
   float winding=(1.-smoothstep(-.06,.55,birth))*(.18+.82*habit.z);
   float orbit=.5+.5*sin(dot(n,vec3(6.87,2.42,-1.84))+now*3.86+seed);
   float illumination=(.024+.69*side+.16*light.y)*face;
   float arc=(.129+1.34*density+.31*light.x)*(.46+.69*breath);
   float hot=(.37+.74*emit+.75*sparkle)*(.52+.65*habit.x+.51*flake);
   float idle=illumination*arc*hot;
   float charging=(show*.124*(.12+.88*side)+create*.46)*(.24+.76*orbit);
   float catchLight=(.35+.44*emit+.53*flake)*(.64*wake+.68*lens.x+.41*lens.y)*(.43+.61*side);
   vec3 lane=solarWind(n);
   float river=lane.z*interval(lane.x,.107)*interval(lane.y-.11,.39);
   float energy=(idle+.95*river*hot)*(1.-.68*show)+charging+catchLight;
   vec3 tangent=normalize(cross(axis,site)+.0001);
   vec3 bitangent=cross(site,tangent);
   vec3 wind=cos(key)*tangent+sin(key)*bitangent;
   float separation=(.016+.115*(habit.x-.5)+.151*flake)*(.98-.89*focus)*(1.-.74*river);
   vec3 place=across+gather*.84+n*separation;
   place+=(tangent*(.22+.44*orbit)+n*(.06+.24*habit.z)-bitangent*.13)*winding;
   float dt=failure.w-releaseTime(p,n)-.064*habit.z;
   float loss=smoothstep(-.036,.062,dt);
   float fleck=pow(habit.z,3.);
   vec3 flight=tangent;
   if(failure.w>=0.) {
     float a=max(dt,0.);
     float travel=(1.-exp(-3.45*a))/3.45;
     // Fan away from the crack on the tangent, then curl into the air.
     vec3 peeling=p-failure.xyz;
     peeling=normalize(peeling-n*dot(n,peeling)+.0001);
     vec3 eject=peeling*(.35+habit.x)+n*(1.14+2.81*habit.y)+
                wind*(1.72*habit.z+.42)+outward*(.28+.54*habit.y);
     flight=eject+vec3(.0,.65+3.72*a,.0);
     place+=travel*eject+wind*sin(a*8.2)*a*.39;
     place.y+=a*(.45+.84*habit.x+a*(1.6+.7*habit.z));
     float fadeout=1.-smoothstep(.053,.338+.32*habit.y,a);
     float fracture=interval(dt+.022,.066);
     energy=mix(energy,(.037+.53*fleck+.38*flake)*(.63+.53*emit)*(.32+.61*face)*(.4+.6*side),loss);
     energy=(energy+(.145+.51*fleck)*fracture*(.29+.71*side))*fadeout;
   }
   float power=energy*bank*fade;
   if(power<.011) {
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;shine=vec4(0.);cut=vec3(0.);return;
   }
   vec4 mv=viewMatrix*vec4(place,1.);
   gl_Position=projectionMatrix*mv;
   float star=smoothstep(.979,1.,habit.z)*sparkle;
   float scale=px*17.7/max(5.4,-mv.z);
   float size=1.55+1.26*habit.x+1.84*flake+2.17*loss*fleck+star*(15.43+1.6*focus)+2.4*river;
   gl_PointSize=clamp(size*scale,1.03,27.);
   vec2 q=(viewMatrix*vec4(flight,0.)).xy;
   vec2 dir=normalize(vec2(q.x,-q.y)+.00001);
   float temp=clamp(.15+.65*habit.y+.28*sparkle+.19*focus+.36*river,0.,1.);
   shine=vec4(temp,star,flake,power);
   cut=vec3(dir,.16+.51*loss+.18*winding);
 }
`;
const flecks = `
 varying vec4 shine;
 varying vec3 cut;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;
   vec2 q=vec2(dot(p,cut.xy),dot(p,vec2(-cut.y,cut.x)));
   float r2=dot(q,q); if(r2>1.)discard;
   float streak=exp(-q.x*q.x*3.-q.y*q.y*(7.4+42.*cut.z*cut.z));
   float beam=exp(-11.*abs(p.x*p.y)-4.*(abs(p.x)+abs(p.y)));
   float core=exp(-r2*(7.5+41.*shine.y));
   float glint=pow(max(0.,1.-min(abs(p.x),abs(p.y))*15.),2.)*exp(-r2*3.7);
   float alpha=(.16*exp(-r2*4.7)+.64*streak)*(1.-.84*shine.y)+.92*core+shine.y*(.53*beam+1.45*glint);
   vec3 color=mix(vec3(1.36,.38,.017),vec3(1.55,1.09,.28),shine.x);
   color+=vec3(.21,.3,.31)*shine.z*(core+shine.x)+shine.y*vec3(.34,.38,.71);
   gl_FragColor=vec4(color,alpha*shine.w*(.83+.51*shine.z));
 }
`;

export const lightShield = {
  vertexShader: particleShield.vertexShader,
  fragmentShader: foil,
  dustVert: grains,
  dustFrag: flecks,
};

// One short diffraction flash and a fan of reflected photons per actual hit.
// Evaluate from its recorded age rather than the number of rendered frames.
const flareVertex = `
  uniform float px,seed,propagate[18];
  uniform vec4 strikes[18],impulse[18];
  uniform int count;
  varying vec4 beam;
  varying vec2 power;
  float randomKey(float x){return fract(sin(x*317.743+seed)*4583.22);}
  void main() {
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;beam=vec4(0.);power=vec2(0.);
    int slot=int(position.x);
    if(slot>=count)return;
    vec4 hit=strikes[slot];
    float age=hit.w;
    vec4 push=impulse[slot];
    if(age<0.||age>.39||(propagate[slot]<.5 && push.w>=0.))return;
    float k=position.y+floor(hit.y*109.+hit.z*197.);
    float h=randomKey(k),j=randomKey(k+26.12),b=randomKey(k+150.);
    float amp=min(1.41,abs(push.w));
    vec3 at=hit.xyz;
    float intensity,size;
    vec3 dir=push.xyz;
    float spike=0.;
    if(position.y==0.) {
       if(age>.166)return;
       intensity=amp*exp(-age*17.)*(1.-smoothstep(.089,.16,age));
       size=1.72*(.74+.44*smoothstep(.0,.047,age));
       spike=1.;
    } else {
       float t=age-.035*j;
       float life=.117+.224*b;
       if(t<0.||t>life)return;
       vec3 up=abs(dir.y)>.91?vec3(1.,0.,0.):vec3(0.,1.,0.);
       vec3 u=normalize(cross(dir,up)),v=cross(dir,u);
       float az=position.y*2.39996+.86*j;
       vec3 normal=dir;
       dir=normalize((cos(az)*u+sin(az)*v)*(.9+.7*h)+normal*(.26+1.45*b));
       float distance=(1.-exp(-6.7*t))*(.34+.84*h);
       at+=dir*distance+vec3(0.,1.77*t*t,.0);
       dir.y+=t*.86;
       intensity=amp*(.64+.83*j)*(1.-smoothstep(.009,life,t));
       size=(.044+.34*pow(h,2.))*(.3+.7*exp(-t*8.94));
    }
    vec4 mv=viewMatrix*vec4(at,1.);
    gl_Position=projectionMatrix*mv;
    vec2 v=(viewMatrix*vec4(dir,0.)).xy;
    v=normalize(vec2(v.x,-v.y)+.0001);
    float diameter=size*px*1120./max(4.5,-mv.z);
    gl_PointSize=clamp(diameter,2.,172.);
    beam=vec4(v,spike,1./gl_PointSize);
    power=vec2(intensity,j);
  }
`;
const flareFragment = `
  varying vec4 beam;
  varying vec2 power;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    if(r>=1.)discard;
    vec2 a=vec2(dot(p,beam.xy),dot(p,vec2(-beam.y,beam.x)));
    vec3 c;
    if(beam.z>.5){
      float halo=exp(-r*6.9);
      float central=exp(-r*r*168.);
      float horizontal=exp(-abs(p.y+.036*p.x)*92.-abs(p.x)*3.7);
      float pole=exp(-abs(a.x)*74.-abs(a.y)*5.6);
      float slant=exp(-52.*abs(a.x+.67*a.y)-6.3*r);
      c=vec3(1.,.36,.024)*(1.65*halo+horizontal*1.86);
      c+=vec3(1.,.89,.54)*(central*2.6+pole*1.42+slant);
    } else {
      float width=.066+beam.w*2.21;
      float needle=exp(-a.y*a.y/(width*width)-a.x*a.x*3.83);
      c=mix(vec3(1.28,.35,.023),vec3(1.33,1.13,.52),power.y)*needle;
    }
    gl_FragColor=vec4(c,power.x*(1.-smoothstep(.79,1.,r)));
  }
`;

export const impactRays = { vertexShader: flareVertex, fragmentShader: flareFragment };
