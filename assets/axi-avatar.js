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
  // Each eye has its own measured aperture. Keep the original lids and
  // surrounding face stationary; move the iris texture inside that aperture.
  const eyes = [
    {cx:308.5,cy:316.5,rx:18.4,ry:19.5,left:265,right:343,edge:[[265,323,323],[270,317,328],[278,310,332],[288,305.8,334.5],[300,303.5,336.2],[310,303,336.2],[320,305,334.3],[330,310,332],[338,319,329.5],[343,327,327]]},
    {cx:426,cy:316.5,rx:18.4,ry:19.5,left:388,right:469,edge:[[388,329,329],[393,321,330],[400,313,332],[409,306.8,334.4],[418,304,336.2],[428,303,336.2],[439,304.5,334.5],[449,309,332.5],[458,316,329.5],[465,322,326],[469,325,325]]}
  ];
  function bounds(p, X) {
    const a = p.edge;
    if (X <= a[0][0]) return [a[0][1],a[0][2]];
    for (let k=1;k<a.length;k++) {
      if (X <= a[k][0]) {
        const l=a[k-1],r=a[k],t=(X-l[0])/(r[0]-l[0]);
        return [l[1]+(r[1]-l[1])*t,l[2]+(r[2]-l[2])*t];
      }
    }
    const l=a[a.length-1]; return [l[1],l[2]];
  }
  function gazeOffset(x,y) {
    const response=v=>Math.sign(v)*(1-Math.pow(1-Math.abs(clamp(v,-1,1)),1.28));
    x=response(x); y=response(y);
    return {dx:9.5*x*Math.sqrt(1-.20*y*y),dy:5.6*y*Math.sqrt(1-.20*x*x)};
  }
  function paintGaze(p,X,Y,dx,dy,out,i) {
    sample(p,X-p.x,Y-p.y,out,i);
    if (!dx&&!dy) return;
    if (X<=p.left||X>=p.right||Y<300||Y>337) return;
    const [top,bottom]=bounds(p,X);
    const aperture=smooth(Math.min(Y-top,bottom-Y)/.9);
    if (aperture<=0) return;
    const strength=aperture*smooth(Math.hypot(dx,dy)/1.5);
    const oldR=Math.hypot((X-p.cx)/p.rx,(Y-p.cy)/p.ry);
    const oldAlpha=smooth((1.30-oldR)/.23);
    let sx=X-dx,sy=Y-dy;
    const r=Math.hypot((sx-p.cx)/p.rx,(sy-p.cy)/p.ry);
    const newAlpha=smooth((1.015-r)/.055);
    if (!oldAlpha&&!newAlpha) return;
    const original=[out[i],out[i+1],out[i+2]];
    let clean=original;
    if (oldAlpha) {
      // Reconstruct only the uncovered sclera, using the original side
      // textures at an equivalent height within each eye's curved opening.
      const lx=p.cx-25,rx=p.cx+25;
      const [lt,lb]=p.leftSample,[rt,rb]=p.rightSample;
      const v=clamp((Y-top)/Math.max(bottom-top,1),.18,.88);
      sample(p,lx-p.x,lt+(lb-lt)*v-p.y,p.scratch,0);
      sample(p,rx-p.x,rt+(rb-rt)*v-p.y,p.scratch,4);
      const mix=clamp((X-lx)/(rx-lx));
      clean=original.map((c,k)=>c*(1-oldAlpha)+(p.scratch[k]*(1-mix)+p.scratch[k+4]*mix)*oldAlpha);
    }
    if(newAlpha){
      // Stay inside the original iris rim; fill occluded portions from the
      // opposite side of the same texture rather than dragging skin/lashes.
      const k=Math.min(1,.95/Math.max(r,.001));
      sx=p.cx+(sx-p.cx)*k; sy=p.cy+(sy-p.cy)*k;
      const [st,sb]=bounds(p,sx);
      const hidden=sy<st+1.3;
      if(hidden)sy=2*p.cy-sy;
      if(sy>sb-.7)sy=2*p.cy-sy;
      sy=clamp(sy,st+.8,Math.max(st+.8,sb-.8));
      sample(p,sx-p.x,sy-p.y,p.scratch,8);
      const shade=hidden?.45+.25*smooth((Y-top)/8):1;
      clean=clean.map((c,k)=>c*(1-newAlpha)+p.scratch[k+8]*shade*newAlpha);
    }
    for(let k=0;k<3;k++)out[i+k]=original[k]*(1-strength)+clean[k]*strength;
  }
  function draw(blink) {
    if (!x && !y && !blink) { ctx.clearRect(0, 0, W, H); return; }
    const gaze = gazeOffset(x, y);
    const dx = gaze.dx * (1 - blink), dy = gaze.dy * (1 - blink);
    for (const p of patches) {
      const out = p.output.data;
      for (let col = 0; col < p.w; col++) {
        const X = p.x + col;
        const t = (X - p.left) / (p.right - p.left);
        const arch = t > 0 && t < 1 ? Math.pow(Math.sin(Math.PI * t), .8) : 0;
        const top = 320 - 17.5 * arch, bottom = 320 + 16 * arch;
        const meet = bottom - 2.2 * arch;
        const nt = top + (meet - top) * blink;
        const nb = Math.max(nt + .7, bottom - (bottom - meet) * blink);
        const side = smooth(Math.min(col, p.w - 1 - col) / 9);
        for (let row = 0; row < p.h; row++) {
          const Y = p.y + row, i = (row * p.w + col) * 4;
          const border = side * smooth(Math.min(row, p.h - 1 - row) / 9);
          if (border <= 0) { out[i+3] = 0; continue; }
          // Blink is a separate curved deformation. Gaze is never used to
          // change the size or aspect ratio of the iris.
          let sy = Y;
          if (blink > 0 && arch > .001 && Y > 291 && Y < 350) {
            if (Y < nt) sy = 291 + (Y - 291) * (top - 291) / Math.max(.01, nt - 291);
            else if (Y > nb) sy = bottom + (Y - nb) * (350 - bottom) / Math.max(.01, 350 - nb);
            else sy = nb - nt < 1.6 ? top + .4 : top + (Y - nt) * (bottom - top) / Math.max(.01, nb - nt);
          }
          paintGaze(p,X,sy,dx,dy,out,i);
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
    const a = 1 - Math.exp(-dt / 135);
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
      patches = eyes.map(e => {
        const p = {...e, x:Math.floor(e.cx-53),y:261,w:107,h:100};
        p.leftSample=bounds(p,p.cx-25);
        p.rightSample=bounds(p,p.cx+25);
        p.scratch=new Uint8ClampedArray(12);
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
