'use strict'
const titles=['','折页','同形','双圆','留光','合光','双辉','错落','相扣','蝶影','一线','星夜']
const level=Number(location.pathname.split('/').at(-2))||Number(location.search.slice(1))||1
// Route IDs also identify saved wins. Keep them stable when reordering.
const numeral=level===11?'十':level===4?'挑战':level===10?'四':'〇一二三四五六七八九'[level]
document.title='光落成形 · '+titles[level]
$('header').innerHTML='<a href="../index.html" aria-label="返回选关">光落成形</a><small>'+numeral+'　'+titles[level]+'</small>'
$('#goal').textContent=level===11?'圣诞终章　·　星夜':titles[level]
const end=level===4||level===11
const onward=end?'../index.html':level===3?'index.html?10':level===10?'../5/index.html':level===9?'../11/index.html':level<3?'index.html?'+(level+1):'../'+(level+1)+'/index.html'
$('footer').insertAdjacentHTML('beforeend','<a href="'+onward+'">'+(end?'选关':'下一关')+'　↗</a>')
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
// Gesture distances stay calibrated to the original screen size, independent of framing.
function gestureScale(){
 return level===1?scale:Math.min(innerWidth/6.9,innerHeight/(11.5-3.7*Math.sin(.58)**5))
}
// Fixed orthographic frame for the whole rail travel, including the tilted receiver.
function lensView(){
 const w=innerWidth,h=innerHeight,r=level===8?roll:0
 const span=far*Math.cos(pitch),dx=-span*Math.sin(r),dy=span*Math.cos(r)
 const pad=Math.min(64,h*.1)
 scale=Math.min(w/(6.9+Math.abs(dx)),(h-2*pad)/(6.1+dy))
 centerX=(w-scale*dx)*.5;centerY=(h-scale*dy)*.5
 camera.quaternion.setFromEuler(new T.Euler(-pitch,0,r,'YXZ'))
 camera.position.set(0,0,16).applyQuaternion(camera.quaternion)
 camera.left=-centerX/scale;camera.right=(w-centerX)/scale
 camera.top=centerY/scale;camera.bottom=(centerY-h)/scale
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function onPaper(e){
 picker.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const plane=new T.Plane(V(level<7?0:slope,1,0),distance)
 const p=picker.ray.intersectPlane(plane,V())
 return p&&Math.abs(p.x)+Math.abs(p.z)<2.68
}
function captureGoal(reference,depth,height){
 const c=V(0,-depth,0).project(camera)
 const ratio=canvas.width/innerWidth
 reference.width=Math.round(6.6*scale*ratio)
 reference.height=Math.round(height*scale*ratio)
 reference.getContext('2d').drawImage(canvas,(reference.width-(1+c.x)*canvas.width)/2,(reference.height-(1-c.y)*canvas.height)/2)
}
function startGame(){
 const early=!!paperGoal[level]
 function newRound(){
  if(drag)return
  if(level===2){
   doublePage=!doublePage
   $('#shuffle').textContent=doublePage?'单页':'双页'
   $('#actions [value=shuffle]').innerHTML=doublePage?'单页<small>只试一边</small>':'双页<small>两边一起试</small>'
   reset()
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
 if(early){
  pose(0,level===2?Math.atan(Math.SQRT2):paperPitch)
  fold=0

  pages.splice(0,2,...paperGoal[level])
  sync()
  if(level===4){
   pages.fill(0);measurePrint()
   pages.splice(0,2,...paperGoal[level])
  }
 }else{
  focus(level===5?focalDepth:level===6?twinDepth:foci)
  sync()
 }
 for(let i=0;i<Math.min(quality.profile.passes,6);i++)light(false,quality.previewGrid)
 if(early)draw()
 else draw(0,true)
 captureGoal(reference,early?sheetDepth:distance,early?5.6:4.6)
 opening=level===2?[0,0]:randomPose()
 reset()
 quality.resume()
}

// Wait for intent before recording any movement. While waiting, the last
// pointer position stays at contact so the first deliberate drag loses no travel.
function acceptsMove(e,last){
 if(e.pointerType!=='touch')return true
 if(drag.pair&&touches.size===1)return false
 if(drag.touchStarted)return true
 const dx=Math.abs(e.clientX-last.clientX),dy=Math.abs(e.clientY-last.clientY)
 if(drag.sheet||drag.page!=null||drag.paper!=null){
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

// The solved render is only for the optional still. Reveal the canvas after the first playable frame.
canvas.style.visibility='hidden'
const paperGoal={1:[0,0],2:[Math.atan(Math.SQRT2),Math.atan(Math.SQRT2)],3:[.86,.85],4:[1.13,1.13],10:[.9,.9]}
let doublePage=false
if(level===2){
 $('#shuffle').textContent='双页'
 $('#actions [value=shuffle]').innerHTML='双页<small>两边一起试</small>'
}
const lessons={
 1:['看下面白光断开的地方。','按住一个玻璃角，看看对应的弧。','拧角接上断口，再上下拖彩影改变纸面。'],
 2:['看白心两边的高低。','上下拖动一侧彩影，另一侧会保持不动。','看彩影的上边缘，试着让两边齐平。'],
 3:['白光在折痕两边各围成一个圆。','拧角改变开口，折纸改变弧度。','先补齐白光，再上下拖动变形的那一侧。'],
 4:['纸放平时，完整的白光会留下金痕。','拖动一侧彩影，看看金痕和白光怎样分开。','让左边的白光接上右边的金痕，再看另一边。'],
 5:['观察三色光之间的距离。','上下拖投影，看看哪几束会靠近。','按住一个角，找到落单的那束光，再拧动它。'],
 6:['两侧各有一束白光。','拖动投影，让两边的光一起收拢。','如果只有一侧聚拢，按住玻璃角找另一侧缺的光。'],
 7:['两束光在不同的高度聚拢。','拖一侧滑轨，只改变这一侧的高度。','留住已经亮起的白点，拧角找另一束光。'],
 10:['看白光在折痕处的弯折。','拧角接上白光，再分别拖动两页。','让两侧的白光与折痕交点一样高。']
}
function teachHints(){
 const more=document.createElement('button')
 more.value='more';more.textContent='再看一点'
 hint.querySelector('form').append(more)
 let step=0,lines
 function show(){
  $('#hintTitle').textContent=titles[level]
  $('#hintText').textContent=lines[step]
  more.hidden=step===lines.length-1
 }
 $('#home').onclick=()=>{
  lines=[...lessons[level]]
  if(object.rotation.x||object.rotation.y){
   lines.unshift('拖动上方空白，观察整片投影怎样变化。')
  }
  step=0;show();hint.showModal()
 }
 hint.querySelector('form').onsubmit=e=>{
  if(e.submitter===more){e.preventDefault();step++;show();return}
 }
}
