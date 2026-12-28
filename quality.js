'use strict'
const quality=(()=>{
 const key='xiguang:quality'
 const profiles={
  low:{label:'流畅',fps:24,ratio:1,pixels:420000,move:128,still:256,passes:3,aa:1},
  mid:{label:'均衡',fps:30,ratio:1.4,pixels:920000,move:192,still:384,passes:6,aa:2},
  high:{label:'高清',fps:60,ratio:2,pixels:3100000,move:320,still:640,passes:16,aa:4}
 }
 let saved
 try{saved=localStorage.getItem(key)}catch{}
 let mode=Object.hasOwn(profiles,saved)?saved:'low'
 const menu=!!document.querySelector('main')
 document.body.insertAdjacentHTML('beforeend',`
 <button id="graphics" aria-haspopup="dialog" aria-label="画质设置"></button>
 <dialog id="graphicsPanel" aria-labelledby="qualityTitle">
 <form method="dialog">
  <div class="brand">光落成形</div>
  <h2 id="qualityTitle">画质设置</h2>
  <label><input type="radio" name="preset" value="low">流畅<em>降低手机负担</em></label>
  <label><input type="radio" name="preset" value="mid">均衡<em>保留更多细节</em></label>
  <label><input type="radio" name="preset" value="high">高清<em>画面更细腻，耗电较高</em></label>
  <p>手机卡顿或发热时，建议选「流畅」。</p>
  <button value="cancel">取消</button><button value="apply">应用</button>
 </form></dialog>`)
 const button=document.getElementById('graphics'),panel=document.getElementById('graphicsPanel')
 const form=panel.querySelector('form')
 const caption=()=>button.textContent='画质 · '+profiles[mode].label
 caption()
 let launch=null
 function open(){
  form.elements.preset.value=mode
  form.querySelector('[value=cancel]').hidden=!!launch
  form.querySelector('[value=apply]').textContent=launch?'进入游戏':'应用'
  panel.showModal()
  form.querySelector(':checked').focus()
 }
 button.onclick=open
 panel.oncancel=e=>{if(launch)e.preventDefault()}
 form.onsubmit=e=>{
  if(e.submitter?.value==='cancel')return
  mode=form.elements.preset.value
  try{localStorage.setItem(key,mode)}catch{}
  caption()
  if(launch){const go=launch;launch=null;go()}
  else if(menu)cover()
  else samples=0
 }
 addEventListener('keydown',e=>{if(panel.open)e.stopImmediatePropagation()},true)
 let due=0,waiting=0,fence=null,work=false
 function resume(){
  if(!document.hidden&&!panel.open&&!waiting)waiting=requestAnimationFrame(frame)
 }
 function frame(t){
  waiting=0
  if(document.hidden||panel.open)return
  if(t<due-.5)return resume()
  // Never queue another expensive frame while the GPU is still busy.
  if(fence){
   if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return resume()
   gl.deleteSync(fence);fence=null
  }
  const period=1000/profiles[mode].fps
  due=(t-due<period?due:t)+period
  work=false
  tick(t)
  if(work&&canvas.style.visibility==='hidden')canvas.style.visibility=''
  if(work)fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  resume()
 }
 if(!menu){
  panel.addEventListener('close',resume)
  document.addEventListener('visibilitychange',resume)
 }
 return {
  get settled(){
   const simple=typeof fold!=='undefined'||typeof demo!=='undefined'
   const minPasses=simple?0:level===8?8:level>=9?16:3
   return samples>=Math.max(minPasses,profiles[mode].passes)&&resolution===(simple?profiles[mode].still:640)
  },
  get profile(){return profiles[mode]},
  get ratio(){const p=profiles[mode];return Math.min(p.ratio,1920/innerWidth,Math.sqrt(p.pixels/(innerWidth*innerHeight)))},
  get previewGrid(){return Math.max(320,profiles[mode].still)},
  start(go){
   if(!saved&&location.hash!=='#menu'){launch=go;open()}
   else go()
  },
  submit(){work=true},resume
 }
})()
