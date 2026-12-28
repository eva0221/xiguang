'use strict'
let hintUsed=false,opening;const preview=$('#preview'),hint=$('#hint')
const pitch=Math.asin(.9),commitAt=.32,guide=$('#grip')
const touches=new Map(),moves=[],statusLine=$('[role=status]')
let drag=null,motion=null,selected=0,changed=true

let passed=false,flashAt=null,spots=[]
const near=4.2,far=focalDepth
const paperY=()=>centerY+(distance-far)*scale*.045
const depth=$('#depth')
function focus(v){
 distance=T.MathUtils.clamp(v,near,far)
 const percent=100*(distance-near)/(far-near)
 depth.style.setProperty('--position',percent+'%')
 depth.setAttribute('aria-valuenow',Math.round(percent))
 changed=true
}
function recordPaper(before){
 if(before!==distance)moves.push([before,0,'paper'])
}
function judge(t){
 spots=whiteSpots()
 const won=spots.length===2
 if(won&&!passed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)flashAt=t
 passed=won
 message()
}
function message(){
 $('#home').disabled=!!drag||!!motion||passed
 depth.classList.toggle('active',drag?.paper!=null)
 guide.hidden=drag?.i==null
 $('footer').classList.toggle('passed',passed&&!drag&&!motion)
 $('#undo').disabled=!moves.length
 statusLine.textContent=drag?.i!=null?'看这一角的光　·　沿 '+drag.guide+' 拧转':
 drag?.center?'滑向一条边选角':drag?.paper!=null?'上下拖动，观察两边的彩光怎样聚散':
 drag||motion?'':passed?'双辉 · 已完成':
 Math.abs(Math.sin(object.rotation.x))>.08||Math.abs(Math.sin(object.rotation.y))>.08?'转动上方玻璃，看两侧彩光怎样移动':
 spots.length===1?(spots[0].x<resolution/2?'左边':'右边')+'已合光，看看另一边还缺哪一色':
 distance>twinDepth+.55?'向上拖动投影，看两边的彩光怎样移动':
 Math.abs(distance-twinDepth)<.55?'按住一个角，看它能照亮哪一边':
 '上下拖动投影，让左右各出现一个白点'
}
function orient(x,y){
 object.rotation.set(x,y,0,'XYZ')
 changed=true
}
function stopSpin(before,source){
 const snap=(v,t)=>Math.abs(Math.sin(v))<t?Math.round(v/pi)*pi:v
 const {x,y}=object.rotation
 if(source==='drag')orient(snap(x,.16),snap(y,.075))
 if(before[0]===object.rotation.x&&before[1]===object.rotation.y)return
 const last=moves.at(-1),now=performance.now()
 if(source==='wheel'&&last?.[3]==='wheel'&&now-last[4]<300)last[4]=now
 else moves.push([...before,'spin',source,now])
}

function reset(){
 if(drag)return
 passed=false;spots=[];focus(5.2);flashAt=null
 motion=null;selected=0;moves.length=0
 for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
 rotate(0,-1,1);rotate(2,-1,1)
 orient(...opening)
 message()
}
function finish(i,d,undo){
 if(d&&!undo)moves.push([i,d,'turn'])
 changed=true;message()
}
function settle(i,u,d,undo=false){
 if(u===d)return finish(i,d,undo)
 motion={i,u,d,last:u,time:performance.now(),duration:d?55+180*Math.abs(d-u):170,undo}
 message()
}

function undo(){
 if(drag||motion||!moves.length)return
 const [i,d,kind]=moves.pop()
 if(kind==='paper')focus(i)
 else if(kind==='spin')orient(i,d)
 else settle(i,0,-d,true)
 message()
}
$('#undo').onclick=undo
$('#reset').onclick=reset

function release(){
 if(!drag)return
 if(drag.paper!=null)focus(drag.paper)
 else if(drag.spin)orient(...drag.spin)
 else if(drag.u)rotate(drag.i,1,-drag.u)
 drag=null;changed=true;message()
}
function cancel(){touches.clear();release()}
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

function slide(y){
 const {top,height}=depth.firstElementChild.getBoundingClientRect()
 focus(near+(far-near)*(y-top)/height)
}
depth.onpointerdown=canvas.onpointerdown=e=>{
 if(motion||e.button!==0||touches.size>=2)return
 canvas.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,e)
 release()
 const tangent=V(),hit=touches.size===1&&!e.shiftKey?pick(e.clientX,e.clientY,tangent):null
 drag={pair:touches.size===2,x:e.clientX,y:e.clientY,i:null,u:0,tangent,center:hit==='fixed'}
 if(e.currentTarget===depth&&touches.size===1){
  e.preventDefault()
  drag.paper=distance
  drag.rail=true
  if(e.pointerType!=='touch')slide(e.clientY)
 }else if(hit===null&&touches.size===1&&!e.shiftKey&&
    Math.abs(e.clientX-centerX)+Math.abs(e.clientY-paperY()-far*Math.cos(pitch)*scale)/.9<2.68*scale){
  drag.paper=distance
 }else if(hit===null)drag.spin=[object.rotation.x,object.rotation.y]
 if(typeof hit==='number')grip(hit,e)
 else message()
}
canvas.onpointermove=e=>{
 const last=touches.get(e.pointerId)
 if(!drag||!last||!acceptsMove(e,last))return
 touches.set(e.pointerId,e)
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(drag.paper!=null){
  if(drag.rail)return slide(e.clientY)
  focus(drag.paper+dy*(far-near)/Math.min(140,scale*1.8))
  return
 }
 if(drag.center){
  if(Math.hypot(dx,dy)<6)return
  const hit=pick(e.clientX,e.clientY,drag.tangent)
  if(typeof hit==='number')grip(hit,e)
  return
 }
 if(drag.i===null){
  const k=.009/touches.size
  const mx=(e.clientX-last.clientX)*k,my=(e.clientY-last.clientY)*k
  spin(mx,my)
  return
 }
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
 if(!touches.delete(e.pointerId)||touches.size||!drag)return
 if(drag.paper!=null){
  if(distance!==drag.paper&&Math.abs(distance-twinDepth)<.55)focus(twinDepth)
  recordPaper(drag.paper)
 }
 const {i,u,spin:before}=drag;drag=null
 if(before){
  if(before[0]!==object.rotation.x||before[1]!==object.rotation.y)stopSpin(before,'drag')
 }
 if(i!==null)settle(i,u,Math.abs(u)>=commitAt?Math.sign(u):0)
 message()
}
canvas.onpointercancel=cancel
canvas.onlostpointercapture=e=>{if(touches.has(e.pointerId))cancel()}
addEventListener('blur',cancel)

canvas.onwheel=e=>{
 if(e.metaKey||e.ctrlKey||drag||motion)return
 e.preventDefault();spin(-e.deltaX*.005,-e.deltaY*.005,'wheel');message()
}
addEventListener('keydown',e=>{
 if(preview.open||hint.open||actions.open)return
 if(e.key==='Escape')return cancel()
 if(e.metaKey||e.ctrlKey||drag||motion)return
 const k=e.key.toLowerCase()
 if(k==='z')undo()
 if(k==='h')reset()
 if(e.target===depth&&['arrowup','arrowdown','arrowleft','arrowright','home','end'].includes(k)){
  e.preventDefault()
  const before=distance
  const delta=k==='arrowup'||k==='arrowleft'?-1:1
  focus(k==='home'?near:k==='end'?far:distance+delta*(far-near)/40)
  recordPaper(before);message()
  return
 }
 if(k==='pageup'||k==='pagedown'){
  e.preventDefault()
  const before=distance
  focus(distance+(k==='pageup'?-1:1))
  recordPaper(before);message()
 }
 if(k.startsWith('arrow')){
  e.preventDefault()
  spin(.18*((k==='arrowright')-(k==='arrowleft')),.18*((k==='arrowdown')-(k==='arrowup')),'key')
  message()
 }
 if(/^[1-4]$/.test(k)){selected=Number(k)-1;statusLine.textContent='角 '+k+'　·　Q / E 拧转'}
 if(k==='q'||k==='e')settle(selected,0,k==='e'?1:-1)
})
function tick(t){
 if(lesson&&demonstrate(t)){return}
 if(motion){
  const m=motion,x=T.MathUtils.smoothstep(t-m.time,0,m.duration)
  const u=m.d?m.u+(m.d-m.u)*x:m.u*(1-T.MathUtils.clamp((t-m.time)/m.duration,0,1))**3
  rotate(m.i,1,u-m.last);m.last=u;changed=true
  if(x===1){motion=null;finish(m.i,m.d,m.undo)}
 }

 if(changed){sync();samples=0;changed=false;flashAt=null}
 const moving=motion||drag
 // Preserve the original 640-grid measurement at the exact judging pass.
 const limit=Math.max(3,quality.profile.passes)
 const update=!samples||(!moving&&(samples<limit||resolution!==640))
 if(update){
  light(moving)
  if(!moving&&samples===3)judge(t)
 }
 if(update&&(samples===1||samples===limit||samples===3)||flashAt!==null){
  const u=flashAt===null?0:Math.min(1,(t-flashAt)/1700)
  draw(Math.sin(pi*Math.sqrt(u)))
  if(u===1)flashAt=null
 }
}
addEventListener('resize',()=>{view();changed=true})
view();startGame()
