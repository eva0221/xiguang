'use strict'
// Mill an envelope of Cartesian ovals in the rest frame of each exit pane.
// Coordinates on the stock are |x| and z before adding thickness.
const eta=1.516, gridSize=224, stock=2.6
// The two halves are cut for a single oblique receiving plane.
const goalDepths=[9.05,10.65]
const nx=Math.sqrt(2/3),ny=-1/Math.sqrt(3),k=Math.sqrt(eta*eta-2/3),beta=k+ny
function mill(side,sign){
 const depth=(goalDepths[0]+goalDepths[1])/2
 const tilt=sign*(goalDepths[1]-goalDepths[0])/(2*offset)
 const path=[]
 let w=beta*(side ? .19:.27)
 for(let j=0;j<=128;j++){
  const t=j/128
  const x=side?1.08+.60*Math.sin(Math.PI*t):1.08*t
  const z=side?-.66*Math.cos(Math.PI*t):.66*Math.sin(Math.PI*t/2)
  if(j){
   const u=side?1.79:.94-.68*(t-1/256)
   const v=side ? .55-1.10*(t-1/256):1.29
   const F=depth-Math.sqrt(3)+Math.SQRT2*u
   const length=(x,z)=>Math.sqrt((x-u)**2+(z-v)**2+(F+tilt*x)**2)-tilt*x
   w+=length(x,z)-length(path[j-1].x,path[j-1].z)
  }
  path.push({x,z,w})
 }
 const n=gridSize,out=new Float32Array(n*n*4)
 for(let j=0;j<n;j++){
  const z=stock*(j+.5)/n-(side?1.3:0)
  for(let i=0;i<n;i++){
   const x=stock*(i+.5)/n,F=depth-Math.sqrt(3)+Math.SQRT2*x
   let h=1
   for(const point of path){
    const dx=x-point.x,dz=z-point.z
    const D=F+tilt*point.x
    const B=nx*dx+ny*D+k*(D+point.w)
    const C=dx*dx+dz*dz-point.w*(2*D+point.w)
    h=Math.min(h,-C/(B+Math.sqrt(B*B-(1-k*k)*C)))
   }
   out[4*(i+j*n)]=h
  }
 }
 for(let i=4*n;i<out.length-4*n;i+=4){
  out[i+1]=(out[i+4]-out[i-4])*n/(2*stock)
  out[i+2]=(out[i+4*n]-out[i-4*n])*n/(2*stock)
 }
 return out
}
