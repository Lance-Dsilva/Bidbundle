const $=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
// One dialog per task, with links that work from the policy pages too.
const panel=$('#panel'),inside=$('#inside')
const workflows={
 board:['Request a board overview','Tell us about your California HOA. We’ll review your community and follow up about the board approval process.','Request overview'],
 address:['Check my address','Register interest in your HOA’s route. We’ll check your California address and email you about availability. You decide whether to book once you see the group rate.','Request address review'],
 provider:['Apply as a provider','Tell us where you work. We’ll review your application and verify your license and insurance before you can bid.','Submit application'],
 contact:['Contact Bundleen','Ask about the pilot, report a visit issue or request help with your data. Please leave out payment details and access codes.','Send message'],
 announcement:['Sample HOA announcement']
}
const announce=`Subject: Pool care and gardening for our neighborhood

Our board has approved bringing Bundleen to our HOA at no cost to the association. Participation is optional.

Interested in weekly pool care, gardening every two weeks or both? Sign up through our HOA invitation. Licensed, insured providers bid on each service. One provider is selected per service, and you’ll see the scope and group rate before confirming.

The first homes can start at the 3–5 home rate. As more homes join the same service, everyone on that route can pay less. You pay only after each completed visit, with no extra fees. If something goes wrong, request a redo or refund.

Check your address and enter our HOA name here:
${location.origin}/#address`
let originLink
function closePanel(){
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
const zip=input('zip','ZIP code',5,'inputmode="numeric" pattern="[0-9]{5}" autocomplete="postal-code"')
const area='<div class="pair">'+input('city','City in California',80,'autocomplete="address-level2"')+zip+'</div>'
const hoa=input('hoa','HOA or community name',120)
function fields(type){
 const email=input('email','Email address',254,'type="email" autocomplete="email"')
 if(type==='address')return input('street','Street address, including unit if applicable',160,'autocomplete="street-address"')+area+hoa+service+email
 if(type==='board')return input('name','Your name',100,'autocomplete="name"')+hoa+area+email
 if(type==='provider')return input('business','Business name',130,'autocomplete="organization"')+input('name','Contact name',100,'autocomplete="name"')+email+input('area','California cities or ZIP codes served',200)+service+'<label>License and insurance<select name="credentials" required><option value="">Select status</option><option value="ready">Licensed and insured</option><option value="pending">Still obtaining credentials</option></select></label>'
 return email+'<label>Message<textarea name="message" required rows="5" maxlength="2000"></textarea></label>'
}
function show(type){
 if(!Object.hasOwn(workflows,type)){if(panel.open)panel.close();return}
 const [title,desc,action]=workflows[type]
 $('#title').textContent=title
 if(type==='announcement'){
  inside.innerHTML='<p>Share this draft after board approval.</p><p id="message"></p><button class="btn dark" id="copy">Copy announcement</button><p role="status"></p>'
  $('#message').textContent=announce
  $('#copy').onclick=async e=>{
   const button=e.currentTarget
   try{await navigator.clipboard.writeText(announce);button.textContent='Copied'}
   catch{const range=document.createRange();range.selectNodeContents($('#message'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);button.nextElementSibling.textContent='Copy the selected text to share it.'}
  }
 }else{
  inside.innerHTML='<p>'+desc+'</p><form>'+fields(type)+'<p class="consent">By submitting, you agree to the <a href="/terms.html" target="_blank" rel="noopener">pilot terms</a> and acknowledge our <a href="/privacy.html" target="_blank" rel="noopener">privacy notice</a>.</p><button class="btn dark">'+action+'</button><p role="alert" id="feedback"></p></form>'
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
async function submit(e,type){
 e.preventDefault()
 const form=e.currentTarget,b=form.querySelector('button'),feedback=form.querySelector('[role=alert]')
 if(b.disabled)return
 const data=Object.fromEntries(new FormData(form))
 if(Object.values(data).some(value=>!value.trim())){feedback.textContent='Complete each field before submitting.';return}
 if(data.zip&&(!/^[0-9]{5}$/.test(data.zip)||+data.zip<90001||+data.zip>96162)){feedback.textContent='The pilot is in California. Check your California ZIP code.';return}
 b.disabled=true;feedback.textContent='Submitting…'
 try{
  const res=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,type})})
  if(!form.isConnected)return
  if(!res.ok||!(await res.json()).ok){feedback.textContent=res.status===400?'Please check your details and email address.':'We couldn’t save your request. Please try again.';return}
  $('#title').textContent=type==='contact'?'Message received':type==='provider'?'Application received':'Request received'
  const result={address:'Your address is queued for review. We’ll email you about availability. No service has been booked and you haven’t been charged.',provider:'We’ll review your service area and contact you about verification before bidding.',board:'We’ll review your HOA details and follow up by email. No residents have been enrolled.',contact:'Your message has been saved for our team to review.'}
  inside.innerHTML='<p role="status">'+result[type]+'</p><button class="btn dark" style="margin-top:24px">Done</button>'
  inside.querySelector('button').onclick=closePanel
  inside.querySelector('button').focus()
 }catch{feedback.textContent='Connection issue. Please try again.'}
 finally{b.disabled=false}
}
all('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
 const dest=a.hash.slice(1)
 if(!Object.hasOwn(workflows,dest)||e.ctrlKey||e.metaKey||e.shiftKey)return
 e.preventDefault();originLink=a;history.pushState(null,'',a.hash);show(dest)
}))
addEventListener('hashchange',()=>show(location.hash.slice(1)))
show(location.hash.slice(1))
