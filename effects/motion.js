import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

const main=document.querySelector('main')
const admin=document.body.classList.contains('admin')
const dialog=document.getElementById('popup')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
gsap.registerPlugin(ScrollTrigger)
let lenis,context,observer,route,cleanup
const tick=time=>lenis.raf(time*1000)

function background(hero){
 const layer=document.createElement('span')
 layer.className='flock'
 layer.ariaHidden='true'
 hero.prepend(layer)
 const toggle=document.createElement('button')
 toggle.className='motionToggle'
 toggle.hidden=true
 hero.append(toggle)
 let active=true,dispose,paused=false
 const inView=()=>{
  const rect=hero.getBoundingClientRect()
  return rect.bottom>0&&rect.top<innerHeight
 }
 let visible=inView()
 try{paused=sessionStorage.getItem('birdsPaused')==='yes'}catch{}
 function stop(){
  dispose?.()
  dispose=null
  layer.replaceChildren()
 }
 function wanted(){return active&&hero.isConnected&&visible&&!paused&&!document.hidden}
 async function update(){
  toggle.ariaLabel=paused?'Play bird animation':'Pause bird animation'
  toggle.textContent=paused?'▶':'Ⅱ'
  if(!wanted()){stop();toggle.hidden=!paused;return}
  if(dispose)return
  try{
   const {flock}=await import('/birds.js')
   if(!wanted()||dispose)return
   dispose=flock(layer)
   toggle.hidden=!layer.querySelector('canvas')
  }catch(error){
   toggle.hidden=true
   stop()
   console.warn('Using static hero artwork.',error.message)
  }
 }
 toggle.onclick=()=>{
  paused=!paused
  visible=inView()
  try{sessionStorage.setItem('birdsPaused',paused?'yes':'no')}catch{}
  update()
 }
 // Vanta already skips drawing outside the viewport. Keep its GPU resources
 // across scroll crossings and release them on pause, tab hide or route change.
 const visibility=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  if(visible)update()
 })
 visibility.observe(hero)
 if(visible)update()
 document.addEventListener('visibilitychange',update)
 return ()=>{
  active=false
  visibility.disconnect()
  document.removeEventListener('visibilitychange',update)
  stop()
  layer.remove()
  toggle.remove()
 }
}
function render(){
 context?.revert()
 cleanup?.()
 cleanup=null
 const hero=main.querySelector('.hero')
 if(hero&&window.WebGLRenderingContext&&window.IntersectionObserver&&!navigator.connection?.saveData)
  cleanup=background(hero)
 const key=hero?'home':location.hash
 const changed=route!==key
 const heading=main.querySelector('h1')
 if(heading)route=key
 const compact=matchMedia('(max-width: 760px)').matches
 const sections=[...main.querySelectorAll(':scope > section:not(.hero), :scope > .grid, :scope > aside')]
  .filter(section=>!section.contains(heading))
  .map(section=>({section,below:section.getBoundingClientRect().top>=innerHeight}))
 context=gsap.context(()=>{
  if(changed&&heading){
   const intro=gsap.timeline({defaults:{ease:'power3.out',clearProps:'opacity,transform'}})
   intro.from(heading,{y:compact?10:18,opacity:.15,duration:compact ? .46 : .62})
   if(hero){
    intro.from(hero.querySelector('p'),{y:8,opacity:.45,duration:.4},.08)
    intro.from(hero.querySelector('img'),{y:compact?9:18,scale:.97,opacity:.4,duration:compact ? .48 : .72},.04)
   }
  }
  for(const {section,below} of sections){
   if(!below&&!changed)continue
   gsap.from(section,{y:compact?10:16,opacity:.12,duration:compact ? .38 : .5,ease:'power2.out',clearProps:'opacity,transform',
    scrollTrigger:below?{trigger:section,start:'top 98%',once:true}:undefined})
  }
 },main)
 lenis.resize()
 ScrollTrigger.refresh()
}
function configure(){
 observer?.disconnect()
 context?.revert()
 cleanup?.()
 cleanup=null
 gsap.ticker.remove(tick)
 lenis?.destroy()
 lenis=null
 if(reduce.matches)return
 lenis=new Lenis({autoRaf:false,lerp:.13,syncTouch:false,anchors:false,
  prevent:node=>dialog?.open||node.closest?.('textarea,select,.tabs')})
 lenis.on('scroll',ScrollTrigger.update)
 gsap.ticker.lagSmoothing(0)
 gsap.ticker.add(tick)
 if(admin)return
 observer=new MutationObserver(render)
 observer.observe(main,{childList:true})
 render()
}
// Store links are hash routes handled by shop.js. Cancel residual wheel momentum.
addEventListener('hashchange',()=>lenis?.scrollTo(0,{immediate:true,force:true}))
main.addEventListener('focusin',event=>{
 if(admin||!lenis)return
 const section=event.target.closest('section,.grid,aside')
 if(section)gsap.getTweensOf(section).forEach(tween=>tween.progress(1))
})
document.querySelector('.skip')?.addEventListener('click',()=>lenis?.scrollTo(main,{immediate:true}))
reduce.addEventListener('change',configure)
configure()
