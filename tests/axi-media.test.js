import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {validJPEG,saveImage,uploadedCatalog,readImage,readBounded,MAX_IMAGE,uploadPath} from '../lib/axi-media.js';
import {builderSettings,saveBuilder,publishBuilder,builderPreview,embedPreviewImages} from '../lib/axi-builder.js';
import {onRequest} from '../functions/api/media.js';
const image=Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAMABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDGooorzz4U/9k=','base64'));
const t=1000,session='test-session',origin='https://axilleas.pages.dev';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql','0009_media.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO axi_owner_credential VALUES(1,?,?,0,?)').run('credential','public-key',t);
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(session,'credential',t+1800);
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x))},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();}};
 return {sql,db};
}
const pair=s=>({en:s,el:s});
const page=path=>({title:pair('Photo'),description:pair('Test'),blocks:[{type:'image',path,text:pair('Image')}]});
test('bounded JPEG raster validation rejects unsupported, oversized, metadata and malformed payloads',async()=>{
 assert.ok(validJPEG(image));assert.equal(validJPEG(new TextEncoder().encode('<svg>')),false);
 assert.equal(validJPEG(new Uint8Array(MAX_IMAGE+1)),false);assert.equal(validJPEG(image.slice(0,-2)),false);
 const large=image.slice(),sof=large.findIndex((v,i)=>v===255&&large[i+1]===192);large[sof+5]=255;assert.equal(validJPEG(large),false);
 const meta=image.slice();meta[3]=225;assert.equal(validJPEG(meta),false);
 assert.equal(await readBounded(new Request(origin+'/api/media',{method:'POST',body:new Uint8Array(MAX_IMAGE+1)})),null);
});
test('image storage is session guarded, deduplicated and bounded by count',async()=>{
 const {sql,db}=setup();
 assert.equal(await saveImage(db,'bad',t,image),null);assert.equal(await saveImage(db,session,t+1800,image),null);
 const row=await saveImage(db,session,t,image);assert.equal(row.bytes,image.length);assert.equal(row.id.length,64);
 assert.equal((await saveImage(db,session,t,image)).id,row.id);
 assert.deepEqual(await uploadedCatalog(db),[{path:uploadPath(row.id),kind:'image',bytes:image.length,uploaded:true}]);
 const stmt=sql.prepare('INSERT INTO axi_media(id,bytes,image) VALUES(?,1,?)');for(let i=0;i<79;i++)stmt.run(i.toString(16).padStart(64,'0'),new Uint8Array([0]));
 const other=image.slice();other[other.length-3]^=1;assert.equal(await saveImage(db,session,t,other),null);
});
test('private image visible only to owner or referenced by an active published page',async()=>{
 const {db}=setup(),row=await saveImage(db,session,t,image),path=uploadPath(row.id),settings=page(path),media=await uploadedCatalog(db);
 assert.ok(builderSettings(settings,media));assert.equal(builderSettings(settings,[]),null);
 assert.ok(await readImage(db,row.id,session,t,false));assert.equal(await readImage(db,row.id,null,t,true),null);
 const draft={slug:'photo',settings,expectedRevision:0};
 await saveBuilder(db,session,t,draft);assert.equal(await readImage(db,row.id,null,t,true),null);
 const html=await embedPreviewImages(builderPreview('photo',settings,'en','dark'),settings,db,session,t);assert.match(html,/src="data:image\/jpeg;base64,/);
 assert.equal(await embedPreviewImages(builderPreview('photo',settings,'en','dark'),settings,db,'bad',t),null);
 await publishBuilder(db,session,t,{slug:'photo',draftRevision:1,publishedRevision:0},media);
 assert.ok(await readImage(db,row.id,null,t,true));assert.equal(await readImage(db,row.id,null,t,false),null);
});
test('upload API rejects disabled, anonymous, cross origin and read-only requests',async()=>{
 const {db}=setup(),req=(o,cookie='')=>new Request(origin+'/api/media',{method:'POST',headers:{Origin:o,'Content-Type':'image/jpeg',Cookie:cookie},body:image});
 const env={DB:db,AXI_MEDIA_UPLOAD_ENABLED:'1',AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1'};
 assert.equal((await onRequest({request:req(origin),env:{...env,AXI_MEDIA_UPLOAD_ENABLED:'0'}})).status,404);
 assert.equal((await onRequest({request:req('https://evil.example'),env})).status,403);
 assert.equal((await onRequest({request:req(origin),env})).status,401);
 const token='A'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
 const {sql,db:db2}=setup();sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(hash,'credential',Math.floor(Date.now()/1000)+1800);
 assert.equal((await onRequest({request:req(origin,'__Host-axi_owner='+token),env:{...env,DB:db2,AXI_CMS_WRITE_ENABLED:'0'}})).status,403);
});

test('authenticated upload API returns an image visible privately, not anonymously',async()=>{
 const {sql,db}=setup(),token='B'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(hash,'credential',Math.floor(Date.now()/1000)+1800);
 const cookie='__Host-axi_owner='+token,env={DB:db,AXI_MEDIA_UPLOAD_ENABLED:'1',AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1'};
 const res=await onRequest({request:new Request(origin+'/api/media',{method:'POST',headers:{Origin:origin,'Content-Type':'image/jpeg',Cookie:cookie},body:image}),env});
 assert.equal(res.status,200);const data=await res.json();assert.ok(data.ok);
 const privateImage=await onRequest({request:new Request(origin+data.path,{headers:{Cookie:cookie}}),env});
 assert.equal(privateImage.status,200);assert.equal(privateImage.headers.get('Content-Type'),'image/jpeg');assert.match(privateImage.headers.get('Cache-Control'),/no-store/);
 assert.deepEqual(new Uint8Array(await privateImage.arrayBuffer()),image);
 assert.equal((await onRequest({request:new Request(origin+data.path),env})).status,404);
});

test('backup media restore preserves exact ID and bytes, rejects mismatches before write',async()=>{
 const {sql,db}=setup(),token='C'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(hash,'credential',Math.floor(Date.now()/1000)+1800);
 const id=Buffer.from(await crypto.subtle.digest('SHA-256',image)).toString('hex');
 const env={DB:db,AXI_MEDIA_UPLOAD_ENABLED:'1',AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1'};
 const req=(query,cookie='__Host-axi_owner='+token)=>new Request(origin+'/api/media?'+query,{method:'POST',headers:{Origin:origin,'Content-Type':'image/jpeg',Cookie:cookie},body:image});
 const call=(query,cookie)=>onRequest({request:req(query,cookie),env});
 assert.equal((await call('restore='+'0'.repeat(64))).status,400);
 assert.equal((await call('restore='+id+'&extra=1')).status,400);
 assert.equal((await call('restore='+id,'')).status,401);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_media').get().n,0);
 const result=await call('restore='+id);assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true,path:uploadPath(id),bytes:image.length});
 assert.equal((await call('restore='+id)).status,200);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axi_media').get().n,1);
 assert.deepEqual(new Uint8Array(sql.prepare('SELECT image FROM axi_media').get().image),image);
 assert.equal((await onRequest({request:new Request(origin+uploadPath(id)),env})).status,404);
});

test('disabling new uploads preserves authorized and already published media reads',async()=>{
 const {sql,db}=setup(),token='D'.repeat(43),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
 sql.prepare('INSERT INTO axi_owner_session VALUES(?,?,?)').run(hash,'credential',Math.floor(Date.now()/1000)+1800);
 const row=await saveImage(db,session,t,image),path=uploadPath(row.id);
 const env={DB:db,AXI_ADMIN_ENABLED:'1',AXI_CMS_WRITE_ENABLED:'1',AXI_MEDIA_UPLOAD_ENABLED:'0',AXI_BUILDER_ENABLED:'1'};
 const get=(cookie='')=>onRequest({request:new Request(origin+path,{headers:{Cookie:cookie}}),env});
 assert.equal((await get('__Host-axi_owner='+token)).status,200);assert.equal((await get()).status,404);
 await saveBuilder(db,session,t,{slug:'photo',settings:page(path),expectedRevision:0});
 await publishBuilder(db,session,t,{slug:'photo',draftRevision:1,publishedRevision:0},await uploadedCatalog(db));
 assert.equal((await get()).status,200);
 assert.equal((await onRequest({request:new Request(origin+'/api/media',{method:'POST',headers:{Origin:origin,'Content-Type':'image/jpeg',Cookie:'__Host-axi_owner='+token},body:image}),env})).status,404);
});
