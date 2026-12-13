import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {builderSettings,builderDraft,builderPublication,builderRows,saveBuilder,publishBuilder,publicBuilder,builderHTML,mediaCatalog,builderLifecycle,changeBuilderLifecycle,builderPreview} from '../lib/axi-builder.js';
import {onRequest as admin} from '../functions/api/admin.js';
import {onRequest as middleware} from '../functions/_middleware.js';
const t=1000,session='test-session',media=[{path:'/assets/portrait.webp',kind:'image',bytes:100},{path:'/guides/cv-en.pdf',kind:'pdf',bytes:100}];
const pair=(en,el=en)=>({en,el});
const value={title:pair('New page','Νέα σελίδα'),description:pair('Description'),blocks:[{type:'heading',text:pair('Heading')},{type:'text',text:pair('<script>alert(1)</script>')},{type:'image',text:pair('Portrait'),path:media[0].path},{type:'button',text:pair('PDF'),path:media[1].path}]};
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
test('builder restricts types, URLs, media membership, slug, size and revisions',()=>{
 assert.ok(builderSettings(value,media));assert.equal(builderDraft({slug:'../admin',settings:value,expectedRevision:0},media),null);
 assert.equal(builderPublication({slug:'hello',draftRevision:0,publishedRevision:0}),null);
 for(const b of [{type:'html',text:pair('x')},{type:'image',text:pair('x'),path:'/assets/missing.webp'},{type:'button',text:pair('x'),path:'javascript:alert(1)'},{type:'button',text:pair('x'),path:'//evil.example'},{type:'image',text:pair('x'),path:'/assets/../secret.webp'}])assert.equal(builderSettings({...value,blocks:[b]},media),null);
 assert.equal(builderSettings({...value,blocks:Array(13).fill(value.blocks[0])},media),null);
});
test('media is restricted to fixed public catalog path',async()=>{
 let url;const r=await mediaCatalog({ASSETS:{async fetch(req){url=req.url;return new Response(JSON.stringify([...media,{path:'/admin.html',kind:'image',bytes:1}]))}}});
 assert.equal(url,'https://axilleas.pages.dev/assets/axi-media-catalog.json');assert.deepEqual(r,media);
});
test('drafts never public, revision and session guarded, publication audited',async()=>{
 const {sql,db}=setup(),draft={slug:'hello',settings:value,expectedRevision:0},pub={slug:'hello',draftRevision:1,publishedRevision:0};
 assert.equal(await saveBuilder(db,'bad',t,draft),null);assert.equal(await saveBuilder(db,session,t+1800,draft),null);
 assert.equal((await saveBuilder(db,session,t,draft)).revision,1);assert.equal(await saveBuilder(db,session,t,draft),null);
 assert.equal(await publicBuilder(db,'hello'),null);
 assert.equal(await publishBuilder(db,session,t,pub,[]),null);assert.equal(await publishBuilder(db,'bad',t,pub,media),null);
 assert.equal((await publishBuilder(db,session,t,pub,media)).revision,1);assert.equal(await publishBuilder(db,session,t,pub,media),null);
 assert.deepEqual(await publicBuilder(db,'hello'),value);assert.equal((await builderRows(db)).length,2);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_cms_activity').get().n,2);
 sql.exec('DELETE FROM axi_owner_session');assert.equal(await publishBuilder(db,session,t,{...pub,publishedRevision:1},media),null);
});
test('rendered HTML escapes user text and uses local links',()=>{
 const html=builderHTML('hello',value);
 assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes('<script>alert(1)'));
 assert.match(html,/href="https:\/\/axilleas.pages.dev\/p\/hello"/);assert.match(html,/src="\/assets\/portrait.webp"/);
 assert.equal(builderHTML('bad/slug',value),null);
});
test('public route is off by default, missing pages and draft pages are 404',async()=>{
 const {db}=setup(),request=new Request('https://axilleas.pages.dev/p/hello'),next=()=>{throw Error('unexpected fallback')};
 await saveBuilder(db,session,t,{slug:'hello',settings:value,expectedRevision:0});
 assert.equal((await middleware({request,env:{DB:db},next})).status,404);
 assert.equal((await middleware({request,env:{DB:db,AXI_BUILDER_ENABLED:'1'},next})).status,404);
 await publishBuilder(db,session,t,{slug:'hello',draftRevision:1,publishedRevision:0},media);
 const result=await middleware({request,env:{DB:db,AXI_BUILDER_ENABLED:'1'},next});
 assert.equal(result.status,200);assert.equal(result.headers.get('Cache-Control'),'no-store');assert.match(await result.text(),/New page/);
});
test('new endpoints reject anonymous and cross-origin access',async()=>{
 for(const a of ['builder-list','builder-save','builder-publish-options','builder-publish','builder-preview','builder-lifecycle-options','builder-lifecycle','media-list'])for(const [origin,status] of [['https://axilleas.pages.dev',401],['https://evil.example',403]]){
 const request=new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:a})});
 assert.equal((await admin({request,env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,status);
 }
});

test('archive and restore draft preserve data and monotonically increasing revisions',async()=>{
 const {sql,db}=setup(),draft={slug:'hello',settings:value,expectedRevision:0};
 assert.equal(builderLifecycle({slug:'../admin',operation:'archive-draft',revision:1}),null);
 assert.equal(builderLifecycle({slug:'hello',operation:'delete',revision:1}),null);
 await saveBuilder(db,session,t,draft);
 const archive={slug:'hello',operation:'archive-draft',revision:1};
 assert.equal(await changeBuilderLifecycle(db,'bad',t,archive),null);
 assert.equal(await changeBuilderLifecycle(db,session,t+1800,archive),null);
 assert.equal((await changeBuilderLifecycle(db,session,t,archive)).revision,2);
 assert.equal(await changeBuilderLifecycle(db,session,t,archive),null);
 const row=(await builderRows(db))[0];assert.equal(row.withdrawn,1);assert.deepEqual(row.settings,value);
 assert.equal(await publishBuilder(db,session,t,{slug:'hello',draftRevision:2,publishedRevision:0},media),null);
 assert.equal((await saveBuilder(db,session,t,{...draft,expectedRevision:2})).revision,3);
 assert.equal((await builderRows(db))[0].withdrawn,0);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_cms_activity').get().n,3);
});
test('withdrawal blocks known inbound links, preserves content and returns 404 until republished',async()=>{
 const {sql,db}=setup(),draft={slug:'hello',settings:value,expectedRevision:0};
 await saveBuilder(db,session,t,draft);await publishBuilder(db,session,t,{slug:'hello',draftRevision:1,publishedRevision:0},media);
 const p={slug:'hello',operation:'withdraw-page',revision:1};
 sql.prepare("INSERT INTO axi_navigation(stage,settings) VALUES('published',?)").run(JSON.stringify({links:[{path:'/p/hello'}]}));
 assert.equal(await changeBuilderLifecycle(db,session,t,p),null);sql.exec('DELETE FROM axi_navigation');
 const inbound={...value,blocks:[{type:'button',text:pair('Go'),path:'/p/hello'}]};
 await saveBuilder(db,session,t,{slug:'other',settings:inbound,expectedRevision:0});
 await publishBuilder(db,session,t,{slug:'other',draftRevision:1,publishedRevision:0},media);
 assert.equal(await changeBuilderLifecycle(db,session,t,p),null);
 assert.ok(await changeBuilderLifecycle(db,session,t,{slug:'other',operation:'withdraw-page',revision:1}));
 assert.equal((await changeBuilderLifecycle(db,session,t,p)).revision,2);
 assert.equal(await publicBuilder(db,'hello'),null);
 const request=new Request('https://axilleas.pages.dev/p/hello');
 assert.equal((await middleware({request,env:{DB:db,AXI_BUILDER_ENABLED:'1'},next(){throw Error('fallback')}})).status,404);
 assert.equal(await publishBuilder(db,session,t,{slug:'other',draftRevision:1,publishedRevision:2},media),null);
 assert.equal((await publishBuilder(db,session,t,{slug:'hello',draftRevision:1,publishedRevision:2},media)).revision,3);
 assert.deepEqual(await publicBuilder(db,'hello'),value);
});
test('private preview uses public layout and has no scripts or navigable links',()=>{
 const html=builderPreview('hello',value,'el','light');
 assert.match(html,/<html lang="el" data-theme="light">/);assert.match(html,/<h1[^>]*>Νέα σελίδα<\/h1>/);
 assert.match(html,/https:\/\/axilleas.pages.dev\/assets\/style.css/);
 assert.match(html,/Content-Security-Policy/);assert.match(html,/noindex,nofollow/);
 assert.ok(!/<script\b/.test(html));assert.ok(!/<a\b[^>]*\bhref=/.test(html));
 assert.ok(html.includes('&lt;script&gt;'));assert.equal(builderPreview('hello',value,'xx','light'),null);
});

test('visual block properties use finite safe tokens and preserve default content',()=>{
 const styled={...value,blocks:[{...value.blocks[0],surface:'panel',padding:'roomy',size:'large'}]};
 assert.deepEqual(builderSettings(styled,media),styled);
 const html=builderHTML('hello',styled);
 assert.match(html,/data-surface="panel" data-padding="roomy" data-size="large"/);
 assert.match(builderHTML('hello',value),/data-surface="plain" data-padding="none" data-size="normal"/);
 for(const [key,bad] of [['surface','url(https://evil.example)'],['padding','9999px'],['size','" onclick="alert(1)']]){
  assert.equal(builderSettings({...value,blocks:[{...value.blocks[0],[key]:bad}]},media),null);
 }
 const preview=builderPreview('hello',styled,'en','dark');
 assert.match(preview,/data-surface="panel" data-padding="roomy" data-size="large"/);
});

test('rich blocks are escaped, media restricted to catalog and responsive styles finite',()=>{
 const library=[...media,{path:'/assets/tour.mp4',kind:'video',bytes:100}];
 const styled={...value,blocks:[
  {type:'quote',text:pair('A <quote>'),tone:'cyan',mobile:'center',radius:'round'},
  {type:'code',text:pair('const x = "<script>";')},
  {type:'pdf',text:pair('Read PDF'),path:'/guides/cv-en.pdf'},
  {type:'video',text:pair('Tour'),path:'/assets/tour.mp4'}
 ]};
 assert.ok(builderSettings(styled,library));
 const html=builderHTML('hello',styled);
 assert.match(html,/data-tone="cyan" data-mobile="center" data-radius="round"/);
 assert.match(html,/<blockquote[^>]*>A &lt;quote&gt;<\/blockquote>/);
 assert.match(html,/<pre><code/);assert.ok(!html.includes('const x = "<script>"'));
 assert.match(html,/<video controls preload="none" src="\/assets\/tour.mp4"/);
 const preview=builderPreview('hello',styled,'en','dark');
 assert.ok(!/<video\b/.test(preview));assert.match(preview,/Video preview disabled/);
 for(const b of [
 {type:'pdf',text:pair('bad'),path:'/assets/portrait.webp'},
 {type:'video',text:pair('bad'),path:'https://evil.example/tour.mp4'},
 {type:'video',text:pair('bad'),path:'/assets/missing.mp4'},
 {...styled.blocks[0],tone:'red;display:none'},
 {...styled.blocks[0],mobile:'hidden'},
 {...styled.blocks[0],radius:'999px'}
 ])assert.equal(builderSettings({...value,blocks:[b]},library),null);
});

test('published custom pages have share metadata with correct canonical route',()=>{
 const html=builderHTML('share-test',{title:{en:'Title & more',el:'Τίτλος'},description:{en:'Description',el:'Περιγραφή'},blocks:[]});
 assert.ok(html.includes('property="og:url" content="https://axilleas.pages.dev/p/share-test"'));
 assert.ok(html.includes('name="twitter:title" content="Title &amp; more"'));
 assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
 assert.ok(html.includes('property="og:image" content="https://axilleas.pages.dev/assets/social-card.jpg"'));
});
