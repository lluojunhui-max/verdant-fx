// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
// Opt-in skill material. Shares contact uniforms (including per-hit age,
// direction and displacement limits) with the default liquid film.
// All displacements are measured in arena space. A burst can have several
// simultaneous contacts on the same sheet. Never reset a previous crest.
const field = `
 uniform vec4 strikes[18], impulse[18];
 uniform int count;
 uniform float now,water,fade,team,show,seed;
 uniform vec3 tint, pearl;
 varying vec3 flowCoord, across, bendNormal;
 varying vec4 lens, light;
 uniform float propagate[18];
 vec3 gather;
 varying float bank;
 float square(float x){return x*x;}
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
   vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
 }
 void skin(vec3 pos,vec3 n){
   float rim=smoothstep(-.015,.21,pos.y);
   if(team>.5)rim*=1.-smoothstep(3.05,4.35,pos.y);
   bank=rim;
   vec3 normalDir=normalize(n);
   vec3 eye=normalize(cameraPosition-pos);
   float graz=pow(1.-abs(dot(eye,normalDir)),2.3);
   float t=now;
   float stream=.65*pos.x+.91*pos.z;
   float line=pos.y+.108*sin(2.7*stream+1.31*t)+.061*sin(pos.z*5.42+pos.x*1.83-.96*t);
   flowCoord=vec3(stream*.89-.55*t,line+.092*t,pos.y);
   // Idle light breathes over a single broad patch crossing the grazing
   // angles. All wavefronts below must have an actual shell as their source.
   float breath=.5+.5*sin(1.83*t+seed+.28*sin(t*.73+seed));
   float scan=.5+.5*sin(.79*pos.z+.48*pos.x+.57*line-1.24*t+seed);
   float veil=smoothstep(.28,.99,breath)*smoothstep(.48,1.,scan);
   float depth=0.,wave=0.,hot=0.,charged=0.,tear=0.;
   vec3 force=vec3(0.);
   gather=vec3(0.);
   // The impact can be on the far side of the transparent shield.
   // Preserve its luminous rim even when it is viewed almost edge-on.
   float facing=smoothstep(-.72,.33,dot(normalDir,eye));
   float visible=mix(mix(.43,.65,water)+(1.-mix(.43,.65,water))*facing,1.,team);
   for(int i=0;i<18;i++){
     if(i>=count)break;
     vec4 item=strikes[i];
     float a=item.w;
     if(a<0.||a>1.16)continue;
     vec3 delta=pos-item.xyz;
     float r2=dot(delta,delta);
     if(r2>6.21)continue;
     vec3 dir=impulse[i].xyz;
     float amp=abs(impulse[i].w);
     float incidence=smoothstep(-.25,.66,dot(normalDir,dir));
     incidence=mix(incidence,1.,team*.84);
     float reach=exp(-r2*mix(.84,.66,team));
     float w=incidence*amp;
     float d=sqrt(r2+.000001);
     // Elastic recovery is local. It never spawns another travelling ripple.
     float piston=-sin(29.*a)*exp(-a*7.9)*exp(-r2*3.06);
     depth+=w*.078*piston*reach;
     force+=w*dir*piston*.059;
     float inhale=smoothstep(0.,.13,a);
     float exhale=1.-smoothstep(.13,.93,a);
     float pulse=(.24+.76*inhale)*exhale*exp(-1.01*a);
     hot=max(hot,w*exp(-r2*11.3-a*14.));
     charged+=w*reach*pulse;
     if(propagate[i]>.5){
       float radius=.045+2.15*a-.38*a*a;
       float x=d-radius;
       float width=.082+.042*a;
       float activeLife=(.47+.53*smoothstep(.0,.092,a))*(1.-smoothstep(.27,1.14,a));
       float front=exp(-square(x/width))*activeLife;
       float arc=sin(dot(delta,vec3(2.9,4.7,3.8))+.77*t+seed);
       float band=w*front*exp(-r2*.174)*(.89+.16*arc);
       wave=max(wave,band*visible);
       depth+=.026*band;
       // Focus existing motes in the surface tangent plane as the pulse
       // passes. Between contacts they drift back to their original spacing.
       vec3 tangent=delta-normalDir*dot(normalDir,delta);
       gather-=tangent*(x*.77/max(.10,d))*activeLife*exp(-square(x/.185));
     }
     if(impulse[i].w<0.)tear=max(tear,w*reach*exp(-square((a-.173)/.104)));
   }
   vec3 base=normalDir*(.011*sin(stream*4.82-t*4.+pos.y*3.)+.013*cos(5.3*line+t*2.1));
   // Accumulate the light of each strike independently. Limit the total
   // physical excursion, even where several lobes overlap at once.
   vec3 offset3=normalDir*depth+force+base*(.16+.37*min(1.,charged));
   float travel=mix(.105,.088,team);
   across=pos+rim*offset3*inversesqrt(1.+dot(offset3,offset3)/(travel*travel));
   bendNormal=normalDir;
   lens=vec4(wave,hot,charged,tear);
   light=vec4(veil,graz,depth,show);
 }`;
const vert =
  field +
  `
 void main(){
   vec3 world=(modelMatrix*vec4(position,1.)).xyz;
   vec3 n=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
   skin(world,n);
   gl_Position=projectionMatrix*viewMatrix*vec4(across,1.);
 }`;
const frag =
  field.slice(0, field.indexOf('void skin(')) +
  `
 uniform sampler2D sceneMap;
 uniform vec2 screenSize;
 void main(){
   float wave=lens.x,hot=lens.y,charge=lens.z;
   vec3 eye=normalize(cameraPosition-across);
   vec3 normalDir=normalize(cross(dFdx(across),dFdy(across)));
   vec3 rest=normalize(bendNormal);
   vec2 p=flowCoord.xy;
   // Smooth transmission. The moving caustic is supplied by the impact
   // itself, never by a row texture or a stack of oscillating sine bands.
   float swell=noise(p*vec2(.88,1.21)+now*.13);
   float warp=noise(p*vec2(2.5,2.21)-vec2(.24*now,.19*now));
   float sheet=smoothstep(.18,.83,swell+.14*warp);
   float fres=pow(1.-abs(dot(normalDir,eye)),2.);
   float strike=1.-exp(-charge*.94);
   float edge=clamp(wave*(.61+.59*warp)*mix(.81,1.09,water),0.,1.14);
   float idle=(light.x*(.034+.21*light.y)+.136*light.w)*(.22+.78*sheet);
   float shimmer=pow(max(0.,dot(reflect(-eye,normalDir),normalize(vec3(.44,.82,-.35)))),18.);
   vec3 rippleNormal=normalDir-rest*sign(dot(normalDir,rest));
   vec2 slope=(viewMatrix*vec4(rippleNormal,0.)).xy;
   float focus=min(1.,.17*strike+edge+.51*hot);
   float glint=focus*(.41*fres+.95*shimmer);
   float alpha=bank*fade*clamp(idle+(.135+.29*water)*strike+.58*hot+.48*edge+.17*glint,0.,.9);
   if(alpha<.003)discard;
   vec2 uv=gl_FragCoord.xy/screenSize;
   vec2 offset=(slope*.017+vec2(warp-.48,swell-.52)*.006)*water*(strike+idle+edge*.32);
   vec3 through=texture2D(sceneMap,clamp(uv+offset,.002,.998)).rgb;
   vec3 deep=through*mix(vec3(.74,.78,.86),vec3(.21,.52,.76),water);
   vec3 dye=mix(tint,pearl,.19+.31*sheet+.15*fres);
   vec3 col=deep+dye*(.11+.21*strike+.17*sheet+.19*glint+idle*.86);
   col+=mix(tint,pearl,.65)*edge*(.53+.2*strike);
   col+=pearl*(.95*hot+.48*glint+.11*lens.w);
   gl_FragColor=vec4(col,alpha);
 }`;
const dustVert =
  field +
  `
 attribute vec3 habit;
 varying vec4 star;
 uniform float px;
 void main(){
   vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   vec3 home=(modelMatrix*vec4(position,1.)).xyz;
   skin(home,n);
   float reach=1.-exp(-lens.z*1.1);
   float seedTime=habit.z*67.32+seed;
   float glimmer=.5+.5*sin(now*(2.9+habit.x*5.4)+seedTime);
   float gleam=smoothstep(.72,.99,glimmer);
   float drift=.5+.5*sin(now*1.66+seedTime+home.x+home.z*.9);
   float idle=light.x*(.067+.29*light.y)*(.14+.86*gleam)+.27*light.w;
   float cluster=clamp(1.18*lens.x+.48*lens.y+.62*reach+.38*lens.w,0.,1.);
   float energy=clamp(1.14*lens.x+.73*lens.y+.34*reach+idle+.24*lens.w,0.,1.65);
   if(energy*bank*fade<.004){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;star=vec4(0.);return;
   }
   vec3 tangent=normalize(vec3(n.z,.005,-n.x));
   vec3 side=cross(tangent,n);
   vec3 drift3=tangent*(.092*sin(seedTime+now*1.38))+side*(.078*cos(seedTime*1.4+now*.94));
   float escape=.24*lens.w*(habit.z+.28);
   vec3 place=across+gather+n*(.014+(.018+.19*(1.-cluster))*(habit.x-.5)+escape);
   place+=drift3*(.97-.87*cluster)+side*(.055*lens.w);
   vec4 view=viewMatrix*vec4(place,1.);
   gl_Position=projectionMatrix*view;
   float special=pow(habit.z,14.);
   float size=1.47+1.83*habit.y+special*(1.06+2.6*gleam);
   gl_PointSize=clamp(px*size*(.71+.3*cluster+.12*gleam)*19./max(4.5,-view.z),1.,10.);
   float brightness=energy*(.46+.67*gleam+.31*drift)*(.72+.46*habit.y);
   star=vec4(habit.x,habit.y,special*gleam,bank*fade*brightness);
 }`;
const dustFrag = `
 varying vec4 star;uniform vec3 tint,pearl;
 void main(){
   vec2 a=gl_PointCoord*2.-1.;
   float r2=dot(a,a);if(r2>1.||star.w<.008)discard;
   float p=exp(-r2*7.75)+.13*exp(-r2*2.95);
   vec3 c=mix(tint,pearl,.12+.78*star.x)*(.81+p*.57);
   gl_FragColor=vec4(c,p*star.w*(.64+.64*star.y+.65*star.z));
 }`;

export { field as particleField };
export const particleShield = { vertexShader: vert, fragmentShader: frag, dustVert, dustFrag };
