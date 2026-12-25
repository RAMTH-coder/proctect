import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import {createViewer} from './model.js'

gsap.registerPlugin(ScrollTrigger)
const $=s=>document.querySelector(s)
const all=s=>Array.from(document.querySelectorAll(s))
const sections=all('section'), last=sections.length-1
const names=['ภาพรวม','ดีไซน์','แม่เหล็ก','กลไก','ช่องเก็บซอง','วัสดุ','สรุป']
const stage=$('.stage'), canvas=$('canvas'), poster=$('.poster')
const dialog=$('dialog'), next=$('.next'), swatches=all('.finish button')
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const motionMode=$('#motion-mode')
const motionKey='proctect.v2.motion'
motionMode.value='full'
try{
  const saved=localStorage.getItem(motionKey)
  if(['full','reduced','system'].includes(saved))motionMode.value=saved
}catch{} // Local file storage can be blocked. The selector still works in memory.
let reduceMotion=false
function syncMotion(){
  const mode=motionMode.value
  const next=mode==='reduced'||(mode==='system'&&systemMotion.matches)
  document.documentElement.dataset.motion=next?'reduced':'full'
  if(next===reduceMotion)return
  reduceMotion=next
  if(tour)scrollEngine()
}
const narrow=matchMedia('(max-width:760px),(max-aspect-ratio:1/1)')
const short=matchMedia('(orientation:landscape) and (max-height:540px)')
const clamp=(n,max=1)=>Math.max(0,Math.min(n,max))
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>t*t*(3-2*t)
const sim={card:0,open:1.83,color:0,tiltX:0,tiltY:0,entry:0}
let viewer, progress=0, active=-1,poses=[],lenis,dirty=true, w,h
let tour
const playhead={position:0}
const invalidate=()=>{dirty=true}
sections.forEach((s,i)=>{
  const link=document.createElement('a')
  link.href='#'+s.id;link.setAttribute('aria-label',names[i]);$('.steps').append(link)
})
const menu=all('nav a,.steps a')
const photos=all('.poster img')
const slider=$('input')
function showPhoto(){
  if(viewer)return
  const q=reduceMotion?Math.round(progress):progress
  const slide=Math.floor(q), t=ease(q-slide)
  const weights=[1,0,0,0]
  const cardWeight=ease(1-clamp(Math.abs(q-3)))
  weights[1]=cardWeight*(1-sim.card)
  weights[2]=cardWeight*sim.card
  weights[3]=q<4?ease(clamp(q-3))*sim.open/1.83:q<5?mix(sim.open/1.83,1,t):1-ease(q-5)
  weights[0]=clamp(1-cardWeight-weights[3])
  photos.forEach((img,i)=>{
    img.hidden=weights[i]===0
    img.style.opacity=weights[i]
  })
  const stacked=narrow.matches&&!short.matches
  const side=i=>sections[i]?.classList.contains('right')?-1:1
  const offset=stacked?0:mix(side(slide),side(slide+1),t)*w*.19
  poster.style.transform='translateX('+offset+'px)'
}
function fallback(){
  viewer=null;canvas.hidden=true;poster.hidden=false;$('.fallback').hidden=false
  $('#mechanism p').textContent='กดปุ่มหรือลากแถบเพื่อดูภาพบัตรก่อนและหลังเลื่อนออก รางบัตรมีแป้น TPU หนีบขอบบัตรไว้เมื่อเก็บ'
  $('.finish').hidden=true;showPhoto()
}
function layout(){
  w=stage.clientWidth;h=stage.clientHeight
  viewer?.resize(w,h)
  const mobile=narrow.matches&&!short.matches, compact=h<711
  const scale=mobile?Math.min(w*.95,h*.48):Math.min(w*.51,h*.85)
  // Each shot specifies screen centre, scale and orientation, then phone spacing,
  // product offset, card travel, lid opening and exploded spacing.
  const shot=(x,y,k,rx,ry,rz,phone=240,center=0,card=0,open=0,gap=0)=>({
    x:(x-.5)*w,y:(.5-y)*h,width:scale*k,rx,ry,rz,phone,center,card,open,gap
  })
  const mid=mobile?.5:.68, left=mobile?.5:.32, cy=mobile?.33:.51
  poses=[
    shot(.5,mobile?(compact?.37:.39):.54,mobile?.84:.91,-.83,-.31,.14,240,-9,.78),
    shot(mid,cy,mobile?1:1.03,-1.40,-.10,.03),
    shot(left,cy,mobile?.54:.64,-.63,-.33,.17,0,23),
    shot(mid,cy,mobile?.58:.61,-.52,-.14,.09,0,23),
    shot(left,mobile?.38:.61,mobile?.75:.78,-.84,.19,-.07,240,0,0,1.83),
    shot(mid,mobile?(compact?.29:.31):.53,mobile?.59:.77,-1.14,-.15,.035,240,0,0,0,mobile?17:19),
    shot(.5,mobile?.35:.5,mobile?.63:.78,-.69,-.3,.24,0,23)
  ]
  if(!mobile){poses[6].x=w*.151;poses[6].width*=.86}
  if(short.matches){poses[0].width*=.82; poses[0].x=w*.055;poses[5].width*=.81;poses[4].width*=.83}
  frame(progress,true)
}
function animateView(){
  if(!dirty)return
  dirty=false
  const q=reduceMotion?Math.round(progress):progress
  const i=Math.min(Math.floor(q),last-1),t=ease(q-i)
  poses[3].card=sim.card;poses[4].open=sim.open
  const p={...sim,phoneSide:i===5?1:-1}
  for(const key in poses[i])p[key]=mix(poses[i][key],poses[i+1][key],t)
  if(i===1||i===3||i===5){
    // Approach the phone from above its back, with the lid closed before the layers separate.
    if(i===1) p.phone=240*(1-t)**2
    if(i===3) p.open=sim.open*ease(clamp((t-.4)/.6))
    if(i===5) p.gap=poses[5].gap*(1-ease(clamp(t*1.65)))
  }
  if(i===4){
    p.open=sim.open*(1-ease(clamp(t*2.3)))
    p.gap=poses[5].gap*ease(clamp((t-.43)/.57))
  }
  if(i===2)p.card=sim.card*ease(clamp((t-.36)/.64))
  if(i===3)p.card=sim.card*(1-ease(clamp(t*2.5)))
  if(i===2||i===3)p.center-=p.card*13
  if(i===0&&!reduceMotion){
    const entry=sim.entry*(1-t)
    p.ry+=entry*.48;p.rx-=entry*.46;p.y-=entry*h*.07;p.card*=1-entry
  }
  if(viewer)viewer.render(p)
  else showPhoto()
}
const type=$('.type'),shadow=$('.shadow'),finish=$('.finish'),light=$('.light')
const bar=$('.progress'),controls=$('.controls')
// Opposing columns can crossfade directly. In a shared column, complete
// the handoff even if the user stops exactly between two scenes.
let fadingPair=-1
function updateCopy(q,reset,previousActive){
  const i=Math.min(Math.floor(q),last-1)
  const shared=(narrow.matches&&!short.matches) ||
    sections[i].classList.contains('right')===sections[i+1].classList.contains('right')
  const nextWeight=ease(clamp((q-i-.29)/.42))
  const pair=shared&&Math.abs(q-i-.5)<.3?i:-1
  // On a fast swipe, finish both sides of a fade together. Otherwise one
  // caption could disappear before the next one has reached full opacity.
  const cut=reset||reduceMotion||pair!==fadingPair
  if(cut&&fadingPair>=0)gsap.killTweensOf(sections)
  fadingPair=pair
  // Preserve contrast while the hardware crosses the desktop text columns.
  const shade=shared?0:Math.sin(Math.PI*(q-i))**2
  controls.style.setProperty('--shade',shade)
  for(let j=0;j<sections.length;j++){
    const s=sections[j], d=q-j
    const target=Number(j===active)
    if(cut||pair<0){
      const alpha=shared?target:j===i?1-nextWeight:j===i+1?nextWeight:0
      s.style.visibility=alpha?'visible':'hidden'
      s.style.opacity=alpha
    }else if(previousActive!==active&&(j===i||j===i+1)){
      gsap.to(s,{autoAlpha:target,duration:.19,ease:'sine.inOut',overwrite:true})
    }
    s.style.transform='translateY('+(-clamp(Math.abs(d))*Math.sign(d)*32)+'px)'
  }
}
function frame(value,reset=false){
  progress=clamp(value,last)
  const q=reduceMotion?Math.round(progress):progress
  const current=Math.round(q)
  const previousActive=active
  if(current!==active){
    active=current
    sections.forEach((section,i)=>{section.inert=active!==i})
    menu.forEach(a=>{
      if(a.hash==='#'+sections[active].id)a.setAttribute('aria-current','step')
      else a.removeAttribute('aria-current')
    })
    next.href='#'+sections[(active+1)%sections.length].id
    next.firstElementChild.textContent=active===0?'เลื่อนเพื่อสำรวจ':active===last?'เริ่มอีกครั้ง':names[active+1]
    next.querySelector('i').style.transform=active===last?'rotate(-90deg)':'rotate(90deg)'
    finish.inert=active!==0&&active!==last
  }
  updateCopy(q,reset,previousActive)
  const intro=1-ease(clamp(q*1.9))
  type.style.opacity=intro
  type.style.transform='translateY('+(-q*12)+'%)'
  finish.style.opacity=Math.max(intro,1-ease(clamp((last-q)*2)))
  shadow.style.opacity=intro
  light.style.opacity=1-.53*Math.sin(Math.PI*q/last)
  bar.style.transform='scaleX('+progress/last+')'
  invalidate()
}
function card(value,instant=false){
  const v=clamp(value)
  slider.value=Math.round(v*100)
  $('#eject').textContent=v===1?'ดันบัตรกลับ':'ดีดบัตรออก'
  gsap.to(sim,{card:v,duration:instant||reduceMotion?0:.48,overwrite:'auto',ease:'power3.out',onUpdate:invalidate})
}
slider.oninput=()=>card(slider.valueAsNumber/100,true)
$('#eject').onclick=()=>card(slider.valueAsNumber===100?0:1)
$('#hinge').onclick=e=>{
  const opened=e.currentTarget.textContent==='เปิดฝา'
  e.currentTarget.textContent=opened?'ปิดฝา':'เปิดฝา'
  gsap.to(sim,{open:opened?1.83:0,duration:reduceMotion?0:.72,ease:'power2.inOut',overwrite:'auto',onUpdate:invalidate})
}
swatches.forEach((s,i)=>s.onclick=()=>{
  sim.color=i
  swatches.forEach(b=>b.setAttribute('aria-pressed',String(s===b)))
  $('.finish span').textContent=s.getAttribute('aria-label');invalidate()
})
$('.details').onclick=()=>dialog.showModal()
$('.close').onclick=()=>dialog.close()
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
}
let grab,grabY
function tilt(x,y){
  if(reduceMotion)return
  gsap.to(sim,{tiltX:x,tiltY:y,duration:.38,ease:'power2.out',overwrite:'auto',onUpdate:invalidate})
}
canvas.onpointerdown=e=>{grab=e.clientX;grabY=e.clientY;canvas.setPointerCapture(e.pointerId)}
canvas.onpointerup=e=>{
  if(!viewer||grab==null||Math.hypot(e.clientX-grab,e.clientY-grabY)>8)return
  if(!viewer.hit(e.clientX/w,e.clientY/h))return
  if(active===3)$('#eject').click()
  if(active===4)$('#hinge').click()
}
canvas.onpointermove=e=>{
  if(grab!=null)tilt(0,Math.max(-.85,Math.min(.85,(e.clientX-grab)/w*2.6)))
  else if(e.pointerType==='mouse')tilt((e.clientY/h-.5)*.16,(e.clientX/w-.5)*.21)
}
canvas.onpointerleave=canvas.onlostpointercapture=()=>{grab=null;tilt(0,0)}
function scrollEngine(){
  lenis?.destroy()
  lenis=reduceMotion?null:new Lenis({lerp:.115,smoothWheel:true,syncTouch:false})
  lenis?.on('scroll',ScrollTrigger.update)
  gsap.getTweensOf(sim).forEach(tween=>tween.progress(1).kill())
  sim.tiltX=sim.tiltY=sim.entry=0
  frame(progress,true)
}
function jump(hash,immediate=false){
  if(!tour)return
  const i=sections.findIndex(s=>'#'+s.id===hash)
  if(i===-1)return
  const y=(tour.end-tour.start)*i/last
  if(!lenis||immediate){
    if(lenis)lenis.scrollTo(y,{immediate:true,force:true})
    else window.scrollTo(0,y)
    frame(i)
  }else lenis.scrollTo(y,{duration:Math.min(1.7,.68+.2*Math.abs(progress-i)),easing:t=>t*t*(3-2*t),force:true})
}
all('a[href^="#"]').forEach(a=>a.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  if(location.hash!==a.hash)history.pushState(null,'',a.hash)
  jump(a.hash)
})
window.addEventListener('popstate',()=>jump(location.hash||'#overview'))
motionMode.addEventListener('change',()=>{
  try{localStorage.setItem(motionKey,motionMode.value)}catch{}
  syncMotion()
})
systemMotion.addEventListener('change',syncMotion)
syncMotion()
canvas.addEventListener('webglcontextlost',fallback)
awaitBoot()
async function awaitBoot(){
  await document.fonts.load('800 30px Manrope').catch(()=>{})
  try{
    viewer=createViewer(canvas)
    poster.hidden=true
  }catch(error){console.warn('3D unavailable',error);fallback()}
  layout()
  scrollEngine()
  // One continuous timeline. Lenis smooths the wheel; touch stays native.
  // Only explicit navigation can change the scroll destination.
  const timeline=gsap.timeline({paused:true,onUpdate:()=>frame(playhead.position)})
  sections.forEach((section,i)=>{
    if(i)timeline.to(playhead,{position:i,duration:1,ease:'none'})
    timeline.addLabel(section.id,i)
  })
  tour=ScrollTrigger.create({trigger:'main',start:'top top',end:'bottom bottom',
    animation:timeline,scrub:true,onRefresh:s=>frame(s.progress*last,true)})
  new ResizeObserver(()=>{layout();ScrollTrigger.refresh()}).observe(stage)
  gsap.ticker.add(time=>{lenis?.raf(time*1000);animateView()})
  if(location.hash)jump(location.hash,true)
  if(!progress&&!reduceMotion&&viewer){
    sim.entry=1
    gsap.to(sim,{entry:0,duration:1.35,ease:'power3.out',onUpdate:invalidate})
  }
  animateView()
}
