import {ORIGIN} from './axi-public.js';
export const PAGES=['index','about','contact','software','hardware','explore','explorer','lab','journal','downloads','gallery','privacy','reader','websites','apps'];
const keyOK=k=>typeof k==='string'&&(/^[a-f0-9]{24}$/.test(k)||['seo-description','seo-title'].includes(k));
const pageOK=p=>PAGES.includes(p);
const revisionOK=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<2147483647;
const validText=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s);
const guard='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export function pageName(path){
 const p=path.replace(/\.html$/,'').replace(/\/$/,'');
 return p===''?'index':pageOK(p.slice(1))&&p.startsWith('/')?p.slice(1):null;
}
export async function manifest(env,page){
 if(!pageOK(page))return null;
 const r=await env.ASSETS.fetch(new Request(ORIGIN+'/assets/axi-page-fields.json'));
 if(!r.ok)throw Error('manifest');
 const data=await r.json(),fields=data[page];
 if(!Array.isArray(fields)||fields.length>600)throw Error('manifest');
 return fields;
}
export function draftInput(d,fields){
 if(!d||!pageOK(d.page)||!keyOK(d.key)||!revisionOK(d.expectedRevision))return null;
 const f=fields.find(x=>x.key===d.key);
 const max=d.key==='seo-description'?500:d.key==='seo-title'?180:4000;
 if(!f||!validText(d.en,max)||!validText(d.el,max))return null;
 return {page:d.page,key:d.key,en:d.en.trim(),el:d.el.trim(),expectedRevision:d.expectedRevision};
}
export function publicationInput(d,fields){
 if(!d||!pageOK(d.page)||!keyOK(d.key)||!fields.some(f=>f.key===d.key)||!revisionOK(d.draftRevision,1)||!revisionOK(d.publishedRevision))return null;
 return {page:d.page,key:d.key,draftRevision:d.draftRevision,publishedRevision:d.publishedRevision};
}
export async function pageRows(db,page){
 return (await db.prepare('SELECT page,field_key,stage,en,el,revision FROM axi_page_content WHERE page=? ORDER BY field_key,stage LIMIT 1201').bind(page).all()).results;
}
export async function savePage(db,session,now,d){
 return db.prepare(`INSERT INTO axi_page_content(page,field_key,stage,en,el,revision)
 SELECT ?,?,'draft',?,?,1 WHERE ${guard}
 AND COALESCE((SELECT revision FROM axi_page_content WHERE page=? AND field_key=? AND stage='draft'),0)=?
 ON CONFLICT(page,field_key,stage) DO UPDATE SET en=excluded.en,el=excluded.el,revision=axi_page_content.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(d.page,d.key,d.en,d.el,session,now,d.page,d.key,d.expectedRevision).first();
}
export async function publishPage(db,session,now,d){
 return db.prepare(`INSERT INTO axi_page_content(page,field_key,stage,en,el,revision)
 SELECT page,field_key,'published',en,el,1 FROM axi_page_content
 WHERE page=? AND field_key=? AND stage='draft' AND revision=? AND ${guard}
 AND COALESCE((SELECT revision FROM axi_page_content WHERE page=? AND field_key=? AND stage='published'),0)=?
 ON CONFLICT(page,field_key,stage) DO UPDATE SET en=excluded.en,el=excluded.el,revision=axi_page_content.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(d.page,d.key,d.draftRevision,session,now,d.page,d.key,d.publishedRevision).first();
}
export async function publicPageRows(db,page){
 const r=await db.prepare("SELECT field_key,en,el FROM axi_page_content WHERE page=? AND stage='published' LIMIT 601").bind(page).all();
 if(r.results.length>600)throw Error('too many fields');
 return r.results.filter(x=>keyOK(x.field_key)&&validText(x.en,4000)&&validText(x.el,4000));
}
export function rewritePage(response,rows,Rewriter=globalThis.HTMLRewriter){
 const rw=new Rewriter();
 for(const r of rows){
   if(!keyOK(r.field_key)||!validText(r.en,4000)||!validText(r.el,4000))continue;
   if(r.field_key==='seo-description'){
     for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]'])rw.on(selector,{element(e){e.setAttribute('content',r.en);}});
     rw.on('meta[name="axi-description-el"]',{element(e){e.setAttribute('content',r.el);}});
   }else{
     if(r.field_key==='seo-title')for(const selector of ['meta[property="og:title"]','meta[name="twitter:title"]'])rw.on(selector,{element(e){e.setAttribute('content',r.en);}});
     rw.on('[data-axi-field="'+r.field_key+'"]',{element(e){e.setAttribute('data-en',r.en);e.setAttribute('data-el',r.el);e.setInnerContent(r.en);}});
   }
 }
 // JSON-LD originally describes the static copy; avoid conflicting structured metadata on edited pages.
 if(rows.length)rw.on('script[type="application/ld+json"]',{element(e){e.remove();}});
 return rw.transform(response);
}
