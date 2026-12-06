const audio = document.querySelector('#soundtrack');
const evidence = document.querySelector('#evidence');
const orb = document.querySelector('.agent-orb');
const play = document.querySelector('#play');
const seek = document.querySelector('#seek');
const spoken = document.querySelector('#spoken');
const captions = document.querySelector('#cc');
const back = document.querySelector('#back-chat');
const from = new URLSearchParams(location.search).get('from');
const validSources = ['home','compare','dates','cost','draft','help'];
let chapter = '';
let captionIndex = -1;
let frame = 0;
let captionsOn = true;
let previousState = '';
const duration = conversation.duration;
const fmt = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
seek.max = duration;
function initialBack() {
  return validSources.includes(from) ? '/chatty/chat?resume=1#'+from : '/chatty/chat';
}
const content = {
  arrival: '<div class="cover-photo"></div><div class="ev-main"><span class="micro">Cedar Grove HOA · Sample request</span><h1>Weekly <em>pool care.</em></h1><div class="ev-footer"><span>20 homes</span><span>2 provider bids</span><span>3 months</span></div></div>',
  bids: '<div class="ev-main"><span class="micro">CG-204 · Submitted proposals</span><h1>Two bids. <br><em>One group.</em></h1><table><thead><tr><th>Provider</th><th>Home / month</th></tr></thead><tbody>'+sample.bids.map(b=>'<tr><th scope="row">'+b.name+'</th><td><b>$'+b.rate+'</b></td></tr>').join('')+'</tbody></table><p class="ev-note">Both cover weekly visits for 20 homes.</p></div>',
  dates: '<div class="ev-main"><span class="micro">CG-204 · Proposed start</span><h1>One week <em>earlier.</em></h1><div class="calendar-pair"><div class="day first"><small>January</small><strong>04</strong><span>Blue Current</span></div><div class="day"><small>January</small><strong>11</strong><span>Clearwater</span></div></div><p class="ev-note">The earlier start carries a $10 monthly premium per home.</p></div>',
  cost: '<div class="ev-main"><span class="micro">CG-204 · Earlier-start premium</span><h1>$'+premiumPerMonth+'<em> / month.</em></h1><div class="math"><div><span>Monthly difference per home</span><b>$'+premiumPerHome+'</b></div><div><span>Participating homes</span><b>'+sample.homes+'</b></div><div class="total"><span>Across three months</span><b>$'+premiumPerMonth*sample.months+'</b></div></div></div>',
  draft: '<div class="ev-main"><span class="micro">Private draft · Board note</span><h1>Weekly <em>pool care.</em></h1><p class="draft-summary">Blue Current can begin one week earlier. The earlier start adds $200 a month across 20 homes, or $600 over the term.</p><div class="ev-footer"><a class="note-link" href="/chatty/chat?resume=1#draft">Edit draft in chat ↗</a></div></div>'
};
let lastSecond = '';
function renderAt(seconds, playing = false) {
  const t = Math.max(0,Math.min(duration,seconds));
  const ended = t>=duration-.04;
  const idx = conversation.cues.findLastIndex(c=>c.start<=t);
  const cue = conversation.cues[idx];
  const key = cue?.scene || 'arrival';
  const state = ended?'ended':playing?'playing':t>.05?'paused':'ready';
  if(chapter!==key) {
    chapter=key;
    evidence.innerHTML=content[key];
    const peek = {
      bids: sample.bids.map(b=>'$'+b.rate).join(' or ')+' per home each month.',
      dates: 'January 4 with Blue Current. January 11 with Clearwater.',
      cost: sample.homes+' homes × $'+premiumPerHome+' more per home.'
    }[key];
    if (peek) {
      const line=document.createElement('p');
      line.className='phone-only peek';
      line.textContent=peek;
      evidence.querySelector('h1').after(line);
    }
    document.querySelectorAll('[data-chapter]').forEach(b=>{if(b.dataset.chapter===key)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
    const chatStage = {arrival:null,bids:'compare',dates:'dates',cost:'cost',draft:'draft'}[key];
    back.href = chatStage ? '/chatty/chat?resume=1#'+chatStage : initialBack();
  }
  if(idx!==captionIndex || state!==previousState) {
    captionIndex=idx;
    const who = cue?.speaker || 'Bundleen';
    document.querySelector('#speaker').textContent = ended?'Board note ready':cue?(who==='Maya'?(playing?'Maya · Guide listening':'Maya Chen'):(playing?'Bundleen · Speaking':'Bundleen guide')):'Bundleen guide';
    spoken.textContent=ended?'Your draft is ready to edit in chat.':cue?cue.text:'A walkthrough of the pool bids.';
    document.body.dataset.speaker=who;
    play.innerHTML=state==='playing'?'Ⅱ <span>Pause</span>':state==='ended'?'↻ <span>Replay conversation</span>':state==='paused'?'▶ <span>Resume</span>':'▶ <span>Play conversation</span>';
    play.setAttribute('aria-label',play.textContent.trim());
    previousState=state;
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live=playing&&!ended&&!reduce;
  const energy=cue&&t<cue.end?(conversation.envelope[Math.floor(t*conversation.hz)]||0)/100:0;
  const breath=live?Math.sin(t*1.6)*1.1:0;
  orb.style.setProperty('--float',breath.toFixed(2)+'px');
  orb.style.setProperty('--mouth',String(live&&cue?.speaker==='Bundleen' ? 1+energy*3.1 : 1));
  orb.style.setProperty('--blink',String(live&&t%4.35>4.15 ? .34 : 1));
  orb.style.setProperty('--tilt',(live&&cue?.speaker==='Maya'?-3:breath*.32).toFixed(2)+'deg');
  const revealStart = conversation.cues.find(c=>c.scene===key)?.start || 0;
  const progress = live && key!=='arrival' ? Math.max(0,Math.min(1,(t-revealStart)/.44)) : 1;
  evidence.style.transform='translateY('+((1-progress)*14).toFixed(2)+'px)';
  evidence.style.opacity=String(.35+progress*.65);
  seek.value=t;seek.style.setProperty('--played',(100*t/duration).toFixed(2)+'%');
  const timeLabel=fmt(t)+' / '+fmt(duration);
  if(timeLabel!==lastSecond){document.querySelector('#time').textContent=timeLabel;lastSecond=timeLabel;}
}
function tick() {
  if (document.body.dataset.live === 'true') return;
  cancelAnimationFrame(frame);
  renderAt(audio.ended?duration:audio.currentTime,!audio.paused);
  if(!audio.paused && !audio.ended) frame=requestAnimationFrame(tick);
}
play.onclick=async()=>{
  if(!audio.paused){audio.pause();return;}
  if(audio.ended||audio.currentTime>=duration-.06)audio.currentTime=0;
  try{await audio.play();}catch{document.querySelector('#audio-error').hidden=false;}
};
['play','pause','ended','seeked','loadedmetadata','timeupdate'].forEach(event=>audio.addEventListener(event,tick));
seek.oninput=()=>{audio.currentTime=Number(seek.value);renderAt(audio.currentTime,!audio.paused);};
document.querySelector('#mute').onclick=e=>{audio.muted=!audio.muted;e.currentTarget.setAttribute('aria-pressed',String(audio.muted));e.currentTarget.textContent=audio.muted?'Unmute':'Mute';};
captions.onclick=()=>{captionsOn=!captionsOn;captions.setAttribute('aria-pressed',String(captionsOn));spoken.style.visibility=captionsOn?'visible':'hidden';};
document.querySelectorAll('[data-chapter]').forEach(b=>b.onclick=()=>{
  const cue=conversation.cues.find(c=>c.scene===b.dataset.chapter);
  if(cue){audio.currentTime=cue.start+.02;renderAt(cue.start+.02,!audio.paused);}
});
const sourceScene = from === 'compare' ? 'bids' : from;
const entryCue = conversation.cues.find(c => c.scene === sourceScene);
const entryTime = entryCue ? entryCue.start + .02 : 0;
if (entryTime) audio.currentTime = entryTime;
renderAt(entryTime);

const sheetToggle = document.querySelector('#sheet-toggle');
function setSheetOpen(open) {
  document.body.classList.toggle('sheet-open',open);
  sheetToggle.setAttribute('aria-expanded',String(open));
  document.querySelector('#sheet-label').textContent = open ? 'Hide details' : 'Show details';
}
sheetToggle.addEventListener('click',()=>setSheetOpen(!document.body.classList.contains('sheet-open')));
let touchStartY;
sheetToggle.addEventListener('pointerdown',event=>{
  touchStartY=event.clientY;
  sheetToggle.setPointerCapture(event.pointerId);
});
sheetToggle.addEventListener('pointerup',event=>{
  if (touchStartY===undefined) return;
  const distance=event.clientY-touchStartY;
  touchStartY=undefined;
  if (Math.abs(distance)<24) return;
  setSheetOpen(distance<0);
  const suppressClick=click=>click.stopImmediatePropagation();
  sheetToggle.addEventListener('click',suppressClick,{capture:true,once:true});
  setTimeout(()=>sheetToggle.removeEventListener('click',suppressClick,true),200);
});
sheetToggle.addEventListener('pointercancel',()=>{touchStartY=undefined;});

// Browsers that require a second gesture retain the visible Play control.
try {
  if (sessionStorage.getItem('chatty-agent-entry') === '1') {
    sessionStorage.removeItem('chatty-agent-entry');
    audio.play().catch(() => {});
  }
} catch {}
