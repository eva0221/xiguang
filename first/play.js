'use strict'
const pitch=1.12,yaw=.20,sheetDepth=6.04/Math.cos(pitch)
const commitAt=.32,guide=$('#grip'),statusLine=$('[role=status]')
const moves=[],touches=new Map(),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let drag=null,motion=null,changed=true,dirty=true,solved=false,check=false
let demo=null,selected=0,glint=0,glintStart=null,attention=0,second=false
const music=$('audio')
const rise=$('#rise')
function remember(key,value){try{localStorage.setItem('xiguang:'+key,value)}catch{}}
remember('visited','1')
music.volume=.42
$('#music').onclick=()=>{
 remember('music',music.paused?'on':'off')
 if(music.paused)music.play().catch(()=>{})
 else music.pause()
}
music.onplay=music.onpause=()=>$('#music').setAttribute('aria-pressed',String(!music.paused))
let advance
function enterChapter(){
 advance=null
 location.replace('../fold/index.html?1')
}
function complete(){
 solved=true
 remember('won:first','1')
 advance=performance.now()+2600
}
addEventListener('pagehide',()=>{
 advance=null
 if(music.currentTime)try{sessionStorage.setItem('xiguang:time',music.currentTime)}catch{}
 music.pause()
})
function layout(){
 view()
 rise.style.left=centerX+3.05*scale+'px'
 rise.style.top=glassY+'px'
 changed=true
}
function message(){
 guide.hidden=drag?.i==null
 $('#undo').disabled=!!(demo||motion||drag||!moves.length)
 const bloomed=second&&!moves.length&&!drag
 $('footer').classList.toggle('passed',solved||bloomed)
 $('#next').hidden=!solved
 rise.hidden=!second||solved||!!drag
 $('#reset').textContent=second?'回到花开':'重看'
 statusLine.textContent=solved?'化蝶　·　已完成':demo?'看光里的四片花瓣':
  second?(bloomed?'花开了　·　向上拖动整块玻璃':drag?'让光翼展开':'上下转动，让蝶翼展开'):
  drag?'沿 '+drag.guide+' 拧转':moves.length?'拧动玻璃，补齐四瓣白光':'拧动左角，补全花瓣'
}
function clearPose(){
 object.rotation.set(0,0,0,'YXZ')
 for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
 moves.length=0;glint=attention=0;glintStart=motion=null;solved=check=false;changed=true
}
function reset(){
 advance=null
 cancel()
 if(second){
  object.rotation.set(0,0,0,'YXZ')
  moves.length=0;glint=0;glintStart=null;solved=check=false
 }else{
  clearPose();selected=0;demo={time:null,u:0}
  canvas.setAttribute('aria-label','拖动角块补齐四瓣光。数字键一到四选角，Q 或 E 拧转')
 }
 message()
}
$('#reset').onclick=reset
$('#next').onclick=enterChapter
function spin(dx,dy){
 const {x,y}=object.rotation
 // Yaw around the light axis, so sideways drift only turns the image on paper.
 object.rotation.set(T.MathUtils.clamp(x+dy,-pi/2,pi/2),y+dx,0,'YXZ')
 if(glintStart!==null){glintStart=null;glint=0}
 changed=true
}
function stopSpin(before){
 const {x,y}=object.rotation
 if(x===before[0]&&y===before[1])return
 moves.push(before)
 if(Math.abs(Math.cos(x))<.16)object.rotation.x=Math.sign(x)*pi/2
 changed=check=true
}
function finish(i,d,undo){
 if(d&&!undo)moves.push([i,d])
 changed=check=true;message()
}
function settle(i,u,d,undo=false){
 if(u===d)return finish(i,d,undo)
 motion={i,u,d,last:u,time:performance.now(),duration:d?55+180*Math.abs(d-u):170,undo}
 message()
}
function undo(){
 if(motion||drag||!moves.length)return
 advance=null
 const [i,d]=moves.pop()
 solved=false;glintStart=null;glint=0
 if(second){object.rotation.set(i,d,0);changed=check=true;message()}
 else settle(i,0,-d,true)
}
$('#undo').onclick=undo
function cancel(){
 touches.clear()
 if(drag?.spin)object.rotation.set(...drag.spin,0)
 if(drag?.u)rotate(drag.i,1,-drag.u)
 drag=null;changed=true;message()
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&drag)cancel()
 if(!document.hidden&&demo)reset()
})
function grip(i,e){
 selected=drag.i=i
 drag.x=e.clientX;drag.y=e.clientY
 drag.center=false
 drag.span=Math.max(100,scale*1.62)
 const angle=Math.atan2(drag.tangent.y,drag.tangent.x)
 guide.dataset.turn=0
 Object.assign(guide.style,{left:e.clientX+'px',top:e.clientY+'px',width:2*commitAt*drag.span+'px',transform:'translateX(-50%) rotate('+angle+'rad)'})
 const a=Math.round(angle*4/pi)
 drag.guide=['↔','↖ ↘','↕','↙ ↗'][(a+4)%4]
 changed=true;message()
}
function available(i){return !demo&&!motion&&!solved&&!second&&typeof i==='number'}
canvas.onpointerdown=e=>{
 if(e.button!==0||demo||motion||solved)return
 if(second){
  if(touches.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,e)
  if(!drag)drag={spin:[object.rotation.x,object.rotation.y]}
  drag.pair=touches.size===2
  message();return
 }
 if(drag)return
 const tangent=V(),i=pick(e.clientX,e.clientY,tangent)
 if(!available(i))return
 canvas.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,e)
 drag={tangent,u:0}
 grip(i,e)
}
canvas.onpointermove=e=>{
 if(!drag){
  if(e.pointerType==='mouse')canvas.style.cursor=(second&&!demo&&!solved)||available(pick(e.clientX,e.clientY))?'grab':'default'
  return
 }
 const last=touches.get(e.pointerId)
 if(!last)return
 if(drag.spin){
  if(drag.pair&&touches.size===1)return
  const dx=e.clientX-last.clientX,dy=e.clientY-last.clientY
  if(!drag.moved&&e.pointerType==='touch'&&Math.hypot(dx,dy)<8)return
  drag.moved=true
  touches.set(e.pointerId,e)
  const k=.009/touches.size
  spin(dx*k,dy*k);return
 }
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.moved&&e.pointerType==='touch'&&Math.hypot(dx,dy)<8)return
 if(!drag.moved&&Math.hypot(dx,dy)<5)return
 drag.moved=true
 const travel=dx*drag.tangent.x+dy*drag.tangent.y
 const u=T.MathUtils.clamp(travel/drag.span,-1,1)
 if(u===drag.u)return
 guide.dataset.turn=Math.abs(u)>=commitAt?Math.sign(u):0
 rotate(drag.i,1,u-drag.u);drag.u=u;changed=true
 statusLine.textContent='沿 '+drag.guide+' 拧转　·　'+(Math.abs(u)>=commitAt?'松手落位':'松手回弹')
}
canvas.onpointerup=e=>{
 if(!touches.delete(e.pointerId)||!drag)return
 if(drag.spin){
  stopSpin(drag.spin);drag=null;changed=true;message();return
 }
 const {i,u}=drag;drag=null
 settle(i,u,Math.abs(u)>=commitAt?Math.sign(u):0)
}
canvas.onpointercancel=cancel
canvas.onlostpointercapture=e=>{if(touches.has(e.pointerId))cancel()}
addEventListener('blur',()=>{if(drag)cancel()})
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&drag)return cancel()
 if(e.metaKey||e.ctrlKey||drag||motion||demo)return
 const k=e.key.toLowerCase()
 if(k==='z')undo()
 if(k==='h')reset()
 if(second&&!solved&&['arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
  e.preventDefault()
  const before=[object.rotation.x,object.rotation.y]
  spin(.18*((k==='arrowright')-(k==='arrowleft')),.18*((k==='arrowdown')-(k==='arrowup')))
  stopSpin(before)
 }
 if(!second&&/^[1-4]$/.test(k))selected=Number(k)-1
 if(available(selected)&&(k==='q'||k==='e'))settle(selected,0,k==='e'?1:-1)
})
let refineAfter=0
function tick(t){
 if(advance&&t>=advance){enterChapter();return}
 if(demo){
  if(demo.time===null)demo.time=t
  const time=t-demo.time,ease=T.MathUtils.smoothstep
  const value=ease(time,400,1400)*(1-ease(time,3400,4350))
  if(value!==attention){attention=value;dirty=true}
  const u=reducedMotion.matches?Number(time>=1800):ease(time,2100,3900)
  if(u!==demo.u){
   rotate(0,1,u-demo.u)
   demo.u=u;changed=true
  }
  if(time>=(reducedMotion.matches?1900:4350)){demo=null;attention=0;message()}
 }
 if(motion){
  const m=motion,x=T.MathUtils.smoothstep(t-m.time,0,m.duration)
  const u=m.d?m.u+(m.d-m.u)*x:m.u*(1-T.MathUtils.clamp((t-m.time)/m.duration,0,1))**3
  rotate(m.i,1,u-m.last);m.last=u;changed=true
  if(x===1){motion=null;finish(m.i,m.d,m.undo)}
 }
 if(changed){
  sync();samples=0;changed=false
  if(check){
   check=false
   if(openPaths()===384){
    if(!reducedMotion.matches)glintStart=t
    if(second)complete()
    else{
     // Carry the assembled glass forward, without resetting any pieces.
     second=true;moves.length=0
     canvas.setAttribute('aria-label','向上拖动整块玻璃，或按方向键，让蝶翼展开')
    }
   }
   message()
  }
 }
 if(glintStart!==null){
  glint=(t-glintStart)/2100
  if(glint>=1){glintStart=null;glint=0}
  dirty=true
 }
 const moving=motion||drag
 // A short pause between swipes shouldn't start a full-resolution pass.
 if(demo||moving)refineAfter=t+120
 const quick=t<refineAfter
 if(!samples||(!quick&&!moving&&(samples<quality.profile.passes||resolution!==quality.profile.still))){
  light(quick||moving)
  // Accumulate every photon pass. Only present a few intermediate frames.
  if(samples===1||samples===4||samples===quality.profile.passes)dirty=true
 }
 if(dirty){draw();dirty=false}
}
addEventListener('resize',layout)
layout();reset();quality.resume()
