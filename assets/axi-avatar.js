(() => {
  'use strict';
  const figure=document.querySelector('#axi-avatar');
  const image=figure?.querySelector('.axi-avatar-image'), canvas=figure?.querySelector('.axi-avatar-texture');
  if(!image||!canvas)return;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const W=720,H=820, fine=matchMedia('(any-hover: hover) and (any-pointer: fine)'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let mouseSeen=false,loadError=false,targetDirty=false;
  let ready=false,visible=!('IntersectionObserver' in window),frame=0,last=0,timer=0,blinkStart=null,pointer=null,x=0,y=0,tx=0,ty=0,patches=[];
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  const enabled=()=>ready&&visible&&(fine.matches||mouseSeen)&&!reduce.matches&&!document.hidden;
  const specs=[
    {cx:307.7,cy:317.4,rx:18.3,ry:18.8,white:[194,182,168],skin:['#95614a','#bc815f','#9d644a'],edge:[[265,323,323],[270,317,328],[278,311,332],[288,306.7,334.5],[300,304.8,336],[310,304.6,336],[320,306,334.7],[330,311,332],[338,320,329.4],[343,327,327]],path:'M265 323 C274 310 289 304.6 307 304.6 C324 304.6 335 315 343 327 C332 333 320 336 307 336 C288 336 274 331 265 323 Z'},
    {cx:426,cy:317.4,rx:18.3,ry:18.8,white:[205,193,181],skin:['#956048','#c18b6e','#a16e55'],edge:[[388,329,329],[393,321,330],[400,313,332],[409,307.5,334.4],[418,305,336],[428,304.5,336],[439,305.8,334.5],[449,310.5,332.5],[458,317.5,329.5],[465,323,326],[469,325,325]],path:'M388 329 C395 313 411 304.5 428 304.5 C447 304.5 459 314 469 325 C461 332 441 336 426 336 C409 336 396 332 388 329 Z'}
  ];
  function bounds(p,X){const a=p.edge;if(X<=a[0][0])return a[0].slice(1);for(let i=1;i<a.length;i++){if(X<=a[i][0]){const l=a[i-1],r=a[i],t=(X-l[0])/(r[0]-l[0]);return [l[1]+(r[1]-l[1])*t,l[2]+(r[2]-l[2])*t]}}return a[a.length-1].slice(1)}
  function make(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
  function prepare(e,sc){
    const p={...e,path:new Path2D(e.path),left:e.edge[0][0],right:e.edge.at(-1)[0]};
    // Prepare a clean eye opening once, not a per-frame deformation.
    const l=p.left-1,t=300,w=p.right-l+2,h=39,base=make(w,h),b=base.getContext('2d');
    const pixels=sc.getImageData(l,t,w,h),data=pixels.data;
    // Iris samples stay inside this eye's bounds. Keep the unpainted patch for sampling.
    const raw=data.slice();
    for(let i=0;i<w;i++){const X=l+i,[top,bottom]=bounds(p,X);
      for(let j=0;j<h;j++){const Y=t+j,k=(j*w+i)*4,edge=Math.min(Y-top,bottom-Y);
        if(edge<0||X<p.left||X>p.right){data[k+3]=0;continue}
        const dist=Math.hypot((X-p.cx)/p.rx,(Y-p.cy)/p.ry),replace=1-smooth((dist-1.10)/.22);
        const shade=(.50+.50*smooth((Y-top)/7))*(1-.12*(1-smooth((bottom-Y)/4)));
        for(let q=0;q<3;q++)data[k+q]=data[k+q]*(1-replace)+p.white[q]*shade*replace;data[k+3]=255;
      }}
    b.putImageData(pixels,0,0);p.base=base;p.l=l;p.t=t;
    const N=80,ir=make(N,N),ic=ir.getContext('2d'),im=ic.createImageData(N,N);
    // The sample angle uses |v|, so opposite rows of this 80px texture match.
    // Fetch the source offset and calculate edge shading once for all three channels.
    const border=[20,15,12];
    for(let j=0;j<N/2;j++){
      const v=(j+.5-N/2)/(N/2-1);
      for(let i=0;i<N;i++){
        const u=(i+.5-N/2)/(N/2-1),r=Math.hypot(u,v);
        if(r>1)continue;
        const angle=clamp(Math.atan2(Math.abs(v),u),.28,Math.PI-.28),rr=Math.min(r,.94);
        const sx=p.cx+Math.cos(angle)*rr*p.rx,sy=Math.min(p.cy+Math.sin(angle)*rr*p.ry,bounds(p,sx)[1]-1.5);
        const sample=((Math.round(sy)-t)*w+Math.round(sx)-l)*4;
        const k=(j*N+i)*4,rim=smooth((r-.87)/.13);
        for(let c=0;c<3;c++)im.data[k+c]=raw[sample+c]*(1-rim)+border[c]*rim;
        im.data[k+3]=Math.round(255*smooth((1-r)/.045));
      }
      im.data.copyWithin((N-1-j)*N*4,j*N*4,(j+1)*N*4);
    }
    ic.putImageData(im,0,0);ic.save();ic.beginPath();ic.arc(N/2,N/2,N/2-1,0,2*Math.PI);ic.clip();
    const pupil=ic.createRadialGradient(40,40,5,40,40,23);pupil.addColorStop(0,'#100d0b');pupil.addColorStop(.85,'#100d0b');pupil.addColorStop(1,'#21160f00');ic.fillStyle=pupil;ic.fillRect(15,15,50,50);
    ic.fillStyle='rgba(248,244,232,.90)';ic.beginPath();ic.ellipse(49,25,5.5,4.7,-.3,0,2*Math.PI);ic.fill();ic.fillStyle='rgba(217,222,210,.43)';ic.beginPath();ic.ellipse(23,31,3,2,-.25,0,2*Math.PI);ic.fill();ic.restore();p.iris=ir;return p;
  }
  function gazeOffset(x,y){const response=v=>Math.sign(v)*(1-Math.pow(1-Math.abs(clamp(v,-1,1)),1.18));x=response(x);y=response(y);return {dx:9*x*Math.sqrt(1-.22*y*y),dy:7.8*y*Math.sqrt(1-.22*x*x)}}
  function axis(value,center,size){const origin=clamp(center,1,Math.max(1,size-1)),d=value-origin;return clamp(d/Math.max(1,d<0?origin:size-origin),-1,1)}
  function target(){if(!pointer){tx=ty=0;return}const r=image.getBoundingClientRect(),cover=typeof getComputedStyle==='function'&&getComputedStyle(image).objectFit==='cover',scale=(cover?Math.max:Math.min)(r.width/W,r.height/H),cx=r.left+(r.width-W*scale)/2+367.5*scale,cy=r.top+(cover?0:(r.height-H*scale)/2)+318*scale;tx=axis(pointer.x,cx,document.documentElement.clientWidth);ty=axis(pointer.y,cy,document.documentElement.clientHeight)}
  function draw(blink){
    // Includes both clip paths and their antialiased edges. The rest of the overlay is empty.
    ctx.clearRect(262,296,210,46);const g=gazeOffset(x,y);
    for(const p of patches){
      ctx.save();ctx.clip(p.path);ctx.drawImage(p.base,p.l,p.t);
      ctx.drawImage(p.iris,p.cx+g.dx-p.rx,p.cy+g.dy-p.ry,p.rx*2,p.ry*2);
      const shade=ctx.createLinearGradient(0,304,0,315);shade.addColorStop(0,'rgba(28,16,12,.60)');shade.addColorStop(.55,'rgba(28,16,12,.14)');shade.addColorStop(1,'rgba(28,16,12,0)');ctx.fillStyle=shade;ctx.fillRect(p.left,300,p.right-p.left,17);
      if(blink>0){
        const lid=new Path2D();lid.moveTo(p.left,298);lid.lineTo(p.right,298);
        for(let X=p.right;X>=p.left;X-=1){const [top,bottom]=bounds(p,X);lid.lineTo(X,top+(bottom-top)*blink)}lid.closePath();
        const skin=ctx.createLinearGradient(0,300,0,337);skin.addColorStop(0,p.skin[0]);skin.addColorStop(.55,p.skin[1]);skin.addColorStop(1,p.skin[2]);ctx.fillStyle=skin;ctx.fill(lid);
        ctx.beginPath();for(let X=p.left;X<=p.right;X++){const [top,bottom]=bounds(p,X),Y=top+(bottom-top)*blink;if(X===p.left)ctx.moveTo(X,Y);else ctx.lineTo(X,Y)}ctx.strokeStyle='rgba(40,22,17,.75)';ctx.lineWidth=1.3;ctx.stroke();
      }
      ctx.restore();
    }
  }
  function render(now){frame=0;if(!enabled()){last=0;return}if(targetDirty){targetDirty=false;target()}const dt=last?Math.min(50,now-last):16.67;last=now;const a=1-Math.exp(-dt/65);x+=(tx-x)*a;y+=(ty-y)*a;const moving=Math.abs(tx-x)+Math.abs(ty-y)>.002;if(!moving){x=tx;y=ty}let b=0;if(blinkStart!==null){const t=now-blinkStart;b=t<85?smooth(t/85):t<105?1:1-smooth((t-105)/130);if(t>=235){blinkStart=null;b=0;scheduleBlink()}}draw(b);if(moving||blinkStart!==null)frame=requestAnimationFrame(render);else last=0}
  // Read layout at most once per scheduled frame even on high-rate mice and scrolling.
  function retarget(){if(enabled()&&pointer){targetDirty=true;schedule()}}
  function schedule(){if(!frame&&enabled())frame=requestAnimationFrame(render)}
  function scheduleBlink(){if(!enabled()||timer||blinkStart!==null)return;timer=setTimeout(()=>{timer=0;if(!enabled())return;blinkStart=performance.now();schedule()},4200+Math.random()*2700)}
  function reset(){pointer=null;tx=ty=0;schedule()}
  function sync(){
    if(!ready&&!loadError&&visible&&(fine.matches||mouseSeen)&&!reduce.matches&&!document.hidden&&image.naturalWidth)return loaded();
    figure.dataset.avatarState=loadError?'image-or-canvas-error':reduce.matches?'reduced-motion':document.hidden?'hidden-tab':!visible?'offscreen':!(fine.matches||mouseSeen)?'no-fine-pointer':!ready?'loading':'active';figure.classList.toggle('is-visible',visible);figure.classList.toggle('is-paused',!enabled());if(!enabled()){clearTimeout(timer);timer=0;blinkStart=null;cancelAnimationFrame(frame);frame=last=0;pointer=null;x=y=tx=ty=0;if(ready)ctx.clearRect(262,296,210,46)}else{target();schedule();scheduleBlink()}}
  function loaded(){if(!visible||(!fine.matches&&!mouseSeen)||reduce.matches||document.hidden||!image.naturalWidth||ready)return;try{canvas.width=W;canvas.height=H;const src=make(W,H);const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(image,0,0,W,H);patches=specs.map(e=>prepare(e,sc));ready=true;loadError=false;figure.classList.add('is-ready');sync()}catch(error){loadError=true;ctx.clearRect(0,0,W,H);sync();console.warn('AXI avatar initialization failed:',error.name)}}
  // Brief, optional greeting nod on the first direct hover; no repeated interruptions.
  let greeted=false;
  figure.addEventListener('pointerenter',e=>{
    if(greeted||!enabled()||e.pointerType==='touch')return;
    greeted=true;
    const rig=figure.querySelector('.axi-avatar-rig');
    if(rig?.animate)rig.animate([{transform:'scale(1)'},{transform:'perspective(900px) rotateX(2.5deg) translateY(3px) scale(1.015)',offset:.42},{transform:'scale(1)'}],{duration:760,easing:'ease-in-out'});
  });
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{threshold:0}).observe(figure);
  window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!mouseSeen){mouseSeen=true;figure.classList.add('has-mouse');sync()}if(!enabled()||e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};retarget()},{capture:true,passive:true});
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget)reset()},{capture:true,passive:true});window.addEventListener('blur',reset);window.addEventListener('resize',retarget,{passive:true});window.addEventListener('scroll',retarget,{capture:true,passive:true});document.addEventListener('visibilitychange',sync);fine.addEventListener?.('change',sync);reduce.addEventListener?.('change',sync);image.addEventListener('load',loaded);image.addEventListener('error',()=>{loadError=true;sync()});if(image.complete){if(image.naturalWidth)loaded();else loadError=true;}if(!ready&&image.decode)image.decode().then(loaded).catch(()=>{if(!ready){loadError=true;sync()}});window.addEventListener('pageshow',()=>{if(!ready)loaded();sync()});sync();
})();
