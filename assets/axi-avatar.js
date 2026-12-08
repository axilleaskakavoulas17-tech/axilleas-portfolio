(() => {
  'use strict';
  const figure = document.querySelector('#axi-avatar');
  if (!figure) return;
  const image = figure.querySelector('.axi-avatar-image');
  const svg = figure.querySelector('.axi-avatar-eyes');
  const left = figure.querySelector('[data-axi-pupil="left"]');
  const right = figure.querySelector('[data-axi-pupil="right"]');
  if (!image || !svg || !left || !right) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let visible = true, ready = false, frame = 0, last = 0;
  let x = 0, y = 0, tx = 0, ty = 0, pointer = null;
  let blinkTimer = 0, blinkEnd = 0;
  const clamp = v => Math.max(-1, Math.min(1, v));
  const enabled = () => ready && visible && fine.matches && !reduce.matches && !document.hidden;

  // Normalize each direction against the viewport edge, not the avatar card.
  // This avoids reaching the travel limit while the pointer is still on the page.
  function axis(value, center, size) {
    const origin = Math.max(1, Math.min(size - 1, center));
    const distance = value - origin;
    return clamp(distance / Math.max(1, distance < 0 ? origin : size - origin));
  }
  function target() {
    if (!pointer) { tx = ty = 0; return; }
    const r = svg.getBoundingClientRect();
    const scale = Math.min(r.width / 1122, r.height / 1278);
    const cx = r.left + (r.width - 1122 * scale) / 2 + 572 * scale;
    const cy = r.top + (r.height - 1278 * scale) / 2 + 496 * scale;
    tx = axis(pointer.x, cx, document.documentElement.clientWidth);
    ty = axis(pointer.y, cy, document.documentElement.clientHeight);
  }
  function render(now) {
    frame = 0;
    if (!enabled()) { last = 0; return; }
    const dt = last ? Math.min(50, now - last) : 16.67;
    last = now;
    // Time-based easing: consistent on both 60Hz and high-refresh displays.
    const a = 1 - Math.exp(-dt / 180);
    x += (tx - x) * a;
    y += (ty - y) * a;
    const moving = Math.abs(tx - x) + Math.abs(ty - y) > 0.002;
    if (!moving) { x = tx; y = ty; }
    const pos = 'translate(' + (x * 15).toFixed(2) + ' ' + (y * 7).toFixed(2) + ')';
    left.setAttribute('transform', pos);
    right.setAttribute('transform', pos);
    figure.classList.toggle('is-tracking', !!pointer || moving);
    if (moving) frame = requestAnimationFrame(render);
    else last = 0;
  }
  function schedule() {
    if (!frame && enabled()) frame = requestAnimationFrame(render);
  }
  function reset() {
    pointer = null;
    tx = ty = 0;
    if (enabled()) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = last = 0;
      x = y = 0;
      left.removeAttribute('transform');
      right.removeAttribute('transform');
      figure.classList.remove('is-tracking');
    }
  }
  function stopBlink() {
    clearTimeout(blinkTimer);
    clearTimeout(blinkEnd);
    blinkTimer = blinkEnd = 0;
    figure.classList.remove('is-blinking');
  }
  function scheduleBlink() {
    if (!enabled() || blinkTimer || blinkEnd) return;
    blinkTimer = setTimeout(() => {
      blinkTimer = 0;
      if (!enabled()) return;
      figure.classList.add('is-blinking');
      blinkEnd = setTimeout(() => {
        blinkEnd = 0;
        figure.classList.remove('is-blinking');
        scheduleBlink();
      }, 190);
    }, 4600 + Math.random() * 1800);
  }
  function sync() {
    figure.classList.toggle('is-visible', visible);
    figure.classList.toggle('is-paused', !enabled());
    if (!enabled()) { reset(); stopBlink(); }
    else { target(); schedule(); scheduleBlink(); }
  }
  function loaded() {
    if (!image.naturalWidth) return;
    ready = true;
    figure.classList.add('is-ready');
    sync();
  }
  if (image.complete) loaded();
  else image.addEventListener('load', loaded, { once: true });
  image.addEventListener('error', () => {
    ready = false;
    figure.classList.remove('is-ready');
    sync();
  }, { once: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0 }).observe(figure);
  }
  // Capture events across the whole page, including navigation and links.
  window.addEventListener('pointermove', e => {
    if (!enabled() || e.pointerType === 'touch') return;
    pointer = { x: e.clientX, y: e.clientY };
    target();
    schedule();
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('resize', () => { target(); schedule(); }, { passive: true });
  window.addEventListener('scroll', () => { target(); schedule(); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener?.('change', sync);
  fine.addEventListener?.('change', sync);
  sync();
})();
