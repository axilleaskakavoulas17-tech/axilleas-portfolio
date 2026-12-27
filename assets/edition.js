/* Public navigation. Never save searches, page text or form contents here. */
(()=>{
  'use strict';
  const one=(q,root=document)=>root.querySelector(q), all=(q,root=document)=>Array.from(root.querySelectorAll(q));
  const gr=()=>document.documentElement.lang==='el', label=(en,el)=>gr()?el:en;
  const opener=one('#command'),panel=one('#palette'),input=one('#cmdSearch'),status=one('#edition-results');
  const menu=one('#menu'),nav=one('#navlinks');
  const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ς/g,'σ').trim();
  const links=all('#edition-list a[href]');
  function search(){
    const words=fold(input.value).split(/\s+/);
    let n=0;
    for(const a of links){
      const labels=all('[data-el]',a).map(e=>e.dataset.en+' '+e.dataset.el);
      const line=fold([a.textContent,a.dataset.keywords,...labels].join(' '));
      a.hidden=!words.every(w=>line.includes(w));
      if(!a.hidden)n++;
    }
    status.textContent=!n?label('No results. Try a project or page name.','Δοκίμασε το όνομα ενός έργου ή μιας σελίδας.'):
      !input.value.trim()?label('Pages and projects','Σελίδες και έργα'):n===1?label('1 result','1 αποτέλεσμα'):n+label(' results',' αποτελέσματα');
  }
  function closeMenu(){
    nav?.classList.remove('open');
    menu?.setAttribute('aria-expanded','false');
  }
  if(panel&&input&&opener&&status&&links.length&&typeof panel.showModal==='function'){
    opener.setAttribute('aria-haspopup','dialog');
    opener.setAttribute('aria-controls',panel.id);
    opener.setAttribute('aria-keyshortcuts','Control+k Meta+k');
    opener.replaceChildren();opener.classList.add('edition-enabled');
    const open=()=>{
      if(one('dialog[open]'))return;
      closeMenu();input.value='';search();panel.showModal();input.focus({preventScroll:true});
    };
    opener.addEventListener('click',open);
    one('#closePalette')?.addEventListener('click',()=>panel.close());
    input.addEventListener('input',search);
    panel.addEventListener('click',e=>{
      if(e.target!==panel)return;
      const r=panel.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)panel.close();
    });
    panel.addEventListener('keydown',e=>{
      const items=links.filter(a=>!a.hidden);
      if(!items.length||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      const i=items.indexOf(document.activeElement);
      if(e.key==='Enter'&&document.activeElement===input){e.preventDefault();items[0].click();return}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='ArrowDown')items[(i+1)%items.length].focus();
      else if(i===0)input.focus();
      else items[i<0?items.length-1:i-1].focus();
    });
    document.addEventListener('keydown',e=>{
      if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.code==='KeyK'){
        e.preventDefault();if(panel.open)panel.close();else open();
      }
    });
  }
  if(menu&&nav){
    const outside=e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))closeMenu()};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    addEventListener('resize',()=>{if(!menu.offsetWidth)closeMenu()},{passive:true});
    nav.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();menu.focus()}});
  }
  const labels={'Main navigation':'Κύρια πλοήγηση','AXI home':'Αρχική AXI','Toggle color theme':'Αλλαγή χρωματικού θέματος','Toggle menu':'Μενού πλοήγησης',
    'Close search':'Κλείσιμο αναζήτησης','Search navigation':'Αναζήτηση σελίδας ή έργου','Search pages and projects':'Αναζήτηση σελίδων και έργων',
    'Desktop and mobile website preview':'Προεπισκόπηση ιστοσελίδας σε υπολογιστή και κινητό','Interactive illustrated avatar of Axilleas':'Διαδραστικό σκίτσο του Αχιλλέα',
    'Enlarge Raspberry Pi 5':'Μεγέθυνση εικόνας Raspberry Pi 5','PDF page viewer':'Προβολή σελίδας PDF','1 stars':'1 αστέρι','2 stars':'2 αστέρια','3 stars':'3 αστέρια','4 stars':'4 αστέρια','5 stars':'5 αστέρια'};
  const names=all('[aria-label]').map(e=>[e,e.getAttribute('aria-label')]).filter(([,k])=>Object.hasOwn(labels,k));
  const imgs=all('main img[alt]:not([alt=""])').filter(i=>i.id!=='reader-image').map(n=>[n,n.alt]);
  const desc=one('meta[name=description]')?.content,descEl=one('meta[name=axi-description-el]')?.content;
  function localize(){
    for(const e of all('meta[name=description],meta[property="og:description"],meta[name="twitter:description"]'))if(desc&&descEl)e.content=label(desc,descEl);
    for(const e of all('meta[property="og:title"],meta[name="twitter:title"]'))e.content=document.title;
    for(const e of all('meta[property="og:locale"]'))e.content=label('en_US','el_GR');
    for(const e of all('meta[property="og:locale:alternate"]'))e.content=label('el_GR','en_US');
    for(const [e,en] of names)e.setAttribute('aria-label',label(en==='1 stars'?'1 star':en,labels[en]));
    if(opener)opener.title=label('Search · Ctrl + K','Αναζήτηση · Ctrl + K');
    if(one('#theme'))one('#theme').title=label('Toggle color theme','Αλλαγή χρωματικού θέματος');
    for(const [img,en] of imgs){
      const alt=/avatar/i.test(en)?'Εικονογράφηση του Αχιλλέα':/katerina/i.test(en)?'Ιστοσελίδα της Κατερίνας σε κινητό και υπολογιστή':
        /reference photo/i.test(en)?'Ενδεικτική φωτογραφία Raspberry Pi':/maintenance|demo screen/i.test(en)?'Στιγμιότυπο του Maintenance Manager με ενδεικτικά δεδομένα':/portrait/i.test(en)?'Πορτρέτο του Αχιλλέα':null;
      if(alt)img.alt=label(en,alt);
    }
    if(panel?.open)search();
  }
  one('#language')?.addEventListener('click',localize);localize();
  for(const a of all('a.edition-try'))a.hidden=!!one('#walkthrough')?.hidden;
})();
