import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {defaultLayout,validLayout,layoutDraft,layoutPublication,layoutRows,saveLayout,publishLayout,publicLayout,reorderHTML} from '../lib/axi-layout.js';
import {onRequest} from '../functions/api/admin.js';
const t=1000,session='test-session';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
function custom(){const [hero,a,b,...rest]=defaultLayout('index');return [hero,b,a,...rest.map((x,i)=>({...x,visible:i!==0}))];}
test('only known section IDs; intro fixed and visible; no duplicates',()=>{
 assert.ok(validLayout('index',custom()));assert.equal(defaultLayout('admin'),null);
 const a=defaultLayout('index');assert.equal(validLayout('index',[...a.slice(1),a[0]]),null);
 assert.equal(validLayout('index',[{...a[0],visible:false},...a.slice(1)]),null);
 assert.equal(validLayout('index',[a[0],a[1],a[1],...a.slice(3)]),null);
 assert.equal(validLayout('index',[...a.slice(0,-1),{id:'<script>',visible:true}]),null);
 assert.equal(layoutDraft({page:'index',items:a,expectedRevision:-1}),null);
 assert.equal(layoutPublication({page:'index',draftRevision:0,publishedRevision:0}),null);
});
test('public layout is published-only, guarded, versioned and audited',async()=>{
 const {sql,db}=setup(),draft={page:'index',items:custom(),expectedRevision:0},pub={page:'index',draftRevision:1,publishedRevision:0};
 assert.equal(await saveLayout(db,'bad',t,draft),null);assert.equal(await saveLayout(db,session,t+1800,draft),null);
 assert.equal((await saveLayout(db,session,t,draft)).revision,1);
 assert.equal(await saveLayout(db,session,t,draft),null);
 assert.equal(await publicLayout(db,'index'),null);
 assert.equal(await publishLayout(db,session,t,{...pub,draftRevision:2}),null);
 assert.equal(await publishLayout(db,'bad',t,pub),null);
 assert.equal((await publishLayout(db,session,t,pub)).revision,1);
 assert.deepEqual(await publicLayout(db,'index'),custom());
 assert.equal(await publishLayout(db,session,t,pub),null);
 assert.equal((await saveLayout(db,session,t,{...draft,items:defaultLayout('index'),expectedRevision:1})).revision,2);
 assert.deepEqual(await publicLayout(db,'index'),custom());assert.equal((await layoutRows(db,'index')).draft.revision,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_cms_activity').get().n,3);
 sql.exec('DELETE FROM axi_owner_session');assert.equal(await publishLayout(db,session,t,{...pub,draftRevision:2,publishedRevision:1}),null);
});
test('actual DOM order changes, intro/footer intact; invalid markers return original',()=>{
 const base=defaultLayout('index'),prefix='<main><section>hero</section><div>ticker</div>',suffix='</main><footer>footer</footer>';
 const html=prefix+'<!--AXI-LAYOUT:START-->'+base.slice(1).map(s=>'<!--AXI-LAYOUT:'+s.id+'--><section>'+s.id+'</section>').join('')+'<!--AXI-LAYOUT:END-->'+suffix;
 const result=reorderHTML(html,'index',custom());assert.ok(result.startsWith(prefix));assert.ok(result.endsWith(suffix));
 assert.ok(result.indexOf('<section>capabilities')<result.indexOf('<section>featured'));
 assert.ok(!result.includes('<section>approach'));assert.equal(reorderHTML(html.replace('AXI-LAYOUT:featured','AXI-LAYOUT:bad'),'index',custom()),html.replace('AXI-LAYOUT:featured','AXI-LAYOUT:bad'));
});
function req(action,origin='https://axilleas.pages.dev',cookie=''){return new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action})});}
test('layout endpoints reject unauthenticated, foreign origin and disabled writes',async()=>{
 for(const a of ['layout-list','layout-save','layout-publish-options','layout-publish']){
   assert.equal((await onRequest({request:req(a),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,401);
   assert.equal((await onRequest({request:req(a,'https://evil.example'),env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,403);
 }
 const db={prepare(){return {bind(){return {async first(){return {token_hash:'hash',expires_at:9999999999}}}}}}};
 for(const a of ['layout-save','layout-publish-options','layout-publish']){
  const r=await onRequest({request:req(a,undefined,'__Host-axi_owner='+'A'.repeat(43)),env:{DB:db,AXI_ADMIN_ENABLED:'1'}});assert.equal(r.status,403);
 }
});

test('gallery layout can reorder sections without hiding its fixed heading',async()=>{
 const base=defaultLayout('gallery');assert.equal(base.length,3);
 const [head,tour,live]=base,items=[head,live,tour];
 assert.ok(validLayout('gallery',items));assert.equal(validLayout('gallery',[{...head,visible:false},live,tour]),null);
 const html='<main><section>Heading</section><!--AXI-LAYOUT:START--><!--AXI-LAYOUT:tour--><section>Tour</section><!--AXI-LAYOUT:live--><section>Live</section><!--AXI-LAYOUT:END--></main>';
 assert.equal(reorderHTML(html,'gallery',items),'<main><section>Heading</section><section>Live</section><section>Tour</section></main>');
 const {db}=setup();assert.equal((await saveLayout(db,session,t,{page:'gallery',items,expectedRevision:0})).revision,1);
});

test('old About layout records preserve revisions and remaining order without reviving retired desk',async()=>{
 const {sql,db}=setup(),base=defaultLayout('about'),[head,intro,experience]=base;
 assert.equal(base.length,3);assert.ok(!base.some(x=>x.id==='desk'));
 const old=[head,experience,{id:'desk',visible:true},intro],expected=[head,experience,intro];
 assert.equal(validLayout('about',old),null);
 assert.deepEqual(layoutDraft({page:'about',items:old,expectedRevision:0}).items,expected);
 assert.equal(layoutDraft({page:'about',items:[head,experience,{id:'evil',visible:true},intro],expectedRevision:0}),null);
 sql.prepare("INSERT INTO axi_layout(page,stage,settings,revision) VALUES('about','draft',?,2)").run(JSON.stringify(old));
 sql.prepare("INSERT INTO axi_layout(page,stage,settings,revision) VALUES('about','published',?,1)").run(JSON.stringify(old));
 const rows=await layoutRows(db,'about');assert.equal(rows.draft.revision,2);assert.deepEqual(rows.draft.items,expected);
 assert.deepEqual(await publicLayout(db,'about'),expected);
 assert.equal(await publishLayout(db,'bad',t,{page:'about',draftRevision:2,publishedRevision:1}),null);
 assert.equal((await publishLayout(db,session,t,{page:'about',draftRevision:2,publishedRevision:1})).revision,2);
});

test('legacy Home layout keeps remaining order, removing duplicate exploration section',async()=>{
 const {sql,db}=setup(),base=defaultLayout('index');
 assert.equal(base.length,5);assert.ok(!base.some(x=>x.id==='paths'));
 const old=[base[0],base[2],{id:'paths',visible:true},base[1],...base.slice(3)];
 const expected=old.filter(x=>x.id!=='paths');
 assert.equal(validLayout('index',old),null);
 assert.deepEqual(layoutDraft({page:'index',items:old,expectedRevision:0}).items,expected);
 sql.prepare("INSERT INTO axi_layout(page,stage,settings,revision) VALUES('index','published',?,1)").run(JSON.stringify(old));
 assert.deepEqual(await publicLayout(db,'index'),expected);
});
