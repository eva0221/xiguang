'use strict'
const $=s=>document.querySelector(s),T=THREE,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion()
const ids=[0,1,2,3],pi=Math.PI,tau=2*pi,z=V(0,0,1),y=V(0,1,0)
const a=Math.sqrt(3),b=Math.sqrt(6)
const points=[V(-b,a,0),V(b,a,0),V(0,-a,b),V(0,-a,-b)]
const axes=points.map(v=>v.clone().normalize()),normals=axes.map(v=>v.clone().negate())
const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,60)
camera.position.z=15
const canvas=$('canvas')
const halfThickness=.02,margin=.022

function group(parent){const o=new T.Group();parent.add(o);return o}
const object=group(scene),shell=group(object)

function add(parent,g,m,p){
 const o=new T.Mesh(g,m)
 if(p)o.position.copy(p)
 parent.add(o);return o
}
const corner=ids.map(i=>{const o=group(shell);o.userData.tip=i;return o})

const tiles=[]
function tile(parent,f,i){
 const tri=ids.filter(j=>j!==f).map(j=>i===null?
   normals[f].clone().multiplyScalar(1.5).addScaledVector(points[j],-.5):
   points[i].clone().lerp(points[j],.5))
 const center=tri.reduce((a,v)=>a.add(v),V()).divideScalar(3)
 for(const p of tri)p.addScaledVector(normals[f],halfThickness+.002)
 center.addScaledVector(normals[f],halfThickness+.002)
 const geo=new T.BufferGeometry().setFromPoints(tri.map(v=>v.clone().lerp(center,margin)))
 const m=new T.MeshBasicMaterial({side:T.DoubleSide})
 const o=add(parent,geo,m)
 o.userData={mark:f,tip:i,tri,center,arm:tri[0].clone().sub(center).normalize()}
 tiles.push(o);return o
}
for(const f of ids){
 tile(shell,f,null)
 for(const i of ids)if(i!==f)tile(corner[i],f,i)
}
function turnAxis(i,d,u){return Q().setFromAxisAngle(axes[i],-d*tau*u/3)}
// Drill through the assembled object. The bore travels with each piece.
const cutZ=new Float32Array(16*3)
const bores=new Float32Array(16*6)
function rotate(i,d,u){
 const o=corner[i]
 o.quaternion.premultiply(turnAxis(i,d,u)).normalize()
 const angle=2*Math.atan2(V(o.quaternion.x,o.quaternion.y,o.quaternion.z).dot(axes[i]),o.quaternion.w)
 o.position.copy(axes[i]).multiplyScalar(.21*Math.sin(1.5*angle)**2)
}
let scale,centerX,centerY,glassScale,glassY
const frames=new Float32Array(16*12)
function sync(){
 object.updateMatrixWorld(true)
 for(const [i,o] of tiles.entries()){
  const {mark,center,arm}=o.userData,q=o.getWorldQuaternion(Q())
  const n=normals[mark].clone().applyQuaternion(q)
  const u=arm.clone().applyQuaternion(q)
  center.clone().applyMatrix4(o.matrixWorld).toArray(frames,12*i)
  frames[12*i+3]=o.userData.tip??-1
  y.clone().applyQuaternion(q).toArray(bores,i*6)
  if(combined)z.clone().applyQuaternion(q).toArray(cutZ,i*3)
  o.parent.getWorldPosition(V()).toArray(bores,i*6+3)
  n.toArray(frames,12*i+4)
  u.toArray(frames,12*i+8)
 }
}
function view(){
 const w=innerWidth,h=innerHeight
 // Keep the original paper drag scale while looking down more steeply.
 scale=Math.min(w/6.9,h/(11.5-3.7*Math.pow(Math.sin(folding ? .58 : pitch),5)))
 centerX=w*.5;centerY=folding?h*.5-(combined?3.2:3.52)*scale:h*.51-2.55*Math.cos(pitch)*scale
 // Keep all four tips inside the glass half even when a vertex points straight up.
 glassScale=folding?Math.min(scale,(h*.25-10)/3.2):scale
 glassY=folding?Math.max(centerY,h*.25):centerY
 camera.quaternion.setFromEuler(new T.Euler(-pitch,yaw,0,'YXZ'))
 camera.position.set(0,0,16).applyQuaternion(camera.quaternion)
 camera.left=-centerX/glassScale;camera.right=(w-centerX)/glassScale
 camera.top=glassY/glassScale;camera.bottom=(glassY-h)/glassScale
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
const picker=new T.Raycaster()
const pickShell=tiles.map(tile=>{
 const {tri,center}=tile.userData
 const geo=new T.BufferGeometry().setFromPoints(tri.map(p=>p.clone().lerp(center,-.002)))
 const region=new T.Mesh(geo,tile.material)
 region.userData=tile.userData
 region.matrixWorld=tile.matrixWorld
 return region
})
function pick(x,y,tangent){
 picker.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
 // A continuous outer shell closes the narrow picking gaps between panes.
 const hit=picker.intersectObjects(pickShell,false)[0]
 if(!hit)return null
 const {tip:index,center,mark}=hit.object.userData
 const c=center.clone().applyMatrix4(hit.object.matrixWorld)
 let i=index
 // As in 山河初生, a centre edge grabs its neighbour. The centre stays fixed.
 if(i===null){
  const offset=hit.point.clone().sub(c).applyQuaternion(object.quaternion.clone().invert())
  let best=.215
  for(const j of ids){
   if(j===mark)continue
   const dist=points[j].clone().sub(normals[mark]).normalize().dot(offset)
   if(dist>best){best=dist;i=j}
  }
  if(i===null)return 'fixed'
 }
 // Only accept a corner when the touch lies on its visible side of the shell.
 const inv=camera.quaternion.clone().invert()
 const localView=inv.clone().multiply(object.quaternion)
 const tip=points[i].clone().applyQuaternion(localView)
 if(ids.some(j=>{
  const p=points[j].clone().applyQuaternion(localView)
  return p.z>tip.z&&Math.hypot(p.x-tip.x,p.y-tip.y)<.48
 }))return null
 if(tangent){
  tangent.crossVectors(c.applyQuaternion(inv),tip)
  if(Math.hypot(tangent.x,tangent.y)<.05)tangent.crossVectors(z,tip)
  tangent.set(tangent.x,-tangent.y,0).normalize()
 }
 return i
}
