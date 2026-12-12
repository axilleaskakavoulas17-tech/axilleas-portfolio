import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {DEFAULT_NAV,navigationSettings,navigationDraft,navigationPublication,navigationMarkup,rewriteNavigation,navigationRows,saveNavigation,publishNavigation,publicNavigation} from '../lib/axi-navigation.js';
import {builderSettings,builderHTML} from '../lib/axi-builder.js';
import {onRequest} from '../functions/api/admin.js';
const t=1000,session='test-session';
const value={links:DEFAULT_NAV,footer:{en:'AXI footer',el:'AXI υποσέλιδο'}};
const custom={...value,links:[...DEFAULT_NAV,{path:'/p/hello',en:'Hello',el:'Γεια'}]};
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
test('navigation requires home, unique allowed URLs and bounded labels',()=>{
 assert.ok(navigationSettings(value));assert.ok(navigationSettings(custom));
 for(const path of ['/admin','/api/admin','https://evil.example','//evil.example','javascript:alert(1)','/p/../admin','/p/hello?x=1'])assert.equal(navigationSettings({...value,links:[DEFAULT_NAV[0],{path,en:'x',el:'x'}]}),null);
 assert.equal(navigationSettings({...value,links:DEFAULT_NAV.slice(1)}),null);
 assert.equal(navigationSettings({...value,links:[...DEFAULT_NAV,DEFAULT_NAV[0]]}),null);
 assert.equal(navigationDraft({settings:value,expectedRevision:-1}),null);
 assert.equal(navigationPublication({draftRevision:0,publishedRevision:0}),null);
});
test('menu HTML escaped, active page correct, footer appended separately',()=>{
 const s={...value,links:[{path:'/',en:'<script>alert(1)</script>',el:'Αρχική'},DEFAULT_NAV[3]]};
 const html=navigationMarkup(s,'/about.html');
 assert.match(html,/&lt;script&gt;/);assert.ok(!html.includes('<script>'));assert.match(html,/href="\/about" aria-current="page"/);
 class Fake{constructor(){this.handlers=[];}on(s,h){this.handlers.push([s,h]);return this;}transform(){return this.handlers;}}
 const handlers=rewriteNavigation(null,s,'/',Fake);assert.deepEqual(handlers.map(([s])=>s),['#navlinks','footer.footer']);
});
test('navigation drafts private, session and revision checked, custom target must exist and be enabled',async()=>{
 const {sql,db}=setup(),draft={settings:custom,expectedRevision:0},p={draftRevision:1,publishedRevision:0};
 assert.equal(await saveNavigation(db,'bad',t,draft),null);
 assert.equal(await saveNavigation(db,session,t+1800,draft),null);
 assert.equal((await saveNavigation(db,session,t,draft)).revision,1);
 assert.equal(await saveNavigation(db,session,t,draft),null);assert.equal(await publicNavigation(db),null);
 assert.equal(await publishNavigation(db,session,t,p,true),null);
 sql.prepare("INSERT INTO axi_builder(slug,stage,settings) VALUES('hello','published',?)").run('{}');
 assert.equal(await publishNavigation(db,session,t,p,false),null);
 assert.equal(await publishNavigation(db,'bad',t,p,true),null);
 assert.equal((await publishNavigation(db,session,t,p,true)).revision,1);
 assert.deepEqual(await publicNavigation(db),custom);
 assert.equal(await publishNavigation(db,session,t,p,true),null);
 assert.equal((await saveNavigation(db,session,t,{settings:value,expectedRevision:1})).revision,2);
 assert.deepEqual(await publicNavigation(db),custom);assert.equal((await navigationRows(db)).draft.revision,2);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM axi_cms_activity WHERE slug='navigation'").get().n,3);
 sql.exec('DELETE FROM axi_owner_session');assert.equal(await publishNavigation(db,session,t,{draftRevision:2,publishedRevision:1},true),null);
});
test('block design accepts only finite tokens and generates matching CSS attributes',()=>{
 const base={title:{en:'Hello',el:'Γεια'},description:{en:'Description',el:'Περιγραφή'},blocks:[{type:'text',text:{en:'Body',el:'Κείμενο'},span:'half',align:'center'}]};
 const design={columns:'two',spacing:'airy',width:'wide',motion:'fade'};
 assert.ok(builderSettings({...base,design}));
 assert.equal(builderSettings({...base,design:{...design,motion:'evil'}}),null);
 assert.equal(builderSettings({...base,blocks:[{...base.blocks[0],align:'" onclick="bad'}]}),null);
 const html=builderHTML('hello',{...base,design});assert.match(html,/data-columns="two"/);assert.match(html,/data-motion="fade"/);assert.match(html,/data-align="center" data-span="half"/);
 assert.ok(builderSettings({...base,blocks:[]}));
});
test('navigation API denies anonymous, foreign-origin and disabled-write requests',async()=>{
 const req=(a,origin,cookie='')=>new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action:a})});
 for(const a of ['navigation-list','navigation-save','navigation-publish-options','navigation-publish']){
   assert.equal((await onRequest({request:req(a,'https://axilleas.pages.dev'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,401);
   assert.equal((await onRequest({request:req(a,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
 const db={prepare(){return {bind(){return {async first(){return {token_hash:'hash',expires_at:9999999999}}}}}}};
 for(const a of ['navigation-save','navigation-publish-options','navigation-publish']){
   const r=await onRequest({request:req(a,'https://axilleas.pages.dev','__Host-axi_owner='+'A'.repeat(43)),env:{DB:db,AXI_ADMIN_ENABLED:'1'}});assert.equal(r.status,403);
 }
});
