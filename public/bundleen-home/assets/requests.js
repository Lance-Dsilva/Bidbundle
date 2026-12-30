const $=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
// One dialog per task, with links that work from the policy pages too.
const panel=$('#panel'),inside=$('#inside')
const eyebrow=panel.querySelector('.eyebrow'),brand=eyebrow.textContent
const workflows={
 board:['Request a board overview','Request overview'],
 address:['Check my address','Request address review'],
 provider:['Apply as a provider','Submit application'],
 contact:['Contact Bundleen','Send message'],
 announcement:['Sample HOA announcement'],
 services:['Our services']
}
const announce=`Subject: Pool care and gardening for our neighborhood

Our board has approved bringing Bundleen to our HOA at no cost to the association. Participation is optional.

Interested in weekly pool care, gardening every two weeks or both? Sign up through our HOA invitation. Insured local providers bid on each service. Bundleen presents one provider per service, and you’ll see its name, the scope and the group rate before you decide.

The first homes can start at the 3–5 home rate. As more homes join the same service, everyone on that route can pay less. You pay only after each completed visit, with no extra fees. If something goes wrong, request a redo or refund.

Check your address and enter our HOA name here:
${location.origin}/#address`
let originLink,closeTimer
function closePanel(){
 clearTimeout(closeTimer)
 if(panel.open)panel.close()
 if(Object.hasOwn(workflows,location.hash.slice(1))){
  const scene=$('main section:not([inert])')
  history.replaceState(null,'',location.pathname+location.search+(scene&&document.querySelector('.world')?'#'+scene.id:''))
 }
 originLink?.focus({preventScroll:true})
}
$('.close').onclick=closePanel
panel.addEventListener('cancel',e=>{e.preventDefault();closePanel()})
panel.addEventListener('click',e=>{
 if(e.target!==panel)return
 const b=panel.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()
})
function input(name,label,max=100,attributes=''){
 return '<label>'+label+'<input name="'+name+'" required maxlength="'+max+'" '+attributes+'></label>'
}
const service='<label>Services<select name="service" required><option value="pool">Weekly pool care</option><option value="garden">Gardening every two weeks</option><option value="both">Pool care and gardening</option></select></label>'
const zip=input('zip','ZIP code',5,'inputmode="numeric" pattern="[0-9]{5}"')
const area='<div class="pair">'+input('city','City in California',80)+zip+'</div>'
const hoa=input('hoa','HOA or community name',120)
function fields(type){
 const email=input('email','Email address',254,'type="email"')
 if(type==='address')return input('street','Street address, including unit if applicable',160)+area+hoa+service+email
 if(type==='board')return input('name','Your name',100)+hoa+area+email
 if(type==='provider')return input('business','Business name',130)+input('name','Contact name',100)+email+input('area','California cities or ZIP codes served',200)+service+'<label>License and insurance<select name="credentials" required><option value="">Select status</option><option value="ready">Licensed and insured</option><option value="pending">Still obtaining credentials</option></select></label>'
 return email+'<label>Message<textarea name="message" required rows="5" maxlength="2000"></textarea></label>'
}
function show(type){
 clearTimeout(closeTimer)
 if(!Object.hasOwn(workflows,type)){if(panel.open)panel.close();return}
 const [title,action]=workflows[type]
 eyebrow.style.display=''
 eyebrow.textContent=brand
 $('#title').removeAttribute('tabindex')
 $('#title').style.textAlign=''
 $('#title').style.margin=''
 $('#title').textContent=title
 if(type==='announcement'){
  inside.innerHTML='<p>Share this draft after board approval.</p><p id="message"></p><button class="btn dark" id="copy">Copy announcement</button><p role="status"></p>'
  $('#message').textContent=announce
  $('#copy').onclick=async e=>{
   const button=e.currentTarget
   try{await navigator.clipboard.writeText(announce);button.textContent='Copied'}
   catch{const range=document.createRange();range.selectNodeContents($('#message'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);button.nextElementSibling.textContent='Copy the selected text to share it.'}
  }
 }else if(type==='services'){
  listServices()
 }else{
  inside.innerHTML='<form method="dialog" autocomplete="off">'+fields(type)+'<p class="consent"><a href="/terms.html" target="_blank" rel="noopener">Website terms</a> · <a href="/privacy.html" target="_blank" rel="noopener">Privacy notice</a></p><button class="btn dark">'+action+'</button><p role="alert" id="feedback"></p></form>'
  const form=inside.querySelector('form')
  if(type==='address'){
   const checked=all('.services input:checked')
   form.elements.service.value=checked.length===2?'both':checked[0]?.value||$('[data-route][aria-pressed="true"]')?.dataset.route||'pool'
  }
  form.onsubmit=e=>submit(e,type)
 }
 for(const other of all('dialog[open]'))if(other!==panel)other.close()
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
// Names and statuses come from the admin's service status page.
async function listServices(){
 inside.innerHTML='<p role="status">Loading services…</p>'
 const status=inside.firstChild
 let services
 try{
  const response=await fetch('/api/service-interest',{signal:AbortSignal.timeout(15000)})
  if(response.ok)services=(await response.json()).services
 }catch{}
 if(!status.isConnected)return
 if(!services){status.textContent='We could not load the services. Please try again.';return}
 const list=document.createElement('ul')
 list.className='service-list'
 for(const item of services){
  const row=document.createElement('li'),name=document.createElement('b'),state=document.createElement('span')
  name.textContent=item.name
  state.textContent=item.statusLabel
  row.append(name,state)
  const about=[item.cadence,item.summary].filter(Boolean).join('. ')
  if(about){const text=document.createElement('p');text.textContent=about;row.append(text)}
  if(item.status==='coming_soon'){
   const button=document.createElement('button')
   button.type='button'
   button.textContent='I’m interested'
   button.setAttribute('aria-label','I’m interested in '+item.name)
   button.onclick=()=>askInterest(item)
   row.append(button)
  }
  list.append(row)
 }
 inside.replaceChildren(list)
}
function askInterest(item){
 const title=$('#title')
 title.textContent=item.name
 inside.innerHTML='<p>Leave your address and email. We’ll tell you when this service launches.</p><form method="dialog" autocomplete="off">'+input('addressLine1','Street address, including unit if applicable',160)+input('postalCode','ZIP code',5,'inputmode="numeric" pattern="[0-9]{5}"')+input('email','Email address',254,'type="email"')+'<p class="consent"><a href="/privacy.html" target="_blank" rel="noopener">Privacy notice</a></p><button class="btn dark">Notify me</button><p role="alert" id="feedback"></p></form>'
 inside.querySelector('form').onsubmit=e=>submit(e,'interest',item.key)
 panel.scrollTop=0
 title.tabIndex=-1
 title.focus({preventScroll:true})
}
async function submit(e,kind,serviceKey){
 e.preventDefault()
 const form=e.currentTarget,feedback=form.querySelector('[role=alert]'),button=form.querySelector('button')
 if(button.disabled)return
 feedback.textContent=''
 const data=Object.fromEntries(new FormData(form))
 if(Object.values(data).some(value=>!value.trim())){feedback.textContent='Complete each field before submitting.';return}
 const zipCode=data.zip??data.postalCode
 if(zipCode&&(!/^[0-9]{5}$/.test(zipCode)||+zipCode<90001||+zipCode>96162)){feedback.textContent='Bundleen currently serves California. Check your California ZIP code.';return}
 const label=button.textContent
 button.disabled=true
 button.textContent='Sending…'
 let problem='We could not send your request. Please try again, or email support@bundleen.com.'
 let sent=false
 try{
  const response=await fetch(serviceKey?'/api/service-interest':'/api/website-inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(serviceKey?{serviceKey,...data}:{kind,...data}),signal:AbortSignal.timeout(15000)})
  sent=response.status===201
  if(response.status===429)problem='Too many requests. Please try again later, or email support@bundleen.com.'
  if(response.status===400)problem='Check your entries and try again.'
 }catch{}
 // The visitor closed this form, or opened another one, while it was sending.
 if(!form.isConnected||!panel.open)return
 if(!sent){button.disabled=false;button.textContent=label;feedback.textContent=problem;return}
 const title=$('#title')
 eyebrow.style.display='none'
 title.textContent='Done'
 title.style.textAlign='center'
 title.style.margin='0'
 inside.replaceChildren()
 panel.scrollTop=0
 title.tabIndex=-1
 title.focus({preventScroll:true})
 closeTimer=setTimeout(closePanel,2000)
}
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 const dest=a.hash.slice(1)
 if(!Object.hasOwn(workflows,dest)||e.ctrlKey||e.metaKey||e.shiftKey)return
 e.preventDefault();originLink=a;history.pushState(null,'',a.hash);show(dest)
}))
addEventListener('hashchange',()=>show(location.hash.slice(1)))
show(location.hash.slice(1))
