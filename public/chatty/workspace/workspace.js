const thread = document.querySelector('#thread');
const welcome = document.querySelector('#welcome');
const input = document.querySelector('#message');
const send = document.querySelector('#send');
const announce = document.querySelector('#announce');
const prompts = {
  compare: 'Compare the pool bids.', dates: 'Who can start sooner?',
  cost: 'What does the earlier start cost us?', draft: 'Draft a note for the board.'
};
const labels = {compare:'Pool bid comparison', dates:'Proposed start dates', cost:'Cost of an earlier start', draft:'Draft board note', help:'Guide response'};
const turns = [];
let pending;
function escapeText(text) {
  const el = document.createElement('span');
  el.textContent = text;
  return el.innerHTML;
}
function noteText() {
  try {return sessionStorage.getItem('bundleen-guide-board-draft') ?? sample.boardNote;}
  catch {return sample.boardNote;}
}
let draft = noteText();
const icon = name => '<img src="/bundleen/icons/' + name + '.svg" alt="">';
const logo = '<img src="/bundleen/brand/bundleen-company-icon.svg" alt="">';
function card(kind, active, archivedNote) {
  let inner;
  if (kind === 'compare') {
    inner = '<div class="card-head"><span class="micro">Pool care · CG-204</span><h3>Two provider bids</h3></div><table><thead><tr><th>Provider</th><th>Home / month</th><th>Start</th></tr></thead><tbody>' +
      sample.bids.map(b => '<tr><th scope="row">'+b.name+'</th><td>$'+b.rate+'</td><td>'+b.start+'</td></tr>').join('') +
      '</tbody></table><div class="card-foot">20 homes <i>·</i> Weekly visits <i>·</i> Three months</div>';
  } else if (kind === 'dates') {
    inner = '<div class="card-head"><span class="micro">Proposed start dates</span><h3>One week apart</h3></div><div class="date-rows"><div><b>Jan 4</b><span>Blue Current</span></div><div><b>Jan 11</b><span>Clearwater</span></div></div>';
  } else if (kind === 'cost') {
    inner = '<div class="card-head"><span class="micro">Earlier-start premium</span><h3 class="big-money">$'+premiumPerMonth+'<small> / month</small></h3></div><div class="calc-line"><span>$'+premiumPerHome+' per home × '+sample.homes+' homes</span><strong>$'+(premiumPerMonth*sample.months)+' over three months</strong></div>';
  } else if (kind === 'draft') {
    inner = '<div class="card-head"><span class="micro">Private draft · Board note</span><h3>Weekly pool care</h3></div>' +
      (active ? '<label class="sr" for="draft-text">Edit the board note</label><textarea id="draft-text">'+escapeText(draft)+'</textarea><div class="note-actions"><button type="button" data-copy>Copy note</button><span id="draft-state">Private to this tab</span></div>' : '<p class="archived-note">'+escapeText(archivedNote ?? draft)+'</p>');
  } else return '';
  return '<article class="card">'+inner+'</article>';
}
const replies = {
  compare: 'Both bids cover the same 20 homes. Clearwater costs less. Blue Current can start a week earlier.',
  dates: 'Blue Current proposes January 4. Clearwater proposes January 11.',
  cost: 'For the earlier start, the community would pay an extra $10 per home each month.',
  draft: 'Here’s a draft with both options and the cost of starting sooner.',
  help: 'In this sample I can compare the pool bids, explain the dates and costs, or draft a board note.'
};
function liveCard(data) {
  if (!data) return '';
  const titles = {compare_bids:'Two provider bids',compare_starts:'Proposed starts',explain_cost:'Earlier-start premium',draft_board_note:'Board note'};
  const title = titles[data.kind];
  if (!title) return '';
  let body;
  if (data.kind === 'draft_board_note') body = '<p>'+escapeText(data.note)+'</p>';
  else if (data.kind === 'explain_cost') body = '<p>$'+escapeText(String(data.premium))+' per month</p>';
  else body = '<table><thead><tr><th>Provider</th><th>Home / month</th><th>Start</th></tr></thead><tbody>'+data.offers.map(o=>'<tr><th>'+escapeText(o.provider)+'</th><td>$'+escapeText(String(o.monthly))+'</td><td>Jan '+escapeText(String(o.startDay))+'</td></tr>').join('')+'</tbody></table>';
  return '<article class="card"><div class="card-head"><h3>'+title+'</h3></div>'+body+'</article>';
}
function nextActions(kind) {
  const next = {compare:['cost','dates'],dates:['cost','draft'],cost:['draft','compare'],draft:[],help:['compare','draft']}[kind];
  const short = {compare:'Compare bids', dates:'Compare starts', cost:'Explain the cost', draft:'Draft a board note'};
  return '<div class="follow">'+next.map(k=>'<button data-starter="'+k+'">'+short[k]+' <span>→</span></button>').join('')+'</div>';
}
function display(scroll = true) {
  try { sessionStorage.setItem('bundleen-guide-turns',JSON.stringify(turns.map(t=>({...t,loading:false})))); } catch {}
  const active = turns.length > 0;
  welcome.hidden = active;
  thread.hidden = !active;
  document.querySelector('#suggestions').hidden = active;
  document.querySelector('.main').classList.toggle('started',active);
  document.querySelector('#recent').classList.toggle('selected',active);
  document.querySelector('#agent-link').href = '/chatty/agent' + (active ? '?from='+encodeURIComponent(turns.at(-1).kind) : '');
  input.placeholder = active ? 'Ask a follow-up…' : 'Ask about your community…';
  thread.innerHTML = turns.map((t,i) => {
    const latest = i === turns.length-1;
    if (!latest) return '<details class="snapshot"><summary>'+icon('clock')+'<span>Earlier result</span><strong>'+labels[t.kind]+'</strong><i>⌄</i></summary><p>'+escapeText(t.prompt)+'</p>'+(t.answer ? '<p>'+escapeText(t.answer)+'</p>' : '')+(liveCard(t.liveWidget)||card(t.kind,false,t.savedNote))+'</details>';
    return '<section class="turn"><div class="user-msg">'+escapeText(t.prompt)+'</div><div class="reply-name">'+logo+'Bundleen</div><p class="reply">'+(t.loading?'Finding the two pool-care proposals…':escapeText(t.answer ?? replies[t.kind]))+'</p>'+
      (t.loading ? '<div class="working"><i></i> Reading sample bids</div>' : (liveCard(t.liveWidget)||card(t.kind,true))+nextActions(t.kind))+'</section>';
  }).join('');
  if (scroll && active) thread.scrollTop = thread.scrollHeight;
}
function add(kind, prompt = prompts[kind]) {
  clearTimeout(pending);
  const previous=turns.at(-1);
  if(previous) {previous.loading=false;if(previous.kind==='draft') previous.savedNote=draft;}
  const turn = {kind,prompt,loading:kind==='compare'};
  turns.push(turn);input.value='';send.disabled=true;
  history.replaceState(null,'','#'+kind);display();
  if(turn.loading) pending=setTimeout(()=>{turn.loading=false;display();announce.textContent=labels[kind]+' ready';},650);
  else announce.textContent=labels[kind]+' ready';
}
async function askGuide(message) {
  if (send.dataset.pending) return;
  send.dataset.pending = 'true';
  const requestId = crypto.randomUUID();
  const turn = {kind:'help', prompt:message, answer:'Thinking…'};
  turns.push(turn);
  input.value = '';
  send.disabled = true;
  display();
  try {
    const response = await fetch('/api/chatty/chat', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({message, requestId})
    });
    if (!response.ok) throw new Error('Guide unavailable');
    const result = await response.json();
    turn.answer = result.answer;
    if (result.widget) {
      turn.liveWidget = result.widget;
    }
    announce.textContent = 'Guide response ready';
  } catch {
    turn.answer = 'Live chat is unavailable. You can still compare the sample pool bids below.';
    if (turns.at(-1) === turn && !input.value) input.value = message;
  } finally {
    delete send.dataset.pending;
    send.disabled = !input.value.trim();
    display();
  }
}
function seed(kind) {
  clearTimeout(pending);turns.length=0;
  if(Object.hasOwn(prompts,kind)) {
    const journey = {compare:['compare'],dates:['compare','dates'],cost:['compare','cost'],draft:['compare','dates','cost','draft']}[kind];
    journey.forEach(k=>turns.push({kind:k,prompt:prompts[k]}));
  }
  input.value='';send.disabled=true;display();
}
function closeNav() {
  document.querySelector('.main').inert = false;
  document.querySelector('#rail').removeAttribute('role');
  document.querySelector('#rail').removeAttribute('aria-modal');
  document.body.classList.remove('nav-open');
  document.querySelector('#menu').setAttribute('aria-expanded','false');
}
document.querySelector('#new').onclick = ()=>{closeNav();history.replaceState(null,'','#home');seed('home');input.focus();};
document.querySelector('#recent').onclick = ()=>{closeNav();history.replaceState(null,'','#compare');seed('compare');};
document.querySelector('#menu').onclick = ()=>{document.body.classList.add('nav-open');openPhoneMenu();document.querySelector('#menu').setAttribute('aria-expanded','true');document.querySelector('#new').focus();};
document.querySelector('#dismiss').onclick = closeNav;
document.addEventListener('keydown',e=>{if(e.key==='Escape' && document.body.classList.contains('nav-open')){closeNav();document.querySelector('#menu').focus();}});
document.addEventListener('click',async e=>{
  const starter=e.target.closest('[data-starter]');
  if(starter){add(starter.dataset.starter);return;}
  if(e.target.closest('[data-copy]')){
    const box=document.querySelector('#draft-text');box.select();
    let ok;
    try{await navigator.clipboard.writeText(box.value);ok=true;}catch{ok=document.execCommand('copy');}
    document.querySelector('#draft-state').textContent=ok?'Copied':'Text selected for copying';
  }
});
thread.addEventListener('input',e=>{
  if(e.target.id!=='draft-text')return;
  draft=e.target.value;
  try{sessionStorage.setItem('bundleen-guide-board-draft',draft);document.querySelector('#draft-state').textContent='Saved in this tab';}
  catch{document.querySelector('#draft-state').textContent='Edited for this session';}
});
input.oninput=()=>{send.disabled=!input.value.trim();};
document.querySelector('#composer').onsubmit=e=>{
  e.preventDefault();const message=input.value.trim();if(!message)return;
  const k=/draft|board|note/i.test(message)?'draft':/cost|extra|difference|price|premium/i.test(message)?'cost':/date|sooner|earlier|start/i.test(message)?'dates':/bid|compar|pool/i.test(message)?'compare':'help';
  if (Object.values(prompts).includes(message)) { add(k,message); return; }
  askGuide(message);
};
const entrySound = new Audio('/chatty/workspace/opening.wav');
entrySound.preload = 'auto';
document.querySelector('#agent-link').addEventListener('click',event=>{
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const destination = event.currentTarget.href;
  if (entrySound.dataset.entering) return;
  entrySound.dataset.entering = 'true';
  const fallback = setTimeout(enter, 550);
  function enter() {
    clearTimeout(fallback);
    entrySound.onended = null;
    try { sessionStorage.setItem('chatty-agent-entry', '1'); } catch {}
    location.assign(destination);
  }
  entrySound.onended = enter;
  entrySound.play().catch(enter);
  try { sessionStorage.setItem('bundleen-guide-turns', JSON.stringify(turns.map(t=>({...t,loading:false})))); } catch {}
});
function openWorkspace() {
  const kind=location.hash.slice(1);
  if(!new URLSearchParams(location.search).has('topic') && (!kind || kind !== 'home')) {
    let historyTurns;
    try { historyTurns=JSON.parse(sessionStorage.getItem('bundleen-guide-turns') || '[]'); } catch {}
    if(Array.isArray(historyTurns) && historyTurns.length) {
      turns.push(...historyTurns.filter(t=>Object.hasOwn(labels,t.kind) && typeof t.prompt==='string'));
      if(Object.hasOwn(prompts,kind) && turns.at(-1)?.kind!==kind) turns.push({kind,prompt:prompts[kind]});
      if(turns.length){display();return;}
    }
  }
  const topic = new URLSearchParams(location.search).get('topic');
  seed(kind || ({bids:'compare',cost:'cost'}[topic]));
  if (topic === 'group' && !kind) { input.value='How does the group request work?'; send.disabled=false; }
}
window.addEventListener('hashchange',()=>seed(location.hash.slice(1)));
openWorkspace();

const phoneLayout = matchMedia('(max-width: 700px)');
const starters = document.querySelector('#suggestions');
const mainPanel = document.querySelector('.main');
const navigation = document.querySelector('#rail');
function arrangePhone() {
  if (phoneLayout.matches) welcome.after(starters);
  else {
    document.querySelector('#dock').append(starters);
    closeNav();
  }
}
function openPhoneMenu() {
  mainPanel.inert = true;
  navigation.setAttribute('role','dialog');
  navigation.setAttribute('aria-modal','true');
}
document.querySelector('#nav-done').onclick = () => {
  closeNav();
  document.querySelector('#menu').focus();
};
navigation.addEventListener('keydown',event=>{
  if (event.key!=='Tab' || !document.body.classList.contains('nav-open')) return;
  const buttons = [...navigation.querySelectorAll('button')];
  if (event.shiftKey && document.activeElement===buttons[0]) {event.preventDefault();buttons.at(-1).focus();}
  if (!event.shiftKey && document.activeElement===buttons.at(-1)) {event.preventDefault();buttons[0].focus();}
});
phoneLayout.addEventListener('change',arrangePhone);
arrangePhone();

// Some mobile browsers resize only the visual viewport when the keyboard opens.
function fitPhoneKeyboard() {
  const viewport=window.visualViewport;
  const editing=document.activeElement?.matches('input, textarea');
  const height=phoneLayout.matches && editing && viewport && viewport.scale===1
    ? Math.round(viewport.height)+'px' : '100dvh';
  document.body.style.setProperty('--phone-height',height);
}
window.visualViewport?.addEventListener('resize',fitPhoneKeyboard);
document.addEventListener('focusin',fitPhoneKeyboard);
document.addEventListener('focusout',()=>requestAnimationFrame(fitPhoneKeyboard));

window.addEventListener('pageshow',()=>{delete entrySound.dataset.entering;});
