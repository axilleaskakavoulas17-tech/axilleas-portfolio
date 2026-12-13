import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {backupState,backupChunk} from '../lib/axi-backup.js';
import {names,packBackup,inspectBackup,sha256,encodeImage,validBackupRow} from '../assets/axi-backup-format.js';
import {onRequest} from '../functions/api/admin.js';
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const n of ['0001_content.sql','0002_owner_auth.sql','0003_cms.sql','0004_page_content.sql','0005_appearance.sql','0006_layout.sql','0007_builder.sql','0008_navigation.sql','0009_media.sql','0010_versions.sql'])sql.exec(readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8'));
 const db={prepare(q){const stmt=sql.prepare(q);const wrapped=(args=[])=>({bind(...v){return wrapped(v)},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}});return wrapped();},async batch(stmts){return Promise.all(stmts.map(s=>s.all()));}};
 return {sql,db};
}
function project(sql,i){
 sql.prepare("INSERT INTO draft_projects(slug,lang,category,status,title,description,seo_title,seo_description) VALUES(?,'en','software','concept','Title','Body','SEO','Description')").run('item-'+i);
}
const empty=()=>({createdAt:'2026-12-13T08:00:00Z',source:'axilleas.pages.dev',tables:Object.fromEntries(names.map(n=>[n,[]]))});
test('backup uses explicit content table allowlist, keyset paging and consistency stamp',async()=>{
 const {sql,db}=setup();for(let i=0;i<45;i++)project(sql,i);
 const state=await backupState(db),seen=[];
 let after=0;do{const r=await backupChunk(db,'draft_projects',after,state);seen.push(...r.rows);after=r.next;}while(after!==null);
 assert.equal(seen.length,45);assert.equal(new Set(seen.map(x=>x.slug)).size,45);assert.ok(!Object.hasOwn(seen[0],'cursor'));
 for(const table of ['axi_owner_session','axi_owner_credential','axi_owner_rate','axi_cms_stepup','draft_projects;DROP TABLE axi_versions','__proto__'])assert.equal(await backupChunk(db,table,0,state),null);
 assert.equal(await backupChunk(db,'draft_projects',-1,state),null);
 project(sql,46);assert.deepEqual(await backupChunk(db,'draft_projects',0,state),{changed:true});
});
test('round trip all tables including binary media, with no identity or session data',async()=>{
 const {sql,db}=setup();project(sql,1);
 const bytes=Uint8Array.of(255,216,255,217),id=await sha256(bytes);
 sql.prepare('INSERT INTO axi_media(id,bytes,image) VALUES(?,?,?)').run(id,bytes.length,bytes);
 const state=await backupState(db),data=empty();
 for(const table of names){let after=0;do{const r=await backupChunk(db,table,after,state);data.tables[table].push(...r.rows);after=r.next;}while(after!==null);}
 const result=await inspectBackup(await packBackup(data));
 assert.equal(result.counts.draft_projects,1);assert.equal(result.counts.axi_versions,1);assert.equal(result.counts.axi_cms_activity,1);
 assert.equal(result.counts.axi_media,1);assert.equal(result.mediaBytes,4);assert.equal(data.tables.axi_media[0].image_base64,encodeImage(bytes));
 assert.equal(names.length,10);
});
test('checksum, schema, unknown fields and per-image digest validation reject damaged files',async()=>{
 const data=empty(),outer=JSON.parse(await packBackup(data));
 outer.payload=outer.payload.replace('2026','2025');await assert.rejects(inspectBackup(JSON.stringify(outer)),/backup_checksum/);
 const foreign=empty();foreign.tables.axi_owner_session=[];await assert.rejects(inspectBackup(await packBackup(foreign)),/backup_invalid/);
 const bad=empty();bad.tables.axi_media.push({id:'0'.repeat(64),bytes:4,image_base64:'AAAAAA==',created_at:'2026-12-13'});
 await assert.rejects(inspectBackup(await packBackup(bad)),/backup_checksum/);
 assert.equal(validBackupRow('axi_media',{id:'a'.repeat(64),bytes:1,image_base64:'AA==',created_at:'x',token:'secret'}),false);
});
test('backup endpoints reject anonymous and foreign origin requests',async()=>{
 for(const a of ['backup-state','backup-chunk'])for(const [origin,status] of [['https://axilleas.pages.dev',401],['https://evil.example',403]]){
 const request=new Request('https://axilleas.pages.dev/api/admin',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:a})});
 assert.equal((await onRequest({request,env:{DB:{},AXI_ADMIN_ENABLED:'1'}})).status,status);
 }
});
