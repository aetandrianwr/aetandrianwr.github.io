(() => {
  const root = document.documentElement;
  const themes = document.querySelectorAll('.theme-toggle');
  const menu = document.querySelector('#menu-toggle');
  const nav = document.querySelector('#mobile-navigation');
  const updateTheme = () => {
    const light = root.classList.contains('light-theme');
    for (const theme of themes) {
      theme.setAttribute('aria-pressed', String(light));
      theme.title = light ? 'Switch to dark theme' : 'Switch to light theme';
      theme.setAttribute('aria-label', theme.title);
    }
  };
  updateTheme();
  themes.forEach(theme => theme.addEventListener('click', () => {
    root.classList.toggle('light-theme');
    try { localStorage.setItem('awr-theme', root.classList.contains('light-theme') ? 'light' : 'dark'); } catch {}
    updateTheme();
  }));
  const setMenu = open => {
    if (!nav || !menu) return;
    nav.classList.toggle('open', open);
    nav.inert = !open;
    nav.setAttribute('aria-hidden', String(!open));
    menu.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
  };
  menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav?.classList.contains('open')) { setMenu(false); menu?.focus(); } });
  matchMedia('(max-width: 900px)').addEventListener('change', e => { if (!e.matches) setMenu(false); });
  document.querySelector('#print-resume')?.addEventListener('click', () => window.print());

  // Type, hold, backspace and repeat, using the timing of the reference homepage.
  const typed = document.querySelector('#typed');
  const source = document.querySelector('#typed-strings');
  const holder = typed?.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!typed || !source || !holder) return;
  const phrases = [...source.content.children];
  if (!phrases.length) return;
  const texts = phrases.map(p => p.textContent);
  let index = 0, length = 0, deleting = false, timer;
  const TYPE_SPEED = 40, BACK_SPEED = 10, START_DELAY = 250, HOLD_DELAY = 700;
  // Render only the visible prefix, retaining the original inline link markup.
  function render() {
    const fragment = document.createDocumentFragment();
    let remaining = length;
    for (const node of phrases[index].childNodes) {
      if (remaining <= 0) break;
      const visible = node.textContent.slice(0, remaining);
      if (node.nodeType === Node.ELEMENT_NODE) {
        const clone = node.cloneNode(false);
        clone.textContent = visible;
        fragment.append(clone);
      } else fragment.append(document.createTextNode(visible));
      remaining -= visible.length;
    }
    typed.replaceChildren(fragment);
  }
  function commonPrefix(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n++;
    return n;
  }
  const schedule = delay => { timer = setTimeout(step, delay); };
  function step() {
    if (reducedMotion.matches) return;
    // Pause while a visitor is interacting with the current link.
    if (typed.querySelector('a:hover, a:focus')) { schedule(150); return; }
    const next = (index + 1) % phrases.length;
    if (!deleting) {
      if (length < texts[index].length) {
        length++;
        render();
        schedule(TYPE_SPEED);
      } else { deleting = true; schedule(HOLD_DELAY); }
    } else {
      const prefix = commonPrefix(texts[index], texts[next]);
      if (length > prefix) {
        length--;
        render();
        schedule(BACK_SPEED);
      } else { index = next; deleting = false; render(); schedule(TYPE_SPEED); }
    }
  }
  function start() {
    clearTimeout(timer);
    index = 0; length = 0; deleting = false;
    if (reducedMotion.matches || phrases.length === 1) {
      length = texts[0].length;
      render();
      holder.classList.remove('is-typing');
      return;
    }
    render();
    holder.classList.add('is-typing');
    schedule(START_DELAY);
  }
  reducedMotion.addEventListener('change', start);
  start();
})();
