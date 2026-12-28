'use strict'
let hintUsed=false,opening;const preview=$('#preview'),hint=$('#hint')
const pitch=Math.asin(.9),commitAt=.32,guide=$('#grip')
const touches=new Map(),moves=[],statusLine=$('[role=status]')
let drag=null,motion=null,selected=0,changed=true

let passed=false,flashAt=null,spots=[]
const near=6.8,far=12
const paperY=()=>centerY+(distance-focalDepth)*scale*.045
const rails=[...document.querySelectorAll('.depth')]
let sheet,slope=0
function focus(values){
 sheet=values.map((v,i)=>{
  const h=T.MathUtils.clamp(v,near,far)
  const percent=100*(h-near)/(far-near)
  rails[i].style.setProperty('--position',percent+'%')
  rails[i].setAttribute('aria-valuenow',Math.round(percent))
  return h
 })
 distance=(sheet[0]+sheet[1])/2
 slope=(sheet[1]-sheet[0])/(2*offset)
 changed=true
}
function shiftPaper(before,dy){
 const delta=T.MathUtils.clamp(dy,near-Math.min(...before),far-Math.max(...before))
 focus(before.map(h=>h+delta))
}
function recordPaper(before){
 if(before.some((h,i)=>h!==sheet[i]))moves.push([before,0,'paper'])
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
 rails.forEach((r,i)=>r.classList.toggle('active',!!drag?.paper&&(drag.rail==null||drag.rail===i)))
 guide.hidden=drag?.i==null
 $('footer').classList.toggle('passed',passed&&!drag&&!motion)
 $('#undo').disabled=!moves.length
 statusLine.textContent=drag?.i!=null?'看这一角的光　·　沿 '+drag.guide+' 拧转':
 drag?.center?'滑向一条边选角':drag?.paper!=null?'拖滑轨只动一侧，拖投影两侧一起动':
 drag||motion?'':passed?'错落 · 已完成':
 Math.abs(Math.sin(object.rotation.x))>.08||Math.abs(Math.sin(object.rotation.y))>.08?'转动玻璃，找回两侧的光':
 spots.length===1?(spots[0].x<resolution/2?'左边':'右边')+'已合光，试试另一侧的滑轨和角块':
 !moves.length?'分开拖两侧滑轨，看哪边先亮起':'按住玻璃角，找还没聚拢的光'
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
 passed=false;spots=[];focus([10.7,8.1]);flashAt=null
 motion=null;selected=0;moves.length=0
 for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
 rotate(1,1,1)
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
 const {top,height}=rails[drag.rail].firstElementChild.getBoundingClientRect()
 focus(drag.paper.map((v,i)=>i===drag.rail?near+(far-near)*(y-top)/height:v))
}
canvas.onpointerdown=e=>{
 if(motion||e.button!==0||touches.size>=2)return
 canvas.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,e)
 release()
 const tangent=V(),hit=touches.size===1&&!e.shiftKey?pick(e.clientX,e.clientY,tangent):null
 drag={pair:touches.size===2,x:e.clientX,y:e.clientY,i:null,u:0,tangent,center:hit==='fixed'}
 if(rails.includes(e.currentTarget)&&touches.size===1){
  e.preventDefault()
  drag.paper=sheet
  drag.rail=rails.indexOf(e.currentTarget)
  if(e.pointerType!=='touch')slide(e.clientY)
 }else if(hit===null&&touches.size===1&&!e.shiftKey&&
    Math.abs(e.clientX-centerX)+Math.abs(e.clientY-paperY()-Math.cos(pitch)*(focalDepth*scale+slope*(e.clientX-centerX)))/.9<2.68*scale){
  drag.paper=sheet
 }else if(hit===null)drag.spin=[object.rotation.x,object.rotation.y]
 if(typeof hit==='number')grip(hit,e)
 else message()
}
for(const rail of rails)rail.onpointerdown=canvas.onpointerdown
canvas.onpointermove=e=>{
 const last=touches.get(e.pointerId)
 if(!drag||!last||!acceptsMove(e,last))return
 touches.set(e.pointerId,e)
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(drag.paper!=null){
  if(drag.rail!=null)return slide(e.clientY)
  shiftPaper(drag.paper,dy*(far-near)/Math.min(140,scale*1.8))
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
  if(drag.rail!=null&&sheet[drag.rail]!==drag.paper[drag.rail]){
   const target=foci[Math.cos(object.rotation.y)<0?1-drag.rail:drag.rail]
   focus(sheet.map((h,i)=>i===drag.rail&&Math.abs(h-target)<.46?target:h))
  }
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
 if(rails.includes(e.target)&&['arrowup','arrowdown','arrowleft','arrowright','home','end'].includes(k)){
  e.preventDefault()
  const before=sheet
  const delta=k==='arrowup'||k==='arrowleft'?-1:1
  focus(sheet.map((h,i)=>e.target!==rails[i]?h:k==='home'?near:k==='end'?far:h+delta*(far-near)/40))
  recordPaper(before);message()
  return
 }
 if(k==='pageup'||k==='pagedown'){
  e.preventDefault()
  const before=sheet
  shiftPaper(before,k==='pageup'?-1:1)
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
