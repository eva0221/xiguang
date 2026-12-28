'use strict'
// Same convex solids for photons and sight rays. Sunlight travels down world Y.
const inradius=Math.SQRT1_2*(1-margin)
const optics=`
precision highp float;
precision highp int;
uniform vec4 frame[48];
const vec3 ground=vec3(0,1,0);
uniform vec3 bore[32];
uniform bool paired,printing;
bool seal=false;
uniform vec3 cutZ[16];
uniform vec2 slopes;
float slope(float x){return x<0.?slopes.x:slopes.y;}
uniform float height,boreScale;
const vec3 sun=vec3(0,-1,0),S=vec3(1,0,0),T=vec3(0,0,1);
const float span=11.;
uniform int held;
const float R=${inradius}, H=${halfThickness};
const float eta=1.516;
const vec3 edges[3]=vec3[3](vec3(-1,0,0),vec3(.5,.8660254,0),vec3(.5,-.8660254,0));
const vec3 dye[4]=vec3[4](vec3(1.61,4.72,.43),vec3(7.65,.03,1.56),vec3(.06,6.85,3.32),vec3(.08,1.09,4.76));
mat3 basis(int i){
 vec3 u=frame[i*3+2].xyz,n=frame[i*3+1].xyz;
 return mat3(u,cross(n,u),n);
}
// Two half-planes make a concave crease, parallel to Z.
float floorT(vec3 p,vec3 d){
 float t=100.;
 for(int i=-1;i<=1;i+=2){
  vec3 n=vec3(-float(i)*slope(float(i)),1,0);
  if(dot(n,d)<-.0001)t=min(t,(-height-dot(p,n))/dot(d,n));
 }
 return t;
}
vec2 uvLight(vec3 p){return vec2(dot(p,S),dot(p,T))/span+.5;}
float noise(vec2 v){
 vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
// Intersect 2 large faces, 3 sides and six chamfer planes by interval clipping.
void clipFace(vec3 p,vec3 d,vec3 n,float h,inout float lo,inout float hi,inout vec3 a,inout vec3 b){
 float den=dot(n,d),v=h-dot(p,n);
 if(abs(den)<.000001){if(v<0.)hi=-1.;return;}
 float t=v/den;
 if(den<0.){if(t>lo){lo=t;a=n;}}
 else if(t<hi){hi=t;b=n;}
}
// Clip a convex plate against the two coaxial walls of an annular drill.
vec2 roots(vec3 p,vec3 d,float r){
 float A=dot(d,d),B=dot(p,d),C=dot(p,p)-r*r;
 if(A<1e-9)return C<0.?vec2(-1e4,1e4):vec2(1e4,-1e4);
 float D=B*B-A*C;
 if(D<=0.)return vec2(1e4,-1e4);
 return (-B+vec2(-1,1)*sqrt(D))/A;
}
bool slab(vec3 p,vec3 d,bool inside,out float t,out vec3 normal,int id){
 float lo=-1e4,hi=1e4;vec3 a=vec3(0),b=a;
 clipFace(p,d,vec3(0,0,1),H,lo,hi,a,b);
 clipFace(p,d,vec3(0,0,-1),H,lo,hi,a,b);
 for(int k=0;k<3;k++)clipFace(p,d,edges[k],R,lo,hi,a,b);
 if(lo>hi||hi<.00005)return false;
 for(int k=0;k<3;k++){
  clipFace(p,d,edges[k]+vec3(0,0,4.6),R+4.6*H-.081,lo,hi,a,b);
  clipFace(p,d,edges[k]-vec3(0,0,4.6),R+4.6*H-.081,lo,hi,a,b);
 }
 if(lo>=hi)return false;
 mat3 m=basis(id);
 vec3 axis=bore[id*2],q=m*p+frame[3*id].xyz-bore[id*2+1],v=m*d;
 // Each drill is fixed in the original piece coordinates. A turn
 // carries its two covectors (including the wall normals) with it.
 vec3 bx=cross(axis,cutZ[id]);
 if(printing){
  // Subtract both halves of a bent slit in the rotating pane's rest frame.
  for(int h=0;h<2;h++){
   if(seal)break;
   float side=(dot(v,bx)>=0.)==(h==0)?-1.:1.;
   vec3 across=side*bx,depth=cutZ[id]-.60*across;
   float start=-1e4,end=1e4;
   vec3 enter=vec3(0),leave=enter;
   clipFace(q,v,-across,0.,start,end,enter,leave);
   clipFace(q,v,across,1.81,start,end,enter,leave);
   clipFace(q,v,depth,-.43,start,end,enter,leave);
   clipFace(q,v,-depth,.67,start,end,enter,leave);
   if(start>=end)continue;
   if(inside){
    if(start>.00005&&start<hi){hi=start;b=-normalize(enter)*m;}
   }else if(start<=max(0.,lo)&&end>max(0.,lo)){
    lo=end;a=-normalize(leave)*m;
   }
  }
 }else for(int h=0;h<2;h++){
  if(!paired&&h>0)break;
  vec3 u,w,U=vec3(0),W=vec3(0);
  if(paired){
   // Non-overlapping elliptical tubes, processed in ray order.
   float side=(dot(v,bx)>=0.)==(h==0)?-1.:1.;
   U=bx;
   W=.9*cutZ[id]-(side<0.?-.30:.63)*bx;
   u=vec3(dot(q,U)-side*.68,dot(q,W)+.16,0);
  }else{
   // Fixed elliptical cut in the pane's own coordinates, independent of the camera.
   U=bx;
   W=boreScale*cutZ[id];
   u=vec3(dot(q,U),dot(q,W),0);
  }
  w=vec3(dot(v,U),dot(v,W),0);
  vec2 outer=roots(u,w,paired?.68:1.22),inner=roots(u,w,paired?.37:.71);
  for(int k=0;k<2;k++){
   if(k==1&&inner.x>=inner.y)break;
   float start=k==0?outer.x:inner.y;
   float end=k==0&&inner.x<inner.y?inner.x:outer.y;
   if(start>=end)continue;
   if(inside){
    if(start>.00005&&start<hi){
     vec3 r=u+w*start;
     hi=start;b=(k==0?-1.:1.)*((r.x*U+r.y*W)*m);
    }
   }else if(start<=max(0.,lo)&&end>max(0.,lo)){
    vec3 r=u+w*end;
    lo=end;a=(k==0&&inner.x<inner.y?1.:-1.)*((r.x*U+r.y*W)*m);
   }
  }
 }
 t=inside?hi:lo;normal=normalize(inside?-b:a);
 return lo<hi&&t>.00005;
}
int first(vec3 p,vec3 d,inout float dist,out vec3 n){
 int id=-1;
 for(int i=0;i<16;i++){
  vec3 q=p-frame[3*i].xyz;
  float b=dot(q,d);
  if(b>1.4||dot(q,q)-b*b>4.*R*R+H*H)continue;
  mat3 m=basis(i);
  float t;vec3 f;
  if(slab(q*m,d*m,false,t,f,i)&&t<dist){id=i;dist=t;n=m*f;}
 }
 return id;
}
float fresnel(vec3 d,vec3 n){
 float x=1.-clamp(-dot(d,n),0.,1.);
 return .042+.958*x*x*x*x*x;
}
// Follow internal reflection until the ray exits, or discard trapped energy.
bool traverse(int id,inout vec3 p,inout vec3 d,vec3 n,inout vec3 energy){
 mat3 m=basis(id);
 vec3 c=frame[3*id].xyz;
 d=refract(d,n,1./eta);
 if(abs(dot(n,m[2]))>.999)energy*=exp(-dye[id/4]*.072/abs(dot(d,n)));
 for(int j=0;j<12;j++){
  float t;vec3 g;
  if(!slab((p-c)*m,d*m,true,t,g,id))return false;
  // Lightly tinted substrate. The main dye is on the two broad faces.
  energy*=exp(-dye[id/4]*t*.035);
  p+=t*d;
  vec3 normal=m*g;
  vec3 outDir=refract(d,normal,eta);
  if(dot(outDir,outDir)>.5){
   if(abs(g.z)>.999)energy*=exp(-dye[id/4]*.072/abs(dot(d,normal)));
   energy*=1.-fresnel(-outDir,-normal);
   d=normalize(outDir);p+=.0002*d;return true;
  }
  d=reflect(d,normal);
 }
 return false;
}
`
const photon=optics+`
uniform float grid,seed;
out vec4 power;

void main(){
 gl_PointSize=4.;
 gl_Position=vec4(2,2,0,1);
 int ray=gl_VertexID;
 vec2 cell=vec2(ray%int(grid),ray/int(grid));
 vec2 jitter=fract(.5+seed*vec2(.055627,.041785));
 vec2 plane=((cell+jitter)/grid-.5)*span;
 vec3 p=plane.x*S+plane.y*T;
 float angle=6.2831853*noise(cell+seed+123.);
 vec3 d=normalize(sun+(paired?.0025:.006)*sqrt(noise(cell+seed+47.))*(S*cos(angle)+T*sin(angle)));
 // Anchor samples on the receiver so the unobstructed beam is uniform.
 p.y=-height+abs(p.x)*slope(p.x);
 p-=d*max(1.,dot(p,d)+5.);
 vec3 E=vec3(1.);
 for(int j=0;j<6;j++){
  float t=floorT(p,d);
  vec3 n;int id=first(p,d,t,n);
  if(id<0){
   if(t>=100.||t<0.)return;
   gl_Position=vec4(uvLight(p+t*d)*2.-1.,0,1);
   // Alpha stores only light that has actually encountered glass.
   power=vec4(E,j==0?0.:dot(E,vec3(.2126,.7152,.0722)));
   return;
  }
  // Selection filter follows photons crossing the picked pane.
  if(held>=0&&int(frame[id*3].w)==held)E*=.28;
  p+=d*t;
  if(noise(cell+seed+float(j)*8.3+79.)<fresnel(d,n)){
   d=reflect(d,n);p+=.0002*d;
  }else if(!traverse(id,p,d,n,E))return;
 }
}`
const deposit=`precision highp float;
in vec4 power;

layout(location=0) out vec4 pixel;

void main(){
 vec2 r=gl_PointCoord-.5;
 float w=max(0.,1.-4.*dot(r,r));
 float weight=w*w*(3./12.5663706);
 pixel=power*weight;

}`
const screen=`void main(){
 gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`
const printUniforms=`
uniform sampler2D negative;
uniform vec2 stretch;
float ratio(float x){return x<0.?stretch.x:stretch.y;}
float traceAt(vec2 xz){return texture(negative,xz/5.+.5).r;}
`
const observe=optics+printUniforms+`
uniform vec3 viewport,glassView;
uniform mat3 eye;
uniform sampler2D photons;
uniform bool folding;
uniform float glint;
float warmth(float x){
 float d=x-(glint-.43)*9.;
 return smoothstep(0.,.21,glint)*(1.-smoothstep(.52,1.,glint))*(.45+1.35*exp(-d*d*.8));
}
uniform int taps;
uniform float samples;
out vec4 pixel;
${studio}
vec3 paper(vec3 p,bool receiver){
 vec2 uv=uvLight(p);
 vec2 edge=abs(uv-.5);
 float reliable=1.-smoothstep(.445,.493,max(edge.x,edge.y));
 vec2 l=vec2(.93/float(textureSize(photons,0).x),0);
 vec4 flux=texture(photons,uv)*4.;
 flux+=(texture(photons,uv+l)+texture(photons,uv-l)+
   texture(photons,uv+l.yx)+texture(photons,uv-l.yx))*2.;
 flux+=texture(photons,uv+l.xx)+texture(photons,uv-l.xx)+
  texture(photons,uv+l-l.yx)+texture(photons,uv-l+l.yx);
 vec3 direct=mix(vec3(1.),flux.rgb/(16.*samples),reliable);
 float r=dot(p.xz,p.xz);
 vec3 sky=vec3(.265,.32,.33);
 vec3 light=vec3(1.025,.975,.88)*exp(-r*.0038);
 float fiber=noise(floor(p.xz*147.));
 float fold=slope(p.x);
 float side=folding?0.:fold*(p.x<0.?-.18:.12);
 vec3 base=(sky+direct*light*inversesqrt(1.+fold*fold))*(1.+side)*(.94+.12*fiber);
 if(receiver){
  float clearLight=max(0.,dot(direct,vec3(.2126,.7152,.0722))-reliable*flux.a/(16.*samples));
  vec3 pigment=max(vec3(0.),direct-clearLight);
  vec3 irradiance=sunlight(r)*clearLight+pigment*.64*exp(-.16*r-.004*r*r);
  base=(room(r)+irradiance*inversesqrt(1.+fold*fold))*(1.+side)*(.974+.052*fiber);
 }
 if(printing&&stretch.x>0.){
  vec2 q=vec2(p.x*ratio(p.x),p.z);
  vec2 d=vec2(.035,0);
  float ink=(4.*traceAt(q)+traceAt(q+d)+traceAt(q-d)+traceAt(q+d.yx)+traceAt(q-d.yx))/8.;
  base+=ink*vec3(1.33,.82,.41);
 }
 if(glint>0.){
  float energy=texture(photons,uv).a*reliable/samples;
  base+=energy*(receiver?exp(-.004*r*r):1.)*warmth(p.x)*vec3(2.7,1.06,.12)*inversesqrt(1.+fold*fold);
 }
 return base;
}
// Specular environment: bright strip windows in the studio dome.
vec3 outside(vec3 p,vec3 d){
 float t=floorT(p,d);if(t<100.)return paper(p+t*d,false);
 float b=dot(p,d);
 vec3 w=p+d*(sqrt(b*b+81.-dot(p,p))-b);
 float x=dot(w,vec3(.79,-.47,.39)), y=dot(w,ground);
 float arch=1.-smoothstep(4.5,4.8,abs(y-4.8));
 float pane=abs(mod(x+1.6,3.2)-1.6);
 float strip=1.-smoothstep(.56,.68,pane);
 float rim=1.-smoothstep(.015,.29,abs(pane-.95));
 float spot=pow(max(dot(d,-sun),0.),400.);
 return vec3(.23,.30,.34)+arch*(strip*5.6+rim*9.)*vec3(1.,.99,.94)+spot*85.;
}
// In chapter four the paper stays in its reading view while the glass is inspected.
vec3 background(vec2 xy){
 vec3 p=eye*vec3(xy,10.);
 return paper(p-floorT(p,-eye[2])*eye[2],true)+haze();
}
vec3 observeRay(vec2 xy,vec2 bg){
 vec3 p=eye*vec3(xy,printing?3.3:10.);
 vec3 d=-eye[2],E=vec3(1),sum=vec3(0);
 for(int j=0;j<6;j++){
  float t=floorT(p,d);
  vec3 n;int id=first(p,d,t,n);
  if(j==0&&id<0)return background(bg);
  if(id<0)return sum+E*outside(p,d);
  if(held>=0&&int(frame[id*3].w)==held)E*=.48;
  p+=d*t;
  float f=fresnel(d,n);
  sum+=E*f*outside(p,reflect(d,n));
  if(glint>0.)sum+=E*f*warmth(p.x)*vec3(11.,4.5,.48);
  E*=1.-f;
  if(!traverse(id,p,d,n,E))break;
 }
 return sum;
}
void main(){
 vec2 xy=(gl_FragCoord.xy-glassView.xy)/glassView.z;
 vec2 bg=(gl_FragCoord.xy-viewport.xy)/viewport.z;
 vec3 c=vec3(0);
 if(dot(xy,xy)<10.1){
  vec2 d=taps==1?vec2(0):taps==2?vec2(.25):vec2(.25,.50);
  for(int i=0;i<4;i++){
   c+=observeRay(xy+d/glassView.z,bg+d/viewport.z)/float(taps);
   if(i+1>=taps)break;
   d=taps==2?-d:vec2(-d.y,d.x);
  }
 }else c=background(bg);
 // Photographic shoulder, followed by a display transfer.
 c=1.-exp(-c*1.65);
 pixel=vec4(pow(c,vec3(.5)),1.);
}`
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true})
if(!gl||!gl.getExtension('EXT_color_buffer_float')){
 document.body.textContent='请在支持 WebGL 2 浮点渲染的浏览器打开。'
 throw Error('Floating point WebGL2 required')
}
function program(v,f){
 const obj=gl.createProgram()
 for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
  const shader=gl.createShader(kind)
  gl.shaderSource(shader,'#version 300 es\n'+src)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(obj,shader)
 }
 gl.linkProgram(obj)
 if(!gl.getProgramParameter(obj,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(obj))
 return obj
}
const scatter=program(photon,deposit),display=program(screen,observe)
// Test unobstructed paths through the same solids, before scattering.
const probe=program(screen,optics+`
out vec4 pixel;
void main(){
 float angle=gl_FragCoord.x*6.2831853/128.;
 float r=.80+.16*floor(gl_FragCoord.y);
 vec3 p=vec3(cos(angle)*r,4.,sin(angle)*r/boreScale),n;
 float t=floorT(p,sun);
 pixel=vec4(first(p,sun,t,n)<0?1.:0.);
}`)
// Sample immediately above and below the shadow edge at the crease.
// At yaw zero, screen up = y*cos(pitch) - z*sin(pitch).
const rim=program(screen,optics+`
uniform vec2 viewUp;
out vec4 pixel;
void main(){
 float extent=${b};
 float x=(gl_FragCoord.x/64.-1.)*extent*.94;
 float rise=abs(x)*slope(x);
 float dz=gl_FragCoord.y<1.?-.16:.16;
 float z=-extent+(rise*viewUp.x+dz)/viewUp.y;
 vec3 p=vec3(x,4.,z),n;
 float t=floorT(p,sun);
 bool openRay=first(p,sun,t,n)<0;
 pixel=vec4(openRay==(dz<0.)?1.:0.);
}`)
// Back-project samples on both sides of the crease. Test clear light
// inside each white band and glass in the middle and outside it.
// Back-project two bright bands and their dark margins onto the folded sheet.
const circles=program(screen,optics+`
uniform vec2 viewUp;
out vec4 pixel;
void main(){
 float side=gl_FragCoord.x<64.?-1.:1.;
 float angle=mod(gl_FragCoord.x,64.)*6.2831853/64.;
 int row=int(gl_FragCoord.y);
 float radius=row==0?.24:row==1?.45:row==2?.60:.79;
 float x=side*(.68+radius*cos(angle));
 // Each page lifts its own centre. Test roundness without requiring equal heights.
 float lift=.68*(slope(side)*viewUp.x-(side < 0. ? .30 : .63));
 float z=(abs(x)*slope(x)*viewUp.x-.16-lift-radius*sin(angle))/viewUp.y;
 vec3 p=vec3(x,4.,z),n;
 float t=floorT(p,sun);
 bool openRay=first(p,sun,t,n)<0;
 pixel=vec4(openRay==(row==1||row==2)?1.:0.);
}`)
// A photographic print records only unobstructed rays passing through cut glass.
const expose=program(screen,optics+`
out vec4 pixel;
void main(){
 vec2 xz=(gl_FragCoord.xy/384.-.5)*5.;
 vec3 p=vec3(xz.x,4.,xz.y),n;
 float t=floorT(p,sun);
 bool clear=first(p,sun,t,n)<0;
 seal=true;
 pixel=vec4(clear&&first(p,sun,t,n)>=0?1.:0.);
}`)
const printBuffer=gl.createFramebuffer(),negative=gl.createTexture()
gl.activeTexture(gl.TEXTURE1)
gl.bindTexture(gl.TEXTURE_2D,negative)
gl.texStorage2D(gl.TEXTURE_2D,1,gl.R8,384,384)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
gl.bindFramebuffer(gl.FRAMEBUFFER,printBuffer)
// Sample live rays separately so a new turn cannot overwrite the dried print.
const liveSlit=gl.createRenderbuffer()
gl.bindRenderbuffer(gl.RENDERBUFFER,liveSlit)
gl.renderbufferStorage(gl.RENDERBUFFER,gl.R8,384,384)
gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,liveSlit)
gl.activeTexture(gl.TEXTURE0)
let bands=null
function slitSampler(){
 gl.bindFramebuffer(gl.FRAMEBUFFER,printBuffer)
 gl.viewport(0,0,384,384)
 use(expose)
 gl.drawArrays(gl.TRIANGLES,0,3)
 // Measure centre lines of the exposed slits once, before either page moves.
 const pixels=new Uint8Array(384*384*4)
 gl.readPixels(0,0,384,384,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 function centre(x){
  const col=Math.floor((x/5+.5)*384)
  let count=0,sum=0
  for(let j=0;j<384;j++)if(pixels[4*(384*j+col)]){count++;sum+=j+.5}
  return count>=9?(sum/count/384-.5)*5:null
 }
 return centre
}
// A fold never changes which vertical rays pass through the glass.
let beamSides=[]
function levelBeam(){
 const centre=slitSampler(),origin=centre(0)
 beamSides=[-1,1].map(side=>{
  const heights=[]
  if(origin!==null)for(let j=1;j<=34;j++){
   const x=.05*j,z=centre(side*x)
   if(z!==null)heights.push([x,Math.sin(paperPitch)*(z-origin)])
  }
  return angle=>{
   const rise=Math.cos(paperPitch)*Math.tan(angle)
   let hits=0
   for(const [x,h] of heights)if(Math.abs(rise*x-h)<.155)hits++
   return hits>=30
  }
 })
 return beamSides.every((fits,i)=>fits(pages[i]))
}
function measurePrint(){
 const centre=slitSampler(),origin=centre(.04)
 bands=null
 if(origin===null)return
 const slopes=[]
 for(const side of [-1,1]){
  let count=0,xx=0,xz=0
  for(let j=1;j<=34;j++){
   const x=.05*j,z=centre(side*(x+.04))
   if(z===null)continue
   count++;xx+=x*x;xz+=x*(z-origin)
  }
  if(count<31)return
  slopes.push(xz/xx)
 }
 bands={origin,slopes}
 // Only a continuous, usable trace on flat paper can dry. The same
 // measured rays must be capable of crossing after the pages lift.
 if(!exposure&&pages.every(v=>v===0)&&crossed(bands,[1.13,1.13])){
  gl.activeTexture(gl.TEXTURE1)
  gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,384,384)
  gl.activeTexture(gl.TEXTURE0)
  exposure={...bands,at:paperMoves.length}
 }
}
function crossed(print=exposure,angles=pages){
 if(!bands||!print||Math.abs(bands.origin-print.origin)>.10)return false
 const live=[],ink=[]
 for(let i=0;i<2;i++){
  const rise=Math.cos(paperPitch)*Math.tan(angles[i])
  live[i]=rise-Math.sin(paperPitch)*bands.slopes[i]
  ink[i]=rise-Math.sin(paperPitch)*print.slopes[i]/Math.cos(angles[i])
  if(live[i]-ink[i]<.32)return false
 }
 return Math.abs(live[0]+ink[1])<.17&&Math.abs(live[1]+ink[0])<.17
}
const buffer=gl.createFramebuffer(),map=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,map)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0)
const loc=(p,k)=>gl.getUniformLocation(p,k)
let samples=0,resolution=0
function use(p){
 gl.useProgram(p)
 if(p===display)gl.uniform1i(loc(p,'folding'),folding)
 gl.uniform1i(loc(p,'paired'),combined)
 gl.uniform1i(loc(p,'printing'),imprint)
 if(p===display){
  gl.uniform1i(loc(p,'negative'),1)
  gl.uniform2f(loc(p,'stretch'),exposure?1/Math.cos(pages[0]):0,exposure?1/Math.cos(pages[1]):0)
 }
 gl.uniform3fv(loc(p,'cutZ'),cutZ)
 gl.uniform1f(loc(p,'boreScale'),folding?1:Math.sin(start[1]))
 gl.uniform1i(loc(p,'held'),drag?.i??-1)
 gl.uniform4fv(loc(p,'frame'),frames)
 gl.uniform3fv(loc(p,'bore'),bores)
 gl.uniform1f(loc(p,'height'),sheetDepth)
 gl.uniform2f(loc(p,'slopes'),Math.tan(folding?pages[0]:fold),Math.tan(folding?pages[1]:fold))
}
function openPaths(){return probeCount(probe,3)}
function circlesAligned(){return probeCount(circles,4)>=485}
function shadowAligned(){
 // Allow narrow seams between the panes.
 return probeCount(rim,2)>=248&&openPaths()===384
}
function probeCount(shader,rows){
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.viewport(0,0,128,rows)
 use(shader)
 if(shader===rim||shader===circles)gl.uniform2f(loc(shader,'viewUp'),Math.cos(pitch),Math.sin(pitch))
 gl.drawArrays(gl.TRIANGLES,0,3)
 const data=new Uint8Array(128*rows*4)
 gl.readPixels(0,0,128,rows,gl.RGBA,gl.UNSIGNED_BYTE,data)
 let count=0
 for(let i=0;i<data.length;i+=4)if(data[i])count++
 return count
}
function light(moving,previewGrid=0){
 quality.submit()
 const size=previewGrid|| (moving?quality.profile.move:quality.profile.still)
 gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
 if(resolution!==size){
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,size,size,0,gl.RGBA,gl.HALF_FLOAT,null)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Light map incomplete')
  resolution=size;samples=0
 }
 gl.viewport(0,0,size,size)
 if(!samples)gl.clear(gl.COLOR_BUFFER_BIT)
 use(scatter)
 gl.uniform1f(loc(scatter,'grid'),size)
 gl.uniform1f(loc(scatter,'seed'),samples*13.57+.27)
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
 gl.drawArrays(gl.POINTS,0,size*size)
 gl.disable(gl.BLEND)
 samples++
}
function draw(){
 quality.submit()
 const ratio=quality.ratio
 const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.viewport(0,0,w,h)
 use(display)
 gl.uniform1i(loc(display,'taps'),quality.profile.aa)
 gl.uniform1f(loc(display,'glint'),glint)
 gl.uniform3f(loc(display,'viewport'),centerX*ratio,h-centerY*ratio,scale*ratio)
 gl.uniform3f(loc(display,'glassView'),centerX*ratio,h-glassY*ratio,glassScale*ratio)
 const eye=new T.Matrix3().setFromMatrix4(camera.matrixWorld)
 gl.uniformMatrix3fv(loc(display,'eye'),false,eye.elements)
 gl.uniform1f(loc(display,'samples'),samples)

 gl.drawArrays(gl.TRIANGLES,0,3)
}
