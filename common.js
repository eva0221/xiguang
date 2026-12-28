'use strict'
const titles=['','折页','同形','双圆','留光','合光','双辉','错落','相扣','蝶影','一线','星夜']
const level=Number(location.pathname.split('/').at(-2))||Number(location.search.slice(1))||1
const numeral=level===11?'十':level===10?'番外':'〇一二三四五六七八九'[level]
document.title='光落成形 · '+titles[level]
$('header').innerHTML='<a href="../index.html" aria-label="返回选关">光落成形</a><small>'+numeral+'　'+titles[level]+'</small>'
$('#goal').textContent=level===11?'圣诞终章　·　星夜':titles[level]
const onward=level===9?'../11/index.html':level>=10?'../index.html':level<4?'index.html?'+(level+1):'../'+(level+1)+'/index.html'
$('footer').insertAdjacentHTML('beforeend','<a href="'+onward+'">'+(level>=10?'选关':'下一关')+'　↗</a>')
function spin(dx,dy,source){
 const {x,y}=object.rotation
 // The yaw axis can point down on screen after a vertical flip.
 // Keep one direction per drag. Alignment uses model angles directly.
 const tilt=drag?.spin?.[0]??x
 const view=camera.matrixWorld.elements
 const axisUp=view[5]*Math.cos(tilt)+view[6]*Math.sin(tilt)
 const reversed=source!=='level'&&axisUp < -1e-8
 orient(x+dy,y+(reversed?-dx:dx))
 if(!drag)stopSpin([x,y],source)
}
function randomPose(){
 return [-.21-Math.random()*.11,(Math.random()<.5?-1:1)*(.28+Math.random()*.20)]
}
function startGame(){
 const early=!!paperGoal[level]
 function newRound(){
  if(drag)return
  hintUsed=false
  if(level===2){
   doublePage=!doublePage
   $('#shuffle').textContent=doublePage?'单页':'双页'
   $('#actions [value=shuffle]').innerHTML=doublePage?'单页<small>只试一边</small>':'双页<small>两边一起试</small>'
   beginLesson()
  }else{
   opening=randomPose()
   reset()
  }
 }
 $('#shuffle').onclick=newRound
 $('#target').onclick=()=>{
  if(drag)return
  $('#begin').textContent='继续探索'
  preview.showModal()
 }
 const reference=$('#preview canvas')
 reference.onclick=$('#begin').onclick=()=>preview.close()
 teachHints()
 // Render the actual optical solution before setting the initial puzzle pose.
 let cy
 if(early){
  pose(0,level===1?pi/2:level===2?Math.atan(Math.SQRT2):paperPitch)
  fold=0

  pages.splice(0,2,...paperGoal[level])
  sync()
  if(level===4){exposure=[1,1];capturePrint()}
  cy=centerY+(level===1?0:Math.cos(pitch)*(combined?combinedDepth:sheetDepth)*scale)
 }else{
  focus(level===5?focalDepth:level===6?twinDepth:foci)
  sync()
  cy=paperY()+Math.cos(pitch)*focalDepth*scale
 }
 for(let i=0;i<Math.min(quality.profile.passes,6);i++)light(false,quality.previewGrid)
 draw()
 const ratio=canvas.width/innerWidth
 reference.width=Math.round(6.6*scale*ratio)
 reference.height=Math.round((early?5.6:4.6)*scale*ratio)
 reference.getContext('2d').drawImage(canvas,(reference.width-canvas.width)/2,reference.height/2-cy*ratio)
 opening=[0,0]
 $('#reset').onclick=beginLesson
 beginLesson()
 quality.resume()
}

// Wait for intent before recording any movement. While waiting, the last
// pointer position stays at contact so the first deliberate drag loses no travel.
function acceptsMove(e,last){
 if(e.pointerType!=='touch')return true
 if(drag.pair&&touches.size===1)return false
 if(drag.touchStarted)return true
 const dx=Math.abs(e.clientX-last.clientX),dy=Math.abs(e.clientY-last.clientY)
 if(drag.page!=null||drag.paper!=null){
  if(dy<8||dy<dx)return false
 }else if(Math.hypot(dx,dy)<8)return false
 drag.touchStarted=true
 return true
}

$('nav').insertAdjacentHTML('beforeend','<button id="moreActions" aria-haspopup="dialog">更多</button>')
document.body.insertAdjacentHTML('beforeend',`<dialog id="actions" aria-label="本局操作">
 <form method="dialog">
  <button value="reset">重来<small>回到本局起点</small></button>
  <button value="shuffle">换局<small>重新打乱</small></button>
  <button value="cancel" autofocus>继续探索</button>
 </form>
</dialog>`)
const actions=$('#actions')
$('#moreActions').onclick=()=>{if(!drag&&!motion)actions.showModal()}
actions.querySelector('form').onsubmit=e=>{
 const id=e.submitter?.value
 if(id==='reset'||id==='shuffle')$('#'+id).click()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&drag)cancel()})

// Animate the same geometry used in play. Only the final scramble is judged.
const paperGoal={1:[0,0],2:[Math.atan(Math.SQRT2),Math.atan(Math.SQRT2)],3:[.86,.85],4:[1.13,1.13],10:[.9,.9]}
const watch=['','看白色光环','看白光','看折痕两边的圆','看金光和白光的交点','看白光分成几束','看两束白光','看左右两束光','看两个环的交点','看蝶翼的四道弧','看折痕上的白光','看星尖之间的光']
let lesson=null,doublePage=false
function beginLesson(){
 if(drag||lesson)return
 reset()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const flat=!!paperGoal[level]
 const goal=flat?paperGoal[level]:level===5?[focalDepth]:level===6?[twinDepth]:level===7?foci:level===8?goalDepths:focalPair
 const end=flat?pages.slice():level<7?[distance]:sheet.slice()
 const turns=corner.map(o=>o.quaternion.clone())
 const order=ids.filter(i=>Math.abs(turns[i].w)<.99)
 lesson={goal,end,turns,order,start:null}
 if(flat){
  glintStart=null;glint=0;cue.hidden=true
  if(level===4){
   orient(0,0)
   for(const o of corner){o.quaternion.identity();o.position.set(0,0,0)}
   pages.fill(0);sync();exposure=[1,1];capturePrint()
  }
 }
 document.body.classList.add('watching')
 statusLine.textContent=watch[level]
}
function demonstrate(t){
 const {goal,end,order,turns}=lesson
 lesson.start??=t
 const elapsed=t-lesson.start
 const phase=(at,span)=>T.MathUtils.smoothstep(elapsed-at,0,span)
 const flat=!!paperGoal[level]
 const paperFirst=level===2||level===4||level===7
 const first=level===2?1450:1150
 const interval=level===2?1350:850
 const sheetStart=first+(paperFirst||level===1?0:750+450*(order.length-1))
 const turnStart=first+(level===7?1600:paperFirst||level===1?1050:0)
 if(level===1){
  const viewChange=phase(first,1000)
  pose(start[0]*viewChange,T.MathUtils.lerp(pi/2,start[1],viewChange))
  fold=.52*viewChange
 }
 const u=phase(sheetStart,interval)
 const v=level===2&&doublePage?phase(2950,1350):level===7?phase(sheetStart+650,850):u
 const values=goal.map((h,i)=>T.MathUtils.lerp(h,end[i],i?v:u))
 if(flat){
  pages.splice(0,2,...values)
  if(level===4&&elapsed>=turnStart)exposure=bands=null
 }else focus(level<7?values[0]:values)
 order.forEach((i,j)=>{
  const o=corner[i]
  o.quaternion.identity().slerp(turns[i],phase(turnStart+450*j,700))
  rotate(i,0,0)
 })
 const tilt=opening.some(Boolean)?phase(Math.max(first+1650,sheetStart+interval),850):1
 orient(opening[0]*tilt,opening[1]*tilt)
 if(u===1&&v===1&&tilt===1&&(!order.length||elapsed>=turnStart+450*(order.length-1)+700)){
  lesson=null
  document.body.classList.remove('watching')
  reset()
  return false
 }
 sync()
 if(!elapsed||elapsed>first)samples=0
 if(samples<quality.profile.passes){light(true,elapsed>first?0:quality.previewGrid);draw()}
 return true
}
for(const type of ['pointerdown','click','keydown','wheel']){
 addEventListener(type,e=>{
  if(!lesson||e.target.closest?.('header,#music,#graphics,#graphicsPanel')||e.metaKey||e.ctrlKey)return
  if(type==='keydown'&&e.key==='Tab')return
  e.stopImmediatePropagation();e.preventDefault()
 },{capture:true,passive:false})
}
$('#reset').textContent='重看'
$('#actions [value=reset]').innerHTML='重看<small>重放开场，回到本局起点</small>'
if(level===2){
 $('#shuffle').textContent='双页'
 $('#actions [value=shuffle]').innerHTML='双页<small>两边一起试</small>'
}
const lessons={
 1:['看下面白光断开的地方。','按住一个玻璃角，看看对应的弧。','拧角接上断口。沿光看能比较两层开口。'],
 2:['看白心两边的高低。','上下拖动一侧彩影，另一侧会保持不动。','看彩影的上边缘，试着让两边齐平。'],
 3:['白光在折痕两边各围成一个圆。','拧角改变开口，折纸改变弧度。','先补齐白光，再上下拖动变形的那一侧。'],
 4:['金色的是上一次拧角时留下的光。','先把两页向下放平，再拧角印下完整的白线。','把两页向上折，让白线与金线交叉。'],
 5:['观察三色光之间的距离。','上下拖投影，看看哪几束会靠近。','按住一个角，找到落单的那束光，再拧动它。'],
 6:['两侧各有一束白光。','拖动投影，让两边的光一起收拢。','如果只有一侧聚拢，按住玻璃角找另一侧缺的光。'],
 7:['两束光在不同的高度聚拢。','拖一侧滑轨，只改变这一侧的高度。','留住已经亮起的白点，拧角找另一束光。'],
 10:['看白光在折痕处的弯折。','拧角接上白光，再分别拖动两页。','让两侧的白光与折痕交点一样高。']
}
function teachHints(){
 const more=document.createElement('button')
 more.value='more';more.textContent='再看一点'
 const align=hint.querySelector('[value=align]')
 align.before(more)
 align.textContent='扶正玻璃'
 let step=0,lines
 function show(){
  $('#hintTitle').textContent=titles[level]
  $('#hintText').textContent=lines[step]
  more.hidden=step===lines.length-1
  align.hidden=!more.hidden||hintUsed||!object.rotation.x&&!object.rotation.y
 }
 $('#home').onclick=()=>{
  lines=[...lessons[level]]
  if(object.rotation.x||object.rotation.y){
   lines.unshift('拖动上方空白，观察整片投影怎样变化。')
   if(!hintUsed)lines.push(level===4?'可扶正一次。转动玻璃会清除旧的金线。':'可扶正一次，角块和纸面保持原样。')
  }
  step=0;show();hint.showModal()
 }
 hint.querySelector('form').onsubmit=e=>{
  if(e.submitter===more){e.preventDefault();step++;show();return}
  if(e.submitter!==align||align.hidden||hintUsed)return
  const {x,y}=object.rotation
  hintUsed=true
  spin(-y,-x,'level');message()
 }
}
