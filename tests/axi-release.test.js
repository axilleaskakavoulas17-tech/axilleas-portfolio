import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseStatus} from '../lib/axi-release.js';
import {sitemapResponse} from '../lib/axi-sitemap.js';
import {onRequest} from '../functions/api/admin.js';
import {onRequest as middleware} from '../functions/_middleware.js';
const origin='https://axilleas.pages.dev';
test('release status reports effective gates, missing schema, and never exposes secret values',async()=>{
 const DB={prepare(sql){assert.match(sql,/sqlite_master/);return {async all(){return {results:[{name:'axi_versions'}]}}}}};
 const env={DB,AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_DYNAMIC_ENABLED:'1',AXI_CMS_PUBLISH_ENABLED:'1',AXI_PAGES_PUBLISH_ENABLED:'1',AXI_ENROLLMENT_SECRET:'do-not-return'};
 const a=await releaseStatus(env);assert.equal(a.writing,false);assert.equal(a.enrollmentOpen,true);assert.ok(a.missing.includes('axi_media'));assert.ok(!a.missing.includes('axi_versions'));assert.ok(!JSON.stringify(a).includes('do-not-return'));
 delete env.AXI_ENROLLMENT_SECRET;
 const b=await releaseStatus(env);assert.equal(b.modules.find(x=>x.name==='projects').publish,true);assert.equal(b.modules.find(x=>x.name==='pages').publish,false);assert.equal(b.sessionMinutes,30);
});
test('release diagnostics require owner session',async()=>{
 for(const [o,status] of [[origin,401],['https://evil.example',403]]){
 const req=new Request(origin+'/api/admin',{method:'POST',headers:{Origin:o,'Content-Type':'application/json'},body:JSON.stringify({action:'release-status'})});
 assert.equal((await onRequest({request:req,env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,status);
 }
});
test('dynamic sitemap lists only safe active published pages and preserves static fallback',async()=>{
 const row=lang=>({slug:'new-project',lang,category:'software',status:'concept',title:'Title',description:'Description',seo_title:'SEO',seo_description:'Meta',sort_order:2,revision:1});
 const settings=JSON.stringify({title:{en:'Title',el:'Τίτλος'},description:{en:'Body',el:'Κείμενο'},blocks:[]});
 const DB={prepare(q){assert.match(q,/published_projects|stage='published' AND withdrawn=0/);assert.doesNotMatch(q,/draft_projects/);return {async all(){return {results:q.includes('published_projects')?[row('en'),row('el')]:[{slug:'valid-page',settings},{slug:'bad<script>',settings},{slug:'broken',settings:'bad'}]}}}}};
 const request=new Request(origin+'/sitemap.xml');
 const enabled=await middleware({request,env:{DB,AXI_DYNAMIC_ENABLED:'1',AXI_BUILDER_ENABLED:'1'},next:()=>{throw Error('unexpected')}});
 assert.match(enabled.headers.get('Content-Type'),/xml/);assert.equal(enabled.headers.get('Cache-Control'),'no-store');
 const xml=await enabled.text();for(const p of ['/projects/pi-server','/projects/maintenance-manager','/p/valid-page','/websites','/apps'])assert.ok(xml.includes(origin+p+'</loc>'));
 for(const p of ['bad<script>','/p/broken','/admin','github.io','/projects/new-project','/projects/nemesis','/software</loc>'])assert.ok(!xml.includes(p));
 const disabled=await (await sitemapResponse(request,{DB})).text();assert.ok(!disabled.includes('/p/valid-page'));assert.ok(!disabled.includes('/projects/new-project'));
 const fallback=await (await sitemapResponse(request,{DB:{prepare(){throw Error('offline')}},AXI_DYNAMIC_ENABLED:'1',AXI_BUILDER_ENABLED:'1'})).text();assert.equal(fallback,disabled);
 assert.equal(await (await sitemapResponse(new Request(origin+'/sitemap.xml',{method:'HEAD'}),{})).text(),'');
});
