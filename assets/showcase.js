/* AXI · public portfolio interactions. Nothing here opens a connection to a project. */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const all = (s, root=document) => [...root.querySelectorAll(s)];
  const view = document.body.dataset.studioView;
  const projects = window.AXI_PROJECTS || [];
  const slug = location.pathname.split('/').pop().replace(/\.html$/,'');
  const label = (en,el) => document.documentElement.lang === 'el' ? el : en;
  function make(tag, cls, copy) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (Array.isArray(copy)) {
      [n.dataset.en,n.dataset.el] = copy;
      n.textContent = label(...copy);
    } else if (copy) n.textContent = copy;
    return n;
  }
  function button(cls, copy, click) {
    const b = make('button',cls);
    b.type = 'button';
    if (copy) b.append(make('span',null,copy));
    b.addEventListener('click',click);
    return b;
  }
  function link(href, cls, copy) {
    const a=make('a',cls);
    a.href=href;
    a.append(make('span',null,copy));
    return a;
  }
  const listen = fn => { $('#language')?.addEventListener('click',fn); fn(); };
  const timecode = t => String(Math.floor(t/60)).padStart(2,'0') + ':' + String(t%60).padStart(2,'0');
  const fold = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ς/g,'σ');

  function search() {
    const launch=$('#command'), box=$('#palette'), field=$('#cmdSearch'), close=$('#closePalette');
    if (!launch || !box || !field || !close || !box.showModal) return;
    const items = all('.dialoglinks a',box);
    const list = $('.dialoglinks',box);
    if (!list || !items.length) return;
    const hint=make('div','jump-help');
    const count=make('output');
    const blank=make('p','jump-empty',['No results. Try a project or a tool.','Κανένα αποτέλεσμα. Δοκίμασε έργο ή εργαλείο.']);
    hint.append(make('span',null,['↑ ↓  Select     Enter  Open     Esc  Close','↑ ↓  Επιλογή     Enter  Άνοιγμα     Esc  Κλείσιμο']),count);
    box.append(blank,hint);
    field.type='search';
    field.autocomplete='off';
    field.setAttribute('aria-controls','jump-links');
    list.id='jump-links';
    const keywords=new Map();
    for (const a of items) {
      const match = a.getAttribute('href').match(/projects\/([\w-]+)\.html$/);
      const project=projects.find(p=>p.slug===match?.[1]);
      keywords.set(a,fold([a.textContent,a.dataset.keywords,project?.category,project?.focus,project?.tags?.join(' ')].join(' ')));
      const prefix=project?.category==='hardware'?'HW':project?'SW':'/';
      a.prepend(make('small',null,prefix));
      a.append(make('i',null,'↗'));
    }
    function filter() {
      const parts=fold(field.value.trim()).split(/\s+/);
      for (const a of items) a.hidden=!parts.every(q=>keywords.get(a).includes(q));
      const shown=items.filter(a=>!a.hidden);
      blank.hidden=shown.length>0;
      count.textContent=shown.length+' / '+items.length;
      list.scrollTop=0;
    }
    function open() {
      if ($('dialog[open]')) return;
      if ($('#navlinks.open')) $('#menu')?.click();
      field.value='';
      filter();
      box.showModal();
      field.focus();
    }
    launch.replaceChildren(make('span','glass-icon'),make('kbd',null,'Ctrl K'));
    launch.dataset.ready='true';
    launch.setAttribute('aria-haspopup','dialog');
    launch.setAttribute('aria-keyshortcuts','Control+k Meta+k');
    listen(()=>{
      launch.title=label('Search AXI','Αναζήτηση στο AXI');
      launch.setAttribute('aria-label',launch.title);
      field.setAttribute('aria-label',launch.title);
      close.setAttribute('aria-label',label('Close search','Κλείσιμο αναζήτησης'));
    });
    launch.addEventListener('click',open);
    field.addEventListener('input',filter);
    close.addEventListener('click',()=>box.close());
    box.addEventListener('click',e=>{
      if (e.target.closest('a')) box.close();
      else if (e.target===box) {
        const r=box.getBoundingClientRect();
        if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) box.close();
      }
    });
    document.addEventListener('keydown',e=>{
      if ((e.ctrlKey||e.metaKey) && !e.altKey && e.key.toLowerCase()==='k' && !document.fullscreenElement) {
        if (!$('dialog[open]')) { e.preventDefault(); open(); }
      }
    });
    box.addEventListener('keydown',e=>{
      const choices=items.filter(a=>!a.hidden);
      if (!choices.length || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key==='Enter' && e.target===field) {
        e.preventDefault();
        choices[0].click();
      }
      if (!['ArrowDown','ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const direction=e.key==='ArrowDown'?1:-1;
      const stops=[field,...choices];
      stops[(Math.max(0,stops.indexOf(e.target))+direction+stops.length)%stops.length].focus();
    });
  }

  const chapters=[
    [0,'Home','Αρχική'],[4,'NEMESIS','NEMESIS'],[9,'Maintenance Manager','Maintenance Manager'],
    [14,'Raspberry Pi','Raspberry Pi'],[19,'Search','Αναζήτηση'],[23,'Projects','Έργα'],[27,'Guides','Οδηγοί']
  ];
  function reel() {
    const trigger=$('.reel-link');
    if (trigger && typeof HTMLDialogElement!=='undefined') {
      trigger.addEventListener('click',e=>{
        if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button!==0) return;
        e.preventDefault();
        const dialog=make('dialog','reel-dialog');
        const bar=make('div','reel-bar');
        const title=make('strong',null,['AXI / Portfolio tour','AXI / Περιήγηση']);
        title.id='reel-title';
        dialog.setAttribute('aria-labelledby',title.id);
        const close=button('reel-close',['Close ×','Κλείσιμο ×'],()=>dialog.close());
        bar.append(title,close);
        const video=make('video');
        video.poster='/assets/axi-reel.webp';
        video.src='/assets/axi-reel.mp4';
        video.playsInline=true;
        video.controls=true;
        video.muted=true;
        dialog.append(bar,video,link('/gallery.html#recording','reel-more',['Tour chapters ↗','Κεφάλαια περιήγησης ↗']));
        document.body.append(dialog);
        dialog.addEventListener('close',()=>{video.pause();dialog.remove();trigger.focus({preventScroll:true});},{once:true});
        dialog.addEventListener('click',ev=>{if(ev.target===dialog)dialog.close();});
        dialog.showModal();
        video.play().catch(()=>{ /* Native play remains available. */ });
      });
    }
    const video=$('.axi-new-tour video');
    if (!video) return;
    const controls=make('div','reel-chapters');
    const player=make('div','reel-player');
    video.before(player);
    player.append(video,controls);
    // Some hosts return the whole MP4 without byte ranges. Make the short
    // silent reel seekable on demand, even on the first chapter selection.
    const source=video.src;
    let localURL, loading, target=null;
    video.muted=true;
    function playChapter() {
      if (target===null) return;
      if (video.readyState>=1) {
        video.currentTime=target;
        target=null;
      }
      video.play().catch(()=>{ /* Native controls remain available. */ });
    }
    video.addEventListener('loadedmetadata',()=>{
      if (!loading && target!==null) playChapter();
    });
    function jump(t) {
      target=t;
      if (loading) return;
      const ranges=video.seekable;
      if (localURL || t===0 || (ranges.length && ranges.start(0)<=t && ranges.end(0)>=t)) {
        playChapter();
        return;
      }
      controls.setAttribute('aria-busy','true');
      loading=fetch(source,{mode:'same-origin'}).then(response=>{
        if (!response.ok) throw new Error('Tour unavailable');
        return response.blob();
      }).then(blob=>{
        localURL=URL.createObjectURL(blob);
        video.src=localURL;
      }).catch(()=>{ /* Fall back to the original video URL. */ }).finally(()=>{
        loading=null;
        controls.removeAttribute('aria-busy');
        playChapter();
      });
    }
    window.addEventListener('pagehide',e=>{
      if (!e.persisted && localURL) URL.revokeObjectURL(localURL);
    });
    chapters.forEach(([t,en,el])=>{
      const b=button('reel-chapter',[en,el],()=>jump(t));
      b.prepend(make('small',null,timecode(t)));
      controls.append(b);
    });
    function sync() {
      chapters.forEach(([t],i)=>{
        const active=video.currentTime>=t && (!chapters[i+1] || video.currentTime<chapters[i+1][0]);
        const b=controls.children[i];
        if (active) b.setAttribute('aria-current','time');
        else b.removeAttribute('aria-current');
      });
    }
    video.addEventListener('timeupdate',sync);
    sync();
  }

  const studies=[
    {
      slug:'nemesis', title:'NEMESIS', code:'01',
      lead:['Which model should answer?','Ποιο μοντέλο θα απαντήσει;'],
      note:['Pick a prompt to trace the local model selection. This demo runs without an AI service.',
            'Διάλεξε ερώτηση και δες πώς επιλέγεται τοπικό μοντέλο. Η επίδειξη λειτουργεί χωρίς σύνδεση με AI.'],
      options:[['Chat','Συζήτηση'],['Code','Κώδικας'],['Analysis','Ανάλυση']],
      prompts:[['Hello!','Γεια σου!'],['Write a Python function.','Γράψε μια συνάρτηση Python.'],['Analyze this problem in depth.','Κάνε βαθιά ανάλυση του προβλήματος.']],
      outputs:['Qwen3 · 1.7B','Qwen2.5 Coder · 3B','Qwen3.5 · 9B'],
      result:['Selected model','Επιλεγμένο μοντέλο']
    },
    {
      slug:'maintenance-manager',title:'Maintenance Manager',code:'02',
      lead:['From email to work order','Από το email στην εντολή εργασίας'],
      note:['Choose a fictional request. See how its location, issue and reference become a row for review.',
            'Διάλεξε υποθετικό αίτημα και δες πώς οργανώνονται ο χώρος, το πρόβλημα και ο κωδικός για έλεγχο.'],
      options:[['Lights','Φωτισμός'],['Cooling','Ψύξη'],['Plumbing','Ύδρευση']],
      requests:[['Studio 4','Αίθουσα 4','Flickering light','Το φως τρεμοπαίζει','041'],
        ['Office 8','Γραφείο 8','No cooling','Το A/C δεν ψύχει','052'],
        ['Kitchen','Κουζίνα','Leaking tap','Η βρύση στάζει','063']],
      result:['Review row','Εγγραφή για έλεγχο']
    },
    {
      slug:'pi-server',title:'Raspberry Pi Server',code:'03',
      lead:['Follow a file through the network','Η διαδρομή ενός αρχείου'],
      note:['Choose a step in this local backup simulation. All devices and files shown here are examples.',
            'Διάλεξε στάδιο στην προσομοίωση τοπικής αποθήκευσης. Οι συσκευές και τα αρχεία είναι ενδεικτικά.'],
      options:[['Select file','Αρχείο'],['Transfer','Μεταφορά'],['Back up','Αντίγραφο']],
      prompts:[['Laptop · report.pdf','Laptop · αναφορά.pdf'],['Local network · Raspberry Pi','Τοπικό δίκτυο · Raspberry Pi'],['Raspberry Pi · USB','Raspberry Pi · USB']],
      outputs:[['Ready to send','Έτοιμο για αποστολή'],['Saved on the server','Αποθήκευση στον server'],['Backup complete','Το αντίγραφο είναι έτοιμο']],
      result:['File status','Κατάσταση αρχείου']
    }
  ];
  const svgNS='http://www.w3.org/2000/svg';
  function svg(tag,attrs) {
    const node=document.createElementNS(svgNS,tag);
    for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
    return node;
  }
  function diagram(study,step) {
    const picture=svg('svg',{viewBox:'0 0 540 164','aria-hidden':'true','class':'work-visual',fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round'});
    const line=(d,cls='')=>picture.append(svg('path',{d,'class':cls}));
    const circle=(cx,cy,r,cls='')=>picture.append(svg('circle',{cx,cy,r,'class':cls}));
    const rect=(x,y,width,height,rx,cls='')=>picture.append(svg('rect',{x,y,width,height,rx,'class':cls}));
    if (study.slug==='nemesis') {
      for (const r of [42,56,70])circle(270,82,r,'halo');
      for (let x=0;x<2;x++) for(let i=0;i<34;i++) {
        const h=2+Math.pow(Math.sin(i*.27+step*2.7),2)*(.3+(i%7)*.12)*(22+i*.68);
        const dx=270+(x?1:-1)*(258-i*5.45);
        const wave=svg('path',{d:'M'+dx+' '+(82-h)+'v'+2*h,opacity:.35+i/54,'stroke-width':2.8,'class':'wave-bar'});
        wave.style.setProperty('--beat',-(i%10)*.09+'s');
        picture.append(wave);
      }
      circle(270,82,32,'solid');
      const path=['M255 73h30v17h-13l-9 7v-7h-8zM263 81h1m6 0h1m6 0h1',
                  'M261 73l-9 9 9 9m18-18 9 9-9 9m-6-21-6 24',
                  'M254 94h32m-28-6v-8m8 8V70m8 18V77m8 11V66'][step];
      line(path,'ink');
    } else {
      const ticket=study.slug==='maintenance-manager';
      const active=ticket?2:step;
      const glyphs=ticket ? [
        'M-25 -17h50v34h-50zM-25 -17 0 3l25-20M-25 17l17-19m33 19L8-2',
        'M-18 -26h24l12 12v40h-36zM6-26v12h12M-9-4H8M-9 5H8M-9 14H3',
        'M-24-20h48v40h-48zM-24-8h48m-48 14h48M-8-8v28M2 5l5 5 10-13'
      ]:[
        'M-23-20h46v31h-46zM-31 16h62l-4 5h-54zM-6-12h8l5 5V3H-6z',
        'M-26-19h52v38h-52zM-17-10H1V8h-18zM9-12h17v9H9zM9 3h17v9H9zM-14-19v-5m6 5v-5m6 5v-5m6 5v-5',
        'M-17-25h34l6 27v18h-46V2zM-23 2h46M-15 11h2m5 0h2m12 0h9'
      ];
      for (let i=0;i<3;i++) {
        const x=78+i*192;
        if(i>0) line('M'+(x-144)+' 82h96m-7-6 7 6-7 6',i<=active?'trace':'dim');
        circle(x,82,48,i===active?'halo':'dim');
        circle(x,82,39,i===active?'solid':'disk');
        picture.append(svg('path',{d:glyphs[i],transform:'translate('+x+' 82)','class':i===active?'ink':i<active?'':'dim'}));
        if(ticket) {
          const caption=svg('text',{x,y:153,'text-anchor':'middle',stroke:'none',fill:'currentColor','font-size':14,'letter-spacing':2});
          caption.textContent=['EMAIL','DATA','EXCEL'][i];
          picture.append(caption);
        }
      }
    }
    return picture;
  }

  function demo(study) {
    const box=make('div','work-console');
    const top=make('div','work-top');
    top.append(make('span',null,study.title),make('small',null,['Interactive demo','Διαδραστικό demo']));
    const screen=make('div','work-screen');
    const actions=make('div','work-controls');
    const visual=make('div','work-plot');
    const readout=make('div','work-readout');
    readout.setAttribute('aria-live','polite');
    readout.setAttribute('aria-atomic','true');
    const input=make('div','work-source');
    const result=make('div','work-result');
    const key=make('small',null,study.result);
    readout.append(input,key,result);
    let selection=0;
    let freeText;
    function show(i) {
      selection=i;
      if(freeText) freeText.value='';
      [...actions.children].forEach((choice,n)=>choice.setAttribute('aria-pressed',String(n===i)));
      visual.replaceChildren(diagram(study,i));
      if (study.requests) {
        const [room,roomEl,issue,issueEl,id]=study.requests[i];
        input.replaceChildren(make('span',null,[room+' · '+issue,roomEl+' · '+issueEl]));
        result.replaceChildren(make('b',null,'#'+id),make('span',null,[room,roomEl]),make('span',null,study.options[i]));
      } else {
        input.replaceChildren(make('span',null,study.prompts[i]));
        result.replaceChildren(make('span',null,study.outputs[i]));
      }
    }
    study.options.forEach((name,i)=>actions.append(button('work-choice',name,()=>show(i))));
    show(0);
    screen.append(visual,readout);
    box.append(top,screen,actions);
    if(view==='project' && study.slug==='nemesis') {
      // Small, illustrative classifier. No model invocation, storage or microphone.
      const field=make('label','work-local');
      field.append(make('span',null,['Try a phrase to see the suggested model','Γράψε μια φράση για να δεις ποιο μοντέλο προτείνεται']));
      freeText=make('input');
      freeText.type='text';
      freeText.maxLength=160;
      freeText.autocomplete='off';
      freeText.spellcheck=false;
      freeText.dataset.placeholderEn='Example: Write Python code';
      freeText.dataset.placeholderEl='Π.χ. Γράψε κώδικα Python';
      freeText.placeholder=label(freeText.dataset.placeholderEn,freeText.dataset.placeholderEl);
      field.append(freeText,make('small',null,['Keyword demo only. No message is sent.','Παράδειγμα με λέξεις-κλειδιά. Δεν γίνεται αποστολή.']));
      box.append(field);
      freeText.addEventListener('input',()=>{
        const value=freeText.value.trim();
        if (!value) {
          const raw=freeText.value;
          show(selection);
          freeText.value=raw;
          return;
        }
        const query=fold(value).replace(/[.!?;]+$/,'');
        const code=/(?:^|[^a-z])(?:python|code|sql|css|html|javascript|debug|java)(?:$|[^a-z])|κωδικ|προγραμματισ/.test(query);
        const analysis=/in[- ]depth|deep analysis|σε βαθοσ|βαθια αναλυση|αναλυτικη αναλυση/.test(query);
        const short=/^(hi|hello|hey|thanks|γεια|γεια σου|ευχαριστω|καλημερα)$/.test(query);
        const route=code?1:analysis?2:0;
        for (const choice of actions.children) choice.setAttribute('aria-pressed','false');
        visual.replaceChildren(diagram(study,route));
        input.replaceChildren(make('span',null,['Your phrase','Η φράση σου']));
        result.textContent=route===0 && !short?'Qwen3 · 4B':study.outputs[route];
      });
    }
    if(view==='project' && study.requests) {
      const row=make('div','work-local');
      row.append(button('work-save',['Download sample row · CSV ↓','Λήψη δοκιμαστικής εγγραφής · CSV ↓'],()=>{
        // Export only the fixed fictional record, with a BOM for desktop Excel.
        const [room,roomEl,issue,issueEl,id]=study.requests[selection];
        const fields=[['ID',label('Room','Χώρος'),label('Issue','Πρόβλημα'),label('Category','Κατηγορία')],
          ['DEMO-'+id,label(room,roomEl),label(issue,issueEl),label(...study.options[selection])]];
        const csv=fields.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
        const file=new Blob(['\uFEFF',csv,'\r\n'],{type:'text/csv;charset=utf-8'});
        const a=make('a');
        a.href=URL.createObjectURL(file);
        a.download='AXI-DEMO-'+id+'.csv';
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      }));
      box.append(row);
    }
    return box;
  }
  function exhibits() {
    const home=$('.axi-featured .wrap'), hero=$('.detailhero');
    const featured=home && $('.grid',home);
    const selections=featured ? studies.filter(s=>$('.project[href$="/'+s.slug+'.html"]',featured)) :
      studies.filter(s=>hero && s.slug===slug);
    if (!selections.length) return;
    const stage=make('div','work-stage');
    const info=make('div','work-copy');
    const area=make('div','work-stage-main');
    const select=make('div','work-select');
    function mount(study) {
      const intro=make('div','work-intro');
      intro.append(make('small',null,'AXI / '+study.code),make('h3',null,study.lead),make('p',null,study.note));
      if (home) {
        const card=$('.project[href$="/'+study.slug+'.html"]',featured);
        const a=link(card.getAttribute('href'),'work-open',['See the project ↗','Δες το έργο ↗']);
        const status=$('.status',card);
        if(status) intro.firstElementChild.after(status.cloneNode(true));
        intro.append(a);
      }
      info.replaceChildren(intro);
      area.replaceChildren(info,demo(study));
      [...select.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(study===selections[i])));
    }
    if (featured) {
      for(const study of selections) {
        const b=button('work-tab',study.title,()=>mount(study));
        b.prepend(make('small',null,study.code));
        select.append(b);
      }
      stage.append(select);
    }
    mount(selections[0]);
    stage.append(area);
    if (featured) {
      featured.before(stage);
      featured.hidden=true;
    } else {
      const section=make('section','work-try');
      section.id='demo';
      section.append(make('h2','work-label',['Try the demo','Δοκίμασε το demo']),stage);
      ($('.studio-map')||hero).after(section);
      $('.studio-map .studio-jumps')?.prepend(link('#demo',null,['Demo','Demo']));
      const actions=$('.actions',hero);
      const a=link('#demo','btn primary',['Try it ↓','Δοκίμασέ το ↓']);
      const original=$('a[href="#details"]',hero);
      if (original) {
        original.classList.replace('primary','secondary');
        original.replaceChildren(make('span',null,['Guide ↓','Οδηγός ↓']));
        const holder=actions||make('div','actions');
        if(!actions) { original.before(holder);holder.append(original); }
        holder.prepend(a);
      }
    }
  }
  function nextProjects() {
    const here=projects.find(p=>p.slug===slug);
    if (!here) return;
    const group=projects.filter(p=>p.category===here.category);
    if (group.length<2) return;
    const nav=make('nav','work-next');
    listen(()=>nav.setAttribute('aria-label',label('Browse projects','Περιήγηση στα έργα')));
    for (const offset of [-1,1]) {
      const next=group[(group.indexOf(here)+offset+group.length)%group.length];
      const a=link(next.slug+'.html',null,next.name);
      const hint=offset<0?['← Previous','← Προηγούμενο']:['Next →','Επόμενο →'];
      a.prepend(make('small',null,hint));
      nav.append(a);
    }
    $('main .wrap')?.append(nav);
  }
  search();
  reel();
  if (view==='index'||view==='project') exhibits();
  if (view==='project') nextProjects();
})();
