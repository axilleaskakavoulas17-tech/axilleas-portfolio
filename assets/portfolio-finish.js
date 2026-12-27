/* Progressive enhancements. Forms, guide links and project pages work without storage. */
(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const el = () => document.documentElement.lang === 'el';
  const text = (en, gr) => el() ? gr : en;
  const onLanguage = fn => { one('#language')?.addEventListener('click', fn); fn(); };
  const emit = (node,type) => node.dispatchEvent(new Event(type,{bubbles:true}));
  const key = 'axi:contact:v1', maxAge = 12 * 60 * 60 * 1000;
  let storage = true;
  function readDraft() {
    try {
      const raw=sessionStorage.getItem(key);
      if (!raw) return;
      const d=JSON.parse(raw);
      if (Number.isFinite(d?.at) && d.at <= Date.now() && Date.now()-d.at<maxAge &&
          d.fields && typeof d.fields==='object') return d;
      sessionStorage.removeItem(key);
    } catch { storage=false; }
  }
  readDraft();

  function contact(form) {
    const row=one('.pf-draft',form), note=one('span',row);
    const clear=one('#pf-forget'), result=one('#contact-result');
    const send=one('button[type="submit"]',form);
    const consent=one('[name="consent"]',form);
    const ratings=all('[name="rating"]',form);
    const inputs=['sender','email','purpose','axi-kind','axi-stage','axi-timing','topic','message'].map(id=>one('#'+id));
    const query=new URLSearchParams(location.search);
    const specific=!!query.get('project') && !!one('#topic').value;
    const start=['web','app','automation','hardware','other'].includes(query.get('start'));
    let state='',previous='',syncing=false,timer,locked=[];
    const warning = () => {
      row.hidden=!state && storage;
      clear.hidden=!state;
      note.textContent=!storage ? text('Storage unavailable. Copy your message before leaving.','Η αποθήκευση δεν είναι διαθέσιμη. Αντέγραψε το μήνυμα πριν φύγεις.') :
        state==='restore' ? text('Draft restored.','Το πρόχειρό σου επανήλθε.') : text('Draft saved in this tab.','Αποθηκεύτηκε σε αυτή την καρτέλα.');
    };
    function schedule(at) {
      clearTimeout(timer);
      timer=setTimeout(()=>{if(!readDraft())forget();},Math.max(1,at+maxAge-Date.now()+10));
    }
    function forget() {
      clearTimeout(timer);
      state=previous='';
      try { sessionStorage.removeItem(key); } catch { storage=false; }
      warning();
    }
    function save() {
      if(syncing || send.disabled) return;
      const fields=Object.fromEntries(inputs.map(node=>[node.id,node.value]));
      const rating=ratings.find(n=>n.checked)?.value || '';
      const at=Date.now();
      state='save';
      previous=JSON.stringify({fields,rating,at});
      try { sessionStorage.setItem(key,previous); schedule(at); }
      catch { storage=false; }
      warning();
    }
    function restore(existing, initial) {
      if(!existing)return;
      syncing=true;
      for(const field of inputs) {
        if(initial && ((start && ['purpose','axi-kind'].includes(field.id)) ||
            (specific && field.id==='purpose')))continue;
        const val=existing.fields[field.id];
        if(typeof val!=='string')continue;
        if(field.options && !Array.from(field.options).some(o=>o.value===val))continue;
        if(specific && field.id==='topic' && (!val.trim() || window.AXI_PROJECTS?.some(p=>p.name===val)))continue;
        field.value=field.maxLength>0?val.slice(0,field.maxLength):val;
      }
      ratings.forEach(r=>r.checked=r.value===existing.rating);
      if(ratings.length)emit(ratings[0],'change');
      consent.checked=false;
      emit(one('#purpose'),'change');
      emit(one('#axi-kind'),'change');
      emit(one('#message'),'input');
      state='restore';
      previous=JSON.stringify(existing);
      syncing=false;
      schedule(existing.at);
      warning();
    }
    onLanguage(warning);
    restore(readDraft(),true);
    function changed(event){
      if(syncing || (!inputs.includes(event.target) && !ratings.includes(event.target)))return;
      result.hidden=true;
      one('#contact-native').hidden=true;
      save();
    }
    form.addEventListener('input',changed);
    form.addEventListener('change',changed,true);
    one('#clearRating')?.addEventListener('click',()=>{ if(state)save(); });
    form.addEventListener('reset',forget);
    function discard() {
      form.reset();
      ratings.forEach(r=>r.checked=false);
      one('#clearRating')?.click();
      result.hidden=true;
      one('#contact-native').hidden=true;
    }
    clear.addEventListener('click',()=>{
      if(!send.disabled && confirm(text('Delete this draft?','Θέλεις να διαγραφεί το πρόχειρο;'))) {
        discard();
        one('#sender').focus({preventScroll:true});
      }
    });
    addEventListener('pageshow', event=>{
      if(!event.persisted || !storage)return;
      const d=readDraft();
      if(d && JSON.stringify(d)!==previous)restore(d,false);
      else if(!d && previous)discard();
      consent.checked=false;
    });
    // The existing relay only resets on a confirmed reply. Freeze the submitted
    // snapshot until that reply arrives so a late reset cannot erase newer edits.
    const unlock=()=>{
      if(send.disabled && !locked.length){
        locked=[...inputs,...ratings,consent,clear,one('#clearRating'),...all('.axi-connect-intro button')].filter(n=>n&&!n.disabled);
        locked.forEach(n=>n.disabled=true);
      }else if(!send.disabled){
        locked.forEach(n=>n.disabled=false);
        locked=[];
      }
    };
    new MutationObserver(unlock).observe(send,{attributes:true,attributeFilter:['disabled']});
    document.addEventListener('submit',event=>{
      if(event.target!==form)return;
      const preview=form.getAttribute('action')==='#preview';
      if(preview || one('[name="_gotcha"]',form)?.value || send.disabled){
        event.preventDefault();
        event.stopImmediatePropagation();
        if(preview) {
          result.hidden=false;
          result.dataset.state='preview';
          result.textContent=text('Private preview. Nothing was sent.','Ιδιωτική προεπισκόπηση. Δεν έγινε αποστολή.');
          result.scrollIntoView({block:'nearest'});
        }
        return;
      }
      for(const input of [one('#sender'),one('#topic'),one('#message')]) {
        if(input.value.trim())continue;
        event.preventDefault();
        event.stopImmediatePropagation();
        input.setCustomValidity(text('Please fill in this field.','Συμπλήρωσε αυτό το πεδίο.'));
        input.addEventListener('input',()=>input.setCustomValidity(''),{once:true});
        input.reportValidity();
        return;
      }
      save();
    },true);
    form.addEventListener('reset',()=>{inputs.forEach(n=>n.setCustomValidity(''));});
  }
  const form=one('#contactForm');
  if(form && one('.pf-draft',form))contact(form);

  const search=one('#work-search, #projectSearch, #downloadSearch');
  if(search) {
    const cat=one('#work-category, #focusFilter'), style=one('.studio-list');
    const filters=history.state?.axiFilters;
    function remember(){
      try {
        history.replaceState({...history.state,axiFilters:{
          q:search.value.slice(0,120), category:cat?.value, list:style?.getAttribute('aria-pressed')==='true'
        }},'');
      } catch { /* No dependence on session history support. */ }
    }
    if(filters) {
      if(typeof filters.q==='string') search.value=filters.q;
      if(cat && Array.from(cat.options).some(o=>o.value===filters.category)) {
        cat.value=filters.category;
        emit(cat,'change');
      }
      if(filters.list && style?.getAttribute('aria-pressed')==='false')style.click();
      emit(search,'input');
    }
    cat?.addEventListener('change',remember);
    search.addEventListener('input',remember);
    style?.addEventListener('click',remember);
  }
  const guide=one('[data-pf-guide]');
  if(guide)onLanguage(()=>{
    const u=new URL(guide.href);
    u.searchParams.set('guide','maintenance-manager-'+(el()?'el':'en'));
    guide.href=u.href;
  });
  const reader=one('#reader-panel:not([hidden])');
  if(reader){
    const button=document.createElement('button');
    button.className='btn secondary pf-copy-page';
    button.type='button';
    const name=()=>button.textContent=text('Copy page link','Αντιγραφή συνδέσμου σελίδας');
    onLanguage(name);
    one('#reader-other').after(button);
    let timer;
    button.addEventListener('click',async()=>{
      try{
        await navigator.clipboard.writeText(location.href);
        button.textContent=text('Link copied','Αντιγράφηκε');
        clearTimeout(timer);timer=setTimeout(name,2200);
      }catch{window.prompt(text('Copy page link','Αντιγραφή συνδέσμου σελίδας'),location.href);}
    });
  }

  const demo=one('.pf-lab');
  if(!demo)return;
  const out=one('#pf-output');
  const paint=(value,caption,detail)=>{
    const elements=['strong','span','small'].map((tag,i)=>{
      const elem=document.createElement(tag);
      elem.textContent=[value,caption,detail][i];
      return elem;
    });
    out.replaceChildren(...elements);
  };
  if(one('#pf-scenario')) {
    const request=one('#pf-scenario'),time=one('#pf-hours');
    const amount=n=>new Intl.NumberFormat(el()?'el-GR':'en-IE',{style:'currency',currency:'EUR'}).format(n);
    const invoice=()=>{
      const lighting=request.value==='lights',minutes=Number(time.value)*15;
      const rate=lighting?32:40,parts=lighting?18:12;
      return {minutes,rate,parts,total:rate*minutes/60+parts,id:lighting?'A-104':'B-208'};
    };
    const render=()=>{
      const {minutes,rate,parts,total}=invoice();
      const duration=Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0')+' min';
      one('#pf-duration').value=duration;
      one('#pf-mail').textContent=request.value==='lights' ?
        text('“The lights by the entrance are flickering. Please check the fittings.”','«Τα φώτα στην είσοδο τρεμοπαίζουν. Χρειάζεται έλεγχος στα φωτιστικά.»') :
        text('“There is a leak under the sink in the kitchen. Please check the tap.”','«Στάζει νερό κάτω από τον νεροχύτη της κουζίνας. Ελέγξτε τη βρύση.»');
      paint(amount(total),text('Estimated total','Εκτιμώμενο σύνολο'),amount(rate)+text(' / hour + ',' / ώρα + ')+amount(parts)+text(' in materials',' σε υλικά'));
    };
    request.addEventListener('change',render);
    time.addEventListener('input',render);
    one('#pf-csv').addEventListener('click',()=>{
      const {id,minutes,rate,parts,total}=invoice();
      const csv='\ufeff'+text('Reference,Minutes,Hourly rate EUR,Materials EUR,Total EUR','Κωδικός,Λεπτά,Χρέωση ανά ώρα EUR,Υλικά EUR,Σύνολο EUR')+'\r\n'+[id,minutes,rate,parts,total].join(',')+'\r\n';
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      link.download='AXI-'+id+'.csv'; link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    });
    onLanguage(render);
  } else {
    let step=0;
    const actions=all('[data-pi]');
    const explain=()=>{
      const steps=[
        ['24 / 24',text('Files available','Διαθέσιμα αρχεία'),text('Last backup at 09:00','Τελευταίο αντίγραφο στις 09:00'),text('The server and its backup each have 24 sample files. Try disconnecting the drive.','Ο server και το αντίγραφο έχουν από 24 δοκιμαστικά αρχεία. Δοκίμασε τι θα συμβεί αν αποσυνδεθεί ο δίσκος.')],
        ['0 / 24',text('Drive offline','Δίσκος εκτός σύνδεσης'),text('Backup available','Υπάρχει αντίγραφο'),text('The original disk is unavailable. Restore the backup to a replacement drive.','Ο αρχικός δίσκος δεν είναι διαθέσιμος. Επανάφερε το αντίγραφο σε νέο δίσκο.')],
        ['24 / 24',text('Files copied','Αρχεία που αντιγράφηκαν'),text('Awaiting verification','Εκκρεμεί επαλήθευση'),text('The count looks right. Compare the restored files with the backup before resuming the service.','Το πλήθος των αρχείων είναι σωστό. Σύγκρινε το περιεχόμενό τους με το αντίγραφο πριν επανεκκινήσεις την υπηρεσία.')],
        ['24 / 24',text('Files verified','Επαληθευμένα αρχεία'),text('Service online','Υπηρεσία σε λειτουργία'),text('The files match the backup. The service can now resume. Changes made after 09:00 would need a more recent copy.','Τα αρχεία συμφωνούν με το αντίγραφο και η υπηρεσία λειτουργεί ξανά. Για αλλαγές μετά τις 09:00 θα χρειαζόταν νεότερο αντίγραφο.')]
      ];
      paint(...steps[step]);
      one('#pf-case').textContent=steps[step][3];
      demo.dataset.step=String(step);
      actions.forEach((b,i)=>b.disabled=i!==step);
    };
    actions.forEach((b,i)=>b.addEventListener('click',()=>{
      if(step!==i)return;
      step++;explain();
      (actions[step]||one('#pf-restart')).focus({preventScroll:true});
    }));
    one('#pf-restart').addEventListener('click',()=>{step=0;explain();actions[0].focus({preventScroll:true});});
    onLanguage(explain);
  }
  demo.hidden=false;
})();
