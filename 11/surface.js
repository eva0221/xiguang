'use strict'
// Mill an envelope of Cartesian ovals in the rest frame of each exit pane.
// Coordinates on the stock are |x| and z before adding thickness.
const planeDepth=10.2,focalPair=[planeDepth,planeDepth],offset=1.23, eta=1.516, gridSize=224, stock=2.6
const nx=Math.sqrt(2/3),ny=-1/Math.sqrt(3),k=Math.sqrt(eta*eta-2/3),beta=k+ny
function mill(side){
 const path=[]
 let w=beta*(side ? .19:.27)
 for(let j=0;j<=128;j++){
  const t=j/128
  const x=side?1.8-1.18*Math.abs(2*t-1):t<.5?1.8*t:.9-.56*(t-.5)
  const z=side ? .51*(2*t-1):t<.5 ? .78+1.86*t:1.71-2.4*(t-.5)
  if(j){
   const u=side?1.48+.30*Math.abs(2*t-1):.90-.55*Math.min(2*t,1)+.18*Math.max(2*t-1,0)
   const v=side ? .44-.88*t:1.40-.17*(1-Math.abs(2*t-1))
   const F=planeDepth-Math.sqrt(3)+Math.SQRT2*u
   const length=(x,z)=>Math.sqrt((x-u)**2+(z-v)**2+F**2)
   w+=length(x,z)-length(path[j-1].x,path[j-1].z)
  }
  path.push({x,z,w})
 }
 const n=gridSize,out=new Float32Array(n*n*4)
 for(let j=0;j<n;j++){
  const z=stock*(j+.5)/n-(side?1.3:0)
  for(let i=0;i<n;i++){
   const x=stock*(i+.5)/n,F=planeDepth-Math.sqrt(3)+Math.SQRT2*x
   let h=1
   for(const point of path){
    const dx=x-point.x,dz=z-point.z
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
