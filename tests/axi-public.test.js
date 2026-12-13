import test from 'node:test';
import assert from 'node:assert/strict';
import {pageRoute,pairs,card,genericDetail,newCards,rewrite,dynamicResponse} from '../lib/axi-public.js';
import {onRequest} from '../functions/_middleware.js';
const origin='https://axilleas.pages.dev';
const row=(lang,extra={})=>({slug:'new-project',lang,category:'software',status:'concept',title:'Title',description:'Description',seo_title:'SEO',seo_description:'Meta',sort_order:2,revision:1,...extra});
const pair=(extra={})=>[row('en',extra),row('el',extra)];
test('only intended routes are accepted, admin and assets excluded',()=>{
 for(const path of ['/','/index.html','/software','/hardware.html','/explorer','/projects/nemesis.html','/projects/new-project'])assert.ok(pageRoute(path));
 for(const path of ['/api/admin','/admin','/about','/assets/style.css','/projects/../admin','/projects/%2f'])assert.equal(pageRoute(path),null);
});
test('bilingual rows validated and sorted',()=>{
 assert.equal(pairs(pair())[0].slug,'new-project');
 assert.throws(()=>pairs([row('el')]));
 assert.throws(()=>pairs([...pair(),row('el')]));
 assert.throws(()=>pairs([row('el'),row('en',{category:'hardware'})]));
 assert.throws(()=>pairs(pair({slug:'a"><script>'})));
 assert.throws(()=>pairs(pair({status:'unknown'})));
 const sorted=pairs([...pair({sort_order:4}),...pair({slug:'first',sort_order:0})]);
 assert.equal(sorted[0].slug,'first');
});
test('new cards only on relevant catalogs; existing images remain',()=>{
 const data=pairs([...pair(),...pair({slug:'nemesis'}),...pair({slug:'new-hardware',category:'hardware'})]);
 assert.deepEqual(newCards(data,'software').map(x=>x.slug),['new-project']);
 assert.deepEqual(newCards(data,'hardware').map(x=>x.slug),['new-hardware']);
 assert.equal(newCards(data,'explorer').length,2);
 assert.equal(newCards(data,'home').length,0);
});
test('published text is escaped in markup and attributes',()=>{
 const p=pairs(pair({title:'"><script>alert(1)</script>',description:'<img src=x onerror=alert(1)>',seo_title:'"><script>',seo_description:'" onload="bad'}))[0];
 for(const html of [card(p,'software'),card(p,'explorer'),genericDetail(p)]){
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('<img src=x onerror='));
 }
 assert.match(genericDetail(p),/https:\/\/axilleas.pages.dev\/projects\/new-project/);
});
test('edited details and cards register targeted transformations only',()=>{
 class Fake {constructor(){this.handlers=[];}on(s,h){this.handlers.push([s,h]);return this;}transform(){return this.handlers;}}
 const p=pairs(pair({slug:'nemesis',revision:2}));
 const handlers=rewrite(null,{page:'detail',slug:'nemesis'},p,Fake);
 assert.ok(handlers.some(([s])=>s==='.detailhero p.lead'));
 assert.ok(handlers.some(([s])=>s==='meta[name="description"]'));
 assert.ok(!handlers.some(([s])=>s.includes('form')));
 const cards=rewrite(null,{page:'software'},p,Fake);
 assert.ok(cards.some(([s])=>s.includes('nemesis.html')&&s.endsWith('h3')));
 assert.equal(rewrite(null,{page:'detail',slug:'nemesis'},pairs(pair({slug:'nemesis'})),Fake).length,0);
});
test('dynamic response strips stale cache validators',async()=>{
 const r=dynamicResponse(new Response('body',{headers:{ETag:'old','Content-Length':'4'}}));
 assert.equal(r.headers.get('ETag'),null);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('X-AXI-Content'),'d1');assert.equal(await r.text(),'body');
});
test('disabled flag, preview, admin and DB failure pass through',async()=>{
 let calls=0;const next=async()=>{calls++;return new Response('static');};
 const db={prepare(){throw Error('offline')}};
 for(const [url,env] of [[origin+'/software',{DB:db}],['https://preview.axilleas.pages.dev/software',{DB:db,AXI_DYNAMIC_ENABLED:'1'}],[origin+'/api/admin',{DB:db,AXI_DYNAMIC_ENABLED:'1'}],[origin+'/software',{DB:db,AXI_DYNAMIC_ENABLED:'1'}]]){
  assert.equal(await (await onRequest({request:new Request(url),env,next})).text(),'static');
 }
 assert.equal(calls,4);
});
test('new project renders from published data without touching static asset',async()=>{
 let sql='';
 const db={prepare(query){sql=query;return {bind(slug){assert.equal(slug,'new-project');return {async all(){return {results:pair()}}}}}}};
 const r=await onRequest({request:new Request(origin+'/projects/new-project'),env:{DB:db,AXI_DYNAMIC_ENABLED:'1'},next:()=>{throw Error('should not call')}});
 assert.match(sql,/FROM published_projects/);assert.doesNotMatch(sql,/draft_projects/);assert.equal(r.status,200);assert.equal(r.headers.get('X-AXI-Content'),'d1');assert.match(await r.text(),/Description/);
});

test('generated project HEAD and GET are consistent, missing projects are not indexed',async()=>{
 const DB={prepare(sql){assert.match(sql,/WHERE slug=\?/);return {bind(slug){return {async all(){return {results:slug==='new-project'?pair():[]}}}}}}};
 const env={DB,AXI_DYNAMIC_ENABLED:'1'},next=()=>{throw Error('must not fall back')};
 for(const method of ['GET','HEAD']){
  const found=await onRequest({request:new Request(origin+'/projects/new-project',{method}),env,next});
  assert.equal(found.status,200);assert.equal(found.headers.get('Cache-Control'),'no-store');
  const body=await found.text();assert.equal(method==='HEAD'?body==='':body.includes('Description'),true);
  const missing=await onRequest({request:new Request(origin+'/projects/missing-project',{method}),env,next});
  assert.equal(missing.status,404);assert.equal(missing.headers.get('X-Robots-Tag'),'noindex');if(method==='HEAD')assert.equal(await missing.text(),'');
 }
});

test('generated detail includes complete escaped social metadata',()=>{
 const p=pairs(pair({seo_title:'Title & "quote"',seo_description:'A <description>'}))[0],html=genericDetail(p);
 assert.ok(html.includes('property="og:url" content="'+origin+'/projects/new-project"'));
 assert.ok(html.includes('name="twitter:title" content="Title &amp; &quot;quote&quot;"'));
 assert.ok(html.includes('name="twitter:description" content="A &lt;description&gt;"'));
 assert.ok(html.includes('property="og:image" content="'+origin+'/assets/social-card.jpg"'));
});
