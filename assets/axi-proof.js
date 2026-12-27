/* Optional verified case-study controls. No synthetic demonstration assets. */
(() => {
  'use strict';
  document.querySelectorAll('[data-axi-comparison]').forEach(box=>{
    const slider=box.querySelector('input[type="range"]');
    const before=box.querySelector('.axi-comparison-before');
    if(!slider||!before)return;
    function update(){const value=Number(slider.value);before.style.setProperty('--reveal',value+'%');slider.setAttribute('aria-valuetext',document.documentElement.lang==='el'?`${value}% πριν`:`${value}% before`)}
    slider.addEventListener('input',update);document.querySelector('#language')?.addEventListener('click',update);update();
  });
  document.querySelectorAll('[data-axi-device-preview]').forEach(stage=>{
    const card=stage.closest('.axi-case'),video=stage.querySelector('[data-axi-preview-video]'),button=stage.querySelector('[data-axi-preview-toggle]');
    if(!card||!video||!button)return;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
    const label=button.querySelector('span');let intent=0,playing=false;
    const update=on=>{
      playing=on;button.setAttribute('aria-pressed',String(on));
      const en=on?'Pause preview':'Play preview',el=on?'Παύση προεπισκόπησης':'Αναπαραγωγή προεπισκόπησης';
      if(label){label.dataset.en=en;label.dataset.el=el;label.textContent=document.documentElement.lang==='el'?el:en}
      button.setAttribute('aria-label',document.documentElement.lang==='el'?el:en);
      stage.classList.toggle('is-playing',on);
    };
    const stop=(reset=true)=>{intent++;video.pause();if(reset)try{video.currentTime=0}catch{}update(false)};
    const start=async(reset=true)=>{
      const token=++intent;video.muted=true;
      if(reset)try{video.currentTime=0}catch{}
      update(true);
      try{await video.play();if(token!==intent&&!playing)video.pause()}catch{if(token===intent)stop(true)}
    };
    button.hidden=false;update(false);
    button.addEventListener('click',e=>{e.stopPropagation();if(playing)stop(false);else start(video.currentTime>=video.duration)});
    video.addEventListener('click',()=>{if(playing)stop(true);else start(true)});
    video.addEventListener('pointerenter',e=>{if(!playing&&e.pointerType==='mouse'&&fine.matches&&!reduce.matches)start(true)});
    card.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')stop(true)});
    video.addEventListener('ended',()=>stop(true));
    video.addEventListener('error',()=>stop(true));
    reduce.addEventListener?.('change',()=>{if(reduce.matches)stop(true)});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
    document.querySelector('#language')?.addEventListener('click',()=>update(playing));
  });
  document.querySelectorAll('[data-axi-demo]').forEach(button=>{
    const dialog=document.getElementById(button.dataset.axiDemo), video=dialog?.querySelector('video');
    if(!dialog||!video||typeof dialog.showModal!=='function')return;
    button.addEventListener('click',()=>dialog.showModal());
    dialog.querySelector('[data-axi-close]')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{video.pause();try{video.currentTime=0}catch{}});
  });
})();
