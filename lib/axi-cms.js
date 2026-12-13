// Content operations. Called only after owner authentication in admin.js.
const COLUMNS='slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision,updated_at';
const GUARD='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const cats=['software','hardware'],states=['completed','in-progress','concept','experimental'];
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateDraft(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const {slug,lang,category,status,sort_order,expectedRevision}=input;
 if(typeof slug!=='string'||slug.length>100||!SLUG.test(slug)||!['en','el'].includes(lang)||!cats.includes(category)||!states.includes(status)||!integer(sort_order,0,100000)||!integer(expectedRevision,0,2147483646))return null;
 const output={slug,lang,category,status,sort_order,expectedRevision};
 for(const [key,max] of Object.entries({title:180,description:12000,seo_title:180,seo_description:500})){
   const v=input[key];
   if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(v))return null;
   output[key]=v.trim();
 }
 return output;
}
export function validatePublication(input){
 if(!input||typeof input!=='object'||typeof input.slug!=='string'||input.slug.length>100||!SLUG.test(input.slug))return null;
 const out={slug:input.slug};
 for(const k of ['draftEn','draftEl','publishedEn','publishedEl']){
   const min=k.startsWith('draft')?1:0;
   if(!integer(input[k],min,2147483646))return null;
   out[k]=input[k];
 }
 return out;
}
export async function listContent(db){
 const [p,d]=await db.batch([
   db.prepare('SELECT '+COLUMNS+' FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401'),
   db.prepare('SELECT '+COLUMNS+' FROM draft_projects ORDER BY sort_order,slug,lang LIMIT 401')
 ]);
 if(p.results.length>400||d.results.length>400)throw Error('content_limit');
 return {published:p.results,drafts:d.results};
}
export async function activity(db){
 return (await db.prepare('SELECT id,action,slug,lang,revision,occurred_at FROM axi_cms_activity ORDER BY id DESC LIMIT 100').all()).results;
}
export async function saveDraft(db,sessionHash,now,d){
 const query=`INSERT INTO draft_projects(slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision)
 SELECT ?,?,?,?,?,?,?,?,?,1
 WHERE ${GUARD}
 AND COALESCE((SELECT revision FROM draft_projects WHERE slug=? AND lang=?),0)=?
 AND (EXISTS(SELECT 1 FROM draft_projects WHERE slug=? AND lang=?) OR (SELECT COUNT(*) FROM draft_projects)<400)
 ON CONFLICT(slug,lang) DO UPDATE SET category=excluded.category,status=excluded.status,title=excluded.title,
 description=excluded.description,seo_title=excluded.seo_title,seo_description=excluded.seo_description,
 sort_order=excluded.sort_order,revision=draft_projects.revision+1,updated_at=CURRENT_TIMESTAMP
 RETURNING revision`;
 return await db.prepare(query).bind(d.slug,d.lang,d.category,d.status,d.title,d.description,d.seo_title,d.seo_description,d.sort_order,sessionHash,now,d.slug,d.lang,d.expectedRevision,d.slug,d.lang).first();
}
export async function publishPair(db,sessionHash,now,p){
 // One SQLite statement: both translations are copied or neither. Both source and destination revisions are checked.
 const query=`INSERT INTO published_projects(slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision)
 SELECT slug,lang,category,status,title,description,seo_title,seo_description,sort_order,1 FROM draft_projects
 WHERE slug=? AND lang IN ('en','el') AND ${GUARD}
 AND (SELECT COUNT(*) FROM draft_projects WHERE slug=? AND ((lang='en' AND revision=?) OR (lang='el' AND revision=?)))=2
 AND (SELECT COUNT(DISTINCT category) FROM draft_projects WHERE slug=?)=1
 AND (SELECT COUNT(DISTINCT status) FROM draft_projects WHERE slug=?)=1
 AND (SELECT COUNT(DISTINCT sort_order) FROM draft_projects WHERE slug=?)=1
 AND COALESCE((SELECT revision FROM published_projects WHERE slug=? AND lang='en'),0)=?
 AND COALESCE((SELECT revision FROM published_projects WHERE slug=? AND lang='el'),0)=?
 AND (SELECT COUNT(*) FROM published_projects WHERE slug<>?)<=398
 ON CONFLICT(slug,lang) DO UPDATE SET category=excluded.category,status=excluded.status,title=excluded.title,
 description=excluded.description,seo_title=excluded.seo_title,seo_description=excluded.seo_description,
 sort_order=excluded.sort_order,revision=published_projects.revision+1,updated_at=CURRENT_TIMESTAMP
 RETURNING lang,revision`;
 const r=await db.prepare(query).bind(p.slug,sessionHash,now,p.slug,p.draftEn,p.draftEl,p.slug,p.slug,p.slug,p.slug,p.publishedEn,p.slug,p.publishedEl,p.slug).all();
 return r.results;
}
