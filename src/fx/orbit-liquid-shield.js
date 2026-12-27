// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
const tidePressure = `
 uniform vec4 inflow[3];
 uniform float tide;
 float upwelling(vec2 here){
   float a=0.;
   for(int i=0;i<3;i++){
     vec2 d=here-inflow[i].xz;
     a=max(a,inflow[i].w*exp(-.906*dot(d,d)));
   }
   return a;
 }
`;

// One refracting film for the half-field and the shields following each plant.
// Signals are measured on the undeformed sheet so a previous dent never
// shifts the point of contact. A hit produces one crest and a shadow below it.
const vertexShader = `
 ${tidePressure}
 uniform vec4 strikes[18], impulse[18];
 uniform float propagate[18], now, team, seed;
 uniform int count;
 varying vec3 world, N, grad, rest;
 varying vec4 crest;
 varying vec2 sheet;
 varying float bankU;
 varying vec2 flood;
 float sq(float v){ return v*v; }
 void main(){
   vec3 p=(modelMatrix*vec4(position,1.)).xyz;
   vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   float h=smoothstep(-.015,.23,p.y);
   if(team>.5) h*=1.-smoothstep(2.95,4.31,p.y);
   float t=now;
   float drift=sin(1.88*p.x+.98*p.y-.86*t)+.7*cos(1.4*p.z-1.8*p.y+1.26*t);
   float wake=0.,foam=0.,trough=0.,heart=0.;
   vec3 push=vec3(0.),slope=vec3(0.);
   for(int j=0;j<18;j++){
     if(j>=count)break;
     float a=strikes[j].w;
     if(a<0.||a>1.16)continue;
     vec3 delta=p-strikes[j].xyz;
     float rr=dot(delta,delta);if(rr>6.76)continue;
     float d=sqrt(rr+.000001);
     vec3 dir=impulse[j].xyz;
     float facing=mix(smoothstep(-.18,.64,dot(n,dir)),1.,team);
     float amp=abs(impulse[j].w)*facing;
     float footprint=exp(-rr*(.81-.22*team));
     // Only the impact patch flexes. There is no recoil ring.
     float dimple=-sin(a*29.)*exp(-a*8.-rr*3.6);
     push+=amp*dimple*(n*.072+dir*.057);
     vec3 radial=(delta-n*dot(delta,n))/max(.07,d);
     slope+=radial*(amp*dimple*d*.73);
     float swell=(.33+.67*smoothstep(.006,.118,a))*(1.-smoothstep(.085,.94,a));
     wake+=amp*footprint*swell*exp(-1.08*a);
     heart=max(heart,amp*exp(-rr*13.-14.*a));
     if(propagate[j]<.5)continue;
     float r=.052+a*(2.61-.46*a);
     float q=(d-r+.028*drift*min(1.,d))/(.078+.093*a);
     float life=amp*(.66+.34*smoothstep(.0,.08,a))*(1.-smoothstep(.21,1.06,a))*exp(-.205*rr);
     float bell=exp(-q*q), lee=exp(-sq((q+1.45)*.76));
     foam=max(foam,life*bell);
     trough=max(trough,life*lee);
     push+=n*(.036*bell-.014*lee)*life;
     slope+=radial*life*(q*bell*.95-.32*(q+1.45)*lee);
   }
   float bound=mix(.105,.088,team);
   push+=n*(.0038*drift);
   world=p+push*h*inversesqrt(1.+dot(push,push)/(bound*bound));
   // Water from the floor catches the shield before impact. Leave the
   // actual ripple, slight local dent and its timing to the contact loop.
   flood=vec2(0.);
   if(tide>.001){
     float inlet=upwelling(p.xz);
     float foot=1.-smoothstep(.22,.83+inlet*.5,p.y+.087*drift);
     float face=1.-smoothstep(.7,2.64,p.y+.19*drift);
     flood=tide*vec2(foot,inlet*face);
   }
   rest=p;
   bankU=uv.x;
   N=n;
   grad=slope;
   crest=vec4(foam,trough,1.-exp(-wake*.92),heart);
   sheet=vec2(h,drift);
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
const fragmentShader = `
 uniform sampler2D sceneMap;
 uniform vec4 strikes[18], impulse[18];
 uniform float propagate[18];
 uniform int count;
 uniform vec2 screenSize;
 uniform float now,water,fade,team,show,seed;
 uniform vec3 tint,pearl;
 varying vec3 world, N, grad, rest;
 varying vec4 crest;
 varying vec2 sheet;
 varying float bankU;
 varying vec2 flood;
 float pow2(float x){return x*x;}
 float spec(vec3 r,vec3 l,float power) {return pow(max(dot(r,normalize(l)),.0),power);}

// Two superposed families of small travelling swells. The curvature of the
// refracting surface focuses light along folds of the outgoing ray field.
// Water turns in world space, with no UV seam at the back of a personal shield.
vec4 currentLight(vec2 coord, float t, float key) {
   vec2 p=coord+vec2(-.191,.123)*t;
   vec2 curl=vec2(sin(p.y*1.74+.6*t+key)+.46*cos(2.8*p.x-1.2*t),
                  cos(1.62*p.x-.47*t)+.35*sin(p.y*2.54+1.36*t));
   p+=.137*curl+.044*vec2(curl.y,-curl.x);
   p+=.044*vec2(sin(6.37*p.y-2.36*p.x+1.31*t+.72*curl.y),cos(5.54*p.x+2.46*p.y-t));
   p=mat2(.944,.33,-.33,.944)*p;
   p.y*=1.29;
   vec4 a=p.x*vec4(3.46,1.52,-3.74,4.88)+p.y*vec4(1.19,3.47,2.66,-1.57)
          +t*vec4(.44,-.83,.62,.34)+key+vec4(.3,1.,2.7,4.4);
   vec4 b=p.x*vec4(1.76,5.84,3.13,-2.9)+p.y*vec4(-5.66,2.93,5.78,1.26)
          +t*vec4(-1.07,.91,.74,-.53)-.54*key+vec4(4.4,2.5,.76,2.);
   vec4 u=cos(a)*vec4(.54,.6,.47,.38),v=cos(b)*vec4(.34,.19,.22,.33);
   float xx=dot(u,vec4(.89,.16,.66,.91))+dot(v,vec4(.09,.80,.23,.84));
   float yy=dot(u,vec4(.11,.84,.34,.09))+dot(v,vec4(.91,.20,.77,.16));
   float xy=dot(u,vec4(.31,.37,-.47,-.29))+dot(v,vec4(-.28,.40,.42,-.37));
   float jac=(.82+xx)*(.82+yy)-xy*xy;
   float waist=clamp(.037+.342*fwidth(jac),.04,.17);
   float fine=1./(1.+pow2(jac/waist));
   // The inside of a fold catches a wider, blue band of transmitted light.
   float soft=exp(-abs(jac)*mix(6.3,2.44,smoothstep(-.09,.08,jac)));
   vec4 g=sin(a),h=sin(b);
   vec2 slope=vec2(dot(g,vec4(.42,.18,-.34,.23))+dot(h,vec4(.06,.18,.14,-.19)),
                   dot(g,vec4(.15,.40,.24,-.07))+dot(h,vec4(-.19,.08,.23,.08)));
   return vec4(slope+.23*curl,fine,soft);
}
 void main(){
   vec3 n=normalize(N),eye=normalize(cameraPosition-world);
   float ndv=dot(n,eye);
   float rim=pow(1.-abs(ndv),2.6);
   float t=now;
   float b=.5+.5*sin(1.87*t+.34*sin(.61*t)+seed);
   vec2 p=vec2(world.x*.68+world.z,world.y);
   float path=sin(p.x*.87+p.y*.61-t*1.32+seed);
   float a=cos(.91*p.x+1.34*p.y-t*.81+seed)*.5+.5;
   float peak=crest.x,valley=crest.y,pressure=crest.z,hit=crest.w;
   float activeFilm=clamp(pressure+.21*valley+.28*peak+.71*hit,0.,1.);
   float arc=mix(rest.x*.62+rest.z*.78,bankU*12.26,team);
   vec2 q=vec2(arc+.24*n.z,rest.y+.21*rest.x-.23*n.z);
   q+=.183*vec2(dot(grad,vec3(.62,.0,.78)),grad.y);
   vec2 chart=q*mix(vec2(1.95,1.82),vec2(1.18,1.58),team);
   vec4 current=currentLight(chart,t,seed);
   // Short capillary waves modulate the same caustic, especially near
   // tangencies. Their specular tips fade out beyond pixel resolution.
   vec2 fineUv=chart*vec2(12.6,15.2)+current.xy*1.64;
   float small=1.-smoothstep(1.1,3.1,length(fwidth(fineUv)));
   float silk=sin(fineUv.x+.69*fineUv.y-1.8*t+.55*sheet.y)
             *cos(fineUv.y-.46*fineUv.x+2.1*t)*small;
   float fresnel=1.-abs(ndv);
   float lower=1.-smoothstep(.09,.75,n.y);
   float side=smoothstep(.014,.65,fresnel);
   float edge=exp(-pow2(ndv/.175));
   float face=.038+.83*side+.31*lower*smoothstep(.36,.89,-n.y);
   face*=.22+.78*smoothstep(-.22,.047,ndv);
   float height=1.-smoothstep(1.65,3.84,rest.y);
   float wall=height*(.41+.49*side+.25*lower);
   wall*=smoothstep(.0,.097,bankU)*(1.-smoothstep(.92,1.,bankU));
   float gate=sin(arc*1.43+rest.y*1.37+seed-.96*t+.51*current.y);
   float lane=.345+.655*smoothstep(-.82,.99,gate+.24*sin(2.6*rest.y+.82*t));
   float dim=1.-.87*smoothstep(.05,.56,activeFilm+peak+hit);
   float lit=mix(face,wall,team)*(.76+.24*b)*lane*dim*(.39+.61*water);
   float spindle=current.z*(.24+.76*smoothstep(-.55,.62,current.y-.41*current.x+.51*silk));
   float caustic=spindle*.715+current.w*.285;
   float rimlet=edge*(.22+.78*smoothstep(-.09,.86,current.x+.38*current.y));
   float causticLight=lit*caustic;
   float pool=smoothstep(-.68,.86,current.x-.76*current.y+.27*silk);
   float glisten=lit*(.10+.17*rimlet+.17*pool)+causticLight*1.17;
   float sweep=smoothstep(.45,.99,b)*smoothstep(.21,1.,path)*(.09+.91*rim);
   float opening=show*(.18+.82*rim)*(.54+.46*a);
   float runup=flood.x*(.143+.18*spindle)+flood.y*(.25+.44*spindle+.073*pool);
   float idle=sweep*.059+opening*.36+glisten+runup;
   float opacity=mix(.60+.40*smoothstep(-.4,.29,ndv),1.,team);
   float cover=idle+opacity*(.33*pressure+.63*peak+.56*valley+.76*hit);
   if(cover*fade*sheet.x<.002)discard;
   vec2 uv=gl_FragCoord.xy/screenSize;
   // Slow currents break up the specular reflection along the crest.
   // No screen-space ring, stripe texture or particle bed is involved.
   vec2 cur=p+vec2(.24*sin(2.1*p.y-t),.28*sin(2.15*p.x-t*1.02));
   float surface=sin(3.36*cur.x+cur.y*1.69+.8*t)*cos(2.26*cur.y-1.22*t+cur.x*.67);
   float lobe=cos(cur.x*5.7+cur.y*4.7+surface-.66*t);
   // Resolve the specular lip in world space at pixel precision. The crest
   // stays thin at grazing angles and breaks into highlights in side light.
   float glint=0.,shade=0.,foam=0.;
   float capillary=sin(13.1*cur.x+surface*3.+2.45*t)*cos(cur.y*12.7+1.67*t);
   float shift=.012*capillary+.026*surface;
   for(int j=0;j<18;j++){
     if(j>=count)break;
     float age=strikes[j].w;
     if(propagate[j]<.5||age<0.||age>1.06)continue;
     vec3 delta=rest-strikes[j].xyz;
     float d=length(delta);
     if(d>2.56)continue;
     float Q=(d-.052-age*(2.61-.46*age)+(.028*sheet.y+shift)*min(1.,d))/(.078+.093*age);
     float energy=abs(impulse[j].w)*(1.-smoothstep(.19,1.05,age))*exp(-.188*d*d);
     energy*=mix(smoothstep(-.18,.64,dot(n,impulse[j].xyz)),1.,team);
     glint=max(glint,energy*exp(-pow2((Q-.29)*3.45)));
     shade=max(shade,energy*exp(-pow2((Q+.84)*1.29)));
     foam=max(foam,energy*exp(-pow2((Q-.12)*.89)));
   }
   vec3 slope=grad+vec3(surface,lobe,sheet.y)*(.051+.034*peak);
   slope+=vec3(.62*current.x,current.y,.78*current.x)*(.113+.076*caustic+.048*silk)*dim;
   slope-=n*dot(n,slope);
   vec3 bent=normalize(n+slope);
   float fres=pow(1.-abs(dot(bent,eye)),2.25);
   vec3 refl=reflect(-eye,bent);
   vec2 bend=(viewMatrix*vec4(slope,0.)).xy;
   vec2 flow=(viewMatrix*vec4(n,0.)).xy;
   vec2 offset=(bend*(.042+.021*fres)+flow*(.006+.004*surface))*min(1.,activeFilm+idle+.47*lit);
   offset.x*=screenSize.y/screenSize.x;
   vec2 at=clamp(uv+offset,.002,.998);
   vec3 scene=texture2D(sceneMap,at).rgb;
   scene.r=mix(scene.r,texture2D(sceneMap,clamp(at-.12*offset,.002,.998)).r,.75);
   scene.b=mix(scene.b,texture2D(sceneMap,clamp(at+.105*offset,.002,.998)).b,.75);
   vec3 depth=mix(vec3(.69,.55,.38),vec3(.17,.61,.83),water);
   vec3 clear=scene*mix(depth,vec3(.97),.57)+tint*(.022+.014*a);
   float moon=spec(refl,vec3(-.31,.74,-.65),34.)+.81*spec(refl,vec3(.24,.52,.84),46.);
   float sky=smoothstep(-.25,.86,refl.y+.26*surface);
   float ribbon=pow2(1.-smoothstep(.01,.19,abs(refl.y-.24-.18*surface)));
   float mirror=min(1.,.21*sky+.46*fres+.49*ribbon+moon);
   vec3 dye=mix(tint,pearl,.17+.36*a+.13*sky);
   vec2 reflectedUv=clamp(.5+refl.xy*.435+.024*vec2(surface,lobe),.015,.985);
   vec3 courtyard=texture2D(sceneMap,reflectedUv).rgb;
   vec3 col=clear+dye*(.034+.16*mirror+.036*activeFilm+.031*surface);
   col+=courtyard*(.12+.55*fres+.62*peak)*(.52+.48*activeFilm);
   // Refracted dark edge on the inner side makes a reading of depth even
   // over the very bright lotus. Only the leading meniscus emits light.
   col*=1.-.83*min(1.,shade);
   float lip=foam*(.19+.061*lobe+.06*surface+.091*mirror);
   col+=mix(pearl,vec3(1.),.32)*glint*(.82+.54*surface+.33*lobe+.32*capillary);
   col+=mix(tint,pearl,.59)*lip+water*foam*vec3(.002,.042,.109);
   col+=pearl*(.90*hit+.46*moon+.037*fres+.072*rim*activeFilm);
   vec3 shine=mix(tint,pearl,.20+.57*spindle+.16*rimlet);
   col*=1.-lit*pool*.54;
   vec3 film=mix(shine,vec3(.014,.37,.86),water*(.48+.33*pool));
   col+=film*(.19+.5*current.w+.16*rimlet)*dim;
   col+=shine*(.56*spindle+.11*rimlet)*dim+pearl*causticLight*(.29+.57*silk);
   float alpha=clamp(cover*(.74+.11*sky+.097*rim)+(.37*glint+.51*shade)*opacity+.081*moon*activeFilm,0.,.96);
   col+=runup*(.071+.432*current.w+.326*spindle)*mix(tint,pearl,.51);
   gl_FragColor=vec4(col,alpha*sheet.x*fade);
 }`;

export const liquidShield = { vertexShader, fragmentShader };
