import {isUploadPath,uploadedCatalog,readImage} from './axi-media.js';
import {ORIGIN,escapeHTML} from './axi-public.js';
const safeSlug=s=>typeof s==='string'&&s.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const rev=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<2147483647;
const txt=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v);
const pair=(v,n)=>v&&txt(v.en,n)&&txt(v.el,n)?{en:v.en.trim(),el:v.el.trim()}:null;
const mediaPath=p=>typeof p==='string'&&p.length<=240&&/^\/(?:assets|guides)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|jpg|jpeg|webp|avif|pdf|mp4|webm)$/.test(p)&&!p.includes('..');
const imagePath=p=>isUploadPath(p)||mediaPath(p)&&/\.(png|jpg|jpeg|webp|avif)$/.test(p);
const linkPath=p=>typeof p==='string'&&(/^\/(?:about|contact|software|hardware|explorer|explore|lab|downloads|gallery|journal|privacy)?$/.test(p)||/^\/(?:p|projects)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p)||mediaPath(p)&&p.endsWith('.pdf'));
export async function mediaCatalog(env){
 const res=await env.ASSETS.fetch(new Request(ORIGIN+'/assets/axi-media-catalog.json'));
 if(!res.ok)throw Error('catalog');
 const data=await res.json();
 if(!Array.isArray(data)||data.length>1000)throw Error('catalog');
 const original=data.filter(m=>mediaPath(m.path)&&['image','pdf','video'].includes(m.kind)&&Number.isSafeInteger(m.bytes)&&m.bytes>=0);
 return env.AXI_MEDIA_UPLOAD_ENABLED==='1'&&env.DB?[...original,...await uploadedCatalog(env.DB)]:original;
}
export const designDefaults={columns:'one',spacing:'normal',width:'original',motion:'none'};
const designChoices={columns:['one','two'],spacing:['compact','normal','airy'],width:['original','narrow','wide'],motion:['none','fade']};
export function builderDesign(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const result={};for(const [k,values] of Object.entries(designChoices)){if(!values.includes(input[k]))return null;result[k]=input[k];}return result;
}
export function builderSettings(s,media=null){
 if(!s||!Array.isArray(s.blocks)||s.blocks.length>12)return null;
 const title=pair(s.title,150),description=pair(s.description,500);
 if(!title||!description)return null;
 const blocks=[];
 for(const b of s.blocks){
   if(!b||!['heading','text','image','button','quote','code','pdf','video'].includes(b.type))return null;
   const text=pair(b.text,['text','quote','code'].includes(b.type)?2000:150);if(!text)return null;
   const block={type:b.type,text};
   if(['image','button','pdf','video'].includes(b.type)){
      const permitted=b.type==='image'?imagePath(b.path):b.type==='button'?linkPath(b.path):mediaPath(b.path)&&(b.type==='pdf'?b.path.endsWith('.pdf'):/\.(mp4|webm)$/.test(b.path));
      if(!permitted)return null;
      if(media&&(mediaPath(b.path)||isUploadPath(b.path))&&!media.some(m=>m.path===b.path))return null;
      block.path=b.path;
   }
   if(b.align!==undefined){if(!['start','center','end'].includes(b.align))return null;block.align=b.align;}
   if(b.span!==undefined){if(!['full','half'].includes(b.span))return null;block.span=b.span;}
   for(const [key,allowed] of Object.entries({surface:['plain','panel','accent'],padding:['none','compact','roomy'],size:['normal','small','large'],tone:['inherit','green','cyan','amber','violet'],mobile:['inherit','center'],radius:['original','square','round']})){
     if(b[key]!==undefined){if(!allowed.includes(b[key]))return null;block[key]=b[key];}
   }
   blocks.push(block);
 }
 const clean={title,description,blocks};
 if(s.design!==undefined){const design=builderDesign(s.design);if(!design)return null;clean.design=design;}
 return new TextEncoder().encode(JSON.stringify(clean)).length<=24000?clean:null;
}
export function builderDraft(d,media){
 const settings=builderSettings(d?.settings,media);
 return settings&&safeSlug(d.slug)&&rev(d.expectedRevision)?{slug:d.slug,settings,expectedRevision:d.expectedRevision}:null;
}
export function builderPublication(d){
 return safeSlug(d?.slug)&&rev(d.draftRevision,1)&&rev(d.publishedRevision)?{slug:d.slug,draftRevision:d.draftRevision,publishedRevision:d.publishedRevision}:null;
}
const guard='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export async function builderRows(db){
 const r=await db.prepare('SELECT slug,stage,settings,revision,withdrawn FROM axi_builder ORDER BY slug,stage LIMIT 201').all();
 if(r.results.length>200)throw Error('builder limit');
 return r.results.map(row=>{
  const settings=builderSettings(JSON.parse(row.settings));if(!settings||!safeSlug(row.slug)||!rev(row.revision,1)||!['draft','published'].includes(row.stage))throw Error('builder invalid');
  return {...row,settings};
 });
}
export async function saveBuilder(db,session,now,d){
 return db.prepare('INSERT INTO axi_builder(slug,stage,settings,revision) SELECT ?,\'draft\',?,1 WHERE '+guard+' AND COALESCE((SELECT revision FROM axi_builder WHERE slug=? AND stage=\'draft\'),0)=? AND (EXISTS(SELECT 1 FROM axi_builder WHERE slug=?) OR (SELECT COUNT(DISTINCT slug) FROM axi_builder)<100) ON CONFLICT(slug,stage) DO UPDATE SET settings=excluded.settings,withdrawn=0,revision=axi_builder.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision')
 .bind(d.slug,JSON.stringify(d.settings),session,now,d.slug,d.expectedRevision,d.slug).first();
}
export async function publishBuilder(db,session,now,p,media){
 const row=await db.prepare("SELECT settings FROM axi_builder WHERE slug=? AND stage='draft' AND withdrawn=0 AND revision=?").bind(p.slug,p.draftRevision).first();
 if(!row||!builderSettings(JSON.parse(row.settings),media))return null;
 return db.prepare('INSERT INTO axi_builder(slug,stage,settings,revision) SELECT slug,\'published\',settings,1 FROM axi_builder WHERE slug=? AND stage=\'draft\' AND withdrawn=0 AND revision=? AND settings=? AND '+guard+' AND COALESCE((SELECT revision FROM axi_builder WHERE slug=? AND stage=\'published\'),0)=? AND NOT EXISTS(SELECT 1 FROM json_each(axi_builder.settings,\'$.blocks\') j WHERE json_extract(j.value,\'$.type\')=\'button\' AND substr(json_extract(j.value,\'$.path\'),1,3)=\'/p/\' AND substr(json_extract(j.value,\'$.path\'),4)<>axi_builder.slug AND NOT EXISTS(SELECT 1 FROM axi_builder target WHERE target.slug=substr(json_extract(j.value,\'$.path\'),4) AND target.stage=\'published\' AND target.withdrawn=0)) ON CONFLICT(slug,stage) DO UPDATE SET settings=excluded.settings,withdrawn=0,revision=axi_builder.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision')
 .bind(p.slug,p.draftRevision,row.settings,session,now,p.slug,p.publishedRevision).first();
}
export async function publicBuilder(db,slug){
 if(!safeSlug(slug))return null;
 const row=await db.prepare("SELECT settings FROM axi_builder WHERE slug=? AND stage='published' AND withdrawn=0").bind(slug).first();
 return row?builderSettings(JSON.parse(row.settings)):null;
}
const e=escapeHTML;
const bilingual=(tag,p)=>'<'+tag+' data-en="'+e(p.en)+'" data-el="'+e(p.el)+'">'+e(p.en)+'</'+tag+'>';
export function builderHTML(slug,value,language='en'){
 const s=builderSettings(value);if(!s||!safeSlug(slug))return null;
 const design=s.design||designDefaults;
 const localized=(tag,p)=>language==='el'?bilingual(tag,{en:p.el,el:p.el}):bilingual(tag,p);
 const blocks=s.blocks.map(b=>{
   const attrs=' class="axi-builder-block" data-align="'+(b.align||'start')+'" data-span="'+(b.span||'full')+'" data-surface="'+(b.surface||'plain')+'" data-padding="'+(b.padding||'none')+'" data-size="'+(b.size||'normal')+'" data-tone="'+(b.tone||'inherit')+'" data-mobile="'+(b.mobile||'inherit')+'" data-radius="'+(b.radius||'original')+'"';
   let inner;
   if(b.type==='heading')inner=localized('h2',b.text);
   else if(b.type==='text')inner=localized('p',b.text);
   else if(b.type==='image')inner='<figure><img src="'+e(b.path)+'" alt="'+e(b.text[language==='el'?'el':'en'])+'" loading="lazy">'+localized('figcaption',b.text)+'</figure>';
   else if(b.type==='quote')inner=localized('blockquote',b.text);
   else if(b.type==='code')inner='<pre>'+localized('code',b.text)+'</pre>';
   else if(b.type==='pdf')inner='<p><a class="btn" href="'+e(b.path)+'">'+localized('span',b.text)+'</a></p>';
   else if(b.type==='video')inner='<figure><video controls preload="none" src="'+e(b.path)+'" aria-label="'+e(b.text[language==='el'?'el':'en'])+'"></video>'+localized('figcaption',b.text)+'</figure>';
   else inner='<p><a class="btn primary" href="'+e(b.path)+'">'+localized('span',b.text)+'</a></p>';
   return '<div'+attrs+'>'+inner+'</div>';
 }).join('');
 return '<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+localized('title',s.title)+'<meta name="description" content="'+e(s.description.en)+'"><meta property="og:title" content="'+e(s.title.en)+'"><meta property="og:description" content="'+e(s.description.en)+'"><link rel="canonical" href="'+ORIGIN+'/p/'+slug+'"><link rel="stylesheet" href="/assets/style.css"><link rel="stylesheet" href="/assets/axi-builder.css"><script defer src="/assets/site.js"></script></head><body><header class="header"><div class="wrap nav"><a class="brand" href="/">AXI<span class="accent">.</span></a><div class="navlinks" id="navlinks"><a href="/about">About</a><a href="/explorer">Projects</a></div><div class="tools"><button class="iconbtn" id="language" type="button">EL</button><button class="iconbtn" id="theme" type="button">☼</button><button class="iconbtn menubtn" id="menu" type="button" aria-controls="navlinks" aria-expanded="false" aria-label="Toggle menu">☰</button></div></div></header><main id="main" class="wrap"><section class="pagehead">'+localized('h1',s.title)+localized('p',s.description)+'</section><section class="axi-builder-content" data-columns="'+design.columns+'" data-spacing="'+design.spacing+'" data-width="'+design.width+'" data-motion="'+design.motion+'">'+blocks+'</section></main><footer class="footer"><div class="wrap"><a href="/">AXI / Portfolio</a></div></footer></body></html>';
}

export function builderLifecycle(d){
 return safeSlug(d?.slug)&&['archive-draft','withdraw-page'].includes(d.operation)&&rev(d.revision,1)?{slug:d.slug,operation:d.operation,revision:d.revision}:null;
}
// Preserve all saved content and monotonic revisions. Never physically delete a page.
export async function changeBuilderLifecycle(db,session,now,p){
 const stage=p.operation==='archive-draft'?'draft':'published';
 const linked=stage==='published'?` AND NOT EXISTS(SELECT 1 FROM axi_navigation n,json_each(n.settings,'$.links') j WHERE n.stage='published' AND json_extract(j.value,'$.path')='/p/'||axi_builder.slug)
 AND NOT EXISTS(SELECT 1 FROM axi_builder other,json_each(other.settings,'$.blocks') j WHERE other.stage='published' AND other.withdrawn=0 AND other.slug<>axi_builder.slug AND json_extract(j.value,'$.type')='button' AND json_extract(j.value,'$.path')='/p/'||axi_builder.slug)`: '';
 return db.prepare('UPDATE axi_builder SET withdrawn=1,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE slug=? AND stage=? AND revision=? AND withdrawn=0 AND '+guard+linked+' RETURNING revision')
 .bind(p.slug,stage,p.revision,session,now).first();
}
export function builderPreview(slug,value,lang,theme){
 if(!['en','el'].includes(lang)||!['dark','light'].includes(theme))return null;
 const s=builderSettings(value);if(!s||!safeSlug(slug))return null;
 // Use the public renderer; localize text without running scripts or allowing navigation.
 const html=builderHTML(slug,s,lang);if(!html)return null;
 return html.replace('<html lang="en" data-theme="dark">','<html lang="'+lang+'" data-theme="'+theme+'">')
 .replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src https://axilleas.pages.dev; img-src https://axilleas.pages.dev data:; form-action \'none\'; base-uri \'none\'"><meta name="robots" content="noindex,nofollow">')
 .replace(/<script\b[^>]*><\/script>/g,'')
 .replace(/<video\b[^>]*><\/video>/g,'<p>Video preview disabled</p>')
 .replace(/(<a\b[^>]*?)\s+href="[^"]*"/g,'$1 aria-disabled="true"')
 .replace(/(<link rel="stylesheet" href="|<img src=")\//g,'$1'+ORIGIN+'/');
}

export async function embedPreviewImages(html,settings,db,session,now){
 for(const path of new Set(settings.blocks.filter(b=>b.type==='image'&&isUploadPath(b.path)).map(b=>b.path))){
  const row=await readImage(db,path.slice('/api/media?id='.length),session,now,false);
  if(!row)return null;
  const bytes=new Uint8Array(row.image);let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  html=html.replaceAll('src="'+ORIGIN+path+'"','src="data:image/jpeg;base64,'+btoa(binary)+'"');
 }
 return html;
}
