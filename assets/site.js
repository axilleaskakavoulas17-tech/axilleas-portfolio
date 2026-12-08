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

/* AXI browser playground, media showcase and restrained scroll/card motion. */
;(() => {
  'use strict';
  const main = document.querySelector('main');
  if (!main || document.querySelector('[data-axi-playground]')) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const base = document.body.dataset.base || './';
  const path = location.pathname;
  const slug = path.match(/\/projects\/([^/]+)\.html$/)?.[1];
  const home = !slug && !!main.querySelector('.axi-home-cinema');
  const software = /\/software\.html$/.test(path);
  const hardware = /\/hardware\.html$/.test(path);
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
  const specs = {
    workflow: { name:['Workflow manager','Διαχείριση εργασιών'], desc:['Add tasks, change their status and filter the queue.','Πρόσθεσε εργασίες, άλλαξε την κατάστασή τους και φίλτραρε τη λίστα.'], icon:'▤', group:'software'},
    responsive: {name:['Responsive web studio','Responsive web studio'],desc:['Switch viewport size and theme in a working layout.','Άλλαξε μέγεθος οθόνης και θέμα σε μια λειτουργική σελίδα.'],icon:'▣',group:'software'},
    gpio: {name:['GPIO simulator','Προσομοιωτής GPIO'],desc:['Switch a virtual LED and adjust its PWM brightness.','Ενεργοποίησε ένα εικονικό LED και ρύθμισε τη φωτεινότητα PWM.'],icon:'⌘',group:'hardware'},
    sensor: {name:['Sensor simulator','Προσομοιωτής αισθητήρα'],desc:['Change simulated temperature and plot a reading history.','Άλλαξε την εικονική θερμοκρασία και δες το ιστορικό μετρήσεων.'],icon:'⌁',group:'hardware'}
  };
  let modal, content, title, activeDemo, renderLanguage=()=>{};
  function ensureModal() {
    if (modal) return modal;
    modal=make('dialog','axi-demo-dialog'); modal.setAttribute('aria-labelledby','axi-demo-title');
    const head=make('div','axi-demo-dialog-head');
    title=make('h2',''); title.id='axi-demo-title';
    const close=button('Close ×','Κλείσιμο ×'); close.addEventListener('click',()=>modal.close());
    head.append(title,close); content=make('div','axi-demo-dialog-body'); modal.append(head,content);
    document.body.append(modal);
    modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
    modal.addEventListener('close',()=>{activeDemo=null;renderLanguage=()=>{};content.replaceChildren();});
    document.querySelector('#language')?.addEventListener('click',()=>{if(modal.open)renderLanguage();});
    return modal;
  }
  function field(type, label, gr) {
    const wrap=make('label','axi-demo-field'); wrap.append(make('span','',label,gr));
    const input=make('input','');input.type=type;wrap.append(input);return [wrap,input];
  }
  function panel(en,el) {
    const p=make('div','axi-demo-panel');
    p.append(make('p','axi-demo-instruction',en,el));content.append(p);return p;
  }
  function showWorkflow() {
    const p=panel('Manage a sample task queue. Changes stay in this session.','Διαχειρίσου μια δοκιμαστική λίστα εργασιών. Οι αλλαγές μένουν σε αυτή τη συνεδρία.');
    const tasks=[{name:['Check incoming request','Έλεγχος νέου αιτήματος'],done:false},{name:['Prepare work order','Προετοιμασία εντολής εργασίας'],done:false},{name:['Archive completed record','Αρχειοθέτηση καταχώρισης'],done:true}];
    const form=make('form','axi-demo-inline');
    const input=make('input','');input.required=true;input.maxLength=80;input.setAttribute('aria-label','New task / Νέα εργασία');
    const add=button('Add task','Προσθήκη','btn primary');add.type='submit';form.append(input,add);
    const filters=make('div','axi-demo-controls'), list=make('div','axi-demo-list'), stats=make('p','mono'); stats.setAttribute('aria-live','polite');
    let filter='all';
    const keys=[['all','All','Όλα'],['open','Open','Εκκρεμή'],['done','Done','Ολοκληρωμένα']];
    for (const [k,en,el] of keys) {const b=button(en,el);b.dataset.filterDemo=k;b.addEventListener('click',()=>{filter=k;draw();});filters.append(b);}
    function draw() {
      input.placeholder=L('New task…','Νέα εργασία…');
      filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filterDemo===filter)));
      list.replaceChildren();
      tasks.forEach((task,i)=>{
        if(filter==='open'&&task.done||filter==='done'&&!task.done)return;
        const row=make('div','axi-demo-task');const check=make('input','');check.type='checkbox';check.checked=task.done;
        const label=make('label','');label.append(check,make('span','',typeof task.name==='string'?task.name:L(...task.name)));
        check.addEventListener('change',()=>{task.done=check.checked;draw();});
        const del=button('Remove','Αφαίρεση');del.addEventListener('click',()=>{tasks.splice(i,1);draw();});
        row.append(label,del);list.append(row);
      });
      if(!list.children.length)list.append(make('p','muted','No matching tasks.','Δεν υπάρχουν αντίστοιχες εργασίες.'));
      stats.textContent=tasks.filter(t=>t.done).length+' / '+tasks.length+' '+L('completed','ολοκληρωμένες');
    }
    form.addEventListener('submit',e=>{e.preventDefault();const name=input.value.trim();if(!name)return;tasks.push({name,done:false});input.value='';filter='all';draw();input.focus();});
    p.append(form,filters,stats,list);renderLanguage=draw;draw();
  }
  function showResponsive() {
    const p=panel('Try the same responsive page at three sizes.','Δοκίμασε την ίδια responsive σελίδα σε τρία μεγέθη.');
    const controls=make('div','axi-demo-controls'),viewport=make('div','axi-demo-viewport'),frame=make('div','axi-demo-device'),screen=make('div','axi-demo-screen');
    const bar=make('div','axi-demo-browserbar');bar.append(make('span','axi-demo-dots','● ● ●'),make('span','mono','studio.local'));
    const layout=make('div','axi-demo-mini-page');layout.append(make('div','axi-demo-mini-nav','STUDIO /'),make('h3','','Build something useful.','Δημιούργησε κάτι χρήσιμο.'),make('p','','A small layout that adapts to your screen.','Μια σελίδα που προσαρμόζεται στην οθόνη σου.'));
    const grid=make('div','axi-demo-mini-grid');['01','02','03'].forEach(n=>grid.append(make('div','',n)));layout.append(grid);screen.append(bar,layout);frame.append(screen);viewport.append(frame);
    let mode='desktop', dark=true;
    const sizes=[['desktop','Desktop','Υπολογιστής'],['tablet','Tablet','Tablet'],['phone','Phone','Κινητό']];
    for(const [k,en,el] of sizes){const b=button(en,el);b.dataset.device=k;b.addEventListener('click',()=>{mode=k;draw();});controls.append(b);}
    const toggle=button('Switch theme','Αλλαγή θέματος');toggle.addEventListener('click',()=>{dark=!dark;draw();});controls.append(toggle);
    function draw(){frame.dataset.device=mode;screen.dataset.demoTheme=dark?'dark':'light';controls.querySelectorAll('[data-device]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===mode)));toggle.setAttribute('aria-pressed',String(!dark));}
    p.append(controls,viewport);renderLanguage=draw;draw();
  }
  function showGPIO() {
    const p=panel('Control a virtual GPIO output; the LED responds to the PWM value.','Έλεγξε μια εικονική έξοδο GPIO· το LED αντιδρά στην τιμή PWM.');
    const circuit=make('div','axi-demo-circuit');const chip=make('div','axi-demo-chip','GPIO 18');const wire=make('div','axi-demo-wire');const led=make('div','axi-demo-led');led.setAttribute('aria-hidden','true');circuit.append(chip,wire,led);
    const controls=make('div','axi-demo-controls'),toggle=button('Turn on','Ενεργοποίηση','btn primary'),[wrap,range]=field('range','PWM brightness','Φωτεινότητα PWM');
    range.min='0';range.max='100';range.value='65';const stat=make('p','mono');stat.setAttribute('aria-live','polite');let on=false;
    function draw(){const v=on?Number(range.value):0;led.style.setProperty('--axi-led',String(v/100));circuit.classList.toggle('is-powered',v>0);toggle.textContent=on?L('Turn off','Απενεργοποίηση'):L('Turn on','Ενεργοποίηση');toggle.dataset.en=on?'Turn off':'Turn on';toggle.dataset.el=on?'Απενεργοποίηση':'Ενεργοποίηση';toggle.setAttribute('aria-pressed',String(on));stat.textContent='GPIO 18 · '+(on?'HIGH':'LOW')+' · PWM '+v+'%';}
    toggle.addEventListener('click',()=>{on=!on;draw();});range.addEventListener('input',draw);controls.append(toggle,wrap);p.append(circuit,controls,stat);renderLanguage=draw;draw();
  }
  function showSensor() {
    const p=panel('Set a simulated temperature and capture samples.','Ρύθμισε μια εικονική θερμοκρασία και κατέγραψε μετρήσεις.');
    const [wrap,range]=field('range','Temperature','Θερμοκρασία');range.min='0';range.max='50';range.step='1';range.value='23';
    const current=make('output','axi-demo-reading'), graph=make('div','axi-demo-chart'), status=make('p','mono');graph.setAttribute('role','img');graph.setAttribute('aria-label','Simulated temperature readings / Εικονικές μετρήσεις θερμοκρασίας');
    const capture=button('Capture reading','Καταγραφή','btn primary'),clear=button('Clear','Καθαρισμός');const controls=make('div','axi-demo-controls');controls.append(capture,clear);
    let values=[20,22,21,24,23];
    function draw(){current.textContent=range.value+' °C';graph.replaceChildren();values.forEach(v=>{const cell=make('div','axi-demo-chart-cell');const b=make('div','axi-demo-chart-bar');b.style.height=(v/50*100)+'%';b.title=v+' °C';cell.append(make('span','',v+'°'),b);graph.append(cell);});status.textContent=L('Samples: ','Μετρήσεις: ')+values.length;graph.setAttribute('aria-label',L('Temperature samples: ','Μετρήσεις θερμοκρασίας: ')+values.join(', ')+' °C');}
    range.addEventListener('input',draw);capture.addEventListener('click',()=>{values.push(Number(range.value));values=values.slice(-12);draw();});clear.addEventListener('click',()=>{values=[];draw();});p.append(current,wrap,graph,controls,status);renderLanguage=draw;draw();
  }
  function openDemo(key) {
    if(!specs[key])return;
    ensureModal();activeDemo=key;content.replaceChildren();title.textContent=L(...specs[key].name);
    ({workflow:showWorkflow,responsive:showResponsive,gpio:showGPIO,sensor:showSensor})[key]();
    const update=renderLanguage;renderLanguage=()=>{title.textContent=L(...specs[key].name);update();};
    if(!modal.open)modal.showModal();
  }
  function addPlayground(keys) {
    const section=make('section','section axi-playground');section.dataset.axiPlayground='';section.id='live-demos';
    const head=make('div','sectionhead');const label=make('div','');label.append(make('p','eyebrow','AXI / PLAYGROUND'),make('h2','','Live demos.','Live demos.'));
    head.append(label,make('p','','Interactive browser experiments. Pick one and try it.','Διαδραστικά πειράματα στον browser. Διάλεξε ένα και δοκίμασέ το.'));section.append(head);
    const grid=make('div','axi-demo-grid');
    keys.forEach(key=>{const spec=specs[key],card=make('article','axi-demo-card');const icon=make('div','axi-demo-icon',spec.icon);icon.setAttribute('aria-hidden','true');const b=button('Try demo ↗','Δοκίμασέ το ↗','btn secondary');b.addEventListener('click',()=>openDemo(key));card.append(icon,make('h3','',...spec.name),make('p','',...spec.desc),b);grid.append(card);});section.append(grid);
    const anchor=home?main.querySelector('.section'):main.querySelector('.projectarea');
    if(anchor)anchor.after(section);else(main.querySelector('.wrap')||main).append(section);
    if(home){const wrap=section.parentElement;if(!wrap.classList.contains('wrap')){const inner=make('div','wrap');while(section.firstChild)inner.append(section.firstChild);section.append(inner);}}
  }
  if(home||software||hardware)addPlayground(software?['workflow','responsive']:hardware?['gpio','sensor']:Object.keys(specs));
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
      const key=slug==='maintenance-manager'||slug==='file-organizer'?'workflow':slug==='portfolio'||slug==='ai-agency'?'responsive':slug==='sensor-lab'||slug==='home-dashboard'?'sensor':/^(raspberry-pi|esp32-desk-display|pantry-wand)$/.test(slug)?'gpio':null;
      if(key){const tryButton=button('Try a related demo ↗','Σχετικό demo ↗','btn primary');tryButton.addEventListener('click',()=>openDemo(key));controls.append(tryButton);}art.append(controls);
    }
  }
  // One-time cinematic reveals, without hiding content if JS fails.
  if('IntersectionObserver' in window&&!reduce.matches){
    const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){obs.unobserve(e.target);e.target.classList.add('axi-cinematic-in');}}),{threshold:.12});
    main.querySelectorAll('.sectionhead,.detailart,.axi-demo-card,.buildpanel,.clean-card').forEach(n=>{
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
