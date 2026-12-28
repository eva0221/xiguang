'use strict'
let opening;const preview=$('#preview'),hint=$('#hint')
const sideLimit=1.14,commitAt=.32,guide=$('#grip')
const sheetDepth=level===2?10.5:13.15,paperPitch=Math.asin(.9)
const start=[0,paperPitch],moves=[],touches=new Map(),statusLine=$('[role=status]')
let [yaw,pitch]=start,fold=.52,drag=null,motion=null,flight=null,selected=0
let dirty=true,changed=true,solved=false,check=true,previous=null
const pages=[0,0],paperMoves=[]
let folding=false,combined=false,pageIndex=0
let beam=false,imprint=false,exposure=null,printDirty=false
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let glintStart=null,glint=0
function paperAngle(i,angle){
 pages[i]=T.MathUtils.clamp(angle,0,1.13)
 // Give a narrow valid band a few extra pixels of travel on either side.
 if(beam&&drag?.page===i&&beamSides[i]&&!beamSides[i](pages[i])){
  for(let step=1;step<=10;step++){
   const delta=.005*step
   const near=[pages[i]-delta,pages[i]+delta].find(v=>v>=0&&v<=1.13&&beamSides[i](v))
   if(near!==undefined){
    // Land just inside the band instead of balancing on its edge.
    const inside=near+Math.sign(near-pages[i])*.012
    pages[i]=inside>=0&&inside<=1.13&&beamSides[i](inside)?inside:near
    break
   }
  }
 }
 changed=true;check=!drag
}
const cue=$('#cue')
let aligned=true
function placeCue(){
 if(cue.hidden)return
 const i=Number(cue.dataset.side)
 cue.style.left=centerX+(i?1:-1)*2.72*scale+'px'
 cue.style.top=centerY+scale*Math.cos(pitch)*(sheetDepth-1.15*Math.tan(pages[i]))+'px'
}
function message(){
 cue.hidden=true
 $('#home').disabled=!!drag||!!motion||solved
 guide.hidden=drag?.i==null
 const passed=!(beam&&drag)&&solved&&!check&&!motion&&!drag?.sheet&&drag?.page==null&&drag?.i==null&&!drag?.center
 statusLine.parentElement.classList.toggle('passed',passed)

 $('#undo').disabled=!(folding?paperMoves:moves).length
 if(passed){
  const text=beam?'一线已通过':imprint?'第四关已通过':combined?'第三关已通过':folding?'第二关已通过':'第一关已通过'
  if(statusLine.textContent!==text)statusLine.textContent=text
  return
 }
 if(level===2){
  if(drag?.spin)statusLine.textContent='转动玻璃，两边一起变'
  else if(drag?.page!=null)statusLine.textContent=(drag.page?'右页':'左页')+'　↕'
  else if(!aligned)statusLine.textContent='转动上方玻璃，让白光重新连起来'
  else{
   const side=Math.abs(pages[0]-pitch)>=Math.abs(pages[1]-pitch)?0:1
   cue.dataset.side=side
   cue.classList.toggle('down',pages[side]>pitch)
   cue.hidden=false;placeCue()
   statusLine.textContent=paperMoves.length?'看心形两边的高低':'上下拖动彩影，还原白色的心'
  }
  return
 }
 if(folding&&drag?.i==null&&!drag?.center){
  if(beam){
   if(drag?.page!=null)statusLine.textContent=(drag.page?'右页':'左页')+'　↕　上下折纸'
   else if(drag?.spin)statusLine.textContent='转动整块玻璃'

   else if(beamSides[0]?.(pages[0])&&!beamSides[1](pages[1]))statusLine.textContent='左边已平　·　上下拖右侧彩影'
   else if(beamSides[1]?.(pages[1])&&!beamSides[0](pages[0]))statusLine.textContent='右边已平　·　上下拖左侧彩影'
   else statusLine.textContent='拧角接上白光，拖动两侧彩影把它拉平'
  }else if(drag?.page!=null)statusLine.textContent=(drag.page?'右页':'左页')+'　↕'
  else if(drag?.spin)statusLine.textContent='转动玻璃，两侧一起变'
  else if(drag)statusLine.textContent=''
  else if(imprint){
   const last=paperMoves.at(-1)
   if(!exposure)statusLine.textContent=last?.[2]==='spin'&&last[5]?
    '拧一下角，重新把白光印在纸上':
    '拧一下玻璃角，把白光印在纸上'
   else if(!bands||bands.includes(null))statusLine.textContent='拧动另一角，让白光从左连到右'
   else statusLine.textContent=exposure.some(c=>c<.68)?
    '先把纸放平些，再拧角留下新的金线':
    pages.every((angle,i)=>Math.abs(Math.cos(angle)-exposure[i])<.06)?
    '上下拖动投影，把重叠的两条线分开':
    '让白光和金线在纸的折痕上交叉成 X'
  }else statusLine.textContent=Math.abs(Math.sin(object.rotation.x))>.08||Math.abs(Math.sin(object.rotation.y))>.08?'转动上方玻璃，找回两道白光':'拧角、折纸，让两边的白光各围成一个圆'
  return
 }
 const top=pitch===pi/2
 statusLine.textContent=drag?.i!=null?'沿 '+drag.guide+' 拧转　·　拖回可取消':
 drag?.center?'滑向一条边选角':
 flight?(flight.p+flight.dp>sideLimit?'镜头移向正上方　·　上下两层将重合':'镜头回到侧面'):
 drag?.sheet?'上下拖动，观察白光的弧度':
 aligned&&fold>0?(top?'回到侧面，观察纸上的白光':'上下拖动彩影，让白光成圆'):
 Math.abs(Math.sin(object.rotation.x))>.08||Math.abs(Math.sin(object.rotation.y))>.08?'拖上方空白转动玻璃，观察纸上的白光':
 top?'正上方　·　上下两层重合，拖角试转':
 moves.length?'让上下两层的弧形开口对齐':'拧动玻璃角，补全白色光环'
}
function pose(a,p){
 yaw=a;pitch=T.MathUtils.clamp(p,imprint?.05:.53,pi/2)
 view();dirty=true
 const top=pitch>sideLimit
 $('#sun').setAttribute('aria-pressed',top)
 $('#sun').textContent=top?'回到侧面':'沿光看'
}
// The lamp and camera stay put. Keep one undo entry per drag or wheel burst.

function orient(x,y){
 object.rotation.set(x,y,0,'XYZ')
 changed=true;check=!drag
}
function stopSpin(before,source){
 const snap=(v,t)=>Math.abs(Math.sin(v))<t?Math.round(v/pi)*pi:v
 const {x,y}=object.rotation
 if(source==='drag')orient(snap(x,.16),snap(y,.075))
 if(before[0]===object.rotation.x&&before[1]===object.rotation.y)return
 const history=folding?paperMoves:moves
 const last=history.at(-1),now=performance.now()
 if(source==='wheel'&&last?.[3]==='wheel'&&now-last[4]<300)last[4]=now
 else history.push([...before,'spin',source,now,exposure])
 if(exposure){exposure=null;bands=null}
}
function fly(a,p){
 flight={a:yaw,p:pitch,da:Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw)),dp:p-pitch,time:performance.now()}
 message()
}
function sunlight(){
 if(drag||folding)return
 if(pitch>sideLimit)fly(...(previous||start))
 else{previous=[yaw,pitch];fly(yaw,pi/2)}
}
function reset(){
 if(drag)return
 orient(...opening)
 exposure=bands=null;printDirty=false
 motion=flight=previous=null;solved=false;fold=.52
 for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
 if(folding){
  paperMoves.length=0;selected=pageIndex=0
  if(beam){
   rotate(0,1,1)

   pages[0]=.29;pages[1]=.84
   pose(0,paperPitch)
  }else if(combined){
   rotate(0,1,1);rotate(imprint?1:2,1,1)
   pages[0]=imprint?0:1.04;pages[1]=imprint?0:.18
   pose(0,paperPitch)
  }else{
   pages[0]=.11;pages[1]=doublePage?1.13:paperGoal[2][1]
   pose(0,Math.atan(Math.SQRT2))
  }
  changed=check=true;message();return
 }
 rotate(0,1,1);rotate(2,-1,1)
 moves.length=0;selected=0;pose(...start);changed=check=true;message()
}
function finish(i,d,undo){
 if(d&&!undo){
  if(imprint&&!beam){
   paperMoves.push([i,d,'turn',exposure])
   exposure=pages.map(Math.cos)
   printDirty=true
  }else if(combined)paperMoves.push([i,d,'turn'])
  else moves.push([i,d])
 }
 check=changed=true;message()
}
function settle(i,u,d,undo=false){
 if(u===d)return finish(i,d,undo)
 motion={i,u,d,last:u,time:performance.now(),duration:d?55+180*Math.abs(d-u):170,undo}
 message()
}
function undo(){
 if(folding){
  if(drag||motion||!paperMoves.length)return
  const entry=paperMoves.pop(),[i,d,kind,prior]=entry
  if(kind==='spin'){orient(i,d);exposure=entry[5];printDirty=!!exposure}
  else if(kind==='turn'){
   if(imprint&&!beam){exposure=prior;printDirty=!!prior}
   settle(i,0,-d,true)
  }
  else paperAngle(i,d)
  return
 }
 if(!motion&&!drag&&moves.length){
  const [i,d,kind]=moves.pop()
  if(kind==='spin')orient(i,d)
  else if(kind==='sheet')setFold(i)
  else settle(i,0,-d,true)
 }
}
$('#undo').onclick=undo
$('#reset').onclick=reset
$('#sun').onclick=sunlight
function release(){
 if(!drag)return
 if(drag.sheet)setFold(drag.initial)
 else if(drag.page!=null){paperAngle(drag.page,drag.initial);check=true}
 else if(drag.spin){orient(...drag.spin);check=true}
 else if(drag.u){rotate(drag.i,1,-drag.u);changed=true}
 drag=null;changed=true;message()
}
function cancel(){touches.clear();release()}
function grip(i,e){
 selected=drag.i=i
 drag.x=e.clientX;drag.y=e.clientY
 drag.center=false
 drag.span=Math.max(100,gestureScale()*1.62)
 const angle=Math.atan2(drag.tangent.y,drag.tangent.x)
 guide.dataset.turn=0
 Object.assign(guide.style,{left:e.clientX+'px',top:e.clientY+'px',width:2*commitAt*drag.span+'px',transform:'translateX(-50%) rotate('+angle+'rad)'})
 const a=Math.round(angle*4/pi)
 drag.guide=['↔','↖ ↘','↕','↙ ↗'][(a+4)%4]
 changed=true;message()
}
function setFold(v){
 fold=T.MathUtils.clamp(v,0,.72)
 changed=true;check=!drag
}
function finishFold(initial){
 if(initial!==fold)moves.push([initial,0,'sheet'])
 changed=check=true
}
// Back-project the pointer onto the folded receiver, then trace toward the
// sun through the uncut hull. This keeps the white gap part of the grab area.
function beamTarget(e){
 if(e.shiftKey||!folding&&pitch>sideLimit)return 'glass'
 if(!cue.hidden){
  const r=cue.getBoundingClientRect()
  if(Math.abs(e.clientX-r.x-r.width/2)<26&&Math.abs(e.clientY-r.y-r.height/2)<36)return Number(cue.dataset.side)
 }
 const x=(e.clientX-centerX)/scale,side=x<0?0:1
 const h=sheetDepth-Math.abs(x)*Math.tan(folding?pages[side]:fold)
 const depth=((e.clientY-centerY)/scale-h*Math.cos(pitch))/Math.sin(pitch)
 const inv=object.quaternion.clone().invert()
 const ray=new T.Ray(V(x,-4,depth).applyQuaternion(inv),y.clone().applyQuaternion(inv))
 for(let i=0;i<4;i++){
  if(ray.intersectTriangle(points[i],points[(i+1)%4],points[(i+2)%4],false,V()))return side
 }
 return !folding||e.clientY<glassY+glassScale*3.15?'glass':null
}
canvas.onpointerdown=e=>{
 if(motion||flight||e.button!==0||touches.size>=2)return
 if(drag?.sheet||drag?.page!=null)return
 const target=beamTarget(e)
 if(folding&&target===null&&!touches.size)return
 canvas.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,e)
 release()
 // A visible glass tip takes priority if the two silhouettes overlap.
 if(touches.size===1&&typeof target==='number'&&(folding||pick(e.clientX,e.clientY,V())===null)){
  if(!folding){
   drag={sheet:true,initial:fold,y:e.clientY}
   message();return
  }
  pageIndex=target
  drag={page:pageIndex,initial:pages[pageIndex],y:e.clientY}
  message();return
 }
 const tangent=V(),hit=touches.size===1&&!e.shiftKey&&(!folding||combined)?pick(e.clientX,e.clientY,tangent):null
 drag={pair:touches.size===2,x:e.clientX,y:e.clientY,i:null,u:0,tangent,center:hit==='fixed'}
 if(hit===null)drag.spin=[object.rotation.x,object.rotation.y]
 if(typeof hit==='number')grip(hit,e)
 else message()
}
canvas.onpointermove=e=>{
 if(!drag&&e.pointerType==='mouse'){
  const target=beamTarget(e)
  canvas.style.cursor=target===null?'default':target==='glass'?'grab':'ns-resize'
 }
 const last=touches.get(e.pointerId)
 if(!drag||!last||!acceptsMove(e,last))return
 touches.set(e.pointerId,e)
 if(drag.sheet){
  setFold(drag.initial+(drag.y-e.clientY)/Math.max(105,scale*1.8))
  return
 }
 if(drag.page!=null){
  if(beam&&!drag.moved&&Math.abs(drag.y-e.clientY)<4)return
  drag.moved=true
  paperAngle(drag.page,drag.initial+(drag.y-e.clientY)/Math.max(115,gestureScale()*2.25))
  if(level===2&&aligned){
   const dz=.94*b*(Math.sin(pitch)-Math.cos(pitch)*Math.tan(pages[drag.page]))
   statusLine.textContent=(drag.page?'右页':'左页')+'　'+(Math.abs(dz)<.16?'已平':dz>0?'↑':'↓')
  }
  return
 }
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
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
 if(drag.sheet){finishFold(drag.initial);drag=null;message();return}
 if(drag.page!=null){
  if(pages[drag.page]!==drag.initial)paperMoves.push([drag.page,drag.initial])
  drag=null;changed=check=true;message();return
 }
 const {i,u,spin:before}=drag;drag=null;dirty=true
 if(before){
  if(before[0]!==object.rotation.x||before[1]!==object.rotation.y)stopSpin(before,'drag')
  else check=changed=true
 }
 if(i!==null)settle(i,u,Math.abs(u)>=commitAt?Math.sign(u):0)
 message()
}
canvas.onpointercancel=cancel
canvas.onlostpointercapture=e=>{if(touches.has(e.pointerId))cancel()}
addEventListener('blur',cancel)
canvas.onwheel=e=>{
 if(e.metaKey||e.ctrlKey||drag)return
 if(motion||beamTarget(e)!=='glass')return
 e.preventDefault();spin(-e.deltaX*.005,-e.deltaY*.005,'wheel')
}
addEventListener('keydown',e=>{
 if(preview.open||hint.open||actions.open)return
 if(e.key==='Escape')return cancel()
 if(e.metaKey||e.ctrlKey||drag||motion||e.target.tagName==='BUTTON'&&e.key===' ')return
 const k=e.key.toLowerCase()
 if(k===' '){e.preventDefault();sunlight()}
 if(!folding&&(k==='pageup'||k==='pagedown')){
  e.preventDefault()
  const before=fold
  setFold(fold+(k==='pageup'?.06:-.06));finishFold(before)
 }
 if(k==='z')undo()
 if(k==='h')reset()
 if((!folding||e.shiftKey)&&k.startsWith('arrow')){
  e.preventDefault()
  spin(.18*((k==='arrowright')-(k==='arrowleft')),.18*((k==='arrowdown')-(k==='arrowup')),'key')
  return
 }
 if(folding){
  if(k==='arrowleft'||k==='arrowright'){
   pageIndex=k==='arrowleft'?0:1
   if(!solved)statusLine.textContent=(pageIndex?'右页':'左页')+'　·　上下键折纸'
  }
  if(k==='arrowup'||k==='arrowdown'){
   e.preventDefault()
   const old=pages[pageIndex]
   paperAngle(pageIndex,old+(k==='arrowup'?.035:-.035))
   if(old!==pages[pageIndex])paperMoves.push([pageIndex,old])
  }
  if(!combined)return
 }
 if(/^[1-4]$/.test(k)){selected=Number(k)-1;if(!solved)statusLine.textContent='角 '+k+'　·　Q / E 拧转'}
 if(k==='q'||k==='e')settle(selected,0,k==='e'?1:-1)
})
function tick(t){
 if(flight&&t>=flight.time){
  const f=flight,x=T.MathUtils.smoothstep(t-f.time,0,1080)
  pose(f.a+f.da*x,f.p+f.dp*x)
  if(x===1){flight=null;message()}
 }
 if(motion){
  const m=motion,x=T.MathUtils.smoothstep(t-m.time,0,m.duration)
  const u=m.d?m.u+(m.d-m.u)*x:m.u*(1-T.MathUtils.clamp((t-m.time)/m.duration,0,1))**3
  rotate(m.i,1,u-m.last);m.last=u;changed=true
  if(x===1){motion=null;finish(m.i,m.d,m.undo)}
 }
 if(changed){
  sync()
  samples=0;changed=false
  if(check){
   if(printDirty){capturePrint();printDirty=false}
   const wasSolved=solved
   check=false
   if(folding){
    if(level===2)aligned=openPaths()===384
    solved=beam?levelBeam():imprint?!!exposure&&crossed():combined?circlesAligned():shadowAligned()
   }else{
    aligned=openPaths()===384
    solved=aligned&&fold===0
   }
   if(solved&&!wasSolved&&!reducedMotion.matches)glintStart=t
   message()
  }
 }
 if(glintStart!==null){
  glint=(t-glintStart)/2100
  if(glint>=1||!solved||drag||motion||reducedMotion.matches){
   glintStart=null;glint=0
  }
  dirty=true
 }
 const moving=motion||drag||flight
 if(!samples||(!moving&&(samples<quality.profile.passes||resolution!==quality.profile.still))){
  light(moving);dirty=dirty||samples===1||samples===quality.profile.passes
 }
 if(dirty){draw();dirty=false;placeCue()}
}
addEventListener('resize',()=>pose(yaw,pitch))
folding=level!==1;combined=level>=3;imprint=level>=4;beam=level===10
$('#sun').hidden=folding
if(folding)canvas.setAttribute('aria-label','拖上方空白或 Shift 加方向键转动玻璃，拖彩影折纸。左右键选页，上下键折纸。'+(combined?'拖角块拧转，数字键选角，Q 或 E 拧角。':''))
startGame()
