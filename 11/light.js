'use strict'
// Same convex solids for photons and sight rays. Sunlight travels down world Y.
const inradius=Math.SQRT1_2*(1-margin)

const optics=`
precision highp float;
precision highp int;
uniform vec4 frame[48];
const vec3 ground=vec3(0,1,0);
uniform vec4 lens[48];
uniform highp sampler2DArray cuts;
uniform float focalDepth;
uniform bool flatGlass;
uniform float height,slope;
const vec3 sun=vec3(0,-1,0),S=vec3(1,0,0),T=vec3(0,0,1);
const float span=11.;
uniform int held;
const float R=${inradius}, H=${halfThickness};
const float eta=${eta};
const vec3 edges[3]=vec3[3](vec3(-1,0,0),vec3(.5,.8660254,0),vec3(.5,-.8660254,0));
const vec3 dye[4]=vec3[4](vec3(1.61,4.72,.43),vec3(7.65,.03,1.56),vec3(.06,6.85,3.32),vec3(.08,1.09,4.76));
mat3 basis(int i){
 vec3 u=frame[i*3+2].xyz,n=frame[i*3+1].xyz;
 return mat3(u,cross(n,u),n);
}
float floorT(vec3 p,vec3 d){
 float den=d.y+slope*d.x;
 return den<-.0001?(-height-p.y-slope*p.x)/den:100.;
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
bool slab(vec3 p,vec3 d,bool inside,out float t,out vec3 normal,int id){
 float lo=-1e4,hi=1e4;vec3 a=vec3(0),b=a;

 clipFace(p,d,vec3(0,0,-1),H,lo,hi,a,b);
 for(int k=0;k<3;k++)clipFace(p,d,edges[k],R,lo,hi,a,b);
 if(lo>hi||hi<.00005)return false;
 for(int k=0;k<3;k++){

  clipFace(p,d,edges[k]-vec3(0,0,4.6),R+4.6*H-.081,lo,hi,a,b);
 }
 if(lo>=hi)return false;
 // The exit side of each of the six curved corner panes is the union of the original
 // flat support and a convex cap. Intersect both and merge their intervals.
 float L=lo,U=hi;vec3 A=a,B=b;
 clipFace(p,d,vec3(0,0,1),H,lo,hi,a,b);
 for(int k=0;k<3;k++)
  clipFace(p,d,edges[k]+vec3(0,0,4.6),R+4.6*H-.081,lo,hi,a,b);
 if(id<8&&id%4!=0&&!flatGlass){
  mat3 axes=transpose(mat3(lens[3*id].xyz,lens[3*id+1].xyz,lens[3*id+2].xyz));
  bool side=id%4==1;
  vec3 u=vec3(id<4?1.:-1.,0,0)*axes;u.z=0.;
  vec3 v=vec3(0,0,id%4==3?-1.:1.)*axes;v.z=0.;
  vec2 center=vec2(abs(lens[3*id].w),side?1.3:abs(lens[3*id+2].w));
  clipFace(p,d,vec3(0,0,1),.48,L,U,A,B);
  // Intersect the convex height field by clipping with successive tangent planes.
  for(int it=0;it<5;it++){
   if(L>=U)break;
   float at=inside?U:L;
   vec3 r=p+d*at;
   vec2 uv=(vec2(dot(r,u),dot(r,v))+center)/${stock};
   vec3 h=textureLod(cuts,vec3(uv,side?1.:0.),0.).xyz;
   vec3 grad=vec3(0,0,1)-h.y*u-h.z*v;
   float error=r.z-h.x;
   if(error<.00001)break;
   clipFace(p,d,grad,dot(grad,r)-error,L,U,A,B);
  }
  if(L<U&&U>.00005){
   if(lo>=hi||hi<=.00005||U<lo){lo=L;hi=U;a=A;b=B;}
   else if(L<=hi){
    if(L<lo){lo=L;a=A;}
    if(U>hi){hi=U;b=B;}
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
  if(b>1.43||dot(q,q)-b*b>4.*R*R+.08)continue;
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
// Curved broad faces carry the same dye as the flat faces. Bevels remain clear.
bool tinted(float nz){
 return abs(nz)>.94 && abs(abs(nz)-4.6/sqrt(1.+4.6*4.6))>.00001;
}
// Follow internal reflection until the ray exits, or discard trapped energy.
bool traverse(int id,inout vec3 p,inout vec3 d,vec3 n,inout vec3 energy){
 mat3 m=basis(id);
 vec3 c=frame[3*id].xyz;
 d=refract(d,n,1./eta);
 if(tinted(dot(n,m[2])))energy*=exp(-dye[id/4]*.072/abs(dot(d,n)));
 for(int j=0;j<12;j++){
  float t;vec3 g;
  if(!slab((p-c)*m,d*m,true,t,g,id))return false;
  // Lightly tinted substrate. The main dye is on the two broad faces.
  energy*=exp(-dye[id/4]*t*.035);
  p+=t*d;
  vec3 normal=m*g;
  vec3 outDir=refract(d,normal,eta);
  if(dot(outDir,outDir)>.5){
   if(tinted(g.z))energy*=exp(-dye[id/4]*.072/abs(dot(d,normal)));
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

out vec4 power,parts;

void main(){
 gl_PointSize=4.;
 gl_Position=vec4(2,2,0,1);
 int ray=gl_VertexID;
 vec2 cell=vec2(ray%int(grid),(ray/int(grid))%int(grid));
 vec2 jitter=fract(.5+seed*vec2(.055627,.041785));
 vec2 plane=((cell+jitter)/grid-.5)*span;
 vec3 p=plane.x*S+plane.y*T;
 float angle=6.2831853*noise(cell+seed+123.);
 bool fill=ray>=int(grid*grid);
 vec3 d=normalize(sun+(fill?.028:.006)*sqrt(noise(cell+seed+47.))*(S*cos(angle)+T*sin(angle)));
 // Anchor samples on the receiver so the unobstructed beam is uniform.
 p.y=-height-slope*p.x;
 p+=d*((4.-p.y)/d.y);
 // Lamp plane at y=4, upstream of every glass surface.
 vec2 lamp=p.xz;
 vec2 side=vec2(abs(lamp.x),lamp.y);
 float outer=length((side-vec2(1.59,0.))/vec2(.19,.56));
 float inner=length((abs(lamp)-vec2(.51,1.29))/vec2(.43,.16));
 vec3 beam=(lamp.x<0.?vec3(3.6,7.4,3.8):vec3(9.4,4.1,2.9))*(1.9*exp(-pow(outer,4.))+2.8*exp(-pow(inner,4.)));

 vec3 E=fill?vec3(.10+.90*smoothstep(1.85,3.25,length(lamp))):beam;
 if(max(E.x,max(E.y,E.z))<.0001)return;
 int owner=-1;
 for(int j=0;j<6;j++){
  float t=floorT(p,d);
  vec3 n;int id=first(p,d,t,n);
  if(id<0){
   if(t>=100.||t<0.)return;
   gl_Position=vec4(uvLight(p+t*d)*2.-1.,0,1);
   // Measure the incident light independently of fill and of the grip preview.
   float flux=fill?0.:dot(E,vec3(.2126,.7152,.0722));
   parts=vec4(0.);
   if(!fill)parts.rgb=E;
   // Temporary optical isolation. Identify beams by their final transmitting corner.
   if(held>=0)E*=j==0?.49:(owner==held?1.:.045);
   power=vec4(E,j==0?0.:flux);
   return;
  }
  p+=d*t;
  if(noise(cell+seed+float(j)*8.3+79.)<fresnel(d,n)){
   d=reflect(d,n);p+=.0002*d;
  }else{
   if(!traverse(id,p,d,n,E))return;
   int tip=int(frame[id*3].w);
   if(tip>=0)owner=tip;
  }
 }
}`
const deposit=`precision highp float;
in vec4 power,parts;
layout(location=1) out vec4 record;

layout(location=0) out vec4 pixel;

void main(){
 vec2 r=gl_PointCoord-.5;
 float w=max(0.,1.-4.*dot(r,r));
 float weight=w*w*(3./12.5663706);
 pixel=power*weight;record=parts*weight;

}`
const screen=`void main(){
 gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`
const observe=optics+`
uniform vec3 viewport,glassView;
uniform mat3 eye,paperEye;
uniform sampler2D photons;
uniform int taps;
uniform float samples,flash;
uniform bool isolate;
out vec4 pixel;
// Screen diffusion: redistribute the measured flux over two larger footprints.
vec3 diffuse(vec2 uv,float level){
 vec2 d=vec2(.55*exp2(level)/float(textureSize(photons,0).x),0);
 return .25*(textureLod(photons,uv+d,level).rgb+textureLod(photons,uv-d,level).rgb+
             textureLod(photons,uv+d.yx,level).rgb+textureLod(photons,uv-d.yx,level).rgb);
}
${studio}
vec3 paper(vec3 p,bool receiver){
 vec2 uv=uvLight(p);
 vec2 edge=abs(uv-.5);
 float reliable=1.-smoothstep(.445,.493,max(edge.x,edge.y));
 vec2 l=vec2(.93/float(textureSize(photons,0).x),0);
 vec3 flux=textureLod(photons,uv,0.).rgb*4.;
 flux+=(textureLod(photons,uv+l,0.).rgb+textureLod(photons,uv-l,0.).rgb+
   textureLod(photons,uv+l.yx,0.).rgb+textureLod(photons,uv-l.yx,0.).rgb)*2.;
 flux+=textureLod(photons,uv+l.xx,0.).rgb+textureLod(photons,uv-l.xx,0.).rgb+
  textureLod(photons,uv+l-l.yx,0.).rgb+textureLod(photons,uv-l+l.yx,0.).rgb;
 float lod=log2(float(textureSize(photons,0).x)/40.);
 vec3 spread=.81*flux/16.+.11*diffuse(uv,lod-.75)+.08*diffuse(uv,lod+1.);
 vec3 direct=mix(vec3(isolate?.49:1.),spread/samples,reliable);
 float r=dot(p.xz,p.xz);
 vec3 sky=mix(vec3(.105,.155,.19),vec3(.215,.255,.28),smoothstep(1.7,3.4,length(p.xz)));
 // Map texels cover more surface area on a tilted sheet.
 vec3 light=vec3(1.025,.975,.88)*exp(-r*.0038)*inversesqrt(1.+slope*slope);
 float fiber=noise(floor(p.xz*147.));
 if(receiver){
  sky=room(r);
  light=focusLight(r)*inversesqrt(1.+slope*slope);
 }
 if(isolate)sky*=.82;
 vec3 base=(sky+direct*light)*(.94+.12*fiber);
 if(flash>0.&&reliable>0.){
  // Bloom from the measured glass-only flux, with a warm completion tint.
  float glow=0.;
  for(int k=0;k<12;k++){
   float a=2.39996*float(k);
   glow+=textureLod(photons,uv+vec2(cos(a),sin(a))*.013*sqrt(float(k)),lod+.5).a;
  }
  glow/=12.*samples;
  base+=(receiver?exp(-.004*r*r):1.)*reliable*flash*glow*vec3(.48,.22,.04);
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

vec3 background(vec2 xy){
 vec3 p=paperEye*vec3(xy,10.)+vec3(0.,focalDepth-height,0.);
 return paper(p-floorT(p,-paperEye[2])*paperEye[2],true)+haze();
}
vec3 observeRay(vec2 xy,vec2 bg){
 vec3 p=eye*vec3(xy,3.3);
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
let distance=4.2
const focalDepth=13.15
const fullPrecision=!!(gl.getExtension('EXT_float_blend')&&gl.getExtension('OES_texture_float_linear'))
const buffer=gl.createFramebuffer(),map=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,map)
for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0)
const channels=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,channels)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,channels,0)
gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
gl.bindTexture(gl.TEXTURE_2D,map)
const reading=new Float32Array(640*640*4)
function starClosed(){
 const data=reading
 gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
 gl.readBuffer(gl.COLOR_ATTACHMENT1)
 gl.readPixels(0,0,resolution,resolution,gl.RGBA,gl.FLOAT,data)
 gl.readBuffer(gl.COLOR_ATTACHMENT0)
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 // Allow a seam smaller than the visible blur, then flood the spaces between arcs.
 const n=resolution/4,mask=new Uint8Array(n*n),queue=new Int32Array(n*n)
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  let flux=0
  for(let j=0;j<4;j++){
   let k=((4*y+j)*resolution+4*x)*4
   for(let i=0;i<4;i++,k+=4)flux+=Math.max(data[k],data[k+1],data[k+2])
  }
  if(flux>16*samples*.21)mask[y*n+x]=1
 }
 // Bridge only a one-cell gap in the measured light, never in the image.
 const band=new Uint8Array(mask.length)
 for(let i=n+1;i<mask.length-n-1;i++)if(mask[i]){
  for(let j=-1;j<=1;j++)band.fill(1,i+j*n-1,i+j*n+2)
 }
 // Each tip has two edges. Match all twelve in a single orientation.
 const outline=[[1.8,0],[.62,.51],[.9,1.71],[0,.78],[-.9,1.71],[-.62,.51],
                [-1.8,0],[-.62,-.51],[-.9,-1.71],[0,-.78],[.9,-1.71],[.62,-.51]]
 starTips=0
 for(let angle=-90;angle<90;angle+=2){
  const c=Math.cos(angle*Math.PI/180)*n/11,s=Math.sin(angle*Math.PI/180)*n/11
  let tips=0,fringe=0
  for(let j=0;j<12;j+=2){
   const [u,v]=outline[j]
   let intact=true
   for(const [w,h] of [outline[(j+11)%12],outline[j+1]]){
    for(let k=0;k<=16;k++){
     const x=u+(w-u)*k/16,y=v+(h-v)*k/16
     const at=Math.floor(n/2+y*c-x*s)*n+Math.floor(n/2+x*c+y*s)
     if(!band[at])intact=false
     if(!mask[at])fringe++
    }
   }
   if(intact)tips++
  }
  if(fringe<=32&&tips===6){starTips=6;break}
  starTips=Math.max(starTips,Math.min(tips,5))
 }
 if(starTips!==6)return false
 // A dark centre must be enclosed by the measured light.
 const mid=n/2
 queue[0]=mid*n+mid
 if(band[queue[0]])return false
 band[queue[0]]=2
 let size=1
 for(let i=0;i<size;i++){
  const a=queue[i]
  if(Math.hypot(a%n-mid,Math.floor(a/n)-mid)>2.1*n/11)return false
  for(const b of [a-1,a+1,a-n,a+n])if(!band[b]){band[b]=2;queue[size++]=b}
 }
 // The one-cell band leaves about 1.47 square units of dark core
 // for a full upright star and 1.42 for an oblique one.
 return size>=1.14*n*n/121
}
gl.activeTexture(gl.TEXTURE1)
const cuts=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D_ARRAY,cuts)
gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGBA16F,gridSize,gridSize,2)
for(const layer of [0,1])gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,layer,gridSize,gridSize,1,gl.RGBA,gl.FLOAT,mill(layer))
gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
gl.activeTexture(gl.TEXTURE0)
const loc=(p,k)=>gl.getUniformLocation(p,k)
let samples=0,resolution=0
function use(p){
 gl.useProgram(p)
 gl.uniform1i(loc(p,'cuts'),1)
 gl.uniform4fv(loc(p,'lens'),lensFrame)
 gl.uniform1f(loc(p,'focalDepth'),focalDepth)
 gl.uniform1i(loc(p,'held'),drag?.i??(p===scatter?motion?.i:null)??-1)
 gl.uniform4fv(loc(p,'frame'),frames)
 gl.uniform1f(loc(p,'height'),distance)
 gl.uniform1f(loc(p,'slope'),slope)
}
function light(moving,previewGrid=0){
 quality.submit()
 const size=previewGrid|| (moving?quality.profile.move:640)
 gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
 if(resolution!==size){
  for(const tex of [channels,map]){
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,fullPrecision?gl.RGBA32F:gl.RGBA16F,size,size,0,gl.RGBA,fullPrecision?gl.FLOAT:gl.HALF_FLOAT,null)
  }
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Light map incomplete')
  resolution=size;samples=0
 }
 gl.viewport(0,0,size,size)
 if(!samples)gl.clear(gl.COLOR_BUFFER_BIT)
 use(scatter)
 gl.uniform1f(loc(scatter,'grid'),size)
 gl.uniform1f(loc(scatter,'seed'),samples*13.57+.27)
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
 gl.drawArrays(gl.POINTS,0,2*size*size)
 gl.disable(gl.BLEND)
 gl.generateMipmap(gl.TEXTURE_2D)
 samples++
}
function draw(flash=0){
 quality.submit()
 const ratio=quality.ratio
 const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.viewport(0,0,w,h)
 use(display)
 gl.uniform1i(loc(display,'taps'),quality.profile.aa)
 gl.uniform3f(loc(display,'viewport'),centerX*ratio,h-paperY()*ratio,scale*ratio)
 gl.uniform3f(loc(display,'glassView'),centerX*ratio,h-glassY*ratio,glassScale*ratio)
 const eye=new T.Matrix3().setFromMatrix4(camera.matrixWorld)
 gl.uniformMatrix3fv(loc(display,'eye'),false,eye.elements)
 gl.uniformMatrix3fv(loc(display,'paperEye'),false,eye.elements)
 gl.uniform1f(loc(display,'samples'),samples)
 gl.uniform1f(loc(display,'flash'),flash)
 gl.uniform1i(loc(display,'isolate'),drag?.i!=null||!!motion)

 gl.drawArrays(gl.TRIANGLES,0,3)
}
