const liveForm = document.querySelector('#live-form');
const questionBox = document.querySelector('#question');
const talk = document.querySelector('#talk');
const statusLine = document.querySelector('#live-status');
const voice = new Audio();
let recording;
let captureTimer;
let waiting = false;
let turnNumber = 0;

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'The guide could not connect. Try again.');
  }
  return response;
}

function showEvidence(widget) {
  evidence.replaceChildren();
  const panel = document.createElement('div');
  panel.className = 'ev-main';
  evidence.append(panel);
  function line(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    panel.append(el);
  }
  line('small', 'Cedar Grove HOA · Sample request');
  if (!widget) { line('h1','Weekly pool care'); return; }
  const titles = {compare_bids:'Two provider bids', compare_starts:'Proposed starts', explain_cost:'Earlier-start premium', draft_board_note:'Board note'};
  line('h1', titles[widget.kind]);
  if (widget.kind === 'draft_board_note') line('p', widget.note);
  else if (widget.kind === 'explain_cost') line('p', '$'+widget.premium+' per month across '+widget.homes+' homes. $'+widget.premium*widget.months+' over the term.');
  else for (const bid of widget.offers) line('p', bid.provider+' · $'+bid.monthly+' per home per month · January '+bid.startDay);
}

function resumeWalkthrough() {
  delete document.body.dataset.live;
  turnNumber++;
  voice.pause();
  previousState = '';
  chapter = '';
  tick();
}
for (const control of [play,seek,...document.querySelectorAll('[data-chapter]')]) {
  control.addEventListener(control === seek ? 'input' : 'click', resumeWalkthrough, true);
}
document.querySelector('#mute').addEventListener('click',()=>{voice.muted=audio.muted;});
window.addEventListener('pagehide',()=>{
  voice.pause();
  if (recording?.state==='recording') recording.stop();
});
async function ask(message) {
  if (!message || waiting) return;
  const current = ++turnNumber;
  waiting = true;
  document.body.dataset.live='true';
  audio.pause();
  voice.pause();
  statusLine.textContent='Thinking…';
  try {
    const r = await request('/api/chatty/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,requestId:crypto.randomUUID()})});
    const result = await r.json();
    if (current!==turnNumber) return;
    questionBox.value='';
    spoken.textContent=result.answer;
    document.querySelector('#speaker').textContent='Bundleen guide';
    showEvidence(result.widget);
    play.innerHTML='▶ <span>Resume walkthrough</span>';
    play.setAttribute('aria-label','Resume walkthrough');
    statusLine.textContent='';
    if (audio.muted) return;
    const speech = await request('/api/chatty/voice?mode=speak&turn='+encodeURIComponent(result.requestId),{method:'POST'});
    const blob = await speech.blob();
    if (current!==turnNumber) return;
    if (voice.src) URL.revokeObjectURL(voice.src);
    voice.src=URL.createObjectURL(blob);
    await voice.play();
  } catch (error) {
    if (current===turnNumber) statusLine.textContent=error.message;
  } finally { waiting=false; }
}
liveForm.onsubmit=e=>{e.preventDefault();void ask(questionBox.value.trim());};
talk.onclick=async()=>{
  if (recording?.state==='recording') { recording.stop(); return; }
  if (waiting) return;
  talk.disabled=true;
  let stream;
  try {
    await request('/api/chatty/chat',{cache:'no-store'});
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone unavailable. Type your question above.');
    const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
    if (!mime) throw new Error('This browser cannot record audio. Type your question above.');
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    audio.pause(); voice.pause();
    const recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:32000});
    recording=recorder;
    const chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=async()=>{
      clearTimeout(captureTimer);
      stream.getTracks().forEach(t=>t.stop());
      talk.textContent='Speak'; talk.disabled=true;
      try {
        statusLine.textContent='Transcribing…';
        const r=await request('/api/chatty/voice?mode=listen',{method:'POST',headers:{'Content-Type':mime},body:new Blob(chunks,{type:mime})});
        const {text}=await r.json();
        questionBox.value=text;
        await ask(text.trim());
      } catch(error) {statusLine.textContent=error.message;}
      finally {talk.disabled=false;}
    };
    recorder.start(); talk.textContent='Finish'; statusLine.textContent='Listening…';
    captureTimer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},20000);
  } catch(error) {stream?.getTracks().forEach(t=>t.stop());statusLine.textContent=error.message;}
  finally {talk.disabled=false;}
};
