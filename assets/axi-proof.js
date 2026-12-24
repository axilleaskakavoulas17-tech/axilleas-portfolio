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
  document.querySelectorAll('[data-axi-demo]').forEach(button=>{
    const dialog=document.getElementById(button.dataset.axiDemo), video=dialog?.querySelector('video');
    if(!dialog||!video||typeof dialog.showModal!=='function')return;
    button.addEventListener('click',()=>dialog.showModal());
    dialog.querySelector('[data-axi-close]')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{video.pause();try{video.currentTime=0}catch{}});
  });
})();
