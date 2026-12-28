'use strict'
// Same convex solids for photons and sight rays. Sunlight travels down world Y.
const inradius=Math.SQRT1_2*(1-margin)
const optics=`
precision highp float;
precision highp int;
uniform vec4 frame[48];
const vec3 ground=vec3(0,1,0);
uniform vec3 bore[32];
const vec2 petal=vec2(.745,.33);
const float offset=.94;
// Two pairs of side apertures use the same rest frame as the flower.
void wing(int i,out vec2 center,out vec2 radii,out mat2 rot){
 bool large=i<2;
 float side=i%2==0?1.:-1.;
 center=large?vec2(.96,.54):vec2(.49,-.39);
 center.x*=side;
 radii=large?vec2(.73,.33):vec2(.30,.168);
 float a=large?.57:-.68;
 rot=mat2(side*cos(a),sin(a),-side*sin(a),cos(a));
}
uniform vec3 cutZ[16];
uniform vec2 slopes;
float slope(float x){return x<0.?slopes.x:slopes.y;}
uniform float height;
const vec3 sun=vec3(0,-1,0),S=vec3(1,0,0),T=vec3(0,0,1);
const float span=11.;
// Soft circular source profile in the plane perpendicular to the sun.
float beamPower(vec2 p){return exp(-dot(p,p)*.16);}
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
// Clip a convex plate against the walls of an elliptical bore.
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
 vec3 X=cross(axis,cutZ[id]),Z=cutZ[id];
 // A ray can leave one hole inside another. Advance to the end of
 // the entire connected interval, independent of the order of the cuts.
 float entry=max(0.,lo);
 for(int pass=0;pass<8;pass++){
  float before=entry;
  for(int h=0;h<8;h++){
   vec3 U,W;
   vec2 radii,center;
   if(h<4){
    U=(h<2?X:Z)*(h%2==0?1.:-1.);
    W=cross(axis,U);
    radii=petal;center=vec2(offset,0.);
   }else{
    mat2 rot;
    wing(h-4,center,radii,rot);
    U=rot[0].x*X+rot[0].y*axis;
    W=rot[1].x*X+rot[1].y*axis;
    center=center*rot;
   }
   vec3 u=vec3((vec2(dot(q,U),dot(q,W))-center)/radii,0.);
   vec3 w=vec3(vec2(dot(v,U),dot(v,W))/radii,0.);
   vec2 bounds=roots(u,w,1.);
   if(bounds.y<=bounds.x)continue;
   float hit=inside?bounds.x:bounds.y;
   if(inside){
    if(hit<=.00005||hit>=hi)continue;
   }else if(bounds.x>entry||hit<=entry)continue;
   vec2 g=(u+w*hit).xy/radii;
   vec3 wall=-normalize(g.x*U+g.y*W)*m;
   if(inside){hi=hit;b=wall;}
   else{entry=lo=hit;a=wall;if(lo>=hi)return false;}
  }
  if(inside||before==entry)break;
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
 vec3 d=normalize(sun+.006*sqrt(noise(cell+seed+47.))*(S*cos(angle)+T*sin(angle)));
 // Anchor samples on the receiver so the unobstructed beam is uniform.
 p.y=-height+abs(p.x)*slope(p.x);
 p-=d*max(1.,dot(p,d)+5.);
 vec3 E=vec3(beamPower(p.xz));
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
const observe=optics+`
uniform vec3 viewport,glassView;
uniform mat3 eye,paperEye;
uniform sampler2D photons;
uniform bool folding;
uniform float glint,attention;

float warmth(float x){
 float d=x-(glint-.43)*9.;
 return smoothstep(0.,.21,glint)*(1.-smoothstep(.52,1.,glint))*(.45+1.35*exp(-d*d*.8));
}
uniform int taps;
uniform float samples;
out vec4 pixel;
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
 flux/=16.*samples;
 vec3 direct=mix(vec3(1.),flux.rgb/max(.02,beamPower(p.xz)),reliable);
 // The alpha channel accumulates luminance of glass paths only.
 float clearLight=mix(beamPower(p.xz),max(0.,dot(flux.rgb,vec3(.2126,.7152,.0722))-flux.a),reliable);
 float r=dot(p.xz,p.xz);
 vec3 sky=vec3(.265,.32,.33);
 vec3 light=vec3(1.025,.975,.88)*exp(-r*.0038);
 float fiber=noise(floor(p.xz*147.));
 float fold=slope(p.x);
 float side=folding?0.:fold*(p.x<0.?-.18:.12);
 vec3 base=(sky+direct*light*inversesqrt(1.+fold*fold))*(1.+side)*(.94+.12*fiber);
 if(receiver){
  vec3 ambient=mix(vec3(.014,.029,.047),vec3(.092,.152,.164),exp(-r*.027));
  vec3 pigment=max(vec3(0.),flux.rgb-clearLight)*reliable*exp(-.004*r*r);
  vec3 key=vec3(1.68,1.52,1.26)*clearLight;
  base=(ambient+key*(1.+.34*attention)+pigment*(.64-.61*attention))*(.974+.052*fiber);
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
 vec3 p=paperEye*vec3(xy,10.);
 vec3 receiver=p-floorT(p,-paperEye[2])*paperEye[2];
 vec3 result=paper(receiver,true);
 // Approximate the sunlit haze above the highest glass vertex.
 // Integrate a vertical Gaussian column along the orthographic sight line.
 vec3 atTop=receiver+paperEye[2]*((3.25-receiver.y)/paperEye[2].y);
 float z0=dot(atTop.xz,normalize(paperEye[2].xz));
 float column=exp(-xy.x*xy.x*.16)*(1.-tanh(.46*z0))*.5;
 return result+vec3(.32,.278,.192)*column;
}
vec3 observeRay(vec2 xy,vec2 bg){
 vec3 p=eye*vec3(xy,10.);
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
uniform float spinAngle,face;
uniform bool sideView;
out vec4 pixel;
void main(){
 // Sample three nested ellipses in each lobe, following in-plane rotation.
 float angle=gl_FragCoord.x*6.2831853/32.;
 float radius=.20+.31*floor(gl_FragCoord.y);
 int i=int(gl_FragCoord.x)/32;
 vec2 unit=radius*vec2(cos(angle),sin(angle));
 vec2 xy;
 if(sideView){
  vec2 center,radii;mat2 rot;
  wing(i,center,radii,rot);
  xy=center+rot*(unit*radii);
  xy.y*=face;
 }else{
  float phase=float(i)*1.570796327;
  xy=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*(vec2(offset,0.)+petal*unit);
 }
 xy=mat2(cos(spinAngle),-sin(spinAngle),sin(spinAngle),cos(spinAngle))*xy;
 vec3 p=vec3(xy.x,4.,xy.y),n;
 float t=floorT(p,sun);
 pixel=vec4(first(p,sun,t,n)<0?1.:0.);
}`)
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
 if(p===display){

  gl.uniform1f(loc(p,'attention'),attention)
 }
 gl.uniform1i(loc(p,'held'),drag?.i??-1)
 gl.uniform4fv(loc(p,'frame'),frames)
 gl.uniform3fv(loc(p,'bore'),bores)
 gl.uniform3fv(loc(p,'cutZ'),cutZ)
 gl.uniform1f(loc(p,'height'),sheetDepth)
 gl.uniform2f(loc(p,'slopes'),0,0)
}
function openPaths(){return probeCount(probe,3)}
function probeCount(shader,rows){
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.viewport(0,0,128,rows)
 use(shader)
 gl.uniform1f(loc(shader,'spinAngle'),object.rotation.y)
 gl.uniform1i(loc(shader,'sideView'),second)
 gl.uniform1f(loc(shader,'face'),object.rotation.x>0?1:-1)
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
 gl.uniformMatrix3fv(loc(display,'paperEye'),false,eye.elements)
 gl.uniform1f(loc(display,'samples'),samples)

 gl.drawArrays(gl.TRIANGLES,0,3)
}
