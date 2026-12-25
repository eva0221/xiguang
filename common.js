'use strict'
const titles=['','折页','同形','双圆','留光','合光','双辉','错落','相扣','蝶影','一线','星夜']
const level=Number(location.pathname.split('/').at(-2))||Number(location.search.slice(1))||1
const numeral=level===11?'十':level===10?'番外':'〇一二三四五六七八九'[level]
document.title='隙光 · '+titles[level]
$('header').innerHTML='<a href="../index.html" aria-label="返回选关">隙光</a><small>'+numeral+'　'+titles[level]+'</small>'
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
 const early=level<5||level===10
 function newRound(){
  if(drag)return
  hintUsed=false
  opening=randomPose()
  reset()
 }
 $('#shuffle').onclick=newRound
 $('#target').onclick=()=>{
  if(drag)return
  $('#begin').textContent='继续探索'
  preview.showModal()
 }
 const reference=$('#preview canvas')
 reference.onclick=$('#begin').onclick=()=>preview.close()
 $('#home').onclick=()=>hint.showModal()
 hint.querySelector('form').onsubmit=e=>{
  if(e.submitter?.value!=='align'||hintUsed)return
  const {x,y}=object.rotation
  if(Math.cos(x)===1&&Math.cos(y)===1){
   statusLine.textContent='玻璃已扶正，本次未消耗提示'
   return
  }
  hintUsed=true
  spin(-y,-x,'level')
  message()
 }
 // Render the actual optical solution before setting the initial puzzle pose.
 let cy
 if(early){
  pose(0,level===1?pi/2:level===2?Math.atan(Math.SQRT2):paperPitch)
  fold=0
  const targetPages={1:[0,0],2:[.955,.955],3:[.86,.85],4:[1.13,1.13],10:[.90,.90]}
  pages.splice(0,2,...targetPages[level])
  sync()
  if(level===4){exposure=[1,1];capturePrint()}
  cy=centerY+(level===1?0:Math.cos(pitch)*(combined?combinedDepth:sheetDepth)*scale)
 }else{
  focus(level===5?focalDepth:level===6?twinDepth:foci)
  sync()
  cy=paperY()+Math.cos(pitch)*focalDepth*scale
 }
 for(let i=0;i<6;i++)light(false)
 draw()
 const ratio=canvas.width/innerWidth
 reference.width=Math.round(6.6*scale*ratio)
 reference.height=Math.round((early?5.6:4.6)*scale*ratio)
 reference.getContext('2d').drawImage(canvas,(reference.width-canvas.width)/2,reference.height/2-cy*ratio)
 preview.showModal()
 newRound()
 requestAnimationFrame(tick)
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
