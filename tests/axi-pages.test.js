import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pageName,manifest,draftInput,publicationInput,pageRows,publicPageRows,savePage,publishPage,rewritePage} from '../lib/axi-pages.js';
import {onRequest} from '../functions/api/admin.js';
const key='a'.repeat(24),fields=[{key,tag:'p',en:'Original',el:'Αρχικό'},{key:'seo-title',tag:'title'},{key:'seo-description',tag:'meta'}];
const draft=(more={})=>({page:'about',key,en:'New text',el:'Νέο κείμενο',expectedRevision:0,...more});
const publication=(more={})=>({page:'about',key,draftRevision:1,publishedRevision:0,...more});
const t=1000,session='test-session';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
test('only intended public page paths allowed',()=>{
 for(const s of ['/','/index.html','/about','/contact.html','/privacy','/lab'])assert.ok(pageName(s));
 for(const s of ['/admin','/api/admin','/assets/x','/projects/nemesis','/../about'])assert.equal(pageName(s),null);
});
test('manifest fetched from fixed static asset, unknown page never fetched',async()=>{
 let url;
 const env={ASSETS:{async fetch(req){url=req.url;return new Response(JSON.stringify({about:fields}));}}};
 assert.deepEqual(await manifest(env,'about'),fields);assert.equal(url,'https://axilleas.pages.dev/assets/axi-page-fields.json');assert.equal(await manifest(env,'admin'),null);
});
test('validated bilingual text, field allowlist, SEO lengths and revisions',()=>{
 assert.ok(draftInput(draft(),fields));assert.equal(draftInput(draft({key:'b'.repeat(24)}),fields),null);assert.equal(draftInput(draft({page:'admin'}),fields),null);assert.equal(draftInput(draft({el:' '}),fields),null);assert.equal(draftInput(draft({key:'seo-title',en:'x'.repeat(181)}),fields),null);assert.equal(draftInput(draft({expectedRevision:-1}),fields),null);assert.equal(publicationInput(publication({draftRevision:0}),fields),null);assert.ok(publicationInput(publication(),fields));
});
test('drafts stay private and cannot overwrite a newer revision; audit and publication',async()=>{
 const {sql,db}=setup(),d=draftInput(draft(),fields),p=publicationInput(publication(),fields);
 assert.equal(await savePage(db,'wrong',t,d),null);assert.equal(await savePage(db,session,t+1800,d),null);
 assert.equal((await savePage(db,session,t,d)).revision,1);
 assert.equal(await savePage(db,session,t,d),null);assert.equal((await publicPageRows(db,'about')).length,0);
 assert.equal(await publishPage(db,session,t,publication({draftRevision:2})),null);assert.equal(await publishPage(db,'wrong',t,p),null);
 assert.equal((await publishPage(db,session,t,p)).revision,1);
 assert.deepEqual((await publicPageRows(db,'about')).map(r=>({...r})),[{field_key:key,en:'New text',el:'Νέο κείμενο'}]);
 assert.equal(await publishPage(db,session,t,p),null);
 assert.equal((await savePage(db,session,t,draftInput(draft({expectedRevision:1,en:'Private newer draft'}),fields))).revision,2);
 assert.equal((await publicPageRows(db,'about'))[0].en,'New text');
 assert.equal((await pageRows(db,'about')).length,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_cms_activity').get().n,3);
 sql.exec('DELETE FROM axi_owner_session');assert.equal(await publishPage(db,session,t,publication({draftRevision:2,publishedRevision:1})),null);
});
test('rewriter uses plain text, fixed selectors and SEO attributes',()=>{
 class Fake{constructor(){this.handlers=[];}on(s,h){this.handlers.push([s,h]);return this;}transform(){return this.handlers;}}
 const malicious='<script>alert(1)</script>',handlers=rewritePage(null,[{field_key:key,en:malicious,el:'Ελληνικά'},{field_key:'seo-title',en:'Title',el:'Τίτλος'},{field_key:'seo-description',en:'Meta',el:'Περιγραφή'},{field_key:'bad"]',en:'x',el:'y'}],Fake);
 const calls=[];handlers.find(([s])=>s.includes(key))[1].element({setAttribute:(...a)=>calls.push(a),setInnerContent:(...a)=>calls.push(a)});
 assert.deepEqual(calls.at(-1),[malicious]);assert.ok(handlers.some(([s])=>s==='meta[property="og:title"]'));assert.ok(handlers.some(([s])=>s==='meta[name="axi-description-el"]'));assert.ok(!handlers.some(([s])=>s.includes('bad')));
});
function req(action,origin='https://axilleas.pages.dev',cookie=''){return new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action})});}
test('page endpoints reject anonymous and cross-origin requests',async()=>{
 for(const action of ['pages-list','pages-save','pages-publish-options','pages-publish']){
   assert.equal((await onRequest({request:req(action),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,401);
   assert.equal((await onRequest({request:req(action,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
});
test('page mutations disabled unless explicit write flag and no enrollment secret',async()=>{
 const db={prepare(){return {bind(){return {async first(){return {token_hash:'hash',expires_at:9999999999}}}}}}};
 for(const action of ['pages-save','pages-publish-options','pages-publish']){
   for(const env of [{DB:db,AXI_ADMIN_ENABLED:'1'},{DB:db,AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_ENROLLMENT_SECRET:'present'}]){
     const r=await onRequest({request:req(action,undefined,'__Host-axi_owner='+'A'.repeat(43)),env});assert.equal(r.status,403);assert.equal((await r.json()).error,'cms_read_only');
   }
 }
});
