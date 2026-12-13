import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {analyticsPath,countView,analyticsReport,collectView} from '../lib/axi-analytics.js';
import {onRequest} from '../functions/api/admin.js';
import {onRequest as middleware} from '../functions/_middleware.js';
const origin='https://axilleas.pages.dev',today=new Date('2026-12-13T12:00:00Z');
const request=(path,headers={},method='GET')=>new Request(origin+path,{method,headers:{'Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate',...headers}});
const html=(status=200)=>new Response('<html></html>',{status,headers:{'Content-Type':'text/html; charset=utf-8'}});
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0007_builder.sql','0011_analytics.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}},async run(){return stmt.run(...args)}});return wrapped();},async batch(stmts){return Promise.all(stmts.map(s=>s.all()));}};
 return {sql,db};
}
test('page views only count eligible navigation, canonicalize and ignore tracking parameters',()=>{
 assert.equal(analyticsPath(request('/index.html?secret=abc'),html()),'/');
 assert.equal(analyticsPath(request('/about.html'),html()),'/about');
 assert.equal(analyticsPath(request('/projects/nemesis.html?x=1'),html()),'/projects/nemesis');
 assert.equal(analyticsPath(request('/p/test/'),html()),'/p/test');
 for(const p of ['/admin','/api/admin','/assets/test.js','/unknown'])assert.equal(analyticsPath(request(p),html()),null);
 for(const h of [{'Sec-GPC':'1'},{DNT:'1'},{'Sec-Fetch-Dest':'image'},{'Sec-Fetch-Mode':'cors'},{'Sec-Purpose':'prefetch'},{Cookie:'__Host-axi_owner=abc'}])assert.equal(analyticsPath(request('/',h),html()),null);
 assert.equal(analyticsPath(request('/'),html(404)),null);
 assert.equal(analyticsPath(request('/',{},'HEAD'),html()),null);
 assert.equal(analyticsPath(new Request('https://preview.axilleas.pages.dev/',{headers:{'Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate'}}),html()),null);
});
test('counts and reporting fill missing dates and retain only rolling 90 days on new insert',async()=>{
 const {sql,db}=setup();
 await countView(db,'/',new Date('2026-01-01T12:00:00Z'));
 await countView(db,'/',today);await countView(db,'/',today);await countView(db,'/about',today);
 await countView(db,'/projects/nemesis',new Date('2026-12-12T12:00:00Z'));
 assert.equal(await countView(db,'/projects/unknown',today),false);
 assert.equal(await countView(db,'/p/unknown',today),false);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM axi_analytics_daily WHERE day='2026-01-01'").get().n,0);
 const report=await analyticsReport(db,7,today);
 assert.equal(report.total,4);assert.equal(report.today,3);assert.equal(report.series.length,7);
 assert.equal(report.series[0].views,0);assert.deepEqual(report.top[0],{path:'/',views:2});
 assert.equal(await analyticsReport(db,365,today),null);
});
test('custom pages counted only when published and active',async()=>{
 const {sql,db}=setup();
 sql.exec("CREATE TABLE axi_cms_activity(action TEXT,slug TEXT,lang TEXT,revision INTEGER)");
 sql.prepare("INSERT INTO axi_builder(slug,stage,settings) VALUES('test','draft','{}')").run();
 assert.equal(await countView(db,'/p/test',today),false);
 sql.prepare("INSERT INTO axi_builder(slug,stage,settings) VALUES('test','published','{}')").run();
 assert.equal(await countView(db,'/p/test',today),true);
 sql.exec("UPDATE axi_builder SET withdrawn=1 WHERE stage='published'");
 assert.equal(await countView(db,'/p/test',today),false);
});
test('disabled collection never writes and analytics errors do not break responses',async()=>{
 const {db}=setup(),pending=[],context={request:request('/'),env:{DB:db},waitUntil(p){pending.push(p)},next:async()=>html()};
 assert.equal((await middleware(context)).status,200);assert.equal(pending.length,0);
 context.env.AXI_ANALYTICS_ENABLED='1';assert.equal((await middleware(context)).status,200);await Promise.all(pending);assert.equal(pending.length,1);
 context.env.DB={prepare(){throw Error('offline')}};const r=html();assert.equal(collectView(context,r),r);await Promise.all(pending);
});
test('analytics report rejects anonymous and cross-origin requests',async()=>{
 for(const [o,status] of [[origin,401],['https://evil.example',403]]){
 const req=new Request(origin+'/api/admin',{method:'POST',headers:{Origin:o,'Content-Type':'application/json'},body:JSON.stringify({action:'analytics-report',days:7})});
 assert.equal((await onRequest({request:req,env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,status);
 }
});
