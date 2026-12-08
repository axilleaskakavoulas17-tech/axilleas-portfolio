(() => {
  'use strict';
  const figure = document.querySelector('#axi-avatar');
  if (!figure) return;
  const image = figure.querySelector('.axi-avatar-image');
  const canvas = figure.querySelector('.axi-avatar-texture');
  if (!image || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true, ready = false, frame = 0, last = 0, blinkStart = null, timer = 0;
  let x = 0, y = 0, tx = 0, ty = 0, pointer = null, patches = [];
  const W = 720, H = 820;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const enabled = () => ready && visible && fine.matches && !reduce.matches && !document.hidden;
  function axis(value, center, size) {
    const origin = clamp(center, 1, Math.max(1, size - 1));
    const d = value - origin;
    return clamp(d / Math.max(1, d < 0 ? origin : size - origin), -1, 1);
  }
  function target() {
    if (!pointer) { tx = ty = 0; return; }
    const r = image.getBoundingClientRect();
    const scale = Math.min(r.width / W, r.height / H);
    const cx = r.left + (r.width - W * scale) / 2 + 367.5 * scale;
    const cy = r.top + (r.height - H * scale) / 2 + 320 * scale;
    tx = axis(pointer.x, cx, document.documentElement.clientWidth);
    ty = axis(pointer.y, cy, document.documentElement.clientHeight);
  }
  // Sample the original photograph; no synthetic iris, sclera or painted eyelid.
  function sample(p, sx, sy, out, i) {
    sx = clamp(sx, 0, p.w - 1); sy = clamp(sy, 0, p.h - 1);
    const ix = Math.floor(sx), iy = Math.floor(sy);
    const jx = Math.min(p.w - 1, ix + 1), jy = Math.min(p.h - 1, iy + 1);
    const u = sx - ix, v = sy - iy, d = p.source;
    const a = (iy * p.w + ix) * 4, b = (iy * p.w + jx) * 4;
    const c = (jy * p.w + ix) * 4, e = (jy * p.w + jx) * 4;
    for (let k = 0; k < 3; k++) out[i+k] = (d[a+k]*(1-u)+d[b+k]*u)*(1-v)+(d[c+k]*(1-u)+d[e+k]*u)*v;
    out[i+3] = 255;
  }
  function draw(blink) {
    if (!x && !y && !blink) { ctx.clearRect(0, 0, W, H); return; }
    // A circular travel envelope prevents exaggerated diagonal displacement.
    const distance = Math.hypot(x, y);
    const limit = distance > 0 ? Math.tanh(distance * 1.15) / (Math.tanh(1.15) * distance) : 1;
    const gx = x * limit, gy = y * limit;
    const moveX = gx * 5.8, moveY = gy * 2.7;
    const fade = (v, inner, outer) => 1 - smooth((Math.abs(v) - inner) / (outer - inner));
    for (const p of patches) {
      const out = p.output.data;
      for (let col = 0; col < p.w; col++) {
        const X = p.x + col;
        const t = (X - p.left) / (p.right - p.left);
        const arch = t > 0 && t < 1 ? Math.pow(Math.sin(Math.PI * t), .8) : 0;
        const top = 320 - 17.5 * arch, bottom = 320 + 16 * arch;
        // Upper lashes and lid follow the gaze together; the corners remain fixed.
        const lidY = gy * (gy < 0 ? 1.8 : 1.45) * arch * (1 - blink);
        const lowerY = gy * .65 * arch * (1 - blink);
        const meet = bottom - 2.2 * arch;
        const nt = top + lidY + (meet - top) * blink;
        const nb = Math.max(nt + .7, bottom + lowerY - (bottom - meet) * blink);
        const wx = fade(X - p.cx, 15, 39);
        const side = smooth(Math.min(col, p.w - 1 - col) / 9);
        for (let row = 0; row < p.h; row++) {
          const Y = p.y + row;
          const i = (row * p.w + col) * 4;
          // Fully transparent outer boundary: no rectangular patch edge.
          const border = side * smooth(Math.min(row, p.h - 1 - row) / 9);
          if (border <= 0) { out[i+3] = 0; continue; }
          let sy = Y;
          if (arch > .001 && Y > 291 && Y < 350) {
            if (Y < nt) sy = 291 + (Y - 291) * (top - 291) / Math.max(.01, nt - 291);
            else if (Y > nb) sy = bottom + (Y - nb) * (350 - bottom) / Math.max(.01, 350 - nb);
            else sy = nb - nt < 1.6 ? top + .4 : top + (Y - nt) * (bottom - top) / Math.max(.01, nb - nt);
          }
          // Very small brow follow, with smooth falloff into the surrounding skin.
          sy -= gy * .65 * (1 - blink) * fade(X - p.cx, 16, 44) * fade(Y - 282, 5, 16);
          // Smooth iris movement: the original pixels and eye corners are preserved.
          const wy = fade(sy - 320, 10, 21);
          const weight = wx * wy * (1 - blink * .95);
          const sx = col - moveX * weight;
          const sourceY = sy - p.y - moveY * weight;
          sample(p, sx, sourceY, out, i);
          out[i+3] = Math.round(255 * border);
        }
      }
      ctx.putImageData(p.output, p.x, p.y);
    }
  }
  function render(now) {
    frame = 0;
    if (!enabled()) { last = 0; return; }
    const dt = last ? Math.min(50, now - last) : 16.67;
    last = now;
    const a = 1 - Math.exp(-dt / 180);
    x += (tx - x) * a; y += (ty - y) * a;
    const moving = Math.abs(tx - x) + Math.abs(ty - y) > .002;
    if (!moving) { x = tx; y = ty; }
    let b = 0;
    if (blinkStart !== null) {
      const t = now - blinkStart;
      b = t < 95 ? smooth(t / 95) : t < 120 ? 1 : 1 - smooth((t - 120) / 145);
      if (t >= 265) { blinkStart = null; b = 0; scheduleBlink(); }
    }
    draw(b);
    if (moving || blinkStart !== null) frame = requestAnimationFrame(render);
    else last = 0;
  }
  function schedule() { if (!frame && enabled()) frame = requestAnimationFrame(render); }
  function scheduleBlink() {
    if (!enabled() || timer || blinkStart !== null) return;
    timer = setTimeout(() => {
      timer = 0;
      if (!enabled()) return;
      blinkStart = performance.now();
      schedule();
    }, 4200 + Math.random() * 2700);
  }
  function reset() { pointer = null; tx = ty = 0; schedule(); }
  function sync() {
    figure.classList.toggle('is-visible', visible);
    figure.classList.toggle('is-paused', !enabled());
    if (!enabled()) {
      clearTimeout(timer); timer = 0; blinkStart = null;
      cancelAnimationFrame(frame); frame = last = 0;
      pointer = null; x = y = tx = ty = 0; ctx.clearRect(0,0,W,H);
    } else { target(); schedule(); scheduleBlink(); }
  }
  function loaded() {
    if (!image.naturalWidth || ready) return;
    try {
      canvas.width = W; canvas.height = H;
      const src = document.createElement('canvas');
      src.width = W; src.height = H;
      const sc = src.getContext('2d', {willReadFrequently:true});
      sc.drawImage(image, 0, 0, W, H);
      patches = [{cx:309,left:265,right:343},{cx:426,left:388,right:469}].map(e => {
        const p = {...e, x:e.cx-53,y:261,w:106,h:100};
        p.source = sc.getImageData(p.x,p.y,p.w,p.h).data;
        p.output = ctx.createImageData(p.w,p.h);
        return p;
      });
      ready = true; figure.classList.add('is-ready'); sync();
    } catch { ctx.clearRect(0,0,W,H); }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }, {threshold:0}).observe(figure);
  }
  window.addEventListener('pointermove', e => {
    if (!enabled() || e.pointerType === 'touch') return;
    pointer = {x:e.clientX,y:e.clientY}; target(); schedule();
  }, {capture:true,passive:true});
  window.addEventListener('pointerout', e => { if (!e.relatedTarget) reset(); }, {capture:true,passive:true});
  window.addEventListener('blur', reset);
  window.addEventListener('resize', () => {target();schedule();},{passive:true});
  window.addEventListener('scroll', () => {target();schedule();},{capture:true,passive:true});
  document.addEventListener('visibilitychange',sync);
  fine.addEventListener?.('change',sync); reduce.addEventListener?.('change',sync);
  if (image.complete) loaded(); else image.addEventListener('load',loaded,{once:true});
  sync();
})();
