(()=>{'use strict';const root=document.documentElement;const storage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};let lang=storage.get('axi-lang')==='el'?'el':'en';let theme=storage.get('axi-theme')==='light'?'light':'dark';const $=(s,p=document)=>p.querySelector(s),$$=(s,p=document)=>[...p.querySelectorAll(s)];const localized=(en,el)=>lang==='el'?el:en;function applyLanguage(){root.lang=lang;$$('[data-en][data-el]').forEach(e=>e.textContent=e.dataset[lang]);$$('[data-placeholder-en]').forEach(e=>e.placeholder=e.dataset[lang==='el'?'placeholderEl':'placeholderEn']);const b=$('#language');if(b){b.textContent=lang==='el'?'EN':'EL';b.setAttribute('aria-label',localized('Switch to Greek','Αλλαγή σε αγγλικά'))}const title=$('title');if(title?.dataset[lang])document.title=title.dataset[lang];filter();}function applyTheme(){root.dataset.theme=theme;const b=$('#theme');if(b){b.textContent=theme==='dark'?'☼':'☾';b.setAttribute('aria-pressed',String(theme==='light'))}}$('#language')?.addEventListener('click',()=>{lang=lang==='en'?'el':'en';storage.set('axi-lang',lang);applyLanguage()});$('#theme')?.addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';storage.set('axi-theme',theme);applyTheme()});const menu=$('#menu'),nav=$('#navlinks');menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});$$('#navlinks a').forEach(a=>a.addEventListener('click',()=>{nav?.classList.remove('open');menu?.setAttribute('aria-expanded','false')}));const dialog=$('#palette'),cmdSearch=$('#cmdSearch');let lastFocus;function openPalette(){if(!dialog?.showModal)return;lastFocus=document.activeElement;dialog.showModal();cmdSearch.value='';filterPalette();cmdSearch.focus()}function filterPalette(){const q=(cmdSearch?.value||'').trim().toLowerCase();$$('#palette a').forEach(a=>a.hidden=!(a.textContent+' '+(a.dataset.keywords||'')).toLowerCase().includes(q))}$('#command')?.addEventListener('click',openPalette);$('#closePalette')?.addEventListener('click',()=>dialog.close());dialog?.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog?.addEventListener('close',()=>lastFocus?.focus());cmdSearch?.addEventListener('input',filterPalette);cmdSearch?.addEventListener('keydown',e=>{if(e.key==='Enter'){const a=$$('#palette a').find(a=>!a.hidden);if(a)a.click()}if(e.key==='ArrowDown'){e.preventDefault();$$('#palette a').find(a=>!a.hidden)?.focus()}});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(dialog?.open)dialog.close();else openPalette()}if(e.key==='Escape'&&nav?.classList.contains('open')){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.focus()}});const normalizeSearch=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();let active='all';const projectCards=$$('[data-project]'),search=$('#projectSearch');function filter(){if(!search&&!$('#focusFilter'))return;const q=normalizeSearch(search?.value.trim()||'');let count=0;projectCards.forEach(c=>{const show=(!$('#focusFilter')?.value || (c.dataset.focus||'').includes($('#focusFilter').value))&&(active==='all'||c.dataset.status===active)&&(normalizeSearch(c.textContent+' '+c.dataset.search).includes(q));c.hidden=!show;if(show)count++});const results=$('#resultCount');if(results)results.textContent=`${count} / ${projectCards.length} ${localized('projects','έργα')}`;const empty=$('#empty');if(empty)empty.hidden=count!==0}$$('[data-filter]').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.filter;$$('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));filter()}));search?.addEventListener('input',filter);$('#focusFilter')?.addEventListener('change',filter);$('#clearProjectFilters')?.addEventListener('click',()=>{active='all';if(search)search.value='';const focus=$('#focusFilter');if(focus)focus.value='';$('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.filter==='all')));filter()});let terminalMode='help';function renderTerminal(){const t=$('#terminalOutput');if(!t)return;const messages={help:['$ help','Available: software, hardware, about','Choose a command below.'],software:['$ ls software','NEMESIS / JARVIS / Axis AI Brain','AI Agency / Maintenance Manager'],hardware:['$ ls hardware','Raspberry Pi / ESP32 Pantry Wand','Sensor experiments / Home dashboard concept'],about:['$ whoami','Axilleas — developer & maker','Learning by building real prototypes.']};const greek={help:['$ help','Διαθέσιμες εντολές: software, hardware, about','Επίλεξε εντολή παρακάτω.'],software:messages.software,hardware:messages.hardware,about:['$ whoami','Αχιλλέας — developer & maker','Μαθαίνω δημιουργώντας πραγματικά πρωτότυπα.']};t.replaceChildren(...(lang==='el'?greek:messages)[terminalMode].map((line,i)=>{const p=document.createElement('p');if(i===0){const b=document.createElement('b');b.textContent=line;p.append(b)}else p.textContent=line;return p}));}$$('[data-terminal]').forEach(b=>b.addEventListener('click',()=>{terminalMode=b.dataset.terminal;renderTerminal()}));const bar=$('#progress');let queued=false;function progress(){const h=document.documentElement.scrollHeight-innerHeight;if(bar)bar.style.width=(h>0?Math.max(0,Math.min(100,scrollY/h*100)):0)+'%';queued=false}addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(progress)}},{passive:true});addEventListener('resize',progress);if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});$$('.reveal').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight*.9){el.classList.add('ready');observer.observe(el)}})}applyTheme();applyLanguage();progress();})();

/* Site-wide pointer glow, fixed to the entire browser viewport. */
;(() => {
  'use strict';
  const root = document.documentElement;
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!document.body || document.querySelector('.axi-global-cursor-glow')) return;
  const glow = document.createElement('div');
  glow.className = 'axi-global-cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.prepend(glow);
  root.classList.add('axi-global-glow');
  let frame = 0, x = 0, y = 0, active = false;
  const allowed = () => fine.matches && !reduced.matches && !document.hidden;
  function paint() {
    frame = 0;
    if (!active || !allowed()) return;
    glow.style.setProperty('--axi-glow-x', x + 'px');
    glow.style.setProperty('--axi-glow-y', y + 'px');
    glow.classList.add('is-active');
  }
  function hide() {
    active = false;
    cancelAnimationFrame(frame);
    frame = 0;
    glow.classList.remove('is-active');
  }
  function move(e) {
    if (!allowed() || e.pointerType === 'touch') { hide(); return; }
    x = Math.max(0, Math.min(innerWidth, e.clientX));
    y = Math.max(0, Math.min(innerHeight, e.clientY));
    active = true;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  // Capture events even over navigation, links and other interactive surfaces.
  window.addEventListener('pointermove', move, {capture:true, passive:true});
  window.addEventListener('pointerover', move, {capture:true, passive:true});
  window.addEventListener('pointerout', e => {
    if (!e.relatedTarget && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)) hide();
  }, {capture:true, passive:true});
  window.addEventListener('blur', hide);
  document.addEventListener('visibilitychange', hide);
  fine.addEventListener?.('change', hide);
  reduced.addEventListener?.('change', hide);
  window.addEventListener('pagehide', hide);
})();
