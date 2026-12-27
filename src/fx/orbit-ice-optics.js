// Adapted from Verdant Duel. Copyright (c) 2026 Verdant Duel contributors, MIT.
// Local volume coordinates stay locked inside a turning plate. Only the
// exterior air samples the volume at advected coordinates.
const optics = `
 uniform highp sampler3D iceVolume;
 uniform float now,coverage;
 uniform vec4 failure, contacts[3];
 float square(float a){return a*a;}
 float band(float d,float w){return exp(-square(d/w));}
 float grain(vec3 p){return texture(iceVolume,p/48.).r;}
`;

const plateVert = `
 uniform vec4 failure;
 attribute vec4 plate;
 attribute vec2 wall;
 varying vec3 materialPoint,world,facet,face,site;
 varying vec4 state;
 varying float flying;
 vec3 spin(vec3 v,vec3 axis,float a){
   return v*cos(a)+cross(axis,v)*sin(a)+axis*dot(axis,v)*(1.-cos(a));
 }
 void main(){
   vec3 p=(modelMatrix*vec4(position,1.)).xyz;
   vec3 center=(modelMatrix*vec4(plate.xyz,1.)).xyz;
   vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   vec3 flatN=normalize((vec4(normalMatrix*plate.xyz,0.)*viewMatrix).xyz);
   float rnd=plate.w;
   float age=failure.w-.084-.091*distance(failure.xyz,plate.xyz)-.036*rnd;
   float life=1.;
   flying=smoothstep(-.004,.044,age);
   if(wall.x>.5 && age<=.0){gl_Position=vec4(2.,2.,2.,1.);return;}
   if(age>0.){
     vec3 v=plate.xyz;
     vec3 axis=normalize(vec3(cos(rnd*37.),sin(rnd*27.31),cos(rnd*54.12))+.32*v);
     float phase=fract(82.4*rnd);
     vec3 radial=normalize(center-modelMatrix[3].xyz);
     vec3 body=(modelMatrix*vec4(failure.xyz,0.)).xyz;
     vec3 outward=normalize(body);
     vec3 speed=radial*(1.49+1.83*rnd)+axis*(.68+.81*phase);
     speed+=outward*(.24+.98*phase);
     speed.y+=1.24+.64*phase;
     float angle=age*(3.6+7.1*rnd)*(phase<.5?1.:-1.);
     float floorY=.085+.045*phase;
     float base=max(center.y-floorY,.0);
     float impact=(speed.y+sqrt(speed.y*speed.y+30.*base))/15.;
     float bounce=max(.0,age-impact);
     vec3 offset=speed*(1.-exp(-2.12*age))/2.12;
     offset.y=age*speed.y-7.5*age*age;
     if(age>impact){
       float rebound=(15.*impact-speed.y)*(.18+.18*rnd);
       offset.y=-base+max(0.,bounce*(rebound-7.5*bounce));
       angle-=bounce*3.1;
     }
     life=1.-smoothstep(.39+.16*phase,.68+.14*rnd,age);
     float size=(1.-(.39+.37*rnd)*smoothstep(0.,.182,age))*(.24+.76*life);
     p=center+offset+spin(p-center,axis,angle)*size;
     n=spin(n,axis,angle);
     flatN=spin(flatN,axis,angle);
   }
   face=n;facet=flatN;world=p;
   materialPoint=position;
   state=vec4(wall,rnd,life);
   site=plate.xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`;
const plateFrag =
  optics +
  `
 uniform sampler2D sceneMap;
 uniform vec2 screenSize;
 uniform float casting, stress;
 varying vec3 materialPoint,world,facet,face,site;
 varying vec4 state;
 varying float flying;
 void main(){
   if(world.y<.012 || state.w<.003)discard;
   float side=step(1.5,state.x), inside=step(.5,state.x)-side;
   vec3 eye=normalize(cameraPosition-world);
   vec3 n=normalize(face), plane=normalize(facet);
   float mu=abs(dot(n,eye)), f=1.-mu;
   float edge=smoothstep(.02,.78,f);
   vec3 p=materialPoint*1.56+vec3(7.,4.,6.);
   float low=grain(2.7*p),rough=grain(11.7*p+low);
   vec3 q=p+.045*vec3(low+rough,low-rough,rough);
   float frost=grain(q*26.4), bevel=grain(q*51.);
   vec3 axis=normalize(vec3(.76,1.02,-.34)+site*.54);
   float layers=dot(q,axis)*56.+.68*rough+.39*frost;
   float bands=pow(max(0.,cos(layers)),13.)*smoothstep(.41,.78,rough);
   float facets=step(.48,grain(p*3.94))-.5;
   vec3 bias=vec3(low-.5,rough-.5,.5-low);

   vec3 deepNormal=mix(n,plane*(1.-2.*inside),(.67+.22*flying)*(1.-side));
   vec3 lens=normalize(deepNormal+bias*.116+axis*(.061*facets+.028*bands));
   float fres=pow(1.-abs(dot(lens,eye)),2.);
   float crown=smoothstep(.37,.97,materialPoint.y);
   float base=1.-smoothstep(-.91,-.17,materialPoint.y);
   float cloudy=low*.57+rough*.54+frost*.28+bevel*.28;
   float snow=smoothstep(.91,1.34,cloudy+.29*base+.19*crown+.091*stress);
   float rime=smoothstep(.57+rough*.22,.98,f+.31*snow+.13*bevel);
   float rim=smoothstep(.82,1.,f);
   float grainIce=smoothstep(.73,.94,bevel)*smoothstep(.28,.82,rough);
   float misty=(.22+.78*edge)*snow;
   float profile=clamp(.032+.71*edge+.32*base+.24*crown+.07*low,0.,1.);
   float gleam=pow(max(0.,dot(lens,normalize(vec3(-.47,.76,.67)))),64.)*(.37+.72*rough);
   vec3 refl=reflect(-eye,lens);
   float glint=pow(max(.0,dot(refl,normalize(vec3(.67,.74,.11)))),32.);
   float cold=clamp(.53+.4*plane.y+.24*lens.x+.26*(low-.5)+.19*facets,.0,1.);
   float sweep=band(dot(materialPoint,vec3(.62,.83,.22))-.9*sin(.82*now+state.z*.48),.122);
   float entry=band(materialPoint.y+1.22-4.8*casting+.16*rough,.22);
   float pulse=0., halo=0.;
   for(int i=0;i<3;i++){
     float t=contacts[i].w;
     if(t<0.||t>.58)continue;
     float d=distance(materialPoint,contacts[i].xyz);
     pulse+=exp(-t*20.-d*d*31.);
     halo+=band(d,.28+.26*t)*exp(-t*6.);
   }
   vec2 uv=gl_FragCoord.xy/screenSize;
   vec2 bend=(viewMatrix*vec4(lens,0.)).xy;
   vec2 shift=(bend*.018+bias.xy*.011)*(profile+.92*flying+.39*side);
   shift.x*=screenSize.y/screenSize.x;
   vec2 st=clamp(uv-shift,.002,.998);
   vec3 transmitted=texture2D(sceneMap,st).rgb;
   transmitted.r=texture2D(sceneMap,clamp(st-shift*.12,.002,.998)).r;
   transmitted.b=texture2D(sceneMap,clamp(st+shift*.12,.002,.998)).b;
   vec3 air=texture2D(sceneMap,clamp(.5+.43*refl.xy,.002,.998)).rgb;
   vec3 tint=mix(vec3(.004,.021,.123),vec3(.055,.412,.72),cold);
   vec3 sky=vec3(.35,.77,1.);
   vec3 c=transmitted*vec3(.54,.82,.996)*(.82-.42*profile)+tint*(.23+.57*profile);
   c+=air*(.14+.36*fres)+sky*(.054*rough+.19*fres+.26*misty);
   c+=vec3(.81,.96,1.)*(.46*gleam+glint+.34*grainIce+.21*bands+.049*sweep);
   c=mix(c,vec3(.64,.91,1.09),clamp(.42*rime+.27*rim,.0,.82));
   // Broken plates transmit the courtyard through their broad faces. The
   // cross-grain of the thicker walls catches a narrow, blue-white glint.
   float key=clamp(.38+.44*dot(lens,normalize(vec3(-.58,.77,.26)))+
       .34*(state.z-.5)+.39*(low-.5)+.127*facets,.0,1.);
   float rimCut=smoothstep(.89,.998,state.y);
   float etch=smoothstep(.54,.96,grain(q*16.+.43*rough)+.14*bands);
   float wallLight=abs(refl.y);
   float caustic=pow(wallLight,8.)+pow(max(0.,dot(refl,normalize(vec3(-.68,.38,-.59)))),18.);
   vec3 solid=mix(vec3(.003,.022,.084),vec3(.086,.54,.92),key*key);
   solid+=transmitted*vec3(.31,.64,.93)*(.29+.42*(1.-profile))*(1.-.66*side);
   solid+=air*(.08+.38*fres)+sky*(.017+.078*low+.051*rough+.2*fres+.07*inside);
   solid*=vec3(.64,.81,1.);
   solid*=1.-.47*side;
   solid+=sky*(.52*rimCut+.29*grainIce+.29*bands+.62*side*(.23*etch+.74*pow(1.-state.y,7.)));
   solid+=vec3(.85,1.,1.07)*(.82*caustic+.41*gleam+.88*glint+.09*side*etch);
   c=mix(c,solid,flying);
   c+=vec3(.78,.94,1.05)*(1.26*pulse+.32*halo+.21*entry);
   float density=.088+.59*profile+.19*misty+.24*rime+.43*gleam+.23*halo+.27*entry;
   density=mix(density,.66+.136*side+.16*fres+.125*key,flying);
   float alpha=clamp(density,.0,.982)*state.w*coverage*smoothstep(.012,.15,world.y);
   gl_FragColor=vec4(c,alpha);
 }
`;

const mistVert = `
 varying vec3 inSpace,from;
 varying float height;
 void main(){
    inSpace=position;
    from=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    height=modelMatrix[3].y/length(modelMatrix[1].xyz);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;
const mistFrag =
  optics +
  `
 varying vec3 inSpace,from;
 varying float height;
 uniform float seed;
 mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   // Integrate chilled vapour through an ellipsoid enclosing the guard.
   // Flow is evaluated in 3D, with a descending current underneath the rim.
   vec3 ray=normalize(inSpace-from);
   float reach=-dot(inSpace,ray);
   float middle=length(inSpace+ray*reach);
   float dt=2.*reach/19.;
   float t=now*.61+seed;
   float broken=smoothstep(.024,.63,failure.w);
   float layer=0., sheen=0.;
   float jitter=.41+.18*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   mat2 spin=rotate(t*.43);
   float edge=smoothstep(.46,.96,middle);
   vec3 p=inSpace+ray*(dt*jitter);
   for(int j=0;j<19;j++,p+=ray*dt) {
     float bottom=p.y+height;
     if(bottom<=.015)continue;
     float r=length(p);
     if(r<.79)continue;
     vec3 q=p;
     q.xz=spin*p.xz;
     q.y+=.17*sin(3.4*q.x+t)+.11*cos(4.68*q.z-1.47*t)+.067*sin(8.5*q.x-5.3*q.z+2.*t);
     float lower=1.-smoothstep(-.6,.44,q.y);
     float flank=1.-smoothstep(.41,1.13,q.y);
     float reachAir=band(r-1.059-.177*broken,.117+.082*lower+.138*broken);
     float low=band(q.y+.67,.22)*band(r-1.167,.22);
     float fresh=0.;
     for(int k=0;k<3;k++){
       float age=contacts[k].w;
       if(age<0.||age>.82)continue;
       vec3 src=contacts[k].xyz*(1.+.39*age)-vec3(0.,.26*age,0.);
       fresh+=band(length(p-src),.134+.49*age)*exp(-3.7*age);
     }
     float mask=reachAir*(.14+.74*lower+.23*flank)+.73*low+5.71*fresh;
     if(mask<.012)continue;
     q.y+=.31*t+.63*broken;
     vec3 coord=q*vec3(2.26,5.36,2.62);
     float a=grain(coord);
     vec3 w=coord+vec3(a*.92,-a*1.16,a*.63);
     float b=grain(w*2.22-vec3(.33*t,.45*t,0.));
     float c=grain((w+.27*b)*5.28+vec3(.42*t,0.,.16*t));
     float fog=smoothstep(.417,.836,.51*a+.31*b+.27*c);
     float d=dt*fog*fog*mask*smoothstep(.0,.17,bottom);
     layer+=d;
     sheen+=d*(.38+.65*b+.23*c);
   }
   float weight=coverage*(1.-smoothstep(.38,1.04,failure.w));
   float amount=(1.-exp(-layer*(1.16+.38*broken)))*(.17+.83*edge);
   if(amount*weight<.003)discard;
   gl_FragColor=vec4(mix(vec3(.097,.31,.61),vec3(.75,.936,1.),clamp(sheen/(layer+.005)-.24,.0,1.)),weight*amount);
 }
`;

const crackVert = `
 attribute vec4 relief;
 uniform float clock;
 uniform vec4 failure;
 varying vec4 layer;
 varying vec3 ice,slant;
 varying float shown;
 void main(){
    vec3 spot=normalize(position);
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 normalAt=normalize(normalMatrix*spot);
    float view=dot(normalAt,normalize(-p.xyz));
    float breakTime=failure.w-.084-.091*distance(spot,failure.xyz);
    shown=(1.-smoothstep(.0,.048,breakTime))*mix(.22,1.,smoothstep(-.45,.1,view));
    layer=vec4(clock-relief.x,relief.yzw);
    ice=position;
    slant=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*p;
 }
`;
const crackFrag =
  optics +
  `
 varying vec4 layer;
 varying vec3 ice,slant;
 varying float shown;
 void main(){
   if(layer.x<0.||shown<.005)discard;
   float k=floor(layer.z+.5),v=layer.y, tint=layer.w;
   float grit=grain(91.*ice),chips=grain(43.*ice+.36*grit);
   float flake=smoothstep(.38,.77,grit*.59+.62*chips);
   float light=abs(dot(normalize(slant),normalize(vec3(-.56,.81,.21))));
   float value=.4*light+.38*tint+.22*chips;
   float gleam=exp(-layer.x*28.);
   vec3 chalk=vec3(.79,.957,1.14),blue=vec3(.038,.35,.68);
   vec3 abyss=vec3(.002,.026,.109);
   vec3 c;
   float alpha=.99;
   if(k==0.||k==4.||k==6.){
     // Torn frost on both banks of the cut. Pigment breaks up at the margin.
     float lip=smoothstep(.66,.93,v+.13*(grit-.5));
     float scrub=clamp(v*1.45+flake*.5+tint*.44-.54,0.,1.);
     alpha=scrub*(.29+.51*flake)+lip*.55;
     c=mix(blue,chalk,clamp(value*.89+.27*flake+.41*lip,.0,1.));
     c+=.72*lip*pow(light,5.);
   }else if(k==2.){
     c=abyss+.17*blue*grit;
   }else{
     float key=k==3.?1.:k==1.?.45:.28+1.23*tint;
     float plane=clamp(.16*value+key*(.19+.81*value)*v,0.,1.);
     c=mix(abyss,blue,clamp(plane*1.4,.0,1.));
     c=mix(c,chalk,smoothstep(.38,.92,plane));
     c+=chalk*(.17*flake+.67*pow(light,6.))*v;
     c+=blue*.19*pow(chips,3.);
   }
   c+=vec3(.69,.94,1.24)*gleam*(.55+v);
   gl_FragColor=vec4(c,min(1.,alpha)*coverage*shown);
 }
`;

export const icePlate = { vertexShader: plateVert, fragmentShader: plateFrag };
export const iceMist = { vertexShader: mistVert, fragmentShader: mistFrag };
export const iceRelief = { vertexShader: crackVert, fragmentShader: crackFrag };

const chipVert = `
 attribute vec4 chip;
 uniform vec4 contacts[3];
 varying vec3 clarity;
 varying float weight;
 void main(){
    vec4 contact=contacts[int(chip.x)];
    float t=contact.w;
    if(t<0.||t>.55){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 n=normalize((vec4(normalMatrix*contact.xyz,0.)*viewMatrix).xyz);
    vec3 u=normalize(cross(n,abs(n.y)<.89?vec3(0.,1.,0.):vec3(0.,0.,1.)));
    vec3 v=cross(n,u);
    float seed=fract(chip.z+dot(contact.xyz,vec3(3.11,1.54,2.01)));
    float a=chip.y+contact.y*12.;
    vec3 across=u*cos(a)+v*sin(a);
    vec3 right=cross(across,n);
    float angle=5.75*seed+t*(8.+21.*seed);
    vec3 up=cos(angle)*n+sin(angle)*across;
    mat3 spin=mat3(right,cross(up,right),up);
    vec3 p=(modelMatrix*vec4(contact.xyz,1.)).xyz;
    vec3 vel=across*(.79+2.79*seed)+n*(.95+2.18*fract(seed*6.479));
    p+=vel*(1.-exp(-2.6*t))/2.6;
    p.y+=t*(1.09-6.9*t);
    weight=(1.-smoothstep(.16+.12*seed,.39+.15*seed,t))*smoothstep(.012,.124,p.y);
    p+=spin*position*chip.w*(.46+.54*weight);
    vec3 facet=spin*normal;
    float diffuse=dot(facet,normalize(vec3(-.49,.84,.56)))*.5+.5;
    float shine=abs(dot(facet,normalize(cameraPosition-p)));
    clarity=mix(vec3(.023,.16,.36),vec3(.41,.83,1.11),diffuse);
    clarity+=vec3(.97,1.,1.1)*(pow(1.-shine,3.)+pow(diffuse,6.)+.62*exp(-t*12.));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`;
const chipFrag = `
 varying vec3 clarity;
 varying float weight;
 void main(){
   gl_FragColor=vec4(clarity,weight*.92);
 }
`;

export const iceChips = { vertexShader: chipVert, fragmentShader: chipFrag };
