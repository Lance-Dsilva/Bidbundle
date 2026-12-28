import {introduction,flight} from './intro.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const pages=all('main section'),last=pages.length-1, reduced=matchMedia('(prefers-reduced-motion: reduce)'),phone=matchMedia('(max-width:760px) and (min-height:561px)')
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
function smooth(x,a=0,b=1){let u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,n)=>a+(b-a)*n
const lookup=slug=>pages.findIndex(el=>el.id===slug)
const names=['Welcome','HOA approval','Resident signup','Winning bid','Service routes','Group pricing','For providers','Visit and payment','Report an issue','Redo or refund','Get started']
const number=i=>String(i+1).padStart(2,'0')
let target=0,position=0,current=-1,dirty=true,instant=false
history.scrollRestoration='manual'
pages.forEach((s,i)=>{
 const el=document.createElement('div');el.className='stop';el.setAttribute('aria-hidden',true);document.body.append(el)
})
function jump(i,immediate=false){
 if(i<0)i=last
 if(i>last){resetStory();i=0}
 $('dialog[open]')?.close()
 target=i;instant=immediate
 const root=document.scrollingElement
 scrollTo({top:Math.round(i*(root.scrollHeight-innerHeight)/last),behavior:'instant'})
}
function go(name){const i=lookup(name);if(i>=0)jump(i)}
function faq(){
 $('dialog[open]')?.close()
 $('#faq').showModal()
}
function start(){
 const hash=location.hash.slice(1)
 const section=lookup(hash)
 if(section>=0||current<0)jump(Math.max(0,section),true)
 if(hash==='faq')faq()
}
window.addEventListener('hashchange',start)
const contents=$('#contents')
for(let i=0;i<=last;i++){
 let anchor=document.createElement('a');anchor.innerHTML='<b>'+number(i)+'</b>'+names[i];anchor.href='#'+pages[i].id;contents.querySelector('nav').append(anchor)
}
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 const name=a.hash.slice(1)
 if(e.metaKey||e.ctrlKey||e.shiftKey)return
 if(name==='faq'){e.preventDefault();faq();return}
 if(lookup(name)<0)return
 e.preventDefault()
 go(name)
}))
all('[data-go]').forEach(a=>a.onclick=()=>go(a.dataset.go))
$('#menu').onclick=()=>contents.showModal()
all('[data-detail]').forEach(el=>el.onclick=()=>$('#'+el.dataset.detail).showModal())
all('.dismiss').forEach(el=>el.onclick=()=>el.closest('dialog').close())
all('dialog:not(#panel)').forEach(el=>el.addEventListener('click',e=>{
 if(e.target!==el)return
 const rect=el.getBoundingClientRect()
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)el.close()
}))
function readScroll(){
 const depth=document.scrollingElement.scrollHeight-innerHeight
 if(depth>0)target=Math.round(clamp(scrollY/depth)*last)
}
addEventListener('scroll',readScroll,{passive:true})
addEventListener('resize',()=>{dirty=true;readScroll()})
let quiet=reduced.matches
function motion(on){
 quiet=on;dirty=true
 document.body.classList.toggle('quiet',quiet)
 $('#motion').ariaPressed=String(quiet)
 $('#motion').textContent=quiet?'Reduced motion on':'Reduce motion'
}
motion(quiet)
reduced.onchange=()=>motion(reduced.matches)
$('#motion').onclick=()=>motion(!quiet||reduced.matches)
$('#motion').disabled=reduced.matches
reduced.addEventListener?.('change',()=>$('#motion').disabled=reduced.matches)
// Group a trackpad swipe and its momentum into one move. Leave touch, zoom,
// native scrolling in dialogs and short-screen content to the browser.
let wheeled=-Infinity,wheelSum=0,consumed=false
addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||!e.cancelable||$('dialog[open]')||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
 const page=pages[current]
 if(!page||!e.deltaY)return
 if(page.scrollHeight>page.clientHeight+1 && (e.deltaY<0?page.scrollTop>0:page.scrollTop+page.clientHeight<page.scrollHeight-1))return
 e.preventDefault()
 const now=e.timeStamp
 if(now-wheeled>185||Math.sign(e.deltaY)!==Math.sign(wheelSum)){wheelSum=0;consumed=false}
 wheeled=now
 wheelSum+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1)
 if(!consumed&&Math.abs(wheelSum)>=22){
  consumed=true
  const dir=Math.sign(wheelSum)
  if(Math.abs(position-target)<.2||Math.sign(target-position)!==dir)jump(clamp(target+dir,0,last))
 }
},{passive:false})
$('#prev').onclick=()=>jump(Math.round(target)-1)
$('#explore').onclick=$('#next').onclick=()=>jump(Math.round(target)+1)
document.addEventListener('keydown',e=>{
 if($('dialog[open]')||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
 let dir=['ArrowRight','ArrowDown','PageDown'].includes(e.key)?1:['ArrowLeft','ArrowUp','PageUp'].includes(e.key)?-1:0
 if(e.key===' '&&!e.target.closest('button,a'))dir=e.shiftKey?-1:1
 if(dir||['End','Home'].includes(e.key)){e.preventDefault();if(!e.repeat)jump(dir?Math.round(target)+dir:e.key==='End'?last:0)}
})
let photo='before',feedback=''
all('[data-photo]').forEach(el=>el.onclick=()=>{
 photo=el.dataset.photo;all('[data-photo]').forEach(x=>x.ariaPressed=String(x===el))
 $('#photo-result').textContent=photo==='before'?'Leaves are floating near the edge.':'The crew finished, but the water by the ladder still looks cloudy.'
 dirty=true;setStill(current)
})
function review(ok){
 feedback=ok?'resolved':'open'
 $('#outcome').textContent=ok?'Example resolved. The resident confirmed the return visit.':'Example reopened. Bundleen will review the visit for a refund.'
 $('#good').textContent=ok?'Confirmed':'Looks good'
 $('#bad').textContent=ok?'Still an issue':'Reopened'
 dirty=true
}
$('#good').onclick=()=>review(true);$('#bad').onclick=()=>review(false)
let homes=5,service=0
function rate(n){
 homes=clamp(n,1,20);dirty=true
 $('#less').disabled=homes===1;$('#more').disabled=homes===20
 $('#count').textContent=homes+(homes===1?' home':' homes')
 const rateText=homes>=20?'$126.50':homes>=10?'$148.50':homes>=6?'$170.50':'$187'
 const savings=Number((187-Number(rateText.slice(1))).toFixed(2))
 $('#route-summary').textContent=homes<3?'The first home qualifies for the 3–5 rate.':homes<6?(homes===5?'Add one home':'Reach six homes')+' to save $16.50 per home each month.':'Each home saves $'+savings.toFixed(2)+' a month over the starting rate.'
 const label=$('#rate')
 if(rateText!==label.textContent){
   label.textContent=rateText;label.classList.remove('changed');void label.offsetWidth;label.classList.add('changed')
 }
 all('[data-count]').forEach((el,i)=>el.ariaPressed=String(i===(homes>=20?3:homes>=10?2:homes>=6?1:0)))
}
$('#less').onclick=()=>rate(homes-1);$('#more').onclick=()=>rate(homes+1)
all('[data-count]').forEach(el=>el.onclick=()=>rate(Number(el.dataset.count)));rate(5)
const services=[
 ['Pool care','Weekly','Cleaning, water balancing and equipment checks. Chemicals included.',0x8affdb,[0,1,2,3,4]],
 ['Gardening','Every two weeks','Mowing, trimming, weeding and green waste removal.',0xcaf889,[0,1,4,5]],
]
function selectService(i){
 service=i
 const [name,frequency,scope]=services[i]
 $('#service').innerHTML='<b>'+name+' · '+frequency+'</b>'+scope
 all('[data-route]').forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
 dirty=true
}
all('[data-route]').forEach((b,i)=>b.onclick=()=>selectService(i))
selectService(0)
function resetStory(){
 feedback='';$('#good').textContent='Looks good';$('#bad').textContent='Still an issue'
 $('#outcome').textContent=''
 $('[data-photo="before"]').click()
 selectService(0);rate(5)
}
const refs=[0,1,2,2,3,4,7,8,9,10,12]
const stills=refs.map((idx,i)=>{const el=document.createElement('div');$('#stills').append(el);return el})
let world,waiting,canvas=$('#town')
function setStill(i){
 if(i<0)return
 const path=phone.matches?'/mobile/':'/'
 stills.forEach((el,j)=>{
  if(!world&&Math.abs(i-j)<=1){
   const idx=j===7&&photo==='after'?10:refs[j]
   el.style.backgroundImage='url('+path+'scene-'+idx+'.webp)'
  }
  el.style.opacity=Number(i===j)
 })
}
function fallback(){world=null;waiting=null;document.body.classList.remove('ready');setStill(current);dirty=true}
canvas.addEventListener('webglcontextlost',fallback)
phone.onchange=()=>{dirty=true;setStill(current)}
function setScene(i){
 current=i;document.body.dataset.scene=i;dirty=true
 pages.forEach((page,index)=>{page.inert=index!==i;page.style.visibility=index===i?'visible':'hidden'})
 $('#number').textContent=number(i);$('progress').value=i+1
 $('#explore span').textContent=i===last?'Back to top':'Scroll to explore'
 $('#next').ariaLabel=i===last?'Replay the story':'Next scene'
 $('#prev').ariaLabel=i===0?'Go to final scene':'Previous scene'
 $('#spoken').textContent='Scene '+(i+1)+' of '+pages.length+'. '+pages[i].querySelector('h1,h2').textContent
 const category=i>=1&&i<=3?'#boards':i===4||i===5?'#pricing':i===6?'#providers':''
 all('header nav a').forEach(a=>a.classList.toggle('active',a.hash===category))
 if(!world)setStill(i)
 if(!$('dialog[open]')&&(i!==0||location.hash)&&(!location.hash||lookup(location.hash.slice(1))>=0))history.replaceState(null,'','#'+pages[i].id)
}
const state={network:0,dusk:0,water:'before',rise:0,arrival:0,zoom:0,tint:0x8affdb,strength:Array(21).fill(0)}
function camera(x,elapsed,still){
 // The kitchen hides the change to the overhead view. Only the network is
 // visible on the way down to the curb. The visit ends at dusk.
 let phase
 if(x<1)phase=x
 else if(x<=4)phase=3
 else if(x<=5)phase=x-1
 else if(x<=6)phase=4+3*(x-5)
 else if(x<=9)phase=Math.max(8,x+1)
 else phase=x<10?10:12
 state.arrival=clamp(x-5)
 state.rise=clamp(x-9)
 state.network=smooth(x,3.35,3.98)*(1-smooth(x,5,5.44))+smooth(x,9.48,10)
 state.dusk=smooth(x,9.12,10)
 state.water=x<6.48?'before':x<7.5?photo:x<8.57||feedback==='open'?'after':'clear'
 const rateScene=current===5,serviceScene=current===4
 const selected=services[service]
 state.tint=serviceScene?selected[3]:0x8affdb
 const gain=still||fade>.85?1:1-Math.exp(-elapsed/290)
 let moving=false
 for(const [field,to] of [['cloud',Number(state.water!=='clear')],['leaves',Number(state.water==='before')]]){
  const delta=to-(state[field]??to)
  if(Math.abs(delta)>.002){state[field]+=delta*(still?1:1-Math.exp(-elapsed/175));moving=true}
  else state[field]=to
 }
 for(let i=0;i<21;i++){
  const on=rateScene?i<homes:serviceScene?selected[4].includes(i):i<(current===10?20:5)
  const dist=Number(on)-state.strength[i]
  if(Math.abs(dist)>.002){state.strength[i]+=dist*gain;moving=true}else state.strength[i]=Number(on)
 }
 const zoom=smooth(homes,6,17)*smooth(x,4,5)*(1-smooth(x,5,5.43))
 if(Math.abs(zoom-state.zoom)>.001){state.zoom+=(zoom-state.zoom)*gain;moving=true}
 if(moving)dirty=true
 return phase
}
const curtain=$('.curtain'),mist=$('#mist'),spot=$('#spot')
const handset=$('.device-stage'),blend=$('#dissolve')
let lastFrame=-1,prev=-1,rendered=-1,fade=0,clock=0,trip=null,streetSaved=false
const durations=[1500,1380,1240,1480,1320,1850,1450,1250,1280,1950]
function travel(elapsed){
 if(quiet||instant){
  position=target;instant=false;trip=null;fade=0
  return
 }
 if(trip&&trip.end!==target&&position===target){
  trip=null;fade=0
 }
 if(trip?.end!==target&&position!==target){
  const distance=Math.abs(target-position)
  const cut=distance>1.01
  const edge=Math.floor(Math.min(position,target))
  trip={end:target,from:position,age:0,cut,duration:cut?920:durations[edge]*Math.max(.43,Math.sqrt(distance))}
 }
 if(!trip)return
 const f=clamp((trip.age+=elapsed)/trip.duration)
 if(trip.cut){
  // Only jump when the site is fully covered, including when the menu is used.
  fade=smooth(f,0,.45)*(1-smooth(f,.53,1))
  if(f>=.48)position=trip.end
 }else{
  fade=0
  position=mix(trip.from,trip.end,smooth(f))
 }
 if(f===1){position=trip.end;trip=null;fade=0}
}
function alignPhone(x){
 handset.style.setProperty('--chat',1-smooth(x,2.04,2.48))
 handset.style.setProperty('--quote',smooth(x,2.45,2.95))
}
function markPool(point){
 const clear=current===9&&feedback!=='open'
 const visible=(current===7&&photo==='after')||current===8||current===9
 spot.style.opacity=visible?smooth(.5-Math.abs(position-current),.12,.39):0
 if(!visible)return
 const [x,y]=point??(phone.matches?[.79,.28]:[.83,.47])
 const px=100*clamp(x,.14,.86),py=100*clamp(y,phone.matches ? .235 : .25,.72)
 spot.style.left=px+'%';spot.style.top=py+'%'
 mist.style.setProperty('--px',px+'%');mist.style.setProperty('--py',py+'%')
 spot.classList.toggle('clear',clear)
 const label=clear?'Return visit':current===9?'Review reopened':'Cloudy water'
 if(spot.firstChild.textContent!==label)spot.firstChild.textContent=label
}
function streetToPool(x,time){
 if(!streetSaved||blend.width!==canvas.width||blend.height!==canvas.height){
  world(7,time,true,state)
  blend.width=canvas.width;blend.height=canvas.height
  blend.getContext('2d').drawImage(canvas,0,0)
  streetSaved=true
 }
 blend.style.opacity=1-smooth(x,6.08,6.92)
}

function animate(now){
 const elapsed=lastFrame<0?0:Math.min(85,now-lastFrame)
 lastFrame=now
 if(!quiet)clock+=elapsed/1000
 travel(elapsed)
 const x=position,i=Math.round(x)
 if(i!==current){
  setScene(i)

 }
 if(waiting&&(x===0||x>.88)){
  world=waiting;waiting=null;document.body.classList.add('ready');dirty=true
 }
 const changed=dirty||x!==prev
 dirty=false
 const time=clock
 if(changed){
  const page=pages[i],offset=i-x
  page.style.opacity=1-smooth(Math.abs(offset),.065,.5)
  page.style.transform='translateY('+(offset*26)+'px)'

  mist.style.opacity=!world&&(i===8||(i===7&&photo==='after')||(i===9&&feedback==='open'))?1:0
  if(!world&&(x<1.1||prev<1.1))flight(x,i===0)
  if(x>1.05&&x<4)alignPhone(x)
 }
 if(curtain.style.opacity!==String(fade))curtain.style.opacity=fade
 const active=x>3
 const run=changed||(!quiet&&active&&now-rendered>=32)
 let aerial
 if(run){
  rendered=now
  const view=camera(x,elapsed,quiet)
  let point
  if(world&&(x<.9||x>3)){
   try{
    const dissolve=x>6&&x<7
    if(dissolve)streetToPool(x,time)
    else if(streetSaved){blend.style.opacity=0;streetSaved=false}
    const projection=world(dissolve?8:view,time,quiet,state)
    if(x<1)aerial=projection
    else point=projection?.pool
   }catch(error){console.warn(error);blend.style.opacity=0;fallback()}
  }
  if(changed||(i>=7&&i<=9))markPool(point)
 }
 // Keep the conversation still while the winning group bid replaces the reply.
 const room=x<=2?x:x<3?Math.min(2.01,x):x-1+.01
 if(changed||i===2)introduction(room,now,quiet,aerial,changed)
 prev=x
 requestAnimationFrame(animate)
}
start();requestAnimationFrame(animate)
import('./neighborhood.js?v=3').then(mod=>mod.world(canvas)).then(render=>{waiting=render}).catch(fallback)
