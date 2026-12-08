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

/* AXI media showcase and restrained scroll/card motion. */
;(() => {
  'use strict';
  const main = document.querySelector('main');
  if (!main) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const base = document.body.dataset.base || './';
  const path = location.pathname;
  const slug = path.match(/\/projects\/([^/]+)\.html$/)?.[1];
  const lang = () => root.lang === 'el' ? 'el' : 'en';
  const L = (en, el) => lang() === 'el' ? el : en;
  function make(tag, cls, en, el) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (en !== undefined) {
      n.textContent = L(en, el || en);
      n.dataset.en = en; n.dataset.el = el || en;
    }
    return n;
  }
  function button(en, el, cls='btn secondary') {
    const b = make('button',cls,en,el); b.type='button'; return b;
  }
  let modal, content, title, renderLanguage=()=>{};
  function ensureModal() {
    if (modal) return modal;
    modal=make('dialog','axi-demo-dialog'); modal.setAttribute('aria-labelledby','axi-demo-title');
    const head=make('div','axi-demo-dialog-head');
    title=make('h2',''); title.id='axi-demo-title';
    const close=button('Close ×','Κλείσιμο ×'); close.addEventListener('click',()=>modal.close());
    head.append(title,close); content=make('div','axi-demo-dialog-body'); modal.append(head,content);
    document.body.append(modal);
    modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
    modal.addEventListener('close',()=>{renderLanguage=()=>{};content.replaceChildren();});
    document.querySelector('#language')?.addEventListener('click',()=>{if(modal.open)renderLanguage();});
    return modal;
  }

  // Remove editorial overlines, while preserving meaningful navigation and hero context.
  main.querySelectorAll('p.eyebrow').forEach(n=>{
    const label=n.textContent.trim();
    if (/^(LAB\s*\/\s*LIBRARY|\d+\s*\/\s*EXPLORE|CONTINUE\s*\/\s*EXPLORE)$/i.test(label)) return;
    if (/^(PROJECT INDEX\s*\/|PROFILE\s*\/|CONTACT\s*\/|EXPLORE\s*\/|LIBRARY\s*\/|HARDWARE\s*\/|TECHNICAL\s*\/|INTERACTIVE MODEL\s*\/|NODE\s*\/|\d+\s*\/|AXI\s*\/\s*(PROFILE|INTERACTIVE EDITION|STUDIO|CAPABILITIES|APPROACH|HARDWARE|CONNECT))/i.test(label)) n.remove();
  });
  // Safety net for older cached project markup.
  if(slug){
    main.querySelectorAll('[data-en="Starter snippet"]').forEach(n=>n.closest('.buildpanel')?.remove());
    main.querySelectorAll('[data-en="Interactive block diagram"]').forEach(n=>n.closest('section')?.remove());
  }

  // Detail-page image showcase: preserve the actual existing project media.
  if(slug){
    const art=main.querySelector('.detailart'),img=art?.querySelector('img');
    if(art&&img){
      const controls=make('div','axi-showcase-controls');
      const view=button('View preview ↗','Προβολή ↗');
      view.addEventListener('click',()=>{
        ensureModal();content.replaceChildren();title.textContent=L('Project preview','Προεπισκόπηση έργου');
        const shell=make('div','axi-showcase-frame');const bar=make('div','axi-demo-browserbar');bar.append(make('span','axi-demo-dots','● ● ●'),make('span','mono',slug.replace(/-/g,' ')));
        const stage=make('div','axi-showcase-stage');const preview=make('img','');preview.src=img.currentSrc||img.src;preview.alt=img.alt;stage.append(preview);shell.append(bar,stage);
        const tools=make('div','axi-demo-controls');let zoom=1;
        const plus=button('Zoom +','Μεγέθυνση +'),minus=button('Zoom −','Σμίκρυνση −'),reset=button('Reset','Επαναφορά');
        function draw(){preview.style.width=(zoom*100)+'%';preview.style.maxWidth='none';plus.disabled=zoom>=2;minus.disabled=zoom<=1;}
        plus.addEventListener('click',()=>{zoom=Math.min(2,zoom+.25);draw();});minus.addEventListener('click',()=>{zoom=Math.max(1,zoom-.25);draw();});reset.addEventListener('click',()=>{zoom=1;draw();});
        tools.append(minus,reset,plus);content.append(shell,tools);renderLanguage=()=>{title.textContent=L('Project preview','Προεπισκόπηση έργου');};draw();modal.showModal();
      });controls.append(view);
      art.append(controls);
    }
  }
  // One-time cinematic reveals, without hiding content if JS fails.
  if('IntersectionObserver' in window&&!reduce.matches){
    const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){obs.unobserve(e.target);e.target.classList.add('axi-cinematic-in');}}),{threshold:.12});
    main.querySelectorAll('.sectionhead,.detailart,.buildpanel,.clean-card').forEach(n=>{
      if(n.getBoundingClientRect().top>innerHeight*.9)obs.observe(n);
    });
  }
  // Restrained 3D depth on project cards only; no magnetic buttons.
  const cards=main.querySelectorAll('a.project[data-project],a.explorer-entry');
  cards.forEach(card=>{
    let frame=0,rx=0,ry=0;
    function reset(){cancelAnimationFrame(frame);frame=0;card.classList.remove('axi-card-depth');card.style.removeProperty('--axi-rx');card.style.removeProperty('--axi-ry');}
    card.addEventListener('pointermove',e=>{
      if(!fine.matches||reduce.matches||e.pointerType==='touch')return;
      const r=card.getBoundingClientRect();if(!r.width||!r.height)return;
      rx=((e.clientY-r.top)/r.height-.5)*-5;ry=((e.clientX-r.left)/r.width-.5)*5;
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;card.style.setProperty('--axi-rx',rx.toFixed(2)+'deg');card.style.setProperty('--axi-ry',ry.toFixed(2)+'deg');card.classList.add('axi-card-depth');});
    },{passive:true});card.addEventListener('pointerleave',reset);card.addEventListener('blur',reset);window.addEventListener('blur',reset);
    reduce.addEventListener?.('change',reset);fine.addEventListener?.('change',reset);
  });
})();
