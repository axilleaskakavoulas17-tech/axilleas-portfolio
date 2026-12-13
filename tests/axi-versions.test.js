import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {versionList,versionDetail,restoreVersion} from '../lib/axi-versions.js';
import {saveDraft} from '../lib/axi-cms.js';
import {saveAppearance,DEFAULTS} from '../lib/axi-appearance.js';
import {savePage} from '../lib/axi-pages.js';
import {saveLayout,defaultLayout} from '../lib/axi-layout.js';
import {saveBuilder} from '../lib/axi-builder.js';
import {saveNavigation,DEFAULT_NAV} from '../lib/axi-navigation.js';
import {onRequest} from '../functions/api/admin.js';
const t=1000,session='test-session',pair=s=>({en:s,el:s});
const project={slug:'version-demo',lang:'en',category:'software',status:'concept',title:'Original',description:'Original text',seo_title:'Original',seo_description:'Description',sort_order:0,expectedRevision:0};
function setup(){
 const sql=new DatabaseSync(':memory:');
 const migration=n=>sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql','0009_media.sql'])migration(n);
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 const env={DB:db,ASSETS:{async fetch(req){return new Response(JSON.stringify(req.url.endsWith('axi-page-fields.json')?{index:[{key:'seo-title'}]}:[]));}}};
 return {sql,db,env,install(){migration('0010_versions.sql');}};
}
test('migration captures existing content, is idempotent and keeps only 20 per item and stage',async()=>{
 const {sql,db,install}=setup();
 await saveDraft(db,session,t,project);install();install();
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM axi_versions WHERE item='version-demo'").get().n,1);
 for(let i=1;i<=25;i++)await saveDraft(db,session,t,{...project,title:'Revision '+i,expectedRevision:i});
 const r=sql.prepare("SELECT revision FROM axi_versions WHERE item='version-demo' ORDER BY revision").all();
 assert.equal(r.length,20);assert.equal(r[0].revision,7);assert.equal(r.at(-1).revision,26);
});
test('restore revalidates historical content, checks session and revision, leaves public content unchanged',async()=>{
 const {sql,db,env,install}=setup();install();
 await saveDraft(db,session,t,project);
 const row=sql.prepare("SELECT id FROM axi_versions WHERE item='version-demo'").get();
 await saveDraft(db,session,t,{...project,title:'Edited',expectedRevision:1});
 const d=await versionDetail(db,row.id);assert.equal(d.expectedRevision,2);assert.equal(d.content.title,'Original');
 assert.equal(await restoreVersion(env,'bad',t,{id:row.id,expectedRevision:2}),null);
 assert.equal(await restoreVersion(env,session,t+1800,{id:row.id,expectedRevision:2}),null);
 assert.equal(await restoreVersion(env,session,t,{id:row.id,expectedRevision:1}),null);
 assert.equal((await restoreVersion(env,session,t,{id:row.id,expectedRevision:2})).revision,3);
 assert.equal(sql.prepare("SELECT title FROM draft_projects WHERE slug='version-demo'").get().title,'Original');
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM published_projects WHERE slug='version-demo'").get().n,0);
 assert.equal(await restoreVersion(env,session,t,{id:999999,expectedRevision:3}),null);
});
test('all other content kinds capture and restore through existing validators',async()=>{
 const {sql,db,env,install}=setup();install();
 await saveAppearance(db,session,t,{settings:DEFAULTS,expectedRevision:0});
 await savePage(db,session,t,{page:'index',key:'seo-title',en:'Title',el:'Τίτλος',expectedRevision:0});
 await saveLayout(db,session,t,{page:'index',items:defaultLayout('index'),expectedRevision:0});
 await saveBuilder(db,session,t,{slug:'version-demo',settings:{title:pair('Title'),description:pair('Description'),blocks:[]},expectedRevision:0});
 await saveNavigation(db,session,t,{settings:{links:DEFAULT_NAV,footer:pair('Footer')},expectedRevision:0});
 for(const kind of ['appearance','page','layout','builder','navigation']){
  const rows=(await versionList(db,{kind})).rows;assert.equal(rows.length,1,kind);
  assert.equal((await restoreVersion(env,session,t,{id:rows[0].id,expectedRevision:1})).revision,2,kind);
 }
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM axi_versions WHERE stage='draft' AND revision=2 AND kind<>'project'").get().n,5);
});
test('version list validates pagination and excludes content payloads',async()=>{
 const {db,install}=setup();install();
 for(let i=0;i<55;i++)await saveDraft(db,session,t,{...project,slug:'demo-'+i});
 const a=await versionList(db,{kind:'project'}),b=await versionList(db,{kind:'project',before:a.next});
 assert.equal(a.rows.length,50);assert.equal(b.rows.length,5);assert.equal(b.next,null);
 assert.ok(!Object.hasOwn(a.rows[0],'payload'));assert.ok(a.rows.at(-1).id>b.rows[0].id);
 assert.equal(await versionList(db,{kind:'admin'}),null);assert.equal(await versionList(db,{before:-1}),null);
});
test('version actions deny anonymous and cross-origin callers',async()=>{
 for(const a of ['versions-list','versions-detail','versions-restore'])for(const [origin,status] of [['https://axilleas.pages.dev',401],['https://evil.example',403]]){
 const request=new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:a})});
 assert.equal((await onRequest({request,env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,status);
 }
});
