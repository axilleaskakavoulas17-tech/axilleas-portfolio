import {names as backupTables,MAX_BACKUP,MAX_ROWS,packBackup,inspectBackup} from './axi-backup-format.js';
import {createHistory,getTemplate} from './axi-editor-history.js';
'use strict';
const byId=id=>document.getElementById(id);
const pageEditor=byId('page-editor');
let versionSelection=null,versionCursor=null;
let navigationData=null,navigationLinks=[],navigationDirty=false;
const builderHistory=createHistory(50);
let builderPreviewEpoch=0,mediaUploadEnabled=false,builderSelected=null;
let builderData=null,builderBlocks=[],builderSlug='',builderDirty=false,mediaData=null,builderDrag=-1;
let layoutData=null,layoutItems=[],layoutPage=null,layoutDirty=false,dragId=null;
let appearanceData=null,appearanceDirty=false;
const appearanceKeys=['palette','font','width','corners'];
const appearanceDefaults={palette:'original',font:'system',width:'original',corners:'original'};
let pageData=null,pageSelected=null,pageDirty=false,pageLoaded=null;
const message=byId('status'), login=byId('login'), dashboard=byId('dashboard'), editor=byId('editor');
const fields=['slug','lang','category','status','sort_order','title','description','seo_title','seo_description'];
const field=k=>byId(k==='status'?'project-status':k);
let timer, ticker, deadline=0, busy=false, generation=0, logged=false, rows={published:[],drafts:[]}, writing=false,publishing=false, revision=0,dirty=false;
const messages={media_disabled:'Η ανάκτηση εικόνων απαιτεί ενεργοποιημένο Media Upload.',backup_changed:'Το περιεχόμενο άλλαξε κατά την εξαγωγή. Δοκίμασε ξανά χωρίς ταυτόχρονες αλλαγές.',backup_limit:'Το αντίγραφο υπερβαίνει τα όρια αυτής της λειτουργίας. Χρησιμοποίησε εξαγωγή D1.',backup_invalid:'Μη έγκυρο αρχείο αντιγράφου.',backup_checksum:'Ο έλεγχος ακεραιότητας απέτυχε.',disabled:'Η πρόσβαση δεν έχει ενεργοποιηθεί.',device_not_accepted:'Χρησιμοποίησε τοπικό Windows Hello, χωρίς συγχρονισμό.',try_later:'Πάρα πολλές προσπάθειες. Δοκίμασε αργότερα.',denied:'Η πρόσβαση απορρίφθηκε.',unavailable:'Η υπηρεσία δεν είναι διαθέσιμη. Έλεγξε τη βάση και τις ρυθμίσεις.',login_required:'Η συνεδρία έληξε. Συνδέσου ξανά.',cms_read_only:'Η επεξεργασία είναι απενεργοποιημένη.',publish_disabled:'Η δημοσίευση είναι απενεργοποιημένη.',invalid_content:'Έλεγξε τα πεδία και τις δύο γλωσσικές εκδόσεις.',conflict:'Το περιεχόμενο άλλαξε ή η συνεδρία έληξε. Ανανέωσε πριν επαναλάβεις.',withdrawal_conflict:'Η απόσυρση δεν ολοκληρώθηκε. Έλεγξε συνδέσμους από δημοσιευμένο μενού ή άλλες σελίδες και ανανέωσε.',browser:'Χρειάζεται ενημερωμένος Chrome ή Edge.',invalid_image:'Η εικόνα δεν είναι συμβατή ή υπερβαίνει τα όρια.',media_limit:'Το όριο αποθήκευσης έφτασε ή η συνεδρία έληξε.'};
async function api(action,fields={}){
 const gen=generation;
 const res=await fetch('/api/admin',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
 const data=await res.json();
 if(gen!==generation)throw Error('stale');
 if(!res.ok||!data.ok){if(logged&&(res.status===401||data.error==='disabled'))locked();throw Error(data.error||'unavailable');}
 return data;
}
function locked(){
 generation++;logged=false;clearTimeout(timer);clearInterval(ticker);rows={published:[],drafts:[]};writing=false;publishing=false;dirty=false;revision=0;
 resetRelease();resetAnalytics();resetBackup();resetVersions();resetNavigation();resetBuilder();resetMedia();resetLayout();resetAppearance();resetPages();editor.reset();editor.hidden=true;byId('preview-box').hidden=true;
 for(const id of ['published','drafts','entries','preview-title','preview-description','preview-seo','preview-meta','editor-note','editor-title','release-note','session','mode'])byId(id).textContent='';
 byId('search').value='';byId('category-filter').value='';byId('secret').value='';
 byId('project-list').replaceChildren();byId('history-body').replaceChildren();
 dashboard.hidden=true;login.hidden=false;byId('shell').classList.remove('unlocked');
}
function clock(){
 const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
 byId('session').textContent='SESSION '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 if(!seconds){locked();message.textContent='Η συνεδρία έληξε.';}
}
function compatible(){
 if(!window.isSecureContext||!window.PublicKeyCredential||!PublicKeyCredential.parseCreationOptionsFromJSON||!PublicKeyCredential.parseRequestOptionsFromJSON||!PublicKeyCredential.prototype.toJSON)throw Error('browser');
}
async function run(fn){
 if(busy)return;busy=true;message.textContent='';
 document.querySelectorAll('button').forEach(b=>b.disabled=true);dashboard.inert=true;
 try{await fn();}catch(e){if(e.message!=='stale')message.textContent=messages[e.message]||'Η ενέργεια δεν ολοκληρώθηκε.';}
 finally{busy=false;dashboard.inert=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);if(layoutData)renderLayout();if(builderData)renderBuilderBlocks();if(navigationData)renderNavigation();updateControls();}
}
function updateControls(){
 byId('backup-all').disabled=busy||!logged;
 byId('backup-inspect').disabled=busy||!logged;
 byId('backup-import-check').disabled=busy||!logged||!selectedImport();
 byId('backup-import-save').disabled=busy||!logged||!writing||!importPlan;
 byId('backup-media-save').disabled=busy||!logged||!writing||!selectedBackupMedia();
 byId('version-restore').disabled=busy||!writing||!versionSelection;
 byId('versions-next').disabled=busy||!versionCursor;
 byId('save-draft').disabled=!writing||busy;
 byId('new-project').disabled=!writing||busy;
 byId('publish').disabled=!publishing||busy||dirty;
 byId('restore-project').disabled=busy||!writing||editor.hidden||!revision||!find('published',field('slug').value,field('lang').value);
 byId('appearance-save').disabled=busy||!appearanceData?.writing;
 byId('appearance-default').disabled=busy||!appearanceData?.writing;
 byId('appearance-publish').disabled=busy||!appearanceData?.publishing||appearanceDirty||!appearanceData?.draft;
 byId('layout-reset').disabled=busy||!layoutData?.writing;
 byId('layout-save').disabled=busy||!layoutData?.writing;
 byId('layout-publish').disabled=busy||!layoutData?.publishing||layoutDirty||!layoutData?.draft;
 byId('builder-add').disabled=busy||!builderData?.writing||builderBlocks.length>=12;
 byId('builder-save').disabled=busy||!builderData?.writing;
 byId('builder-publish').disabled=busy||!builderData?.publishing||builderDirty||!builderRow('draft')||!!builderRow('draft')?.withdrawn;
 byId('builder-archive').disabled=busy||!builderData?.writing||builderDirty||!builderRow('draft')||!!builderRow('draft')?.withdrawn;
 byId('builder-withdraw').disabled=busy||!builderData?.publishing||builderDirty||!builderRow('published')||!!builderRow('published')?.withdrawn;
 byId('builder-recover').disabled=busy||!builderData?.writing||builderDirty||!builderRow('draft')?.withdrawn;
 byId('builder-render').disabled=busy||!builderData;
 byId('builder-undo').disabled=busy||!builderData?.writing||!builderHistory.canUndo;
 byId('builder-redo').disabled=busy||!builderData?.writing||!builderHistory.canRedo;
 byId('builder-history').disabled=busy||!builderData?.writing;
 byId('builder-template-apply').disabled=busy||!builderData?.writing;
 byId('media-upload').disabled=busy||!mediaUploadEnabled;
 byId('navigation-add').disabled=busy||!navigationData?.writing||navigationLinks.length>=10;
 byId('navigation-reset').disabled=busy||!navigationData?.writing;
 byId('navigation-save').disabled=busy||!navigationData?.writing;
 byId('navigation-publish').disabled=busy||!navigationData?.publishing||navigationDirty||!navigationData?.draft;
 byId('page-save').disabled=!pageData?.writing||busy||!pageSelected;
 byId('page-publish').disabled=!pageData?.publishing||busy||pageDirty||!pageSelected||!pageOverride(pageSelected,'draft');
}
function switchView(name){
 const titles={overview:'Επισκόπηση',projects:'Projects & SEO',pages:'Σελίδες & κείμενα',appearance:'Εμφάνιση',layout:'Διάταξη σελίδων',builder:'Page Builder',media:'Media Library',navigation:'Μενού & Footer',history:'Ιστορικό',backup:'Αντίγραφα',analytics:'Analytics',release:'Κατάσταση λειτουργιών'};
 if(!titles[name])return;
 byId('page-title').textContent=titles[name];
 document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!=='view-'+name);
 document.querySelectorAll('[data-view]').forEach(x=>{if(x.dataset.view===name)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
}
const find=(set,slug,lang)=>rows[set].find(x=>x.slug===slug&&x.lang===lang);
function loadEditor(slug,lang,blank=false){
 if(dirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))return;
 const draft=find('drafts',slug,lang),pub=find('published',slug,lang);
 const item=blank?null:draft||pub;
 for(const k of fields)field(k).value=item?.[k]??({slug,lang,category:'software',status:'concept',sort_order:0}[k]??'');
 field('slug').readOnly=!blank;field('lang').disabled=!blank;
 revision=draft?.revision||0;dirty=false;editor.hidden=false;byId('preview-box').hidden=true;
 byId('editor-title').textContent=blank?'Νέο project':slug+' / '+lang.toUpperCase();
 byId('editor-note').textContent=draft?'Draft · revision '+revision:pub?'Δημοσιευμένη έκδοση · νέα αλλαγή αποθηκεύεται ως draft':'Νέα γλωσσική έκδοση';
 updateControls();
}
function renderList(){
 const q=byId('search').value.trim().toLowerCase(),cat=byId('category-filter').value;
 const slugs=[...new Set([...rows.published,...rows.drafts].map(x=>x.slug))];
 const root=byId('project-list');root.replaceChildren();
 for(const slug of slugs){
   const all=[...rows.published,...rows.drafts].filter(x=>x.slug===slug);
   if(cat&&!all.some(x=>x.category===cat))continue;
   if(q&&!all.some(x=>(x.title+' '+x.slug).toLowerCase().includes(q)))continue;
   const box=document.createElement('article');box.className='project-row';
   const title=document.createElement('strong');title.textContent=(all.find(x=>x.lang==='el')||all[0]).title;box.append(title);
   const detail=document.createElement('small');detail.textContent=slug+' · '+all[0].category;box.append(detail);
   const actions=document.createElement('div');
   for(const lang of ['el','en']){
     const d=find('drafts',slug,lang),p=find('published',slug,lang);
     const btn=document.createElement('button');btn.type='button';btn.textContent=lang.toUpperCase()+' · '+(d?'Draft':p?'Published':'Νέο');
     btn.disabled=busy||(!d&&!p&&!writing);btn.addEventListener('click',()=>{if(!busy)loadEditor(slug,lang);});actions.append(btn);
   }
   box.append(actions);root.append(box);
 }
 if(!root.childElementCount)root.textContent='Δεν βρέθηκαν projects.';
}
async function loadContent(){
 const data=await api('cms-list');rows={published:data.published,drafts:data.drafts};writing=data.writing;publishing=data.publishing;
 byId('published').textContent=new Set(rows.published.map(x=>x.slug)).size;
 byId('drafts').textContent=new Set(rows.drafts.map(x=>x.slug)).size;
 byId('entries').textContent=rows.published.length;
 byId('mode').textContent=publishing?'Publish enabled':writing?'Draft editing':'Read only';
 byId('release-note').textContent=publishing?'Η δημοσίευση projects είναι ενεργή. Έλεγξε τις επιμέρους λειτουργίες στην Κατάσταση λειτουργιών.':writing?'Μπορείς να αποθηκεύεις drafts. Η δημοσίευση στο API παραμένει κλειδωμένη.':'Η διαχείριση είναι μόνο ανάγνωση μέχρι την έγκριση ασφαλείας.';
 renderList();updateControls();
}
async function show(){
 const data=await api('dashboard');
 await loadContent();
 byId('editor-title').textContent='Επιλογή project';byId('editor-note').textContent='Επίλεξε μία γλωσσική έκδοση.';
 logged=true;login.hidden=true;dashboard.hidden=false;byId('shell').classList.add('unlocked');switchView('overview');
 clearTimeout(timer);clearInterval(ticker);deadline=Date.now()+Math.max(0,data.sessionSeconds-2)*1000;
 clock();if(!logged)return;ticker=setInterval(clock,1000);timer=setTimeout(()=>{locked();message.textContent='Η συνεδρία έληξε.';},Math.max(0,deadline-Date.now()));
}
function readEditor(){
 const out={expectedRevision:revision};
 for(const k of fields)out[k]=k==='sort_order'?Number(field(k).value):field(k).value.trim();
 return out;
}
async function history(){
 const data=await api('cms-activity'), root=byId('history-body');root.replaceChildren();
 for(const r of data.activity){const tr=document.createElement('tr');for(const k of ['occurred_at','action','slug','lang','revision']){const td=document.createElement('td');td.textContent=r[k];tr.append(td);}root.append(tr);}
 if(!root.childElementCount){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='Δεν υπάρχουν ακόμη καταγεγραμμένες αλλαγές.';tr.append(td);root.append(tr);}
}
byId('enroll').addEventListener('click',()=>run(async()=>{
 compatible();const input=byId('secret'),secret=input.value.trim();input.value='';
 const {id,options}=await api('enroll-options',{secret});
 const credential=await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(options)});
 await api('enroll-verify',{id,secret,credential:credential.toJSON()});
 message.textContent='Το κλειδί καταχωρήθηκε. Αφαίρεσε το μυστικό από το Cloudflare και μετά συνδέσου.';
}));
byId('signin').addEventListener('click',()=>run(async()=>{
 compatible();const {id,options}=await api('login-options');
 const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('login-verify',{id,credential:credential.toJSON()});await show();
 if(logged)message.textContent='Η σύνδεση ολοκληρώθηκε.';
}));
byId('logout').addEventListener('click',()=>run(async()=>{try{await api('logout');message.textContent='Αποσυνδέθηκες.';}finally{locked();}}));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{switchView(b.dataset.view);if(b.dataset.view==='release')run(loadRelease);if(b.dataset.view==='analytics')run(loadAnalytics);if(b.dataset.view==='history')run(async()=>{await history();await loadVersions();});if(b.dataset.view==='pages'&&!pageData)run(()=>loadPage());if(b.dataset.view==='appearance'&&!appearanceData)run(loadAppearance);if(b.dataset.view==='layout'&&!layoutData)run(()=>loadLayout());if(b.dataset.view==='builder'&&!builderData)run(()=>loadBuilder());if(b.dataset.view==='media'&&!mediaData)run(loadMedia);if(b.dataset.view==='navigation'&&!navigationData)run(loadNavigation);}));
byId('open-projects').addEventListener('click',()=>switchView('projects'));
byId('search').addEventListener('input',renderList);byId('category-filter').addEventListener('change',renderList);
byId('new-project').addEventListener('click',()=>loadEditor('','el',true));
byId('refresh').addEventListener('click',()=>{if(dirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))return;run(async()=>{await loadContent();dirty=false;editor.hidden=true;byId('preview-box').hidden=true;});});
editor.addEventListener('input',()=>{dirty=true;byId('preview-box').hidden=true;updateControls();});
editor.addEventListener('submit',e=>{e.preventDefault();if(!writing||!editor.reportValidity())return;run(async()=>{
 const draft=readEditor();
 // New form may not overwrite an existing draft even if the slug is reused.
 await api('cms-save',{draft});dirty=false;await loadContent();loadEditor(draft.slug,draft.lang);message.textContent='Το draft αποθηκεύτηκε.';
});});
byId('preview').addEventListener('click',()=>{const d=readEditor();for(const [id,k] of [['preview-title','title'],['preview-description','description'],['preview-seo','seo_title'],['preview-meta','seo_description']])byId(id).textContent=d[k];byId('preview-box').hidden=false;});
byId('publish').addEventListener('click',()=>run(async()=>{
 if(!publishing||dirty)return;
 const slug=field('slug').value, en=find('drafts',slug,'en'),el=find('drafts',slug,'el');
 if(!en||!el)throw Error('invalid_content');
 if(!window.confirm('Δημοσίευση και των δύο αποθηκευμένων γλωσσικών εκδόσεων στη βάση και στο API;'))return;
 compatible();const publication={slug,draftEn:en.revision,draftEl:el.revision,publishedEn:find('published',slug,'en')?.revision||0,publishedEl:find('published',slug,'el')?.revision||0};
 const {id,options}=await api('cms-publish-options',{publication});
 const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('cms-publish',{id,publication,credential:credential.toJSON()});await loadContent();message.textContent='Δημοσιεύτηκαν και οι δύο γλώσσες στο API.';
}));
byId('load-history').addEventListener('click',()=>run(history));
byId('export').addEventListener('click',()=>run(async()=>{
 const data=await api('cms-list');
 const blob=new Blob([JSON.stringify({format:'axi-content-v1',exportedAt:new Date().toISOString(),published:data.published,drafts:data.drafts},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-content-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Το αντίγραφο περιεχομένου δημιουργήθηκε.';
}));
window.addEventListener('pagehide',locked);
window.addEventListener('pageshow',locked);

function resetPages(){
 pageData=null;pageSelected=null;pageDirty=false;pageLoaded=null;
 pageEditor.reset();pageEditor.hidden=true;byId('page-preview-box').hidden=true;
 for(const id of ['page-field-note','page-preview-el','page-preview-en'])byId(id).textContent='';
 byId('page-field-title').textContent='Επιλογή πεδίου';
 byId('page-field-list').replaceChildren();byId('page-search').value='';byId('page-picker').value='index';
 byId('page-info').textContent='Επιλέγεις κείμενο από την υπάρχουσα σελίδα.';
}
function pageOverride(key,stage){return pageData?.overrides.find(x=>x.field_key===key&&x.stage===stage);}
function pageField(key){return pageData?.fields.find(x=>x.key===key);}
function pageValue(f){return pageOverride(f.key,'draft')||pageOverride(f.key,'published')||f;}
function renderPageFields(){
 const root=byId('page-field-list');root.replaceChildren();
 const q=byId('page-search').value.toLowerCase().trim();
 for(const f of pageData?.fields||[]){
   const value=pageValue(f),label=f.key==='seo-title'?'SEO title':f.key==='seo-description'?'SEO description':f.tag.toUpperCase();
   if(q&&![label,value.el,value.en,f.el,f.en].join(' ').toLowerCase().includes(q))continue;
   const box=document.createElement('article');box.className='project-row';
   const title=document.createElement('strong');title.textContent=label+' · '+(pageOverride(f.key,'draft')?'Draft':pageOverride(f.key,'published')?'Published':'Original');box.append(title);
   const detail=document.createElement('small');detail.textContent=(value.el||value.en).slice(0,160);box.append(detail);
   const b=document.createElement('button');b.type='button';b.textContent='Επιλογή';b.disabled=busy;b.addEventListener('click',()=>selectPageField(f.key));box.append(b);root.append(box);
 }
 if(!root.childElementCount)root.textContent='Δεν βρέθηκαν πεδία.';
}
function selectPageField(key){
 if(pageDirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))return;
 const f=pageField(key);if(!f)return;
 pageSelected=key;pageDirty=false;
 const value=pageValue(f),max=key==='seo-title'?180:key==='seo-description'?500:4000;
 for(const lang of ['el','en']){const el=byId('page-'+lang);el.value=value[lang];el.maxLength=max;el.readOnly=!pageData.writing;}
 byId('page-field-title').textContent=key.startsWith('seo-')?key:f.tag.toUpperCase()+' / '+pageLoaded;
 byId('page-field-note').textContent='Αρχικό πεδίο: '+f.el.slice(0,140)+' · '+(pageOverride(key,'draft')?'Draft revision '+pageOverride(key,'draft').revision:'Χωρίς draft');
 pageEditor.hidden=false;byId('page-preview-box').hidden=true;updateControls();
}
async function loadPage(page=byId('page-picker').value){
 const data=await api('pages-list',{page});
 pageData=data;pageLoaded=page;pageSelected=null;pageDirty=false;pageEditor.hidden=true;byId('page-preview-box').hidden=true;
 byId('page-field-title').textContent='Επιλογή πεδίου';byId('page-field-note').textContent='';
 byId('page-info').textContent=data.fields.length+' επεξεργάσιμα πεδία · '+(data.publishing?'Δημοσίευση ενεργή':data.writing?'Μόνο drafts':'Read only');
 renderPageFields();updateControls();
}
byId('page-load').addEventListener('click',()=>{if(pageDirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))return;run(()=>loadPage());});
byId('page-picker').addEventListener('change',()=>{if(busy||(pageDirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))){byId('page-picker').value=pageLoaded||'index';return;}run(()=>loadPage());});
byId('page-search').addEventListener('input',renderPageFields);
pageEditor.addEventListener('input',()=>{pageDirty=true;byId('page-preview-box').hidden=true;updateControls();});
byId('page-preview').addEventListener('click',()=>{for(const lang of ['el','en'])byId('page-preview-'+lang).textContent=byId('page-'+lang).value;byId('page-preview-box').hidden=false;});
pageEditor.addEventListener('submit',e=>{e.preventDefault();if(!pageData?.writing||!pageSelected||!pageEditor.reportValidity())return;run(async()=>{
 const key=pageSelected,page=pageLoaded,draft={page,key,el:byId('page-el').value,en:byId('page-en').value,expectedRevision:pageOverride(key,'draft')?.revision||0};
 await api('pages-save',{draft});pageDirty=false;await loadPage(page);selectPageField(key);message.textContent='Το draft κειμένου αποθηκεύτηκε.';
});});
byId('page-publish').addEventListener('click',()=>run(async()=>{
 if(!pageData?.publishing||!pageSelected||pageDirty)return;
 const key=pageSelected,page=pageLoaded,d=pageOverride(key,'draft');if(!d)return;
 if(!window.confirm('Δημοσίευση του αποθηκευμένου ελληνικού και αγγλικού κειμένου;'))return;
 compatible();const publication={page,key,draftRevision:d.revision,publishedRevision:pageOverride(key,'published')?.revision||0};
 const {id,options}=await api('pages-publish-options',{publication});
 const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('pages-publish',{id,publication,credential:credential.toJSON()});
 await loadPage(page);selectPageField(key);message.textContent='Το κείμενο δημοσιεύτηκε.';
}));
byId('export-pages').addEventListener('click',()=>run(async()=>{
 const pages={};
 for(const option of byId('page-picker').options){const data=await api('pages-list',{page:option.value});pages[option.value]=data.overrides;}
 const blob=new Blob([JSON.stringify({format:'axi-page-overrides-v1',exportedAt:new Date().toISOString(),pages},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-page-overrides-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Το αντίγραφο αλλαγών σελίδων δημιουργήθηκε.';
}));

byId('restore-project').addEventListener('click',()=>run(async()=>{
 if(!writing||editor.hidden||!revision)return;
 const slug=field('slug').value,lang=field('lang').value,pub=find('published',slug,lang);
 if(!pub||!window.confirm('Να αντικατασταθεί το πρόχειρο με το δημοσιευμένο περιεχόμενο; Δεν γίνεται δημοσίευση.'))return;
 const draft=Object.fromEntries(fields.map(k=>[k,pub[k]]));draft.expectedRevision=revision;
 await api('cms-save',{draft});dirty=false;await loadContent();loadEditor(slug,lang);message.textContent='Το draft επανήλθε στο δημοσιευμένο περιεχόμενο. Δεν έγινε publish.';
}));
function appearanceValues(){return Object.fromEntries(appearanceKeys.map(k=>[k,byId('appearance-'+k).value]));}
function previewAppearance(){
 const preview=byId('appearance-preview');
 for(const [k,v] of Object.entries(appearanceValues()))preview.dataset[k]=v;
 preview.dataset.theme=byId('appearance-theme').value;
}
function setAppearance(value){for(const k of appearanceKeys)byId('appearance-'+k).value=value[k];previewAppearance();}
function resetAppearance(){
 appearanceData=null;appearanceDirty=false;byId('appearance-form').hidden=true;byId('appearance-state').textContent='Φόρτωση...';byId('appearance-theme').value='dark';setAppearance(appearanceDefaults);
}
async function loadAppearance(){
 const data=await api('appearance-list');appearanceData=data;appearanceDirty=false;
 setAppearance(data.draft?.settings||data.published?.settings||appearanceDefaults);
 for(const k of appearanceKeys)byId('appearance-'+k).disabled=!data.writing;
 byId('appearance-form').hidden=false;
 byId('appearance-state').textContent=(data.publishing?'Δημοσίευση ενεργή':data.writing?'Μόνο drafts':'Read only')+' · '+(data.draft?'Draft revision '+data.draft.revision:'Χωρίς draft')+' · '+(data.published?'Published revision '+data.published.revision:'Αρχική εμφάνιση');
 updateControls();
}
byId('appearance-form').addEventListener('input',()=>{appearanceDirty=true;previewAppearance();updateControls();});
byId('appearance-theme').addEventListener('change',previewAppearance);
byId('appearance-default').addEventListener('click',()=>{if(!appearanceData?.writing)return;setAppearance(appearanceDefaults);appearanceDirty=true;updateControls();});
byId('appearance-reload').addEventListener('click',()=>{if(!appearanceDirty||window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))run(loadAppearance);});
byId('appearance-form').addEventListener('submit',e=>{e.preventDefault();if(!appearanceData?.writing)return;run(async()=>{
 await api('appearance-save',{draft:{settings:appearanceValues(),expectedRevision:appearanceData.draft?.revision||0}});await loadAppearance();message.textContent='Το draft εμφάνισης αποθηκεύτηκε.';
});});
byId('appearance-publish').addEventListener('click',()=>run(async()=>{
 if(!appearanceData?.publishing||appearanceDirty||!appearanceData.draft)return;
 if(!window.confirm('Δημοσίευση των αποθηκευμένων ρυθμίσεων εμφάνισης;'))return;
 compatible();const publication={draftRevision:appearanceData.draft.revision,publishedRevision:appearanceData.published?.revision||0};
 const {id,options}=await api('appearance-publish-options',{publication});
 const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('appearance-publish',{id,publication,credential:credential.toJSON()});await loadAppearance();message.textContent='Η εμφάνιση δημοσιεύτηκε.';
}));
byId('export-appearance').addEventListener('click',()=>run(async()=>{
 const data=await api('appearance-list');const blob=new Blob([JSON.stringify({format:'axi-appearance-v1',draft:data.draft,published:data.published},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-appearance.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}));
resetAppearance();

function resetLayout(){
 layoutData=null;layoutItems=[];layoutPage=null;layoutDirty=false;dragId=null;
 byId('layout-page').value='index';byId('layout-device').value='desktop';
 byId('layout-list').replaceChildren();byId('layout-preview').replaceChildren();byId('layout-state').textContent='Επίλεξε σελίδα.';
}
function layoutMove(id,target){
 if(!layoutData?.writing||busy||id===target)return;
 const from=layoutItems.findIndex(x=>x.id===id),to=layoutItems.findIndex(x=>x.id===target);
 if(from<1||to<1)return;
 const [item]=layoutItems.splice(from,1);layoutItems.splice(to,0,item);layoutDirty=true;renderLayout();
}
function renderLayout(){
 const list=byId('layout-list'),preview=byId('layout-preview');list.replaceChildren();preview.replaceChildren();
 preview.dataset.device=byId('layout-device').value;
 const canEdit=!!layoutData?.writing&&!busy;
 for(const [i,item] of layoutItems.entries()){
   const section=layoutData.sections.find(s=>s.id===item.id),row=document.createElement('article');
   row.className='layout-row';row.dataset.hidden=String(!item.visible);row.draggable=canEdit&&!section.fixed;
   const name=document.createElement('strong');name.textContent=(section.fixed?'🔒 ':'⠿ ')+section.el;row.append(name);
   const actions=document.createElement('div');actions.className='layout-actions';
   for(const [symbol,offset] of [['↑',-1],['↓',1]]){
     const b=document.createElement('button');b.type='button';b.textContent=symbol;b.setAttribute('aria-label',(offset<0?'Μετακίνηση πάνω: ':'Μετακίνηση κάτω: ')+section.el);
     b.disabled=!canEdit||i===0||i+offset<1||i+offset>=layoutItems.length;
     b.addEventListener('click',()=>{const target=layoutItems[i+offset];if(target){layoutMove(item.id,target.id);list.querySelector('[data-id="'+item.id+'"] button:not(:disabled)')?.focus();}});actions.append(b);
   }
   const toggle=document.createElement('button');toggle.type='button';toggle.textContent=item.visible?'Απόκρυψη':'Εμφάνιση';toggle.disabled=!canEdit||section.fixed;toggle.addEventListener('click',()=>{if(!layoutData?.writing||busy||section.fixed)return;item.visible=!item.visible;layoutDirty=true;renderLayout();});actions.append(toggle);row.append(actions);row.dataset.id=item.id;
   row.addEventListener('dragstart',e=>{if(!canEdit||section.fixed){e.preventDefault();return;}dragId=item.id;e.dataTransfer.setData('text/plain',item.id);e.dataTransfer.effectAllowed='move';});
   row.addEventListener('dragover',e=>{if(dragId&&i>0&&canEdit){e.preventDefault();e.dataTransfer.dropEffect='move';}});
   row.addEventListener('drop',e=>{e.preventDefault();if(dragId)layoutMove(dragId,item.id);dragId=null;});
   row.addEventListener('dragend',()=>{dragId=null;});list.append(row);
   if(item.visible){const p=document.createElement('div');p.className='layout-block';p.textContent=section.el;preview.append(p);}
 }
 updateControls();
}
async function loadLayout(page=byId('layout-page').value){
 const data=await api('layout-list',{page});layoutData=data;layoutPage=page;layoutDirty=false;
 layoutItems=(data.draft?.items||data.published?.items||data.sections.map(s=>({id:s.id,visible:true}))).map(x=>({...x}));
 byId('layout-page').value=page;
 byId('layout-state').textContent=(data.publishing?'Δημοσίευση ενεργή':data.writing?'Μόνο drafts':'Read only')+' · '+(data.draft?'Draft revision '+data.draft.revision:'Χωρίς draft');
 renderLayout();
}
function reloadLayout(){if(layoutDirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;')){byId('layout-page').value=layoutPage||'index';return;}run(()=>loadLayout());}
byId('layout-load').addEventListener('click',reloadLayout);byId('layout-page').addEventListener('change',()=>{if(busy){byId('layout-page').value=layoutPage||'index';return;}reloadLayout();});
byId('layout-device').addEventListener('change',renderLayout);
byId('layout-reset').addEventListener('click',()=>{if(!layoutData?.writing||busy)return;layoutItems=layoutData.sections.map(s=>({id:s.id,visible:true}));layoutDirty=true;renderLayout();});
byId('layout-save').addEventListener('click',()=>run(async()=>{
 if(!layoutData?.writing)return;const page=layoutPage;
 await api('layout-save',{draft:{page,items:layoutItems,expectedRevision:layoutData.draft?.revision||0}});
 await loadLayout(page);message.textContent='Η διάταξη αποθηκεύτηκε ως draft.';
}));
byId('layout-publish').addEventListener('click',()=>run(async()=>{
 if(!layoutData?.publishing||layoutDirty||!layoutData.draft)return;
 if(!window.confirm('Δημοσίευση της αποθηκευμένης διάταξης;'))return;
 compatible();const page=layoutPage,publication={page,draftRevision:layoutData.draft.revision,publishedRevision:layoutData.published?.revision||0};
 const {id,options}=await api('layout-publish-options',{publication});const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('layout-publish',{id,publication,credential:credential.toJSON()});await loadLayout(page);message.textContent='Η διάταξη δημοσιεύτηκε.';
}));
byId('export-layout').addEventListener('click',()=>run(async()=>{
 const pages={};for(const page of ['index','about','gallery']){const d=await api('layout-list',{page});pages[page]={draft:d.draft,published:d.published};}
 const blob=new Blob([JSON.stringify({format:'axi-layout-v1',pages},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-layout.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}));
resetLayout();

function builderRow(stage){return builderData?.rows.find(r=>r.slug===builderSlug&&r.stage===stage);}
function clearBuilderFrame(){builderPreviewEpoch++;const f=byId('builder-frame');f.removeAttribute('srcdoc');byId('builder-frame-wrap').hidden=true;}
function resetBuilder(){
 builderHistory.clear();renderBuilderHistory();
 clearBuilderFrame();
 builderSelected=null;byId('builder-selection').textContent='Δεν έχει επιλεγεί στοιχείο.';
 builderData=null;builderBlocks=[];builderSlug='';builderDirty=false;builderDrag=-1;
 byId('builder-form').reset();byId('builder-picker').replaceChildren(new Option('Νέα σελίδα',''));byId('builder-blocks').replaceChildren();byId('builder-preview').replaceChildren();byId('builder-state').textContent='';
}
function resetMedia(){mediaData=null;mediaUploadEnabled=false;byId('media-upload-form').hidden=true;byId('media-upload-form').reset();byId('media-upload-note').textContent='';byId('media-grid').replaceChildren();byId('media-search').value='';byId('media-kind').value='';byId('media-count').textContent='';}
const builderDesignDefaults={columns:'one',spacing:'normal',width:'original',motion:'none'};
function builderValue(){
 const pair=k=>Object.fromEntries(['el','en'].map(l=>[l,byId('builder-'+k+'-'+l).value]));
 return {title:pair('title'),description:pair('description'),blocks:builderBlocks,design:Object.fromEntries(Object.keys(builderDesignDefaults).map(k=>[k,byId('builder-'+k).value]))};
}
function builderSnapshot(){return {slug:byId('builder-slug').value,settings:builderValue()};}
function renderBuilderHistory(){
 const el=byId('builder-history');el.replaceChildren();
 for(const h of builderHistory.list()){const option=new Option(h.label,h.index);option.selected=h.current;el.append(option);}
 byId('builder-history-note').textContent=builderHistory.dirty?'Μη αποθηκευμένες αλλαγές · έως 50 καταστάσεις.':'Δεν υπάρχουν μη αποθηκευμένες αλλαγές. Το ιστορικό μηδενίζεται μετά την αποθήκευση ή την αλλαγή σελίδας.';
}
function recordBuilder(label){
 builderHistory.record(builderSnapshot(),label);builderDirty=builderHistory.dirty;renderBuilderHistory();
}
function applyBuilderSnapshot(snapshot){
 if(!snapshot)return;
 clearBuilderFrame();const s=snapshot.settings;
 byId('builder-slug').value=snapshot.slug;
 for(const k of ['title','description'])for(const l of ['el','en'])byId('builder-'+k+'-'+l).value=s[k][l];
 for(const [k,v] of Object.entries(builderDesignDefaults))byId('builder-'+k).value=s.design?.[k]||v;
 builderBlocks=s.blocks.map(b=>({...b,text:{...b.text}}));builderSelected=null;
 builderDirty=builderHistory.dirty;renderBuilderHistory();renderBuilderBlocks();
}
function selectVisualBlock(block,focus=false){
 if(!builderBlocks.includes(block))return;
 builderSelected=block;syncVisualSelection();
 if(focus){const row=byId('builder-blocks').children[builderBlocks.indexOf(block)];row?.scrollIntoView({block:'nearest'});row?.querySelector('input,textarea,select')?.focus({preventScroll:true});}
}
function syncVisualSelection(){
 const index=builderBlocks.indexOf(builderSelected);
 byId('builder-selection').textContent=index<0?'Δεν έχει επιλεγεί στοιχείο.':'Επιλεγμένο στοιχείο '+(index+1)+' · '+builderSelected.type;
 [...byId('builder-blocks').children].forEach((row,i)=>row.dataset.selected=String(i===index));
 byId('builder-preview').querySelectorAll('[data-block-index]').forEach(row=>{const selected=Number(row.dataset.blockIndex)===index;row.dataset.selected=String(selected);row.querySelector('button')?.setAttribute('aria-pressed',String(selected));});
}
function previewBuilder(){
 const root=byId('builder-preview'),lang=byId('builder-lang').value,s=builderValue();root.replaceChildren();root.dataset.device=byId('builder-device').value;
 for(const [k,v] of Object.entries(s.design))root.dataset[k]=v;
 const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 add(root,'h2',s.title[lang]||'—');add(root,'p',s.description[lang]);
 const blocks=document.createElement('div');blocks.className='builder-preview-grid';root.append(blocks);
 for(const [i,b] of s.blocks.entries()){
  const block=document.createElement('div');block.className='builder-preview-block';block.dataset.align=b.align||'start';block.dataset.span=b.span||'full';block.dataset.surface=b.surface||'plain';block.dataset.padding=b.padding||'none';block.dataset.size=b.size||'normal';block.dataset.tone=b.tone||'inherit';block.dataset.mobile=b.mobile||'inherit';block.dataset.radius=b.radius||'original';block.dataset.blockIndex=String(i);blocks.append(block);
  const pick=document.createElement('button');pick.type='button';pick.className='builder-pick';pick.textContent=(i+1)+' · '+b.type;pick.setAttribute('aria-label','Επεξεργασία block '+(i+1));pick.addEventListener('click',()=>selectVisualBlock(b,true));block.append(pick);
  block.addEventListener('click',e=>{if(e.target!==pick)selectVisualBlock(b,true);});
  block.draggable=!!builderData?.writing&&!busy;
  block.addEventListener('dragstart',e=>{if(!builderData?.writing||busy){e.preventDefault();return;}builderDrag=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move';});
  block.addEventListener('dragover',e=>{if(builderDrag>=0&&builderData?.writing&&!busy)e.preventDefault();});
  block.addEventListener('drop',e=>{e.preventDefault();moveBlock(builderDrag,i);builderDrag=-1;});
  block.addEventListener('dragend',()=>{builderDrag=-1;});
  if(b.type==='image'&&builderData?.media.some(m=>m.kind==='image'&&m.path===b.path)){
   const img=document.createElement('img');img.src=b.path;img.alt=b.text[lang];img.loading='lazy';block.append(img);add(block,'small',b.text[lang]);
  }else if(b.type==='image')add(block,'p','[Image]');
  else if(b.type==='video')add(block,'p','▶ '+(b.text[lang]||'Video')).className='builder-video-placeholder';
  else if(b.type==='code'){const pre=add(block,'pre','');add(pre,'code',b.text[lang]||'—');}
  else add(block,b.type==='heading'?'h3':b.type==='quote'?'blockquote':'p',b.text[lang]||'—').className=['button','pdf'].includes(b.type)?'builder-button-preview':'';
 }
 syncVisualSelection();
}
function builderChanged(){if(!builderData?.writing||busy)return;clearBuilderFrame();recordBuilder('Επεξεργασία');previewBuilder();updateControls();}
function moveBlock(from,to){
 if(!builderData?.writing||busy||from<0||to<0||from>=builderBlocks.length||to>=builderBlocks.length||from===to)return;
 const [b]=builderBlocks.splice(from,1);builderBlocks.splice(to,0,b);builderSelected=b;clearBuilderFrame();recordBuilder('Μετακίνηση block');renderBuilderBlocks();
}
function renderBuilderBlocks(){
 const root=byId('builder-blocks');root.replaceChildren();
 for(const [i,b] of builderBlocks.entries()){
  const row=document.createElement('div');row.className='builder-block';row.draggable=!!builderData?.writing;
  const h=document.createElement('strong');h.textContent=(i+1)+' · '+b.type;row.append(h);row.addEventListener('focusin',()=>selectVisualBlock(b));
  for(const [label,action,disabled] of [['↑',()=>moveBlock(i,i-1),i===0],['↓',()=>moveBlock(i,i+1),i===builderBlocks.length-1],['Αντίγραφο',()=>{if(builderBlocks.length>=12)return;const copy={...b,text:{...b.text}};builderBlocks.splice(i+1,0,copy);builderSelected=copy;clearBuilderFrame();recordBuilder('Αντιγραφή block');renderBuilderBlocks();},builderBlocks.length>=12],['Αφαίρεση',()=>{builderBlocks.splice(i,1);if(builderSelected===b)builderSelected=builderBlocks[Math.min(i,builderBlocks.length-1)]||null;clearBuilderFrame();recordBuilder('Αφαίρεση block');renderBuilderBlocks();},false]]){
   const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.disabled=disabled||!builderData?.writing;btn.addEventListener('click',()=>{if(!busy&&builderData?.writing)action();});row.append(btn);
  }
  for(const lang of ['el','en']){
   const label=document.createElement('label');label.textContent=lang.toUpperCase();const input=document.createElement(['text','quote','code'].includes(b.type)?'textarea':'input');input.required=true;input.maxLength=['text','quote','code'].includes(b.type)?2000:150;input.value=b.text[lang];input.readOnly=!builderData?.writing;input.addEventListener('input',()=>{b.text[lang]=input.value;builderChanged();});label.append(input);row.append(label);
  }
  if(['image','button','pdf','video'].includes(b.type)){
   const label=document.createElement('label');label.textContent=b.type==='button'?'Εσωτερική διαδρομή ή PDF':'Αρχείο βιβλιοθήκης';const input=document.createElement(b.type==='button'?'input':'select');input.required=true;input.disabled=!builderData?.writing;
   if(b.type!=='button'){input.append(new Option('Επιλογή αρχείου',''));for(const m of builderData.media.filter(m=>m.kind===b.type))input.append(new Option(m.path,m.path));}else{input.placeholder='/contact';input.maxLength=240;}
   input.value=b.path||'';input.addEventListener('input',()=>{b.path=input.value;builderChanged();});label.append(input);row.append(label);
  }
  for(const [key,label,values,def] of [['align','Στοίχιση',['start','center','end'],'start'],['span','Πλάτος block',['full','half'],'full'],['surface','Επιφάνεια',['plain','panel','accent'],'plain'],['padding','Εσωτερική απόσταση',['none','compact','roomy'],'none'],['size','Μέγεθος κειμένου',['normal','small','large'],'normal'],['tone','Χρώμα κειμένου',['inherit','green','cyan','amber','violet'],'inherit'],['mobile','Στοίχιση κινητού',['inherit','center'],'inherit'],['radius','Γωνίες',['original','square','round'],'original']]){
   const lab=document.createElement('label');lab.textContent=label;const select=document.createElement('select');for(const v of values)select.append(new Option(v,v));select.value=b[key]||def;select.disabled=!builderData?.writing;select.addEventListener('change',()=>{b[key]=select.value;builderChanged();});lab.append(select);row.append(lab);
  }
  row.addEventListener('dragstart',e=>{if(!builderData?.writing||busy||['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName)){e.preventDefault();return;}builderDrag=i;e.dataTransfer.setData('text/plain',String(i));});
  row.addEventListener('dragover',e=>{if(builderDrag>=0)e.preventDefault();});row.addEventListener('drop',e=>{e.preventDefault();moveBlock(builderDrag,i);builderDrag=-1;});row.addEventListener('dragend',()=>{builderDrag=-1;});root.append(row);
 }
 previewBuilder();updateControls();
}
function selectBuilder(slug){
 clearBuilderFrame();
 builderSelected=null;builderSlug=slug;builderDirty=false;byId('builder-picker').value=slug;
 const r=builderRow('draft')||builderRow('published'),s=r?.settings||{title:{el:'',en:''},description:{el:'',en:''},blocks:[]};
 byId('builder-slug').value=slug;byId('builder-slug').readOnly=!!slug||!builderData.writing;
 for(const k of ['title','description'])for(const l of ['el','en']){const el=byId('builder-'+k+'-'+l);el.value=s[k][l];el.readOnly=!builderData.writing;}
 for(const [k,v] of Object.entries(builderDesignDefaults)){const el=byId('builder-'+k);el.value=s.design?.[k]||v;el.disabled=!builderData.writing;}
 builderBlocks=s.blocks.map(b=>({...b,text:{...b.text}}));builderHistory.reset(builderSnapshot());renderBuilderHistory();byId('builder-state').textContent=(builderData.publishing?'Δημοσίευση ενεργή':builderData.writing?'Μόνο drafts':'Read only')+' · '+(r?'Revision '+r.revision:'Νέα σελίδα')+' · '+(builderRow('draft')?.withdrawn?'Αρχειοθετημένο draft':builderRow('draft')?'Ενεργό draft':'Χωρίς draft')+' · '+(builderRow('published')?.withdrawn?'Αποσυρμένο':builderRow('published')?'Δημοσιευμένο':'Μη δημοσιευμένο');renderBuilderBlocks();
}
async function loadBuilder(slug=builderSlug){
 builderData=await api('builder-list');const picker=byId('builder-picker');picker.replaceChildren(new Option('Νέα σελίδα',''));
 for(const id of [...new Set(builderData.rows.map(r=>r.slug))])picker.append(new Option(id,id));
 selectBuilder(builderData.rows.some(r=>r.slug===slug)?slug:'');
}
byId('builder-picker').addEventListener('change',()=>{if(busy||builderDirty&&!window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;')){byId('builder-picker').value=builderSlug;return;}selectBuilder(byId('builder-picker').value);});
byId('builder-load').addEventListener('click',()=>{if(!builderDirty||window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))run(()=>loadBuilder());});
for(const k of ['slug','title-el','title-en','description-el','description-en'])byId('builder-'+k).addEventListener('input',builderChanged);
byId('builder-lang').addEventListener('change',()=>{clearBuilderFrame();previewBuilder();});byId('builder-device').addEventListener('change',()=>{byId('builder-frame-wrap').dataset.device=byId('builder-device').value;previewBuilder();});byId('builder-theme').addEventListener('change',clearBuilderFrame);
for(const k of Object.keys(builderDesignDefaults))byId('builder-'+k).addEventListener('change',builderChanged);
byId('builder-add').addEventListener('click',()=>{if(!builderData?.writing||busy||builderBlocks.length>=12)return;const type=byId('builder-type').value;builderBlocks.push({type,text:{el:'',en:''},...(['image','button','pdf','video'].includes(type)?{path:''}:{})});builderSelected=builderBlocks.at(-1);clearBuilderFrame();recordBuilder('Προσθήκη block');renderBuilderBlocks();});
byId('builder-form').addEventListener('submit',e=>{e.preventDefault();if(!builderData?.writing)return;run(async()=>{
 const slug=byId('builder-slug').value;
 if(!builderSlug&&builderData.rows.some(r=>r.slug===slug))throw Error('conflict');
 await api('builder-save',{draft:{slug,settings:builderValue(),expectedRevision:builderRow('draft')?.revision||0}});await loadBuilder(slug);message.textContent='Η νέα σελίδα αποθηκεύτηκε ως draft.';
});});
byId('builder-publish').addEventListener('click',()=>run(async()=>{
 if(!builderData?.publishing||builderDirty||!builderRow('draft')||builderRow('draft').withdrawn)return;if(!window.confirm('Δημοσίευση της αποθηκευμένης σελίδας;'))return;compatible();
 const publication={slug:builderSlug,draftRevision:builderRow('draft').revision,publishedRevision:builderRow('published')?.revision||0};
 const {id,options}=await api('builder-publish-options',{publication});const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('builder-publish',{id,publication,credential:credential.toJSON()});await loadBuilder(builderSlug);message.textContent='Η σελίδα δημοσιεύτηκε στο /p/'+builderSlug;
}));
function renderMedia(){
 const root=byId('media-grid');root.replaceChildren();const q=byId('media-search').value.toLowerCase(),kind=byId('media-kind').value;
 const found=(mediaData||[]).filter(m=>(!kind||m.kind===kind)&&m.path.toLowerCase().includes(q));
 byId('media-count').textContent=found.length+' αρχεία · εμφανίζονται έως 100 ανά αναζήτηση';
 for(const m of found.slice(0,100)){
  const card=document.createElement('article');card.className='panel media-card';
  if(m.kind==='image'){const img=document.createElement('img');img.src=m.path;img.alt='';img.loading='lazy';card.append(img);}
  const title=document.createElement('strong');title.textContent=m.path.split('/').pop();card.append(title);
  const a=document.createElement('a');a.href=m.path;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Προβολή';card.append(a);
  const input=document.createElement('input');input.readOnly=true;input.value=m.path;input.setAttribute('aria-label','Διαδρομή αρχείου');input.addEventListener('focus',()=>input.select());card.append(input);root.append(card);
 }
}
async function loadMedia(){const data=await api('media-list');mediaData=data.media;mediaUploadEnabled=data.uploadEnabled===true;byId('media-upload-form').hidden=!mediaUploadEnabled;byId('media-upload-note').textContent=mediaUploadEnabled?'Μέχρι 80 εικόνες / 16 MiB συνολικά.':'Το upload δεν έχει ενεργοποιηθεί.';if(builderData)builderData.media=mediaData;renderMedia();updateControls();}
byId('media-load').addEventListener('click',()=>run(loadMedia));byId('media-search').addEventListener('input',renderMedia);byId('media-kind').addEventListener('change',renderMedia);
byId('export-builder').addEventListener('click',()=>run(async()=>{
 const data=await api('builder-list');const blob=new Blob([JSON.stringify({format:'axi-builder-v1',rows:data.rows},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-builder.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}));
resetBuilder();resetMedia();

const originalNavigation={links:[{path:'/',en:'Home',el:'Αρχική'},{path:'/software',en:'Software',el:'Software'},{path:'/hardware',en:'Hardware',el:'Hardware'},{path:'/about',en:'About',el:'Σχετικά'},{path:'/explore',en:'Explore',el:'Εξερεύνηση'},{path:'/contact',en:'Contact',el:'Επικοινωνία'}],footer:{el:'AXI / Developer & Maker',en:'AXI / Developer & Maker'}};
function resetNavigation(){
 navigationData=null;navigationLinks=[];navigationDirty=false;byId('navigation-form').reset();byId('navigation-form').hidden=true;byId('navigation-links').replaceChildren();byId('navigation-preview-links').replaceChildren();byId('navigation-preview-footer').textContent='';byId('navigation-state').textContent='Φόρτωση...';
}
function navigationValue(){return {links:navigationLinks,footer:{el:byId('navigation-el').value,en:byId('navigation-en').value}};}
function previewNavigation(){
 const lang=byId('navigation-lang').value,root=byId('navigation-preview-links');root.replaceChildren();
 for(const a of navigationLinks){const span=document.createElement('span');span.textContent=a[lang]||'—';root.append(span);}
 byId('navigation-preview-footer').textContent=byId('navigation-'+lang).value;
}
function navigationChanged(){navigationDirty=true;previewNavigation();updateControls();}
function renderNavigation(){
 const root=byId('navigation-links');root.replaceChildren();
 const edit=!!navigationData?.writing&&!busy;
 for(const [i,a] of navigationLinks.entries()){
  const row=document.createElement('div');row.className='builder-block';
  for(const [label,key] of [['Διαδρομή','path'],['EL','el'],['EN','en']]){
   const lab=document.createElement('label');lab.textContent=label;const input=document.createElement('input');input.required=true;input.maxLength=key==='path'?70:60;input.value=a[key];input.readOnly=!edit||(key==='path'&&a.path==='/');input.addEventListener('input',()=>{a[key]=input.value;navigationChanged();});lab.append(input);row.append(lab);
  }
  for(const [label,action,disabled] of [['↑',()=>{[navigationLinks[i-1],navigationLinks[i]]=[navigationLinks[i],navigationLinks[i-1]];},i===0],['↓',()=>{[navigationLinks[i+1],navigationLinks[i]]=[navigationLinks[i],navigationLinks[i+1]];},i===navigationLinks.length-1],['Αφαίρεση',()=>navigationLinks.splice(i,1),a.path==='/']]){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled||!edit;b.addEventListener('click',()=>{if(busy||!navigationData?.writing)return;action();navigationDirty=true;renderNavigation();});row.append(b);
  }root.append(row);
 }
 previewNavigation();updateControls();
}
function setNavigation(s){
 navigationLinks=s.links.map(x=>({...x}));for(const l of ['el','en']){const el=byId('navigation-'+l);el.value=s.footer[l];el.readOnly=!navigationData?.writing;}renderNavigation();
}
async function loadNavigation(){
 navigationData=await api('navigation-list');navigationDirty=false;setNavigation(navigationData.draft?.settings||navigationData.published?.settings||originalNavigation);
 byId('navigation-form').hidden=false;byId('navigation-state').textContent=(navigationData.publishing?'Δημοσίευση ενεργή':navigationData.writing?'Μόνο drafts':'Read only')+' · '+(navigationData.draft?'Draft revision '+navigationData.draft.revision:'Χωρίς draft');
}
byId('navigation-add').addEventListener('click',()=>{if(busy||!navigationData?.writing||navigationLinks.length>=10)return;navigationLinks.push({path:'',el:'',en:''});navigationDirty=true;renderNavigation();});
byId('navigation-reset').addEventListener('click',()=>{if(busy||!navigationData?.writing)return;navigationDirty=true;setNavigation(originalNavigation);});
byId('navigation-load').addEventListener('click',()=>{if(!navigationDirty||window.confirm('Να απορριφθούν οι μη αποθηκευμένες αλλαγές;'))run(loadNavigation);});
for(const l of ['el','en'])byId('navigation-'+l).addEventListener('input',navigationChanged);
byId('navigation-lang').addEventListener('change',previewNavigation);
byId('navigation-form').addEventListener('submit',e=>{e.preventDefault();if(!navigationData?.writing)return;run(async()=>{
 await api('navigation-save',{draft:{settings:navigationValue(),expectedRevision:navigationData.draft?.revision||0}});await loadNavigation();message.textContent='Το μενού αποθηκεύτηκε ως draft.';
});});
byId('navigation-publish').addEventListener('click',()=>run(async()=>{
 if(!navigationData?.publishing||navigationDirty||!navigationData.draft)return;if(!window.confirm('Δημοσίευση του αποθηκευμένου μενού;'))return;compatible();
 const publication={draftRevision:navigationData.draft.revision,publishedRevision:navigationData.published?.revision||0};
 const {id,options}=await api('navigation-publish-options',{publication});const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('navigation-publish',{id,publication,credential:credential.toJSON()});await loadNavigation();message.textContent='Το μενού δημοσιεύτηκε.';
}));
byId('export-navigation').addEventListener('click',()=>run(async()=>{
 const data=await api('navigation-list'),blob=new Blob([JSON.stringify({format:'axi-navigation-v1',draft:data.draft,published:data.published},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='axi-navigation.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}));
resetNavigation();

async function lifecycleBuilder(operation){
 const row=builderRow(operation==='archive-draft'?'draft':'published');
 if(!row||row.withdrawn||builderDirty||!builderData?.writing||operation==='withdraw-page'&&!builderData.publishing)return;
 if(!window.confirm(operation==='archive-draft'?'Αρχειοθέτηση του draft χωρίς διαγραφή;':'Απόσυρση της δημοσιευμένης σελίδας; Θα πάψει να είναι δημόσια διαθέσιμη.'))return;
 compatible();const publication={slug:builderSlug,operation,revision:row.revision};
 const {id,options}=await api('builder-lifecycle-options',{publication});
 const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
 await api('builder-lifecycle',{id,publication,credential:credential.toJSON()});await loadBuilder(builderSlug);
 message.textContent=operation==='archive-draft'?'Το draft αρχειοθετήθηκε.':'Η σελίδα αποσύρθηκε. Το περιεχόμενο διατηρήθηκε.';
}
byId('builder-archive').addEventListener('click',()=>run(()=>lifecycleBuilder('archive-draft')));
byId('builder-withdraw').addEventListener('click',()=>run(()=>lifecycleBuilder('withdraw-page')));
byId('builder-recover').addEventListener('click',()=>run(async()=>{
 const row=builderRow('draft');if(!row?.withdrawn||!builderData?.writing||builderDirty)return;
 if(!window.confirm('Επαναφορά του αρχειοθετημένου draft;'))return;
 await api('builder-save',{draft:{slug:builderSlug,settings:row.settings,expectedRevision:row.revision}});
 await loadBuilder(builderSlug);message.textContent='Το draft επανήλθε χωρίς δημοσίευση.';
}));
byId('builder-render').addEventListener('click',()=>run(async()=>{
 if(!builderData)return;
 const slug=byId('builder-slug').value,settings=builderValue(),lang=byId('builder-lang').value,theme=byId('builder-theme').value;
 const epoch=++builderPreviewEpoch;
 const {html}=await api('builder-preview',{slug,settings,lang,theme});
 if(epoch!==builderPreviewEpoch)return;
 const wrap=byId('builder-frame-wrap');wrap.dataset.device=byId('builder-device').value;byId('builder-frame').srcdoc=html;wrap.hidden=false;
 message.textContent='Ιδιωτική προεπισκόπηση. Δεν έγινε δημοσίευση.';
}));

async function compressMedia(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('invalid_image');
 let bitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw Error('invalid_image');}
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error('invalid_image');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('invalid_image');
  for(const max of [1600,1200,800,600]){
   const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const q of [.86,.72,.56]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
    if(blob&&blob.size<=262144)return blob;
   }
  }
  throw Error('invalid_image');
 }finally{bitmap.close();}
}
byId('media-upload-form').addEventListener('submit',e=>{e.preventDefault();if(!mediaUploadEnabled)return;run(async()=>{
 const gen=generation,file=byId('media-file').files[0];
 if(!window.confirm('Μεταφόρτωση συμπιεσμένης εικόνας στη βιβλιοθήκη; Μην ανεβάζεις ευαίσθητα προσωπικά αρχεία.'))return;
 const blob=await compressMedia(file);if(gen!==generation)throw Error('stale');
 const res=await fetch('/api/media',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'image/jpeg'},body:blob});
 const data=await res.json();if(gen!==generation)throw Error('stale');
 if(!res.ok||!data.ok){if(res.status===401)locked();throw Error(data.error||'unavailable');}
 byId('media-upload-form').reset();await loadMedia();message.textContent='Η εικόνα αποθηκεύτηκε ιδιωτικά. Δεν έγινε δημοσίευση.';
});});

function historyAction(action){
 if(busy||!builderData?.writing)return;
 applyBuilderSnapshot(action());
}
byId('builder-undo').addEventListener('click',()=>historyAction(()=>builderHistory.undo()));
byId('builder-redo').addEventListener('click',()=>historyAction(()=>builderHistory.redo()));
byId('builder-history').addEventListener('change',()=>historyAction(()=>builderHistory.jump(Number(byId('builder-history').value))));
byId('builder-template-apply').addEventListener('click',()=>{
 if(busy||!builderData?.writing)return;
 const key=byId('builder-template').value,settings=getTemplate(key);if(!settings)return;
 const current=builderSnapshot();
 if((current.settings.blocks.length||Object.values(current.settings.title).some(Boolean)||Object.values(current.settings.description).some(Boolean))&&!window.confirm('Να αντικατασταστεί το περιεχόμενο του editor με το template; Μπορείς να κάνεις Undo. Το αποθηκευμένο draft δεν αλλάζει μέχρι να πατήσεις Αποθήκευση.'))return;
 const snapshot={slug:current.slug,settings};
 builderHistory.record(snapshot,'Template: '+key);applyBuilderSnapshot(snapshot);
});
document.addEventListener('keydown',e=>{
 if(busy||!builderData?.writing||byId('view-builder').hidden||byId('dashboard').hidden||!(e.ctrlKey||e.metaKey)||e.altKey||e.isComposing)return;
 // Keep native text editing shortcuts while typing.
 if(e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select')||e.target.isContentEditable))return;
 const k=e.key.toLowerCase();
 if(k==='z'&&!e.shiftKey&&builderHistory.canUndo){e.preventDefault();historyAction(()=>builderHistory.undo());}
 else if((k==='y'||k==='z'&&e.shiftKey)&&builderHistory.canRedo){e.preventDefault();historyAction(()=>builderHistory.redo());}
});

function resetVersions(){versionSelection=null;versionCursor=null;byId('versions-list').replaceChildren();byId('version-detail').hidden=true;byId('version-content').textContent='';byId('version-title').textContent='';}
async function loadVersions(before=null){
 resetVersions();const kind=byId('versions-kind').value||null;
 const data=await api('versions-list',{before,kind});versionCursor=data.next;
 const root=byId('versions-list');
 for(const r of data.rows){
  const button=document.createElement('button');button.type='button';button.textContent=[r.kind,r.item,r.subkey,r.stage,'r'+r.revision,r.withdrawn?'Αποσυρμένο':'',r.captured_at].filter(Boolean).join(' · ');
  button.addEventListener('click',()=>run(async()=>{
   versionSelection=(await api('versions-detail',{id:r.id})).version;
   byId('version-title').textContent=button.textContent;
   byId('version-content').textContent=JSON.stringify(versionSelection.content,null,2);
   byId('version-detail').hidden=false;updateControls();
  }));root.append(button);
 }
 if(!data.rows.length)root.textContent='Δεν υπάρχουν εκδόσεις.';
 updateControls();
}
byId('versions-refresh').addEventListener('click',()=>run(()=>loadVersions()));
byId('versions-kind').addEventListener('change',()=>run(()=>loadVersions()));
byId('versions-next').addEventListener('click',()=>{if(versionCursor)run(()=>loadVersions(versionCursor));});
byId('version-restore').addEventListener('click',()=>run(async()=>{
 if(!writing||!versionSelection)return;
 if(dirty||pageDirty||appearanceDirty||layoutDirty||builderDirty||navigationDirty){message.textContent='Αποθήκευσε ή απόρριψε πρώτα τις ανοιχτές μη αποθηκευμένες αλλαγές.';return;}
 const {id,expectedRevision}=versionSelection;
 if(!window.confirm('Αντιγραφή της επιλεγμένης έκδοσης στο τρέχον draft; Η δημοσιευμένη έκδοση δεν αλλάζει.'))return;
 await api('versions-restore',{id,expectedRevision});
 resetNavigation();resetBuilder();resetLayout();resetAppearance();resetPages();editor.reset();editor.hidden=true;byId('preview-box').hidden=true;dirty=false;revision=0;
 await loadContent();await history();await loadVersions();message.textContent='Η έκδοση επανήλθε ως νέο draft.';
}));

let importedTables=null,importPlan=null;
function clearImport(){clearBackupMedia();importedTables=null;importPlan=null;byId('backup-import').hidden=true;for(const id of ['backup-import-table','backup-import-row'])byId(id).replaceChildren();for(const id of ['backup-import-preview','backup-import-status'])byId(id).textContent='';}
function resetBackup(){clearImport();byId('backup-progress').textContent='';byId('backup-file').value='';byId('backup-report').textContent='';byId('backup-report').hidden=true;}
byId('backup-all').addEventListener('click',()=>run(async()=>{
 if(!logged)return;
 if(!window.confirm('Λήψη αντιγράφου που περιλαμβάνει ιδιωτικά drafts και εικόνες; Φύλαξε το αρχείο με ασφάλεια.'))return;
 const gen=generation,progress=byId('backup-progress'),guard=()=>{if(gen!==generation||!logged)throw Error('stale');};
 try{
  const {stamp}=await api('backup-state'),tables={};let total=0,size=0;const encoder=new TextEncoder();
  for(const [index,table] of backupTables.entries()){
   const rows=[];tables[table]=rows;let after=0;
   do{
    const chunk=await api('backup-chunk',{table,after,stamp});guard();
    if(!Array.isArray(chunk.rows)||chunk.next!==null&&(!Number.isSafeInteger(chunk.next)||chunk.next<=after))throw Error('backup_invalid');
    for(const row of chunk.rows){size+=encoder.encode(JSON.stringify(row)).length+1;total++;if(size>MAX_BACKUP||total>MAX_ROWS)throw Error('backup_limit');rows.push(row);}
    progress.textContent=(index+1)+'/'+backupTables.length+' · '+table+' · '+total+' εγγραφές';
    after=chunk.next;
   }while(after!==null);
  }
  if((await api('backup-state')).stamp!==stamp)throw Error('backup_changed');
  const createdAt=new Date().toISOString(),text=await packBackup({createdAt,source:location.hostname,tables});guard();
  const report=await inspectBackup(text);guard();
  const blob=new Blob([text],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='axi-content-backup-'+createdAt.replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  progress.textContent='Αντίγραφο δημιουργήθηκε · '+report.total+' εγγραφές · '+(blob.size/1048576).toFixed(2)+' MiB.';
  message.textContent='Η εξαγωγή ολοκληρώθηκε.';
 }catch(e){if(gen===generation)progress.textContent='Η εξαγωγή δεν ολοκληρώθηκε.';throw e;}
}));
byId('backup-inspect').addEventListener('click',()=>run(async()=>{
 if(!logged)return;clearImport();const gen=generation,file=byId('backup-file').files[0],root=byId('backup-report');root.hidden=true;root.textContent='';
 if(!file)throw Error('backup_invalid');if(file.size>MAX_BACKUP*2+1024)throw Error('backup_limit');
 const report=await inspectBackup(await file.text(),true);if(gen!==generation||!logged)throw Error('stale');
 root.textContent=['Έλεγχος SHA-256: OK','Ημερομηνία: '+report.createdAt,'Σύνολο εγγραφών: '+report.total,...Object.entries(report.counts).map(([k,v])=>k+': '+v),'Εικόνες: '+report.mediaBytes+' bytes','Δεν έγινε εισαγωγή ή αλλαγή στη βάση.'].join('\n');root.hidden=false;showImport(report.tables);
}));

const importableTables=['published_projects','draft_projects','axi_page_content','axi_appearance','axi_layout','axi_builder','axi_navigation'];
function selectedImport(){
 const table=byId('backup-import-table').value,index=byId('backup-import-row').value;
 const row=importableTables.includes(table)&&index!==''?importedTables?.[table]?.[Number(index)]:null;
 return row?{table,row}:null;
}
function importLabel(row){return [row.slug,row.lang,row.page,row.field_key,row.stage,'r'+row.revision].filter(Boolean).join(' · ');}
function updateImportPreview(){
 importPlan=null;const selected=selectedImport();
 byId('backup-import-preview').textContent=selected?JSON.stringify(selected.row,null,2):'';
 byId('backup-import-status').textContent='';updateControls();
}
function updateImportRows(){
 const table=byId('backup-import-table').value,root=byId('backup-import-row');root.replaceChildren();
 for(const [i,row] of (importedTables?.[table]||[]).entries())root.append(new Option(importLabel(row),String(i)));
 updateImportPreview();
}
function showImport(tables){
 importedTables=tables;const root=byId('backup-import-table');root.replaceChildren();
 for(const table of importableTables)if(tables[table].length)root.append(new Option(table+' ('+tables[table].length+')',table));
 byId('backup-import').hidden=!root.options.length;updateImportRows();showBackupMedia();
}
byId('backup-file').addEventListener('change',()=>{clearImport();byId('backup-report').hidden=true;byId('backup-report').textContent='';updateControls();});
byId('backup-import-table').addEventListener('change',updateImportRows);
byId('backup-import-row').addEventListener('change',updateImportPreview);
byId('backup-import-check').addEventListener('click',()=>run(async()=>{
 const selected=selectedImport();if(!selected)return;importPlan=null;
 const result=await api('backup-import-check',selected);
 importPlan={...selected,expectedRevision:result.expectedRevision};
 byId('backup-import-status').textContent=(result.expectedRevision?'Υπάρχον draft r'+result.expectedRevision+' — θα δημιουργηθεί νέα έκδοση.':'Δεν υπάρχει draft — θα δημιουργηθεί νέο.')+(result.writing?'':' Επεξεργασία απενεργοποιημένη.');
 updateControls();
}));
byId('backup-import-save').addEventListener('click',()=>run(async()=>{
 if(!writing||!importPlan)return;
 if(dirty||pageDirty||appearanceDirty||layoutDirty||builderDirty||navigationDirty){message.textContent='Αποθήκευσε ή απόρριψε πρώτα τις ανοιχτές μη αποθηκευμένες αλλαγές.';return;}
 if(!window.confirm('Ανάκτηση της επιλεγμένης εγγραφής ως draft; Η δημοσιευμένη έκδοση δεν αλλάζει.'))return;
 const plan=importPlan;importPlan=null;
 const result=await api('backup-import-draft',plan);
 resetNavigation();resetBuilder();resetLayout();resetAppearance();resetPages();editor.reset();editor.hidden=true;byId('preview-box').hidden=true;dirty=false;revision=0;
 await loadContent();byId('backup-import-status').textContent='Ανακτήθηκε ως draft r'+result.revision+'.';message.textContent='Η ανάκτηση ολοκληρώθηκε.';
}));

function resetAnalytics(){
 for(const id of ['analytics-total','analytics-today','analytics-average'])byId(id).textContent='—';
 for(const id of ['analytics-chart','analytics-daily','analytics-top','analytics-status'])byId(id).replaceChildren();
}
async function loadAnalytics(){
 const days=Number(byId('analytics-days').value),data=await api('analytics-report',{days});
 resetAnalytics();byId('analytics-status').textContent=data.enabled?'Συλλογή ενεργή · ημερομηνίες UTC':'Συλλογή απενεργοποιημένη · εμφανίζονται μόνο ήδη καταγεγραμμένες προβολές.';
 const format=n=>Number(n).toLocaleString('el-GR',{maximumFractionDigits:1});
 byId('analytics-total').textContent=format(data.total);byId('analytics-today').textContent=format(data.today);byId('analytics-average').textContent=format(data.total/days);
 const max=Math.max(1,...data.series.map(x=>x.views)),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 640 200');svg.setAttribute('role','img');svg.setAttribute('aria-label','Ημερήσιες προβολές, μέγιστο '+max);
 const add=(tag,attrs,txt)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(txt!==undefined)el.textContent=txt;svg.append(el);return el;};
 for(let i=0;i<=4;i++){const y=12+i*40;add('line',{x1:42,y1:y,x2:632,y2:y,class:'analytics-gridline'});add('text',{x:3,y:y+4},format(max*(4-i)/4));}
 const w=590/data.series.length;
 for(const [i,row] of data.series.entries()){
  const height=row.views/max*160,bar=add('rect',{x:42+i*w+1,y:172-height,width:Math.max(1,w-2),height,class:'analytics-bar'});
  const title=document.createElementNS(ns,'title');title.textContent=row.day+': '+row.views;bar.append(title);
  const tr=document.createElement('tr');for(const v of [row.day,format(row.views)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}byId('analytics-daily').append(tr);
 }
 add('text',{x:42,y:192},data.series[0].day);add('text',{x:632,y:192,'text-anchor':'end'},data.series.at(-1).day);
 byId('analytics-chart').append(svg);
 const top=byId('analytics-top');if(!data.top.length)top.textContent='Δεν έχουν καταγραφεί προβολές.';
 for(const row of data.top){const item=document.createElement('div');item.className='analytics-rank';const label=document.createElement('span');label.textContent=row.path;const value=document.createElement('strong');value.textContent=format(row.views);const bar=document.createElement('progress');bar.max=Math.max(1,data.top[0].views);bar.value=row.views;bar.setAttribute('aria-label',row.path+' '+row.views+' προβολές');item.append(label,value,bar);top.append(item);}
}
byId('analytics-refresh').addEventListener('click',()=>run(loadAnalytics));byId('analytics-days').addEventListener('change',()=>run(loadAnalytics));

function selectedBackupMedia(){
 const index=byId('backup-media-row').value;return index!==''?importedTables?.axi_media?.[Number(index)]||null:null;
}
function clearBackupMedia(){
 byId('backup-media-restore').hidden=true;byId('backup-media-row').replaceChildren();byId('backup-media-preview').removeAttribute('src');byId('backup-media-preview').hidden=true;byId('backup-media-status').textContent='';
}
function previewBackupMedia(){
 const row=selectedBackupMedia(),img=byId('backup-media-preview');
 img.hidden=!row;img.removeAttribute('src');if(row)img.src='data:image/jpeg;base64,'+row.image_base64;
 byId('backup-media-status').textContent='';updateControls();
}
function showBackupMedia(){
 clearBackupMedia();const root=byId('backup-media-row');
 for(const [i,row] of (importedTables?.axi_media||[]).entries())root.append(new Option(row.id.slice(0,16)+'… · '+row.bytes+' bytes',String(i)));
 byId('backup-media-restore').hidden=!root.options.length;previewBackupMedia();
}
byId('backup-media-row').addEventListener('change',previewBackupMedia);
byId('backup-media-save').addEventListener('click',()=>run(async()=>{
 if(!writing)return;const row=selectedBackupMedia();if(!row)return;
 const gen=generation;
 if(!window.confirm('Ανάκτηση της αρχικής εικόνας; Αν χρησιμοποιείται ήδη σε δημοσιευμένη σελίδα, μπορεί να γίνει ξανά δημόσια διαθέσιμη.'))return;
 const bytes=Uint8Array.from(atob(row.image_base64),x=>x.charCodeAt(0));
 const res=await fetch('/api/media?restore='+row.id,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'image/jpeg'},body:bytes});
 const data=await res.json();if(gen!==generation||!logged)throw Error('stale');
 if(!res.ok||!data.ok){if(res.status===401)locked();throw Error(res.status===404?'media_disabled':data.error||'unavailable');}
 if(data.path!=='/api/media?id='+row.id||data.bytes!==row.bytes)throw Error('backup_checksum');
 await loadMedia();if(gen!==generation||!logged)throw Error('stale');
 byId('backup-media-status').textContent='Η εικόνα ανακτήθηκε με τον αρχικό κωδικό της.';message.textContent='Ανάκτηση εικόνας ολοκληρώθηκε.';
}));

function resetRelease(){for(const id of ['release-summary','release-modules','release-extra','release-schema'])byId(id).replaceChildren();}
async function loadRelease(){
 const data=await api('release-status');resetRelease();
 const state=b=>b?'Ενεργό':'Ανενεργό';
 byId('release-summary').textContent='Admin: '+state(data.admin)+' · Εγγραφή draft: '+state(data.writing)+' · Εγγραφή κλειδιού: '+(data.enrollmentOpen?'Ανοιχτή — έλεγξε τις ρυθμίσεις':'Κλειστή')+' · Συνεδρία: '+data.sessionMinutes+' λεπτά';
 const root=byId('release-modules');
 for(const item of data.modules){const tr=document.createElement('tr');for(const value of [item.name,state(item.render),state(item.publish)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}root.append(tr);}
 byId('release-extra').textContent='Media Upload: '+state(data.media)+' · Analytics: '+state(data.analytics);
 byId('release-schema').textContent=data.missing.length?'Λείπουν πίνακες: '+data.missing.join(', '):'Όλοι οι αναμενόμενοι πίνακες υπάρχουν.';
}
byId('release-refresh').addEventListener('click',()=>run(loadRelease));

// A suspended tab must not keep showing private data after the local session deadline.
function recheckDeadline(){if(logged&&Date.now()>=deadline){locked();message.textContent='Η συνεδρία έληξε.';}}
document.addEventListener('visibilitychange',recheckDeadline);window.addEventListener('pageshow',recheckDeadline);
