// Fixed allowlist; the build verifies this against the staged catalog.
const catalog = {"index":[{"id":"hero","el":"Εισαγωγή και avatar","en":"Hero and avatar","fixed":true,"signature":"axi-home-cinema"},{"id":"featured","el":"Επιλεγμένα έργα","en":"Featured projects","signature":"axi-featured"},{"id":"capabilities","el":"Συνεργασία","en":"Collaboration","signature":"what-i-can-build"},{"id":"approach","el":"Φιλοσοφία","en":"Approach","signature":"v6-statement"},{"id":"library","el":"Εργαλεία και βιβλιοθήκη","en":"Tools and library","signature":"axi-library"}],"about":[{"id":"profile","el":"Τίτλος προφίλ","en":"Profile heading","fixed":true,"signature":"pagehead"},{"id":"intro","el":"Πορτρέτο και εισαγωγή","en":"Portrait and introduction","signature":"axi-about-intro"},{"id":"experience","el":"Χρονολόγιο και βιογραφικό","en":"Timeline and CV","signature":"interactive-cv"}],"gallery":[{"id":"heading","el":"Τίτλος συλλογής","en":"Gallery heading","fixed":true,"signature":"Gallery"},{"id":"tour","el":"Πλήρης περιήγηση","en":"Full site tour","signature":"axi-new-tour"},{"id":"live","el":"Περιήγηση στο ζωντανό site","en":"Explore live site","signature":"Explore the live website"}]};
export const sections=page=>typeof page==='string'&&Object.hasOwn(catalog,page)?catalog[page]:null;
const revision=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<2147483647;
export function defaultLayout(page){return sections(page)?.map(s=>({id:s.id,visible:true}))||null;}
export function validLayout(page,items){
 const base=sections(page);
 if(!base||!Array.isArray(items)||items.length!==base.length)return null;
 const ids=new Set();
 for(const x of items){if(!x||!base.some(s=>s.id===x.id)||typeof x.visible!=='boolean'||ids.has(x.id))return null;ids.add(x.id);}
 if(items[0].id!==base[0].id||!items[0].visible)return null;
 return items.map(({id,visible})=>({id,visible}));
}
// Compatibility with previously valid About and Home layouts. Retired sections
// and cannot reappear; other unknown IDs or malformed legacy rows fail closed.
function storedLayout(page,items){
 const current=validLayout(page,items);if(current)return current;
 const legacy=page==='about'?{id:'desk',length:4,first:'profile'}:page==='index'?{id:'paths',length:6,first:'hero'}:null;
 if(!legacy||!Array.isArray(items)||items.length!==legacy.length)return null;
 const removed=items.filter(x=>x?.id===legacy.id);
 if(removed.length!==1||typeof removed[0].visible!=='boolean'||items[0]?.id!==legacy.first)return null;
 return validLayout(page,items.filter(x=>x?.id!==legacy.id));
}
export function layoutDraft(d){
 const items=storedLayout(d?.page,d?.items);
 return items&&revision(d.expectedRevision)?{page:d.page,items,expectedRevision:d.expectedRevision}:null;
}
export function layoutPublication(d){
 return sections(d?.page)&&revision(d.draftRevision,1)&&revision(d.publishedRevision)?{page:d.page,draftRevision:d.draftRevision,publishedRevision:d.publishedRevision}:null;
}
const guard='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export async function layoutRows(db,page){
 const out={draft:null,published:null};
 const r=await db.prepare('SELECT stage,settings,revision FROM axi_layout WHERE page=?').bind(page).all();
 for(const row of r.results){
   const items=storedLayout(page,JSON.parse(row.settings));
   if(!items||!revision(row.revision,1)||!Object.hasOwn(out,row.stage))throw Error('invalid layout');
   out[row.stage]={items,revision:row.revision};
 }return out;
}
export async function saveLayout(db,session,now,d){
 return db.prepare(`INSERT INTO axi_layout(page,stage,settings,revision) SELECT ?,'draft',?,1 WHERE ${guard}
 AND COALESCE((SELECT revision FROM axi_layout WHERE page=? AND stage='draft'),0)=?
 ON CONFLICT(page,stage) DO UPDATE SET settings=excluded.settings,revision=axi_layout.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(d.page,JSON.stringify(d.items),session,now,d.page,d.expectedRevision).first();
}
export async function publishLayout(db,session,now,p){
 const row=await db.prepare("SELECT settings FROM axi_layout WHERE page=? AND stage='draft' AND revision=?").bind(p.page,p.draftRevision).first();
 if(!row||!storedLayout(p.page,JSON.parse(row.settings)))return null;
 return db.prepare(`INSERT INTO axi_layout(page,stage,settings,revision) SELECT page,'published',settings,1 FROM axi_layout
 WHERE page=? AND stage='draft' AND revision=? AND settings=? AND ${guard}
 AND COALESCE((SELECT revision FROM axi_layout WHERE page=? AND stage='published'),0)=?
 ON CONFLICT(page,stage) DO UPDATE SET settings=excluded.settings,revision=axi_layout.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(p.page,p.draftRevision,row.settings,session,now,p.page,p.publishedRevision).first();
}
export async function publicLayout(db,page){
 const row=await db.prepare("SELECT settings FROM axi_layout WHERE page=? AND stage='published'").bind(page).first();
 return row?storedLayout(page,JSON.parse(row.settings)):null;
}
export function reorderHTML(html,page,items){
 const clean=validLayout(page,items);if(!clean)return html;
 const start='<!--AXI-LAYOUT:START-->',end='<!--AXI-LAYOUT:END-->',a=html.indexOf(start),b=html.indexOf(end);
 if(a<0||b<a||html.indexOf(start,a+1)!==-1||html.indexOf(end,b+1)!==-1)return html;
 const region=html.slice(a+start.length,b);
 const chunks=[...region.matchAll(/<!--AXI-LAYOUT:([a-z]+)-->([\s\S]*?)(?=<!--AXI-LAYOUT:|$)/g)];
 const base=sections(page).slice(1);
 if(chunks.length!==base.length||chunks.map(c=>c[0]).join('')!==region||chunks.some((c,i)=>c[1]!==base[i].id||!/^<section\b[\s\S]*<\/section>$/i.test(c[2])))return html;
 const map=new Map(chunks.map(c=>[c[1],c[2]]));
 return html.slice(0,a)+clean.slice(1).filter(c=>c.visible).map(c=>map.get(c.id)).join('')+html.slice(b+end.length);
}
export async function layoutResponse(response,page,items){
 const html=await response.text();
 const headers=new Headers(response.headers);
 for(const k of ['Content-Length','Content-Encoding','ETag','Last-Modified'])headers.delete(k);
 return new Response(reorderHTML(html,page,items),{status:response.status,headers});
}
