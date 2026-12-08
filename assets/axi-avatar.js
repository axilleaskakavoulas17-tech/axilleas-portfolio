(() => {
  'use strict';
  const figure=document.querySelector('#axi-avatar');
  const image=figure?.querySelector('.axi-avatar-image'), canvas=figure?.querySelector('.axi-avatar-texture');
  if(!image||!canvas)return;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const W=720,H=820, fine=matchMedia('(any-hover: hover) and (any-pointer: fine)'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let ready=false,visible=true,frame=0,last=0,timer=0,blinkStart=null,pointer=null,x=0,y=0,tx=0,ty=0,patches=[];
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
  const enabled=()=>ready&&visible&&fine.matches&&!reduce.matches&&!document.hidden;
  const eyes=[
    {cx:307.7,cy:317.7,rx:18.3,ry:18.8,white:[190,178,164],edge:[[265,322,323],[270,317,328],[278,311,332],[288,306,334.5],[300,304,336.2],[310,303.7,336.2],[320,305,334.3],[330,311,332],[338,320,329.5],[343,327,327]]},
    {cx:426,cy:317.4,rx:18.5,ry:18.8,white:[201,190,179],edge:[[388,329,329],[393,321,330],[400,313,332],[409,307,334.4],[418,304.5,336.2],[428,303.7,336.2],[439,305,334.5],[449,310,332.5],[458,317,329.5],[465,323,326],[469,325,325]]}
  ];
  function bounds(p,X){const a=p.edge;if(X<=a[0][0])return a[0].slice(1);for(let i=1;i<a.length;i++){if(X<=a[i][0]){const l=a[i-1],r=a[i],t=(X-l[0])/(r[0]-l[0]);return [l[1]+(r[1]-l[1])*t,l[2]+(r[2]-l[2])*t]}}return a[a.length-1].slice(1)}
  // Bilinear sampling, with reusable output buffers; no allocations during gaze rendering.
  function sample(src,w,h,sx,sy,out,i){sx=clamp(sx,0,w-1);sy=clamp(sy,0,h-1);const ix=Math.floor(sx),iy=Math.floor(sy),jx=Math.min(w-1,ix+1),jy=Math.min(h-1,iy+1),u=sx-ix,v=sy-iy,a=(iy*w+ix)*4,b=(iy*w+jx)*4,c=(jy*w+ix)*4,d=(jy*w+jx)*4;for(let k=0;k<3;k++)out[i+k]=(src[a+k]*(1-u)+src[b+k]*u)*(1-v)+(src[c+k]*(1-u)+src[d+k]*u)*v;out[i+3]=255}
  const T=81,R=20,S=2;
  function prepare(e,sc){
    const p={...e,x:Math.floor(e.cx-53),y:261,w:107,h:100};p.source=sc.getImageData(p.x,p.y,p.w,p.h).data;p.output=ctx.createImageData(p.w,p.h);p.gaze=new Uint8ClampedArray(p.source.length);p.texture=new Uint8ClampedArray(T*T*4);p.temp=new Float32Array(8);
    // Reconstruct the previously occluded top of the iris from its own lower texture.
    // A continuous blend avoids the hard horizontal seam of the previous renderer.
    for(let j=0;j<T;j++)for(let i=0;i<T;i++){
      const a=i/S-R,b=j/S-R,rr=Math.hypot(a/p.rx,b/p.ry),k=Math.min(1,.95/Math.max(rr,.001)),sx=p.cx+a*k,sy=Math.min(p.cy+Math.abs(b)*k,bounds(p,sx)[1]-1.4);
      sample(p.source,p.w,p.h,sx-p.x,sy-p.y,p.temp,0);
      const ox=p.cx+a,oy=p.cy+b,[top,bottom]=bounds(p,ox);
      sample(p.source,p.w,p.h,ox-p.x,oy-p.y,p.temp,4);
      const mix=smooth((oy-top-4)/5)*smooth((bottom-oy-1)/2)*smooth((.98-rr)/.08),q=(j*T+i)*4;
      for(let c=0;c<3;c++)p.texture[q+c]=p.temp[c]*(1-mix)+p.temp[4+c]*mix;p.texture[q+3]=255;
    }
    const left=e.edge[0][0],right=e.edge[e.edge.length-1][0];
    const pixels=[];p.cols=[];
    for(let col=0;col<p.w;col++){
      const X=p.x+col,[top,bottom]=bounds(p,X),side=smooth(Math.min(col,p.w-1-col)/9),t=(X-left)/(right-left),arch=t>0&&t<1?Math.pow(Math.sin(Math.PI*t),.8):0;
      p.cols.push({top:320-17.5*arch,bottom:320+16*arch,arch,side});
      if(X<=left||X>=right)continue;
      const edge=.83+.17*smooth(Math.min(X-left,right-X)/16);
      for(let Y=Math.max(300,Math.ceil(top));Y<=Math.min(337,Math.floor(bottom));Y++){
        const mask=smooth(Math.min(Y-top,bottom-Y)/1.4);if(mask<=0)continue;
        const i=((Y-p.y)*p.w+col)*4,old=Math.hypot((X-p.cx)/p.rx,(Y-p.cy)/p.ry),oldAlpha=smooth((1.18-old)/.17),shade=(.30+.70*smooth((Y-top)/9))*edge*(1-.12*(1-smooth((bottom-Y)/4))),irisShade=.40+.60*smooth((Y-top)/8);
        pixels.push({i,X:X-p.cx,Y:Y-p.cy,mask,oldAlpha,shade,irisShade});
      }
    }
    p.pixels=pixels;return p;
  }
  function gazeOffset(x,y){const response=v=>Math.sign(v)*(1-Math.pow(1-Math.abs(clamp(v,-1,1)),1.28));x=response(x);y=response(y);return {dx:9.5*x*Math.sqrt(1-.20*y*y),dy:7*y*Math.sqrt(1-.20*x*x)}}
  function axis(value,center,size){const origin=clamp(center,1,Math.max(1,size-1)),d=value-origin;return clamp(d/Math.max(1,d<0?origin:size-origin),-1,1)}
  function target(){if(!pointer){tx=ty=0;return}const r=image.getBoundingClientRect(),scale=Math.min(r.width/W,r.height/H),cx=r.left+(r.width-W*scale)/2+367.5*scale,cy=r.top+(r.height-H*scale)/2+318*scale;tx=axis(pointer.x,cx,document.documentElement.clientWidth);ty=axis(pointer.y,cy,document.documentElement.clientHeight)}
  function paint(p,dx,dy){
    const out=p.gaze;out.set(p.source);const strength=smooth(Math.hypot(dx,dy)/2);if(!strength)return;
    for(const z of p.pixels){
      const ix=z.X-dx,iy=z.Y-dy,r=Math.hypot(ix/p.rx,iy/p.ry),a=smooth((1.015-r)/.07),change=Math.max(z.oldAlpha,a)*z.mask*strength;if(!change)continue;
      if(a)sample(p.texture,T,T,(ix+R)*S,(iy+R)*S,p.temp,0);
      const i=z.i;for(let k=0;k<3;k++){const white=p.white[k]*z.shade,iris=a?p.temp[k]*z.irisShade:0,v=white*(1-a)+iris*a;out[i+k]=p.source[i+k]*(1-change)+v*change}
    }
  }
  function draw(blink){
    if(!x&&!y&&!blink){ctx.clearRect(0,0,W,H);return}
    const g=gazeOffset(x,y),dx=g.dx*(1-blink),dy=g.dy*(1-blink);
    for(const p of patches){
      paint(p,dx,dy);const out=p.output.data;
      if(!blink){out.set(p.gaze);ctx.putImageData(p.output,p.x,p.y);continue}
      // Preserve the established curved blink separately from the iris animation.
      out.set(p.gaze);
      for(let col=0;col<p.w;col++){
        const c=p.cols[col];if(c.arch<=.001)continue;
        const top=c.top,bottom=c.bottom,meet=bottom-2.2*c.arch,nt=top+(meet-top)*blink,nb=Math.max(nt+.7,bottom-(bottom-meet)*blink);
        for(let Y=292;Y<350;Y++){
          let sy;if(Y<nt)sy=291+(Y-291)*(top-291)/Math.max(.01,nt-291);else if(Y>nb)sy=bottom+(Y-nb)*(350-bottom)/Math.max(.01,350-nb);else sy=nb-nt<1.6?top+.4:top+(Y-nt)*(bottom-top)/Math.max(.01,nb-nt);
          const i=((Y-p.y)*p.w+col)*4;sample(p.gaze,p.w,p.h,col,sy-p.y,out,i);
        }
      }
      ctx.putImageData(p.output,p.x,p.y);
    }
  }
  function render(now){frame=0;if(!enabled()){last=0;return}const dt=last?Math.min(50,now-last):16.67;last=now;const a=1-Math.exp(-dt/90);x+=(tx-x)*a;y+=(ty-y)*a;const moving=Math.abs(tx-x)+Math.abs(ty-y)>.002;if(!moving){x=tx;y=ty}let b=0;if(blinkStart!==null){const t=now-blinkStart;b=t<95?smooth(t/95):t<120?1:1-smooth((t-120)/145);if(t>=265){blinkStart=null;b=0;scheduleBlink()}}draw(b);if(moving||blinkStart!==null)frame=requestAnimationFrame(render);else last=0}
  function schedule(){if(!frame&&enabled())frame=requestAnimationFrame(render)}
  function scheduleBlink(){if(!enabled()||timer||blinkStart!==null)return;timer=setTimeout(()=>{timer=0;if(!enabled())return;blinkStart=performance.now();schedule()},4200+Math.random()*2700)}
  function reset(){pointer=null;tx=ty=0;schedule()}
  function sync(){figure.classList.toggle('is-visible',visible);figure.classList.toggle('is-paused',!enabled());if(!enabled()){clearTimeout(timer);timer=0;blinkStart=null;cancelAnimationFrame(frame);frame=last=0;pointer=null;x=y=tx=ty=0;ctx.clearRect(0,0,W,H)}else{target();schedule();scheduleBlink()}}
  function loaded(){if(!image.naturalWidth||ready)return;try{canvas.width=W;canvas.height=H;const src=document.createElement('canvas');src.width=W;src.height=H;const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(image,0,0,W,H);patches=eyes.map(e=>prepare(e,sc));ready=true;figure.classList.add('is-ready');sync()}catch{ctx.clearRect(0,0,W,H)}}
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{threshold:0}).observe(figure);
  window.addEventListener('pointermove',e=>{if(!enabled()||e.pointerType==='touch')return;pointer={x:e.clientX,y:e.clientY};target();schedule()},{capture:true,passive:true});
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget)reset()},{capture:true,passive:true});window.addEventListener('blur',reset);window.addEventListener('resize',()=>{target();schedule()},{passive:true});window.addEventListener('scroll',()=>{target();schedule()},{capture:true,passive:true});document.addEventListener('visibilitychange',sync);fine.addEventListener?.('change',sync);reduce.addEventListener?.('change',sync);if(image.complete)loaded();else image.addEventListener('load',loaded,{once:true});sync();
})();
