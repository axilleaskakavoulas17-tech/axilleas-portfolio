import {TABLES,encodeImage,validBackupRow} from '../assets/axi-backup-format.js';
// Application writes advance the audit/version counters; media records are immutable.
const stampSQL="SELECT COALESCE((SELECT MAX(id) FROM axi_cms_activity),0) AS activity,COALESCE((SELECT MAX(id) FROM axi_versions),0) AS versions,(SELECT COUNT(*) FROM axi_media) AS media";
const stamp=r=>[r.activity,r.versions,r.media].join(':');
export async function backupState(db){
 return stamp(await db.prepare(stampSQL).first());
}
export async function backupChunk(db,table,after,expected){
 if(typeof table!=='string'||!Object.hasOwn(TABLES,table)||!Number.isSafeInteger(after)||after<0||typeof expected!=='string'||!/^\d+:\d+:\d+$/.test(expected))return null;
 const columns=TABLES[table].replaceAll(' ',',').replace('image_base64','image');
 const limit=table==='axi_media'?2:20;
 const [state,result]=await db.batch([
  db.prepare(stampSQL),
  db.prepare('SELECT rowid AS cursor,'+columns+' FROM '+table+' WHERE rowid>? ORDER BY rowid LIMIT ?').bind(after,limit+1)
 ]);
 if(stamp(state.results[0])!==expected)return {changed:true};
 const rows=result.results.slice(0,limit).map(r=>{
  const {cursor,...row}=r;
  if(table==='axi_media'){row.image_base64=encodeImage(new Uint8Array(row.image));delete row.image;}
  if(!validBackupRow(table,row))throw Error('backup_invalid');
  return row;
 });
 return {rows,next:result.results.length>limit?result.results[limit-1].cursor:null};
}
