// Register before the chat link is parsed so the first tap can unlock audio.
(() => {
  let pending = false;
  document.addEventListener('click', event => {
    const link = event.target.closest?.('#agent-link');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    event.preventDefault();
    if (pending) return;
    pending = true;
    const destination = link.href;
    let context;
    let complete = false;
    // A disabled or interrupted audio device must never strand the user in chat.
    const timeout = setTimeout(enter, 1000);
    function enter() {
      if (complete) return;
      complete = true;
      clearTimeout(timeout);
      if (context && context.state !== 'closed') context.close().catch(() => {});
      location.assign(destination);
    }

    try {
      context = new AudioEngine({latencyHint:'interactive'});
      // Call resume in the click handler, inside the browser's user activation.
      const resumed = context.resume();
      const start = context.currentTime + 0.012;
      for (const [frequency, offset] of [[523.25, 0], [783.99, 0.074]]) {
        const tone = context.createOscillator();
        const volume = context.createGain();
        const onset = start + offset;
        tone.frequency.value = frequency;
        volume.gain.setValueAtTime(0, onset);
        volume.gain.linearRampToValueAtTime(0.13, onset + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, onset + 0.21);
        tone.connect(volume);
        volume.connect(context.destination);
        if (offset) tone.onended = () => {
          // Let the last rendered samples reach the output device before unloading.
          setTimeout(enter, Math.min(180, 45 + 1000 * (context.outputLatency || 0)));
        };
        tone.start(onset);
        tone.stop(onset + 0.22);
      }
      resumed.catch(enter);
    } catch {
      enter();
    }
  });

  window.addEventListener('pageshow', () => { pending = false; });
})();
