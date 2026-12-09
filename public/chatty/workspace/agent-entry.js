// Stay in the document that received the tap so navigation cannot cut the welcome short.
(() => {
  let studio = null;
  let audio = null;
  let welcomeState = 'stopped';

  function publish(state) {
    welcomeState = state;
    studio?.frame.contentWindow?.postMessage({ type: 'chatty:welcome', state }, location.origin);
  }

  function stopWelcome() {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    publish('stopped');
  }

  function playWelcome() {
    publish('loading');
    try {
      if (!audio) {
        audio = new Audio('/chatty/workspace/welcome.wav');
        audio.addEventListener('playing', () => { if (!audio.paused) publish('playing'); });
        audio.addEventListener('ended', () => publish('ended'));
        audio.addEventListener('error', () => publish('blocked'));
      }
      audio.currentTime = 0;
      const current = audio;
      current.play().catch(() => {
        if (current === audio && welcomeState === 'loading') publish('blocked');
      });
    } catch {
      publish('blocked');
    }
  }

  function openStudio(url, link) {
    const overlay = document.createElement('section');
    overlay.id = 'agent-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Agent mode');
    overlay.setAttribute('aria-modal', 'true');
    const frame = document.createElement('iframe');
    frame.id = 'agent-frame';
    frame.title = 'Bundleen live agent';
    frame.allow = 'microphone; autoplay';
    frame.src = url;
    overlay.append(frame);
    const background = [...document.body.children].filter(el => !el.inert);
    const thread = document.getElementById('thread');
    studio = {
      overlay, frame, background, link, thread,
      scrollX: window.scrollX, scrollY: window.scrollY,
      threadTop: thread?.scrollTop
    };
    background.forEach(el => { el.inert = true; });
    document.body.append(overlay);
    frame.focus({ preventScroll: true });
    document.title = 'Bundleen · Agent mode';
  }

  const chatTitle = document.title;
  function restoreChat() {
    if (!studio) return;
    const { overlay, background, link, thread, threadTop, scrollX, scrollY } = studio;
    studio = null;
    stopWelcome();
    overlay.remove();
    background.forEach(el => { el.inert = false; });
    document.title = chatTitle;
    window.dispatchEvent(new Event('chatty:studio-closed'));
    link?.focus({ preventScroll: true });
    if (thread && threadTop !== undefined) thread.scrollTop = threadTop;
    if (window.scrollX !== scrollX || window.scrollY !== scrollY) window.scrollTo(scrollX, scrollY);
  }

  function closeStudio() {
    if (!studio || studio.closing) return;
    studio.closing = true;
    stopWelcome();
    history.back();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('#agent-link');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (studio) return;
    // Must be invoked synchronously from this gesture, before the studio mounts.
    playWelcome();
    history.pushState({ chattyStudio: true }, '', link.href);
    openStudio(link.href, link);
  });

  window.addEventListener('message', event => {
    if (!studio || event.origin !== location.origin || event.source !== studio.frame.contentWindow) return;
    const message = event.data;
    if (message?.type === 'chatty:studio-ready') publish(welcomeState);
    if (message?.type !== 'chatty:welcome-control') return;
    if (message.action === 'stop') stopWelcome();
    if (message.action === 'replay') playWelcome();
    if (message.action === 'close') closeStudio();
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && studio) {
      event.preventDefault();
      closeStudio();
    }
  });
  function syncHistory() {
    if (history.state?.chattyStudio && location.pathname === '/chatty/agent') {
      if (!studio) openStudio(location.href, document.getElementById('agent-link'));
    } else restoreChat();
  }
  window.addEventListener('popstate', syncHistory);
  window.addEventListener('pagehide', restoreChat);
  window.addEventListener('pageshow', syncHistory);
})();
