;(()=>{
 const root=new URL('.',document.currentScript.src)
 const prefix='xiguang:'
 function read(key){try{return localStorage.getItem(prefix+key)}catch{return null}}
 function save(key,value){try{localStorage.setItem(prefix+key,value)}catch{}}
 save('visited','1')
 const footer=document.querySelector('footer')
 if(footer){
  const key='won:'+level
  if(!read(key)){
   const observer=new MutationObserver(()=>{
    if(!footer.classList.contains('passed'))return
    save(key,'1')
    observer.disconnect()
   })
   observer.observe(footer,{attributes:true,attributeFilter:['class']})
  }
 }else{
  function refresh(){
   for(const link of document.querySelectorAll('main a')){
    const id=link.classList.contains('intro')?'first':Number(link.pathname.split('/').at(-2))||Number(link.search.slice(1))
    const won=read('won:'+id)==='1'
    link.classList.toggle('won',won)
    link.title=won?'已通关':''
    link.setAttribute('aria-label',link.textContent+(won?'，已通关':''))
   }
  }
  refresh()
  addEventListener('pageshow',refresh)
  addEventListener('storage',refresh)
 }
 const track=new Audio()
 track.preload='none'
 track.loop=true
 track.volume=.42
 track.src=new URL('light.m4a',root)
 const button=document.createElement('button')
 button.id='music'
 button.type='button'
 button.setAttribute('aria-label','背景音乐')
 document.body.append(button,track)
 function update(){
  button.textContent=track.paused?'♫  开启音乐':'♫  暂停音乐'
  button.title=track.paused?'播放背景音乐':'暂停背景音乐'
  button.setAttribute('aria-pressed',String(!track.paused))
 }
 function play(){
  if(!track.currentTime){
   try{track.currentTime=Number(sessionStorage.getItem(prefix+'time'))||0}catch{}
  }
  track.play().catch(update)
 }
 track.onplay=track.onpause=update
 track.onerror=()=>{update();button.textContent='音乐未载入'}
 update()
 button.onclick=()=>{
  const start=track.paused
  save('music',start?'on':'off')
  if(start)play()
  else track.pause()
 }
 if(footer)document.addEventListener('pointerdown',function firstMove(e){
  if(!e.target.closest('body>canvas,[role=slider]'))return
  document.removeEventListener('pointerdown',firstMove)
  if(read('music')!=='off'&&track.paused)play()
 })
 if(footer)document.querySelector('#preview').addEventListener('click',e=>{
  if(e.target.matches('#begin,canvas')&&read('music')!=='off'&&track.paused)play()
 })
 addEventListener('pagehide',()=>{
  if(track.currentTime)try{sessionStorage.setItem(prefix+'time',track.currentTime)}catch{}
  track.pause()
 })
})()
