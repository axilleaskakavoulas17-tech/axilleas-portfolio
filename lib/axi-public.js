// Published-only rendering. No admin credentials, drafts or sessions are read.
export const ORIGIN='https://axilleas.pages.dev';
export const slugOK=s=>typeof s==='string'&&s.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function socialMetadata(title,description,canonical){
 const values={'og:title':title,'og:description':description,'og:type':'website','og:url':canonical,'og:site_name':'AXI Portfolio','og:image':ORIGIN+'/assets/social-card.jpg','og:image:alt':'AXI — developer and maker portfolio','twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':ORIGIN+'/assets/social-card.jpg','twitter:image:alt':'AXI — developer and maker portfolio'};
 return Object.entries(values).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escapeHTML(v)+'">').join('');
}
const labels={completed:['Completed','Ολοκληρωμένο'], 'in-progress':['In development','Σε ανάπτυξη'],concept:['Concept','Ιδέα'],experimental:['Experimental','Πειραματικό']};
const cssStatus=s=>s==='in-progress'?'development':s==='experimental'?'prototype':s;
export const staticCards={
 home:['maintenance-manager','pi-server','nemesis'],
 software:['maintenance-manager','nemesis','axis-ai-brain','ai-agency','portfolio','local-ai-lab','jarvis','file-organizer','finance-goals','mobile-lab'],
 hardware:['pi-server','raspberry-pi','pantry-wand','sensor-lab','home-dashboard','pi-network-monitor','pi-camera-lab','esp32-desk-display'],
 explorer:['nemesis','jarvis','maintenance-manager','axis-ai-brain','ai-agency','portfolio','raspberry-pi','pantry-wand','sensor-lab','home-dashboard','local-ai-lab','file-organizer','finance-goals','pi-network-monitor','pi-camera-lab','esp32-desk-display','pi-server','mobile-lab']
};
export function pageRoute(path){
 const p=path.replace(/\.html$/,'').replace(/\/$/,'');
 if(p===''||p==='/index')return {page:'home'};
 if(p==='/apps')return {page:'software'};
 if(['/software','/hardware','/explorer'].includes(p))return {page:p.slice(1)};
 const m=/^\/projects\/([a-z0-9-]+)$/.exec(p);
 return m&&slugOK(m[1])?{page:'detail',slug:m[1]}:null;
}
export function pairs(rows){
 if(!Array.isArray(rows)||rows.length>400)throw Error('catalog size');
 const map=new Map();
 for(const r of rows){
   if(!slugOK(r.slug)||!['el','en'].includes(r.lang)||!['software','hardware'].includes(r.category)||!Object.hasOwn(labels,r.status)||!Number.isSafeInteger(r.revision)||r.revision<1||!Number.isSafeInteger(r.sort_order)||['title','description','seo_title','seo_description'].some(k=>typeof r[k]!=='string'||!r[k].trim()))throw Error('invalid project');
   const p=map.get(r.slug)||{slug:r.slug};if(p[r.lang])throw Error('duplicate language');p[r.lang]=r;map.set(r.slug,p);
 }
 for(const p of map.values()){
   if(!p.en||!p.el||['category','status','sort_order'].some(k=>p.en[k]!==p.el[k]))throw Error('incomplete bilingual project');
 }
 return [...map.values()].sort((a,b)=>a.en.sort_order-b.en.sort_order||a.slug.localeCompare(b.slug));
}
export function newCards(projects,page){
 if(page==='home'||page==='detail')return [];
 return projects.filter(p=>!staticCards[page].includes(p.slug)&&(page==='explorer'||p.en.category===page));
}
const bilingual=(tag,en,el,attrs='')=>'<'+tag+attrs+' data-en="'+escapeHTML(en)+'" data-el="'+escapeHTML(el)+'">'+escapeHTML(en)+'</'+tag+'>';
const link=p=>'/projects/'+p.slug;
export function card(p,page){
 const a=p.en,b=p.el, text=labels[a.status], search=[a.title,b.title,a.description,b.description,a.category].join(' ');
 if(page==='explorer')return '<a class="clean-card explorer-entry" data-category="'+a.category+'" data-search="'+escapeHTML(search)+'" href="'+link(p)+'"><div><p class="eyebrow">'+a.category+'</p>'+bilingual('h2',a.title,b.title)+bilingual('p',a.description,b.description)+bilingual('small',text[0],text[1])+'</div></a>';
 return '<a class="project" data-project data-focus="'+(a.category==='hardware'?'Hardware':'Software')+'" data-status="'+cssStatus(a.status)+'" data-search="'+escapeHTML(search)+'" href="'+link(p)+'"><div class="art"><span class="index">'+a.category.toUpperCase()+' / AXI</span></div><div class="cardbody"><span class="status '+cssStatus(a.status)+'">'+bilingual('span',text[0],text[1])+'</span>'+bilingual('h3',a.title,b.title)+bilingual('p',a.description,b.description)+'<div class="cardbottom">'+bilingual('span','See more details','Περισσότερες λεπτομέρειες')+'<span>↗</span></div></div></a>';
}
function setText(el,en,elText){el.setAttribute('data-en',en);el.setAttribute('data-el',elText);el.setInnerContent(en);}
function meta(rw,selector,value){rw.on(selector,{element(e){e.setAttribute('content',value);}});}
export function rewrite(response,route,projects,Rewriter=globalThis.HTMLRewriter){
 const rw=new Rewriter(),map=new Map(projects.map(p=>[p.slug,p]));
 if(route.page==='detail'){
   const p=map.get(route.slug);
   if(p){
     const a=p.en,b=p.el,status=labels[a.status];
     if(a.revision>1||b.revision>1){
       rw.on('title',{element(e){setText(e,a.seo_title,b.seo_title);}});
       meta(rw,'meta[name="description"]',a.seo_description);meta(rw,'meta[property="og:title"]',a.seo_title);meta(rw,'meta[property="og:description"]',a.seo_description);meta(rw,'meta[name="twitter:title"]',a.seo_title);meta(rw,'meta[name="twitter:description"]',a.seo_description);
       rw.on('.detailhero h1',{element(e){e.setInnerContent(bilingual('span',a.title,b.title)+'<span class="accent">.</span>',{html:true});}});
       rw.on('.detailhero p.lead',{element(e){setText(e,a.description,b.description);}});
       rw.on('.detailhero .status',{element(e){e.setAttribute('class','status '+cssStatus(a.status));e.setInnerContent(bilingual('span',status[0],status[1]),{html:true});}});
       // Original detailed sections and documentation remain intact. Remove stale structured metadata on edited detail pages.
       rw.on('script[type="application/ld+json"]',{element(e){e.remove();}});
     }
   }
 }else{
   const explorer=route.page==='explorer', selector=explorer?'a.explorer-entry':'a[data-project]';
   for(const slug of staticCards[route.page]){
     const p=map.get(slug),base=selector+'[href="projects/'+slug+'.html"]';
     if(!p)continue; // Do not silently hide legacy content during initial migration.
     const a=p.en,b=p.el;
     if(['software','hardware'].includes(route.page)&&a.category!==route.page){rw.on(base,{element(e){e.remove();}});continue;}
     if(a.revision===1&&b.revision===1)continue; // Keep existing editorial summaries before the owner edits them.
     rw.on(base,{element(e){e.setAttribute('data-search',(e.getAttribute('data-search')||'')+' '+[a.title,b.title,a.description,b.description].join(' '));if(explorer)e.setAttribute('data-category',a.category);else e.setAttribute('data-status',cssStatus(a.status));}});
     rw.on(base+(explorer?' h2':' .cardbody h3'),{element(e){setText(e,a.title,b.title);}});
     rw.on(base+(explorer?' div > p:not(.eyebrow) span':' .cardbody > p span'),{element(e){setText(e,a.description,b.description);}});
     if(!explorer)rw.on(base+' .status',{element(e){e.setAttribute('class','status '+cssStatus(a.status));e.setInnerContent(bilingual('span',...labels[a.status]),{html:true});}});
   }
   const extra=newCards(projects,route.page);
   if(extra.length)rw.on(explorer?'#work-grid':'.axi-catalog-grid',{element(e){e.append(extra.map(p=>card(p,route.page)).join(''),{html:true});}});
 }
 return rw.transform(response);
}
export function genericDetail(p){
 const a=p.en,b=p.el,title=escapeHTML(a.seo_title),desc=escapeHTML(a.seo_description),canonical=ORIGIN+link(p),status=labels[a.status];
 return '<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title data-en="'+title+'" data-el="'+escapeHTML(b.seo_title)+'">'+title+'</title><meta name="description" content="'+desc+'">'+socialMetadata(a.seo_title,a.seo_description,canonical)+'<link rel="canonical" href="'+canonical+'"><link rel="stylesheet" href="/assets/style.css"><script defer src="/assets/site.js"></script></head><body><header class="header"><div class="wrap nav"><a class="brand" href="/">AXI<span class="accent">.</span></a><div class="navlinks" id="navlinks"><a href="/explorer">'+bilingual('span','All projects','Όλα τα έργα')+'</a></div><div class="tools"><button class="iconbtn" id="language" type="button">EL</button><button class="iconbtn" id="theme" type="button">☼</button><button class="iconbtn menubtn" id="menu" type="button" aria-controls="navlinks" aria-expanded="false" aria-label="Toggle menu">☰</button></div></div></header><main id="main" class="wrap"><section class="pagehead"><p class="eyebrow">'+a.category.toUpperCase()+' / AXI</p><span class="status '+cssStatus(a.status)+'">'+bilingual('span',...status)+'</span>'+bilingual('h1',a.title,b.title)+bilingual('p',a.description,b.description,' class="lead"')+'<a class="btn" href="/'+a.category+'">'+bilingual('span','Back to projects','Επιστροφή στα έργα')+'</a></section></main><footer class="footer"><div class="wrap"><a href="/">AXI / Portfolio</a></div></footer></body></html>';
}
export function dynamicResponse(response){
 const headers=new Headers(response.headers);
 for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
 headers.set('Cache-Control','no-store');headers.set('X-AXI-Content','d1');
 return new Response(response.body,{status:response.status,headers});
}
