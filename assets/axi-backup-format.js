// Shared format for content-only backups. No auth, sessions or environment secrets.
export const FORMAT='axi-content-backup-v1',MAX_BACKUP=64*1024*1024,MAX_ROWS=100000;
const project='slug lang category status title description seo_title seo_description sort_order revision updated_at';
export const TABLES=Object.freeze({
 published_projects:project,draft_projects:project,
 axi_page_content:'page field_key stage en el revision updated_at',
 axi_appearance:'stage settings revision updated_at',
 axi_layout:'page stage settings revision updated_at',
 axi_builder:'slug stage settings withdrawn revision updated_at',
 axi_navigation:'stage settings revision updated_at',
 axi_cms_activity:'id action slug lang revision occurred_at',
 axi_versions:'id kind item subkey stage revision payload withdrawn captured_at',
 axi_media:'id bytes image_base64 created_at'
});
export const names=Object.freeze(Object.keys(TABLES));
const integerKeys=new Set(['sort_order','revision','withdrawn','bytes']);
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>object(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export async function sha256(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export function encodeImage(bytes){
 let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);
}
export function validBackupRow(table,row){
 if(!Object.hasOwn(TABLES,table)||!exact(row,TABLES[table].split(' ')))return false;
 for(const [k,v] of Object.entries(row)){
   const number=integerKeys.has(k)||k==='id'&&table!=='axi_media';
   if(number?(!Number.isSafeInteger(v)||v<0):(typeof v!=='string'||v.length>(k==='image_base64'?350000:100000)))return false;
 }
 if('revision'in row&&row.revision<1)return false;
 if('withdrawn'in row&&![0,1].includes(row.withdrawn))return false;
 if('stage'in row&&!['draft','published'].includes(row.stage))return false;
 if(table==='axi_media')return /^[a-f0-9]{64}$/.test(row.id)&&row.bytes>=1&&row.bytes<=262144&&row.image_base64.length===4*Math.ceil(row.bytes/3)&&/^[A-Za-z0-9+/]+={0,2}$/.test(row.image_base64);
 return true;
}
export async function packBackup(data){
 const payload=JSON.stringify(data),bytes=new TextEncoder().encode(payload);
 if(bytes.length>MAX_BACKUP)throw Error('backup_limit');
 return JSON.stringify({format:FORMAT,sha256:await sha256(bytes),payload});
}
export async function inspectBackup(text,includeTables=false){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BACKUP*2+1024)throw Error('backup_limit');
 let outer,data;try{outer=JSON.parse(text);}catch{throw Error('backup_invalid');}
 if(!exact(outer,['format','sha256','payload'])||outer.format!==FORMAT||typeof outer.payload!=='string'||typeof outer.sha256!=='string'||!/^[a-f0-9]{64}$/.test(outer.sha256))throw Error('backup_invalid');
 const bytes=new TextEncoder().encode(outer.payload);
 if(bytes.length>MAX_BACKUP)throw Error('backup_limit');
 if(await sha256(bytes)!==outer.sha256)throw Error('backup_checksum');
 try{data=JSON.parse(outer.payload);}catch{throw Error('backup_invalid');}
 if(!exact(data,['createdAt','source','tables'])||data.source!=='axilleas.pages.dev'||typeof data.createdAt!=='string'||!Number.isFinite(Date.parse(data.createdAt))||!exact(data.tables,names))throw Error('backup_invalid');
 const counts={};let total=0,mediaBytes=0;
 for(const table of names){
  const rows=data.tables[table];if(!Array.isArray(rows))throw Error('backup_invalid');
  total+=rows.length;if(total>MAX_ROWS)throw Error('backup_limit');
  counts[table]=rows.length;
  for(const row of rows){
   if(!validBackupRow(table,row))throw Error('backup_invalid');
   if(table==='axi_media'){
    let image;try{image=Uint8Array.from(atob(row.image_base64),x=>x.charCodeAt(0));}catch{throw Error('backup_invalid');}
    if(image.length!==row.bytes||await sha256(image)!==row.id)throw Error('backup_checksum');
    mediaBytes+=image.length;
   }
  }
 }
 if(counts.axi_media>80||mediaBytes>16777216)throw Error('backup_limit');
 return {createdAt:data.createdAt,counts,total,mediaBytes,...(includeTables?{tables:data.tables}:{})};
}
