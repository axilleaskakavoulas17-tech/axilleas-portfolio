import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {DEFAULTS,settings,appearanceDraft,appearancePublication,renderCSS,appearanceRows,saveAppearance,publishAppearance} from '../lib/axi-appearance.js';
import {onRequest as publicAPI} from '../functions/api/appearance.js';
import {onRequest as adminAPI} from '../functions/api/admin.js';
const t=1000,session='test-session';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
const request=new Request('https://axilleas.pages.dev/api/appearance');
const value={...DEFAULTS,palette:'emerald',font:'georgia',width:'wide',corners:'soft'};
test('safe finite CSS presets and default no-op',()=>{
 assert.equal(renderCSS(DEFAULTS),'');assert.match(renderCSS(value),/--accent:#82e8ad/);assert.match(renderCSS(value),/1400px/);assert.match(renderCSS(value),/16px/);
 for(const bad of [{...value,palette:'red;}body{display:none'},{...value,font:'url(https://evil.example)'},{...value,width:'__proto__'},{...value,corners:'constructor'}]){
  assert.equal(settings(bad),null);assert.equal(renderCSS(bad),'');
 }
 assert.equal(appearanceDraft({settings:value,expectedRevision:-1}),null);
 assert.equal(appearancePublication({draftRevision:0,publishedRevision:0}),null);
});
test('draft remains private, stale and revoked writes are blocked, audit recorded',async()=>{
 const {sql,db}=setup(),draft={settings:value,expectedRevision:0};
 assert.equal(await saveAppearance(db,'bad',t,draft),null);
 assert.equal(await saveAppearance(db,session,t+1800,draft),null);
 assert.equal((await saveAppearance(db,session,t,draft)).revision,1);
 assert.equal(await saveAppearance(db,session,t,draft),null);
 assert.equal((await appearanceRows(db)).published,null);
 const env={DB:db,AXI_APPEARANCE_ENABLED:'1'};
 assert.equal(await (await publicAPI({request,env})).text(),'');
 assert.equal(await publishAppearance(db,session,t,{draftRevision:2,publishedRevision:0}),null);
 assert.equal(await publishAppearance(db,'bad',t,{draftRevision:1,publishedRevision:0}),null);
 assert.equal((await publishAppearance(db,session,t,{draftRevision:1,publishedRevision:0})).revision,1);
 assert.equal(await publishAppearance(db,session,t,{draftRevision:1,publishedRevision:0}),null);
 const published=await publicAPI({request,env});assert.equal(await published.text(),renderCSS(value));assert.equal(published.headers.get('Cache-Control'),'no-store');
 assert.equal(await (await publicAPI({request,env:{DB:db}})).text(),'');
 await saveAppearance(db,session,t,{settings:DEFAULTS,expectedRevision:1});
 assert.equal(await (await publicAPI({request,env})).text(),renderCSS(value));
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_cms_activity').get().n,3);
 sql.exec('DELETE FROM axi_owner_session');
 assert.equal(await publishAppearance(db,session,t,{draftRevision:2,publishedRevision:1}),null);
});
test('public CSS is read only, origin constrained, ignores malformed data',async()=>{
 assert.equal((await publicAPI({request:new Request(request,{method:'POST'}),env:{}})).status,405);
 assert.equal((await publicAPI({request:new Request('https://preview.axilleas.pages.dev/api/appearance'),env:{}})).status,404);
 const db={prepare(){return {async first(){return {settings:'{"palette":"evil"}'};}}}};
 assert.equal(await (await publicAPI({request,env:{DB:db,AXI_APPEARANCE_ENABLED:'1'}})).text(),'');
});
function req(action,origin='https://axilleas.pages.dev',cookie=''){return new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action})});}
test('appearance endpoints require owner session and same origin',async()=>{
 for(const a of ['appearance-list','appearance-save','appearance-publish-options','appearance-publish']){
   assert.equal((await adminAPI({request:req(a),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,401);
   assert.equal((await adminAPI({request:req(a,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
});
test('appearance mutations require explicit write flag and removed enrollment secret',async()=>{
 const db={prepare(){return {bind(){return {async first(){return {token_hash:'hash',expires_at:9999999999}}}}}}};
 for(const a of ['appearance-save','appearance-publish-options','appearance-publish']){
  for(const env of [{DB:db,AXI_ADMIN_ENABLED:'1'},{DB:db,AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_ENROLLMENT_SECRET:'present'}]){
   const r=await adminAPI({request:req(a,undefined,'__Host-axi_owner='+'A'.repeat(43)),env});assert.equal(r.status,403);assert.equal((await r.json()).error,'cms_read_only');
  }
 }
});
