import './requests.js'
const $=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
const menu=$('.menu'),nav=$('#nav')
function expand(open){
 menu.setAttribute('aria-expanded',String(open))
 nav.classList.toggle('open',open)
}
menu.onclick=()=>expand(!nav.classList.contains('open'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))expand(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)})

// Pricing stays functional before the optional 3D scene is loaded.
const tiers=[[5,'3–5',187],[6,'6–9',170.5],[10,'10–19',148.5],[20,'20+',126.5]]
const dollars=n=>'$'+(Number.isInteger(n)?n:n.toFixed(2))
let homes=5
const bands=tiers.map(([n,label,amount])=>{
 const button=document.createElement('button')
 button.innerHTML=label+' homes<b>'+dollars(amount)+'</b>'
 button.onclick=()=>update(n)
 $('.tiers').append(button)
 return button
})
function update(n){
 homes=Math.max(1,Math.min(20,n))
 const tier=homes<6?0:homes<10?1:homes<20?2:3
 const rate=tiers[tier][2]
 $('#less').disabled=homes===1;$('#more').disabled=homes===20
 $('#count').textContent=homes+(homes===1?' home':' homes')
 $('#amount').textContent=dollars(rate)
 bands.forEach((b,i)=>b.setAttribute('aria-pressed',String(tier===i)))
 $('#saving').textContent=homes<3?'Even the first home starts at the 3–5 home rate.':homes<6?(homes===5?'Add one home':'Reach six homes')+' to save $16.50 per home each month.':'Each home saves '+dollars(187-rate)+' a month compared with the starting rate.'
 refresh()
}
$('#less').onclick=()=>update(homes-1)
$('#more').onclick=()=>update(homes+1)
const model=$('#model'),canvas=$('#town'),note=$('#model-note')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let draw,active=false,visible=true,frame=0,last=0
const scene={rise:0,network:1,water:'clear',dusk:.02,tint:0x9bffd2,zoom:0,strength:Array(21).fill(0)}
function refresh(){
 if(!frame&&draw&&active&&visible&&!document.hidden)frame=requestAnimationFrame(paint)
}
function paint(now){
 frame=0
 if(!active||!visible||document.hidden)return
 const delta=Math.min(100,now-last)
 if(delta<40&&!reduce.matches){refresh();return}
 last=now
 const gain=reduce.matches?1:1-Math.exp(-delta/260)
 scene.zoom+=(Math.max(0,Math.min(1,(homes-6)/9))-scene.zoom)*gain
 scene.strength.forEach((v,i)=>scene.strength[i]+=((i<homes?1:0)-v)*gain)
 try{draw(4,reduce.matches?0:now/1000,reduce.matches,scene)}
 catch{unavailable();return}
 if(!reduce.matches)refresh()
}
function toggle(value){
 active=value
 canvas.hidden=!active
 model.setAttribute('aria-pressed',String(active))
 model.querySelector('span').textContent=active?'Show still image':'Explore route in 3D'
 if(active){scene.strength=scene.strength.map((_,i)=>Number(i<homes));refresh()}
}
function unavailable(){
 toggle(false);model.hidden=true
 note.textContent='3D is unavailable on this device. You can still compare group prices.'
}
model.onclick=async()=>{
 if(!draw){
  model.disabled=true
  model.querySelector('span').textContent='Loading neighborhood…'
  try{draw=await (await import('./neighborhood.js?v=3')).world(canvas)}
  catch{unavailable();return}
  finally{model.disabled=false}
 }
 toggle(!active)
}
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe($('.route'))
document.addEventListener('visibilitychange',refresh)
canvas.addEventListener('webglcontextlost',unavailable)
window.addEventListener('resize',refresh)
reduce.addEventListener?.('change',refresh)
update(homes)
