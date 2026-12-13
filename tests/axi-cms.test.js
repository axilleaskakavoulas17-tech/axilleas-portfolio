import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {validateDraft,validatePublication,saveDraft,publishPair,listContent,activity} from '../lib/axi-cms.js';
import {onRequest} from '../functions/api/admin.js';
const t=1000, token='owner-session';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(token,'credential',t+600);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}},async run(){return stmt.run(...args)}});return wrapped();},async batch(stmts){return Promise.all(stmts.map(s=>s.all()))}};
 return {sql,db};
}
const input=(lang='el',more={})=>({slug:'test-project',lang,category:'software',status:'concept',sort_order:2,title:'Title',description:'Description',seo_title:'SEO',seo_description:'Meta',expectedRevision:0,...more});
const pair=(more={})=>({slug:'test-project',draftEn:1,draftEl:1,publishedEn:0,publishedEl:0,...more});
test('draft input validation and literal text handling',()=>{
 assert.ok(validateDraft(input()));assert.equal(validateDraft(input('fr')),null);assert.equal(validateDraft(input('el',{slug:'../x'})),null);assert.equal(validateDraft(input('el',{title:' '})),null);assert.equal(validateDraft(input('el',{sort_order:-1})),null);assert.equal(validateDraft(input('el',{description:'a'.repeat(12001)})),null);assert.equal(validateDraft(input('el',{title:'<script>literal</script>'})).title,'<script>literal</script>');assert.equal(validatePublication(pair({draftEl:0})),null);
});
test('anonymous, expired and revoked sessions cannot write',async()=>{
 const {sql,db}=setup(),d=validateDraft(input());
 assert.equal(await saveDraft(db,'wrong',t,d),null);assert.equal(await saveDraft(db,token,t+600,d),null);
 sql.exec('DELETE FROM axi_owner_credential');assert.equal(await saveDraft(db,token,t,d),null);
 assert.equal((await listContent(db)).drafts.length,0);
});
test('draft saves only modify drafts, stale revision rejected, audit recorded',async()=>{
 const {db}=setup();
 assert.equal((await saveDraft(db,token,t,validateDraft(input()))).revision,1);
 assert.equal(await saveDraft(db,token,t,validateDraft(input('el',{title:'wrong'}))),null);
 assert.equal((await saveDraft(db,token,t,validateDraft(input('el',{title:'updated',expectedRevision:1})))).revision,2);
 const rows=await listContent(db);assert.equal(rows.published.length,0);assert.equal(rows.drafts[0].title,'updated');assert.equal((await activity(db)).length,2);
});
test('publishing requires both translations, valid session and matching revisions',async()=>{
 const {db}=setup();await saveDraft(db,token,t,validateDraft(input('el')));
 assert.equal((await publishPair(db,token,t,pair())).length,0);
 await saveDraft(db,token,t,validateDraft(input('en')));
 assert.equal((await publishPair(db,'wrong',t,pair())).length,0);
 assert.equal((await publishPair(db,token,t,pair({draftEn:2}))).length,0);
 assert.equal((await publishPair(db,token,t,pair())).length,2);
 assert.equal((await listContent(db)).published.length,2);
 assert.equal((await publishPair(db,token,t,pair())).length,0);
 assert.equal((await publishPair(db,token,t,pair({publishedEn:1,publishedEl:1}))).length,2);
 assert.ok((await listContent(db)).published.every(x=>x.revision===2));
 assert.equal((await activity(db)).length,6);
});
test('mismatched bilingual metadata cannot be published',async()=>{
 const {db}=setup();await saveDraft(db,token,t,validateDraft(input('el')));await saveDraft(db,token,t,validateDraft(input('en',{category:'hardware'})));
 assert.equal((await publishPair(db,token,t,pair())).length,0);assert.equal((await listContent(db)).published.length,0);
});
function request(action,source='https://axilleas.pages.dev',cookie=''){
 return new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:source,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action})});
}
test('all CMS routes reject anonymous and cross-origin requests',async()=>{
 for(const a of ['cms-list','cms-activity','cms-save','cms-publish-options','cms-publish']){
   assert.equal((await onRequest({request:request(a),env:{DB:{},AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_CMS_PUBLISH_ENABLED:'1'}})).status,401);
   assert.equal((await onRequest({request:request(a,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
});
test('valid session cannot write unless explicit flag and enrollment removed',async()=>{
 const cookie='__Host-axi_owner='+'A'.repeat(43),db={prepare(){return {bind(){return {async first(){return {token_hash:'hash',expires_at:9999999999}}}}}}};
 for(const a of ['cms-save','cms-publish-options','cms-publish']){
  for(const env of [{DB:db,AXI_ADMIN_ENABLED:'1'},{DB:db,AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_ENROLLMENT_SECRET:'still-present'}]){
   const res=await onRequest({request:request(a,undefined,cookie),env});
   assert.equal(res.status,403);assert.equal((await res.json()).error,'cms_read_only');
  }
 }
});

test('catalog limits prevent new rows from locking list rendering while permitting updates',async()=>{
 const {sql,db}=setup(),insert=sql.prepare("INSERT INTO draft_projects(slug,lang,category,status,title,description,seo_title,seo_description) VALUES(? ,?,'software','concept','Title','Body','SEO','Meta')");
 for(let i=0;i<200;i++)for(const lang of ['en','el'])insert.run('item-'+i,lang);
 assert.equal((await listContent(db)).drafts.length,400);
 assert.equal(await saveDraft(db,token,t,validateDraft(input())),null);
 assert.equal((await saveDraft(db,token,t,validateDraft(input('el',{slug:'item-0',title:'Changed',sort_order:0,expectedRevision:1})))).revision,2);
 sql.exec("INSERT INTO published_projects(slug,lang,category,status,title,description,seo_title,seo_description) SELECT slug,lang,category,status,title,description,seo_title,seo_description FROM draft_projects");
 assert.equal((await publishPair(db,token,t,pair({slug:'item-0',draftEl:2,publishedEn:1,publishedEl:1}))).length,2);
 sql.exec("DELETE FROM draft_projects WHERE slug='item-1'");
 for(const lang of ['en','el'])await saveDraft(db,token,t,validateDraft(input(lang)));
 assert.equal((await publishPair(db,token,t,pair())).length,0);
 assert.equal((await listContent(db)).published.length,400);
});
