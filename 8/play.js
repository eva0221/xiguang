'use strict'
const pitch=1.225,roll=-Math.atan(Math.cos(pitch)*(goalDepths[1]-goalDepths[0])/(2*offset)),commitAt=.32,guide=$('#grip')
const touches=new Map(),moves=[],statusLine=$('[role=status]')
let drag=null,motion=null,selected=0,changed=true

let passed=false,flashAt=null,loops=[]
const near=6.8,far=11.2
const paperY=()=>centerY+5.73*scale+(distance-focalDepth)*scale*.045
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
 loops=closedLoops()
 const won=loops.length===2&&crossing(loops)
 if(won&&!passed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)flashAt=t
 passed=won
 message()
}
function message(){
 rails.forEach((r,i)=>r.classList.toggle('active',!!drag?.paper&&(drag.rail==null||drag.rail===i)))
 guide.hidden=drag?.i==null
 $('footer').classList.toggle('passed',passed&&!drag&&!motion)
 $('#undo').disabled=!moves.length
 $('#home').disabled=passed||!!motion||!!drag
 statusLine.textContent=drag?.i!=null?'看这一角的光　·　沿 '+drag.guide+' 拧转':
 drag?.center?'滑向一条边选角':drag?.paper!=null?'拖滑轨只动一侧，拖投影两侧一起动':
 drag||motion?'':passed?'相扣 · 已完成':
 loops.length===1?(loops[0].x<resolution/2?'左边':'右边')+'已闭合，看看另一侧的缺口':
 loops.length===2?'两侧已闭合　·　对照交点和两端的高度':
 '按住一个玻璃角，看它照亮哪一段'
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

let scramble=[],depths,opening
function shuffle(){
 if(drag)return
 const next=ids.map(i=>i>=2?(Math.random()<.5?-1:1):0)
 if(next.every((d,i)=>d===scramble[i]))next[2+Math.floor(Math.random()*2)]*=-1
 hintStep=0
 scramble=next
 opening=[(Math.random()<.5?-1:1)*(.18+.06*Math.random()),(Math.random()<.5?-1:1)*(.16+.09*Math.random())]
 // Either rail can bring its own loop into focus before its neighbour.
 depths=[7.84+Math.random()*.26,9.48+Math.random()*.1]
 reset()
}
function reset(){
 if(drag)return
 passed=false;loops=[];focus(depths);flashAt=null
 motion=null;selected=0;moves.length=0
 for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
 scramble.forEach((d,i)=>rotate(i,d,1))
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
$('#shuffle').onclick=shuffle
const preview=$('#preview'),reference=$('#preview canvas'),hint=$('#hint')
$('#target').onclick=()=>{
 if(drag)return
 $('#begin').textContent='继续探索'
 preview.showModal()
}
reference.onclick=$('#begin').onclick=()=>preview.close()
function showGoal(){
 // Capture only the solved light, before scrambling. Never reveal the corner or rail positions.
 focus(goalDepths);sync()
 for(let i=0;i<Math.min(quality.profile.passes,6);i++)light(false,quality.previewGrid)
 draw()
 const ratio=canvas.width/innerWidth
 const y=paperY()*ratio
 reference.width=Math.round(6.6*scale*ratio)
 reference.height=Math.round(4.6*scale*ratio)
 reference.getContext('2d').drawImage(canvas,(reference.width-canvas.width)/2,reference.height/2-y)
}
let hintStep=0
const clues=['只看两端的弧光，哪一段还没弯起来？','拖空白转动玻璃，试着让两端的弧向内弯。','按住一个角，看它照亮哪一段。让缺口两端接上。','分别滑动两侧，观察交点和两端能否齐平。']
function clue(){
 $('#hintText').textContent=clues[hintStep]
 hint.querySelector('[value=more]').hidden=hintStep===clues.length-1
}
$('#home').onclick=()=>{clue();hint.showModal()}
hint.querySelector('form').onsubmit=e=>{
 if(e.submitter?.value==='more'){e.preventDefault();hintStep++;clue()}
}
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
function onPaper(e){
 const x=(e.clientX-centerX)/scale,y=(e.clientY-paperY())/scale
 const u=x*Math.cos(roll)+y*Math.sin(roll)
 const v=y*Math.cos(roll)-x*Math.sin(roll)
 return Math.abs(u)+Math.abs(v-Math.cos(pitch)*slope*u)/Math.sin(pitch)<2.68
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
    onPaper(e)){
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
  const close=(h,i)=>Math.abs(h-goalDepths[i])<.68
  if(drag.rail!=null&&sheet[drag.rail]!==drag.paper[drag.rail])
   focus(sheet.map((h,i)=>i===drag.rail&&close(h,i)?goalDepths[i]:h))
  else if(drag.rail==null&&sheet[0]!==drag.paper[0]&&sheet.every(close))focus(goalDepths)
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
 const limit=Math.max(8,quality.profile.passes)
 const update=!samples||(!moving&&(samples<limit||resolution!==640))
 if(update){
  light(moving)
  if(!moving&&samples===8)judge(t)
 }
 if(update&&(samples===1||samples===limit||samples===8)||flashAt!==null){
  const u=flashAt===null?0:Math.min(1,(t-flashAt)/1700)
  draw(Math.sin(pi*Math.sqrt(u)))
  if(u===1)flashAt=null
 }
}
addEventListener('resize',()=>{view();changed=true})
view();showGoal();shuffle();$('#reset').onclick=beginLesson;beginLesson();quality.resume()
