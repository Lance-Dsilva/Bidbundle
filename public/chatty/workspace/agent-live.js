'use strict';
const byId = id => document.getElementById(id);
const form = byId('live-form');
const input = byId('question');
const talk = byId('talk');
const voice = new Audio();
const lifetime = new AbortController();
let state = 'ready';
let microphone;
let micGeneration = 0;
let openingContext;
let micEnabled = false;
let micReason = '';
let listenAfter = 0;
let transcription;
let sessionReady = false;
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
  if (phase === 'loading') { discardRecording(); setState('preparing'); }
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
    setState('preparing');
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
  const listening = state === 'ready' && microphone?.context.state === 'running';
  document.body.dataset.state = listening ? 'listening' : state;
  byId('speaker').textContent = 'Bundleen guide · ' + (listening ? 'Listening' : labels[state]);
  const canAsk = ['ready','recording','speaking','preparing'].includes(state);
  byId('ask').disabled = !canAsk || !input.value.trim();
  talk.textContent = micEnabled ? 'Pause microphone' : 'Resume microphone';
  talk.setAttribute('aria-label', talk.textContent);
  byId('mic-status').textContent = micReason;
  updateInputGate();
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
voice.addEventListener('error',()=>{
  if (state === 'speaking') { stopVoice(); message('Audio playback stopped. The written reply is available.'); }
});
byId('interrupt').onclick = stopVoice;
byId('hear').onclick = async () => {
  message('');
  if (!objectUrl) { await speakReply(); return; }
  discardRecording();
  setState('preparing');
  try { await voice.play(); byId('hear').hidden=true;setState('speaking'); }
  catch { setState('ready');message('Your browser could not play the reply.'); }
};
byId('mute').onclick = event => {
  muted = !muted;
  event.currentTarget.setAttribute('aria-pressed',String(muted));
  if (muted) stopVoice();
};
async function ask(question) {
  if (!question || !['ready','recording','speaking','preparing'].includes(state)) return;
  discardRecording();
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
// The microphone is permissioned on entry, but only short speech segments are
// uploaded. Disable input at the track while the guide or greeting is audible.
function updateInputGate() {
  if (!microphone) return;
  const open = !leaving && !document.hidden && (state === 'ready' || state === 'recording');
  if (open !== microphone.open) {
    microphone.open = open;
    microphone.stream.getAudioTracks().forEach(track=>{ track.enabled=open; });
    microphone.aboveSince = 0;
    if (open) listenAfter = performance.now() + 240;
  }
}
function discardRecording() {
  const capture = microphone?.capture;
  if (!capture) return;
  capture.discard = true;
  if (capture.recorder.state === 'recording') capture.recorder.stop();
}
function releaseMicrophone(reason='Microphone paused.') {
  micGeneration++;
  micEnabled=false;
  micReason=reason;
  if (openingContext && openingContext.state!=='closed') void openingContext.close().catch(()=>{});
  openingContext=undefined;
  transcription?.abort();
  transcription=undefined;
  const mic=microphone;
  if (mic) {
    discardRecording();
    microphone=undefined;
    clearInterval(mic.timer);
    mic.stream.getTracks().forEach(track=>track.stop());
    mic.destination.stream.getTracks().forEach(track=>track.stop());
    mic.context.onstatechange=null;
    void mic.context.close().catch(()=>{});
  }
  if (state==='recording' || state==='transcribing') setState('ready');
  else setState(state);
}
async function submitAudio(mic, chunks) {
  const controller = new AbortController();
  transcription=controller;
  const options={signal:controller.signal};
  setState('transcribing');
  try {
    // First-time visitors need a scoped cookie before the voice endpoint.
    if (!sessionReady) {
      await request('/api/chatty/chat',{cache:'no-store',...options});
      sessionReady=true;
    }
    const response=await request('/api/chatty/voice?mode=listen',{
      method:'POST',headers:{'Content-Type':mic.mime},
      body:new Blob(chunks,{type:mic.mime}),...options
    });
    const {text}=await response.json();
    if (controller.signal.aborted || microphone!==mic) return;
    transcription=undefined;
    setState('ready');
    if (text?.trim()) {
      input.value=text.trim();
      await ask(input.value);
    }
  } catch(error) {
    if (!controller.signal.aborted) {
      releaseMicrophone('Voice connection paused. Resume the microphone to retry, or type.');
      message(error.message);
    }
  }
}
function captureSpeech(mic, now) {
  const recorder=new MediaRecorder(mic.destination.stream,{mimeType:mic.mime,audioBitsPerSecond:32000});
  const capture={recorder,started:now,lastVoiced:now,voicedMs:0,discard:false};
  mic.capture=capture;
  const chunks=[];
  recorder.ondataavailable=event=>{if(event.data.size) chunks.push(event.data);};
  recorder.onstop=()=>{
    if (microphone!==mic || mic.capture!==capture) return;
    mic.capture=null;
    mic.aboveSince=0;
    if (leaving || capture.discard || capture.voicedMs<160 || !chunks.length) {
      if (state==='recording') setState('ready');
      return;
    }
    void submitAudio(mic,chunks);
  };
  recorder.onerror=()=>releaseMicrophone('Recording stopped. Resume the microphone to try again.');
  recorder.start();
  setState('recording');
}
function sampleMicrophone(mic) {
  if (mic!==microphone || !mic.open || !['ready','recording'].includes(state)) return;
  const now=performance.now();
  if (now<listenAfter) return;
  mic.analyser.getFloatTimeDomainData(mic.samples);
  let power=0;
  for (const value of mic.samples) power+=value*value;
  const rms=Math.sqrt(power/mic.samples.length);
  const threshold=Math.max(.012, mic.floor*3.2);
  if (!mic.capture && rms<threshold) mic.floor=.97*mic.floor+.03*rms;
  const loud=rms>(mic.capture ? threshold*.65 : threshold);
  if (!mic.capture) {
    if (!loud) { mic.aboveSince=0; return; }
    if (!mic.aboveSince) mic.aboveSince=now;
    if (now-mic.aboveSince>=55) {
      try { captureSpeech(mic,now); }
      catch { releaseMicrophone('Recording unavailable. Resume the microphone to retry, or type.'); }
    }
    return;
  }
  const capture=mic.capture;
  if (capture.recorder.state!=='recording') return;
  if (loud) {
    capture.voicedMs+=30;
    capture.lastVoiced=now;
  }
  if (now-capture.lastVoiced>=850 || now-capture.started>=19000) capture.recorder.stop();
}
async function openMicrophone() {
  if (micEnabled || leaving) return;
  const generation=++micGeneration;
  micEnabled=true;
  micReason='Opening microphone…';
  setState(state);
  let stream,context;
  try {
    const Context=window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !Context) throw new Error('Voice input is unavailable in this browser. You can type below.');
    const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));
    if (!mime) throw new Error('Voice input is unavailable in this browser. You can type below.');
    context=new Context();
    openingContext=context;
    // Invoke resume in the same task as a manual resume gesture on mobile.
    void context.resume().catch(()=>{});
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    if (generation!==micGeneration || leaving) {
      stream.getTracks().forEach(track=>track.stop());
      if (context.state!=='closed') await context.close();
      return;
    }
    // Some browsers unlock Web Audio only after microphone permission resolves.
    if (context.state!=='running') await Promise.race([
      context.resume().catch(()=>{}),
      new Promise(resolve=>setTimeout(resolve,500))
    ]);
    if (generation!==micGeneration || leaving) {
      stream.getTracks().forEach(track=>track.stop());
      if (context.state!=='closed') await context.close();
      return;
    }
    openingContext=undefined;
    const source=context.createMediaStreamSource(stream);
    const analyser=context.createAnalyser();
    analyser.fftSize=1024;
    source.connect(analyser);
    const destination=context.createMediaStreamDestination();
    // Capture the opening consonant while VAD confirms speech. This isolated
    // delay never connects the user's mic to speakers.
    const delay=context.createDelay(.5);
    delay.delayTime.value=.22;
    source.connect(delay).connect(destination);
    const mic={context,stream,destination,analyser,mime,samples:new Float32Array(analyser.fftSize),floor:.003,aboveSince:0,open:null,capture:null};
    microphone=mic;
    if (context.state!=='running') {
      releaseMicrophone('Tap Resume microphone to start listening.');
      return;
    }
    context.onstatechange=()=>{
      if (mic===microphone && context.state!=='running') releaseMicrophone('Microphone paused. Resume when you’re ready.');
    };
    stream.getAudioTracks().forEach(track=>track.addEventListener('ended',()=>{
      if (microphone===mic) releaseMicrophone('Microphone disconnected. Resume to reconnect.');
    },{once:true}));
    micReason='';
    mic.timer=setInterval(()=>sampleMicrophone(mic),30);
    setState(state);
  } catch(error) {
    stream?.getTracks().forEach(track=>track.stop());
    if (context && context.state!=='closed') void context.close().catch(()=>{});
    if (generation!==micGeneration || leaving) return;
    const reason=error.name==='NotAllowedError' ? 'Microphone access is off. Allow it in your browser, or type below.' :
      error.name==='NotFoundError' ? 'No microphone found. You can type below.' : error.message;
    releaseMicrophone(reason);
  }
}
talk.onclick=()=>{
  if (micEnabled) releaseMicrophone();
  else void openMicrophone();
};
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && micEnabled) releaseMicrophone('Microphone paused while you were away.');
});
byId('sheet-toggle').onclick = event => {
  const open = document.body.classList.toggle('sheet-open');
  event.currentTarget.setAttribute('aria-expanded',String(open));
  byId('sheet-label').textContent=open ? 'Hide details' : 'Show details';
};
function leaveStudio() {
  if (leaving) return;
  leaving=true;
  lifetime.abort();
  releaseMicrophone('');
  stopVoice();
}
window.addEventListener('pagehide',leaveStudio);
window.addEventListener('pageshow',event=>{if(event.persisted && leaving) location.reload();});
restoreEvidence();
setState('ready');
initializeWelcome();
if (!document.hidden) void openMicrophone();
