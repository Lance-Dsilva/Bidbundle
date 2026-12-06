'use strict';
const byId = id => document.getElementById(id);
const form = byId('live-form');
const input = byId('question');
const talk = byId('talk');
const voice = new Audio();
const lifetime = new AbortController();
let state = 'ready';
let recorder;
let recordingTimer;
let objectUrl;
let muted = false;
let turnId;
let pending;
let speechJob;
let leaving = false;
const embedded = window.parent !== window;
const welcome = embedded ? null : new Audio('/chatty/workspace/welcome.wav');
let welcomeActive = true;

function tellHost(action) {
  window.parent.postMessage({type:'chatty:welcome-control',action},location.origin);
}
function receiveWelcome(phase) {
  if (!welcomeActive || leaving) return;
  byId('hear-welcome').hidden = phase !== 'blocked';
  if (phase === 'loading') setState('preparing');
  if (phase === 'playing') setState('speaking');
  if (phase === 'blocked') setState('ready');
  if (phase === 'ended' || phase === 'stopped') {
    welcomeActive = false;
    setState('ready');
  }
}
function stopWelcome() {
  if (!welcomeActive) return;
  welcomeActive = false;
  byId('hear-welcome').hidden = true;
  if (embedded) tellHost('stop');
  else welcome.pause();
}
function playWelcome() {
  if (!welcomeActive) return;
  receiveWelcome('loading');
  if (embedded) { tellHost('replay'); return; }
  welcome.play().catch(()=>receiveWelcome('blocked'));
}
function initializeWelcome() {
  if (embedded) {
    window.addEventListener('message',event=>{
      if (event.origin===location.origin && event.source===window.parent && event.data?.type==='chatty:welcome') {
        receiveWelcome(event.data.state);
      }
    });
    window.parent.postMessage({type:'chatty:studio-ready'},location.origin);
  } else {
    welcome.addEventListener('playing',()=>receiveWelcome('playing'));
    welcome.addEventListener('ended',()=>receiveWelcome('ended'));
    welcome.addEventListener('error',()=>receiveWelcome('blocked'));
    playWelcome();
  }
}
byId('hear-welcome').onclick = playWelcome;
function closeStudio() {
  const closeLink = byId('back-chat');
  leaveStudio();
  if (embedded) tellHost('close');
  else location.assign(closeLink.href);
}
byId('back-chat').onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  closeStudio();
};
window.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !event.defaultPrevented) {
    event.preventDefault();
    closeStudio();
  }
});

function setState(next) {
  state = next;
  const labels = {ready:'Ready', requesting:'Opening microphone', recording:'Listening', transcribing:'Transcribing', thinking:'Thinking', preparing:'Preparing voice', speaking:'Speaking'};
  document.body.dataset.state = state;
  byId('speaker').textContent = 'Bundleen guide · ' + labels[state];
  const canAsk = ['ready','speaking','preparing'].includes(state);
  byId('ask').disabled = !canAsk || !input.value.trim();
  talk.disabled = !canAsk && state !== 'recording';
  talk.textContent = state === 'recording' ? 'Finish question' : 'Speak';
  byId('interrupt').hidden = state !== 'speaking' && state !== 'preparing';
}
function message(text) { byId('live-status').textContent = text; }
async function request(url, options = {}) {
  const response = await fetch(url, {signal:lifetime.signal, ...options});
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || 'Connection interrupted. Please try again.');
  }
  return response;
}

function showEvidence(widget) {
  if (!widget) return;
  const names = {compare_bids:'Two provider bids', compare_starts:'Proposed start dates', explain_cost:'Earlier-start premium', draft_board_note:'Board note'};
  if (!Object.hasOwn(names, widget.kind)) return;
  const panel = document.createElement('div');
  panel.className = 'ev-main';
  function append(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }
  append(panel, 'span', 'CG-204 · Sample request', 'micro');
  append(panel, 'h1', names[widget.kind]);
  if (widget.kind === 'draft_board_note') {
    append(panel, 'p', widget.note, 'draft-summary');
  } else if (widget.kind === 'explain_cost') {
    const math = append(panel, 'div', '', 'math');
    for (const [label, value] of [['Monthly group premium','$'+widget.premium],['Participating homes',widget.homes],['Across '+widget.months+' months','$'+widget.premium*widget.months]]) {
      const row = append(math, 'div', '');
      append(row,'span',label); append(row,'b',value);
    }
  } else {
    const table = append(panel,'table','');
    const header = table.createTHead().insertRow();
    for (const label of ['Provider','Home / month','Start']) append(header,'th',label).scope='col';
    const body = table.createTBody();
    for (const offer of widget.offers) {
      const row = body.insertRow();
      append(row,'th',offer.provider).scope='row';
      append(row,'td','$'+offer.monthly);
      append(row,'td','Jan '+offer.startDay);
    }
  }
  byId('evidence').replaceChildren(panel);
}

function chatTurns() {
  try {
    const turns = JSON.parse(sessionStorage.getItem('bundleen-guide-turns') || '[]');
    return Array.isArray(turns) ? turns : [];
  } catch { return []; }
}
function restoreEvidence() {
  const latest = chatTurns().at(-1);
  if (latest?.liveWidget) { showEvidence(latest.liveWidget); return; }
  const from = new URLSearchParams(location.search).get('from');
  const kind = {compare:'compare_bids',dates:'compare_starts',cost:'explain_cost',draft:'draft_board_note'}[from];
  if (kind) showEvidence({kind,homes:sample.homes,months:sample.months,premium:premiumPerMonth,note:latest?.savedNote ?? sample.boardNote,offers:sample.bids.map(b=>({provider:b.name, monthly:b.rate,startDay:Number(b.start.split(' ')[1])}))});
}
function remember(result) {
  const turns = chatTurns();
  if (!turns.some(turn=>turn.requestId===result.requestId)) turns.push({kind:'help', prompt:result.question, answer:result.answer, liveWidget:result.widget, requestId:result.requestId});
  try { sessionStorage.setItem('bundleen-guide-turns',JSON.stringify(turns.slice(-30))); } catch {}
}
function stopVoice() {
  stopWelcome();
  speechJob?.abort();
  speechJob = undefined;
  voice.pause();
  if (objectUrl) {
    voice.removeAttribute('src');
    URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }
  byId('hear').hidden = true;
  if (state === 'preparing' || state === 'speaking') setState('ready');
}
async function speakReply() {
  stopVoice();
  const job = new AbortController();
  speechJob = job;
  setState('preparing');
  try {
    const response = await request('/api/chatty/voice?mode=speak&turn='+encodeURIComponent(turnId), {method:'POST',signal:job.signal});
    const blob = await response.blob();
    if (job.signal.aborted) return;
    objectUrl = URL.createObjectURL(blob);
    voice.src = objectUrl;
    await voice.play();
    if (!job.signal.aborted) setState('speaking');
  } catch (error) {
    if (job.signal.aborted) return;
    setState('ready');
    byId('hear').hidden = false;
    message(error.name==='NotAllowedError' ? 'Tap Hear reply to listen.' : 'The written reply is ready. Tap Hear reply to retry audio.');
  }
}
voice.addEventListener('ended',stopVoice);
byId('interrupt').onclick = stopVoice;
byId('hear').onclick = async () => {
  message('');
  if (!objectUrl) { await speakReply(); return; }
  try { await voice.play(); byId('hear').hidden=true;setState('speaking'); }
  catch { message('Your browser could not play the reply.'); }
};
byId('mute').onclick = event => {
  muted = !muted;
  event.currentTarget.setAttribute('aria-pressed',String(muted));
  if (muted) stopVoice();
};
async function ask(question) {
  if (!question || !['ready','speaking','preparing'].includes(state)) return;
  stopVoice();
  message('');
  setState('thinking');
  if (pending?.question !== question) pending = {question,id:crypto.randomUUID()};
  try {
    const response = await request('/api/chatty/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:question,requestId:pending.id})});
    const result = await response.json();
    if (leaving) return;
    pending = undefined;
    if (input.value.trim() === question) input.value='';
    byId('spoken').textContent=result.answer;
    remember(result);
    showEvidence(result.widget);
    turnId=result.requestId;
    setState('ready');
    if (!muted) await speakReply();
  } catch (error) {
    if (!leaving) { message(error.message); setState('ready'); }
  }
}
form.onsubmit = event => { event.preventDefault(); void ask(input.value.trim()); };
input.oninput = () => setState(state);
talk.onclick = async () => {
  if (state === 'recording') { recorder.stop(); return; }
  if (!['ready','preparing','speaking'].includes(state)) return;
  stopVoice();
  setState('requesting');
  message('');
  let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone unavailable. Type your question below.');
    const mime = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));
    if (!mime) throw new Error('This browser cannot record audio. Type your question below.');
    await request('/api/chatty/chat',{cache:'no-store'});
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (leaving) { stream.getTracks().forEach(track=>track.stop()); return; }
    recorder = new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:32000});
    const chunks = [];
    recorder.ondataavailable = event => { if(event.data.size)chunks.push(event.data); };
    recorder.onstop = async () => {
      clearTimeout(recordingTimer);
      stream.getTracks().forEach(track=>track.stop());
      if (leaving) return;
      setState('transcribing');
      try {
        const response = await request('/api/chatty/voice?mode=listen',{method:'POST',headers:{'Content-Type':mime},body:new Blob(chunks,{type:mime})});
        const {text} = await response.json();
        if (!text?.trim()) throw new Error('No speech detected. Please try again.');
        input.value=text.trim();
        setState('ready');
        await ask(input.value);
      } catch(error) { if (!leaving) {message(error.message);setState('ready');} }
    };
    recorder.start();
    setState('recording');
    recordingTimer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},20000);
  } catch(error) {
    stream?.getTracks().forEach(track=>track.stop());
    if (!leaving) {message(error.message);setState('ready');}
  }
};
byId('sheet-toggle').onclick = event => {
  const open = document.body.classList.toggle('sheet-open');
  event.currentTarget.setAttribute('aria-expanded',String(open));
  byId('sheet-label').textContent=open ? 'Hide details' : 'Show details';
};
function leaveStudio() {
  if (leaving) return;
  leaving=true;
  lifetime.abort();
  clearTimeout(recordingTimer);
  if (recorder?.state==='recording') recorder.stop();
  stopVoice();
}
window.addEventListener('pagehide',leaveStudio);
window.addEventListener('pageshow',event=>{if(event.persisted && leaving) location.reload();});
restoreEvidence();
setState('ready');
initializeWelcome();
