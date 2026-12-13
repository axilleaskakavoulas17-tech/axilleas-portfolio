import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {backupCandidate,checkImport,importDraft} from '../lib/axi-import.js';
import {packBackup,inspectBackup,names} from '../assets/axi-backup-format.js';
import {onRequest} from '../functions/api/admin.js';
const t=1000,session='test-session';
const project={slug:'backup-demo',lang:'en',category:'software',status:'concept',title:'Saved project',description:'Original text',seo_title:'SEO',seo_description:'Description',sort_order:0,revision:1,updated_at:'2026-12-13'};
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql','0009_media.sql','0010_versions.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 const env={DB:db,ASSETS:{async fetch(req){return new Response(JSON.stringify(req.url.endsWith('axi-page-fields.json')?{index:[{key:'seo-title'}]}:[]));}}};
 return {sql,env};
}
test('only allowlisted content is importable, current validators reject unsafe input',async()=>{
 const {env}=setup();
 assert.equal(backupCandidate('axi_owner_credential',project),null);
 assert.equal(backupCandidate('draft_projects',{...project,secret:'x'}),null);
 assert.equal(await checkImport(env,'draft_projects',{...project,slug:'../admin'}),null);
 assert.equal(await checkImport(env,'axi_appearance',{stage:'draft',settings:'{',revision:1,updated_at:'today'}),null);
 assert.equal(await checkImport(env,'axi_builder',{slug:'hello',stage:'draft',settings:JSON.stringify({title:{en:'Title',el:'Τίτλος'},description:{en:'Body',el:'Κείμενο'},blocks:[{type:'button',text:{en:'Bad',el:'Κακό'},path:'javascript:alert(1)'}]}),withdrawn:0,revision:1,updated_at:'today'}),null);
});
test('import from published backup creates only a draft, respects revision, session and history',async()=>{
 const {sql,env}=setup();
 const row=await checkImport(env,'published_projects',project);assert.equal(row.expectedRevision,0);
 const input={table:'published_projects',row:project,expectedRevision:0};
 assert.equal(await importDraft(env,'bad',t,input),null);
 assert.equal(await importDraft(env,session,t+1800,input),null);
 assert.equal((await importDraft(env,session,t,input)).revision,1);
 assert.equal(await importDraft(env,session,t,input),null);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM published_projects").get().n,0);
 const changed={...input,row:{...project,title:'Recovered'},expectedRevision:1};
 assert.equal((await importDraft(env,session,t,changed)).revision,2);
 assert.equal(sql.prepare('SELECT title FROM draft_projects').get().title,'Recovered');
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_versions').get().n,2);
});
test('other content families are importable as drafts with existing validation',async()=>{
 const {env,sql}=setup(),base={stage:'published',revision:1,updated_at:'today'};
 const pair=s=>({en:s,el:s});
 const rows=[
 ['axi_page_content',{...base,page:'index',field_key:'seo-title',en:'Title',el:'Τίτλος'}],
 ['axi_appearance',{...base,settings:JSON.stringify({palette:'original',font:'system',width:'original',corners:'original'})}],
 ['axi_builder',{...base,slug:'new-page',withdrawn:1,settings:JSON.stringify({title:pair('Title'),description:pair('Body'),blocks:[]})}]
 ];
 for(const [table,row] of rows){
 assert.equal((await checkImport(env,table,row)).expectedRevision,0);
 assert.equal((await importDraft(env,session,t,{table,row,expectedRevision:0})).revision,1);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM "+table+" WHERE stage='published'").get().n,0);
 }
 assert.equal(sql.prepare('SELECT withdrawn FROM axi_builder').get().withdrawn,0);
});
test('backup inspection exposes verified rows only when requested',async()=>{
 const tables=Object.fromEntries(names.map(n=>[n,[]]));tables.draft_projects=[project];
 const packed=await packBackup({createdAt:'2026-12-13T08:00:00Z',source:'axilleas.pages.dev',tables});
 assert.equal((await inspectBackup(packed)).tables,undefined);
 assert.deepEqual((await inspectBackup(packed,true)).tables.draft_projects,[project]);
});
test('import actions deny unauthenticated, cross-origin and read-only writes',async()=>{
 const req=(a,origin,cookie='')=>new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action:a,table:'draft_projects',row:project,expectedRevision:0})});
 for(const a of ['backup-import-check','backup-import-draft']){
 assert.equal((await onRequest({request:req(a,'https://axilleas.pages.dev'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,401);
 assert.equal((await onRequest({request:req(a,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
 const {sql,env}=setup(),token='A'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(hash,'credential',Math.floor(Date.now()/1000)+1800);
 assert.equal((await onRequest({request:req('backup-import-draft','https://axilleas.pages.dev','__Host-axi_owner='+token),env:{...env,AXI_ADMIN_ENABLED:'1'}})).status,403);
});
