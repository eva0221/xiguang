'use strict'
// Mill an envelope of Cartesian ovals in the rest frame of each exit pane.
// Coordinates on the stock are |x| and z before adding thickness.
const focalPair=[8,10.5],planeDepth=(focalPair[0]+focalPair[1])/2,offset=1.23, eta=1.516, gridSize=224, stock=2.6
const nx=Math.sqrt(2/3),ny=-1/Math.sqrt(3),k=Math.sqrt(eta*eta-2/3),beta=k+ny
// Same two paths for milling and measuring the four wing outlines.
function wingPoint(arc,t){
 return arc?[1.55*t+.13*Math.sin(Math.PI*t),.52*t+.97*Math.sin(Math.PI*t)]:[1.55*Math.abs(t)**1.22,.52*t]
}
function mill(layer){
 const side=layer%2,tilt=(layer<2?1:-1)*(focalPair[1]-focalPair[0])/(2*offset)
 const path=[]
 let w=beta*(side ? .19:.27)
 for(let j=0;j<=128;j++){
  const t=j/128
  const [x,z]=wingPoint(!side,side?2*t-1:t)
  if(j){
   const u=side?1.8-.23*Math.abs(2*t-1):.81-.57*(t-1/256)
   const v=side ? .54-1.08*(t-1/256):1.42-.23*Math.sin(Math.PI*(t-1/256))
   const F=planeDepth-Math.sqrt(3)+Math.SQRT2*u
   // Remove the extra free-space path to each point on the tilted receiver.
   const length=(x,z)=>Math.sqrt((x-u)**2+(z-v)**2+(F+tilt*x)**2)-tilt*x
   w+=length(x,z)-length(path[j-1].x,path[j-1].z)
  }
  path.push({x,z,w})
 }
 const n=gridSize,out=new Float32Array(n*n*4)
 for(let j=0;j<n;j++){
  const z=stock*(j+.5)/n-(side?1.3:0)
  for(let i=0;i<n;i++){
   const x=stock*(i+.5)/n,depth=planeDepth-Math.sqrt(3)+Math.SQRT2*x
   let h=1
   for(const point of path){
    const F=depth+tilt*point.x,dx=x-point.x,dz=z-point.z
    const B=nx*dx+ny*F+k*(F+point.w)
    const C=dx*dx+dz*dz-point.w*(2*F+point.w)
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
