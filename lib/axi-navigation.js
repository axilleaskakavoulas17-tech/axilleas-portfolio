import {escapeHTML as e} from './axi-public.js';
export const DEFAULT_NAV=[
 {path:'/',en:'Home',el:'Αρχική'},
 {path:'/software',en:'Software',el:'Software'},
 {path:'/hardware',en:'Hardware',el:'Hardware'},
 {path:'/about',en:'About',el:'Σχετικά'},
 {path:'/explore',en:'Explore',el:'Εξερεύνηση'},
 {path:'/contact',en:'Contact',el:'Επικοινωνία'}
];
const validLabel=s=>typeof s==='string'&&s.trim()&&s.length<=60&&!/[\u0000-\u001f\u007f]/.test(s);
const validPath=p=>typeof p==='string'&&p.length<=70&&(/^\/(?:software|hardware|about|explore|contact|explorer|lab|downloads|gallery|journal|privacy)?$/.test(p)||/^\/p\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p));
export function navigationSettings(s){
 if(!s||!Array.isArray(s.links)||s.links.length<1||s.links.length>10||!validLabel(s.footer?.en)||!validLabel(s.footer?.el))return null;
 const paths=new Set(),links=[];
 for(const a of s.links){
   if(!a||!validPath(a.path)||!validLabel(a.en)||!validLabel(a.el)||paths.has(a.path))return null;
   paths.add(a.path);links.push({path:a.path,en:a.en.trim(),el:a.el.trim()});
 }
 if(!paths.has('/'))return null;
 return {links,footer:{en:s.footer.en.trim(),el:s.footer.el.trim()}};
}
const rev=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<2147483647;
export function navigationDraft(d){const settings=navigationSettings(d?.settings);return settings&&rev(d.expectedRevision)?{settings,expectedRevision:d.expectedRevision}:null;}
export function navigationPublication(d){return d&&rev(d.draftRevision,1)&&rev(d.publishedRevision)?{draftRevision:d.draftRevision,publishedRevision:d.publishedRevision}:null;}
export function navigationMarkup(value,path){
 const s=navigationSettings(value);if(!s)return null;
 const current=path.replace(/\.html$/,'').replace(/\/$/,'').replace(/^\/index$/,'')||'/';
 return s.links.map(a=>'<a href="'+e(a.path)+'"'+(a.path===current?' aria-current="page"':'')+'><span data-en="'+e(a.en)+'" data-el="'+e(a.el)+'">'+e(a.en)+'</span></a>').join('');
}
export function rewriteNavigation(response,value,path,Rewriter=globalThis.HTMLRewriter){
 const s=navigationSettings(value),markup=navigationMarkup(value,path);if(!s)return response;
 // Keep brand, mobile menu controls, and original footer links.
 return new Rewriter().on('#navlinks',{element(el){el.setInnerContent(markup,{html:true});}})
 .on('footer.footer',{element(el){el.append('<p class="wrap axi-footer-note" data-en="'+e(s.footer.en)+'" data-el="'+e(s.footer.el)+'">'+e(s.footer.en)+'</p>',{html:true});}}).transform(response);
}
export async function publicNavigation(db){
 const r=await db.prepare("SELECT settings FROM axi_navigation WHERE stage='published'").first();
 return r?navigationSettings(JSON.parse(r.settings)):null;
}
const GUARD='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export async function navigationRows(db){
 const r=await db.prepare('SELECT stage,settings,revision FROM axi_navigation ORDER BY stage').all();
 const out={draft:null,published:null};
 for(const row of r.results){
   const value=navigationSettings(JSON.parse(row.settings));if(!value||!rev(row.revision,1)||!Object.hasOwn(out,row.stage))throw Error('navigation invalid');
   out[row.stage]={settings:value,revision:row.revision};
 }return out;
}
export async function saveNavigation(db,session,now,d){
 return db.prepare(`INSERT INTO axi_navigation(stage,settings,revision) SELECT 'draft',?,1 WHERE ${GUARD}
 AND COALESCE((SELECT revision FROM axi_navigation WHERE stage='draft'),0)=?
 ON CONFLICT(stage) DO UPDATE SET settings=excluded.settings,revision=axi_navigation.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(JSON.stringify(d.settings),session,now,d.expectedRevision).first();
}
export async function publishNavigation(db,session,now,p,builderEnabled=false){
 // Only validated stored settings may be published. Revision prevents a different draft being swapped in.
 const row=await db.prepare("SELECT settings FROM axi_navigation WHERE stage='draft' AND revision=?").bind(p.draftRevision).first();
 if(!row)return null;
 const value=navigationSettings(JSON.parse(row.settings));if(!value)return null;
 for(const a of value.links.filter(a=>a.path.startsWith('/p/'))){
   if(!builderEnabled||!await db.prepare("SELECT slug FROM axi_builder WHERE slug=? AND stage='published' AND withdrawn=0").bind(a.path.slice(3)).first())return null;
 }
 return db.prepare(`INSERT INTO axi_navigation(stage,settings,revision) SELECT 'published',settings,1 FROM axi_navigation
 WHERE stage='draft' AND revision=? AND settings=? AND ${GUARD}
 AND COALESCE((SELECT revision FROM axi_navigation WHERE stage='published'),0)=?
 AND NOT EXISTS(SELECT 1 FROM json_each(axi_navigation.settings,'$.links') j WHERE substr(json_extract(j.value,'$.path'),1,3)='/p/' AND NOT EXISTS(SELECT 1 FROM axi_builder b WHERE b.slug=substr(json_extract(j.value,'$.path'),4) AND b.stage='published' AND b.withdrawn=0))
 ON CONFLICT(stage) DO UPDATE SET settings=excluded.settings,revision=axi_navigation.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(p.draftRevision,row.settings,session,now,p.publishedRevision).first();
}
