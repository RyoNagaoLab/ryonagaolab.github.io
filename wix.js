(() => {
  const root = document.querySelector('.nwStory');
  if (!root) return;
  const pages = [...root.querySelectorAll('.nwPage')];
  const ctrl = root.querySelector('.nwCtrl');
  if (!ctrl || pages.length < 2) return;

  const [back, next, toggle] = ctrl.querySelectorAll('button');
  const count = ctrl.querySelector('span');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const interval = 2000;
  let playing = !motion.matches;
  let index = 0;
  let timer;
  let hovering = false;

  function schedule() {
    clearTimeout(timer);
    if (playing && !hovering && !document.hidden) {
      timer = setTimeout(() => move(1, true), interval);
    }
  }

  function render() {
    pages.forEach((page, i) => {
      const inactive = i !== index;
      page.setAttribute('aria-hidden', String(inactive));
      page.toggleAttribute('inert', inactive);
      page.querySelectorAll('a').forEach(link => link.tabIndex = inactive ? -1 : 0);
    });
    count.setAttribute('aria-live', playing ? 'off' : 'polite');
    count.textContent = (index + 1) + ' / ' + pages.length;
    toggle.textContent = playing ? '一時停止' : '再生';
    schedule();
  }

  function move(step, automatic = false) {
    if (!automatic) playing = false;
    index = (index + step + pages.length) % pages.length;
    render();
  }

  back.onclick = () => move(-1);
  next.onclick = () => move(1);
  toggle.onclick = () => {
    playing = !playing;
    hovering = false;
    render();
  };
  root.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const forward = event.key === 'ArrowRight';
    (forward ? next : back).focus();
    move(forward ? 1 : -1);
  });
  root.addEventListener('focusin', event => {
    if (event.target !== toggle && playing) {
      playing = false;
      render();
    }
  });
  root.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') {
      hovering = true;
      schedule();
    }
  });
  root.addEventListener('pointerleave', () => {
    hovering = false;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      playing = false;
      render();
    }
  });
  render();
  root.classList.add('is-ready');
  ctrl.hidden = false;
})();
