export const MAX_IMAGE=262144,MAX_COUNT=80,MAX_TOTAL=16777216;
export const mediaID=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export const uploadPath=id=>'/api/media?id='+id;
export const isUploadPath=path=>typeof path==='string'&&/^\/api\/media\?id=[a-f0-9]{64}$/.test(path);
// Accept only bounded JPEG raster data; reject metadata, non-baseline/progressive frames,
// malformed segment lengths and oversized dimensions. This is not a full decoder or malware scan.
export function validJPEG(b){
 if(!(b instanceof Uint8Array)||b.length<20||b.length>MAX_IMAGE||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)return false;
 let i=2,frame=false;
 while(i<b.length-2){
  if(b[i++]!==255)return false;while(b[i]===255)i++;
  const marker=b[i++];if(marker===0||marker===216||marker===217||i+2>b.length)return false;
  const n=b[i]*256+b[i+1];if(n<2||i+n>b.length-2)return false;
  if(marker===224){if(n!==16||String.fromCharCode(...b.slice(i+2,i+7))!=='JFIF\0')return false;}
  else if(marker>=225&&marker<=239||marker===254)return false;
  else if(marker===192||marker===194){
   if(frame||n<8||b[i+2]!==8)return false;
   const h=b[i+3]*256+b[i+4],w=b[i+5]*256+b[i+6],components=b[i+7];
   if(w<1||h<1||w>1600||h>1600||![1,3].includes(components)||n!==8+3*components)return false;
   frame=true;
  }else if(marker===218)return frame&&n>=6&&i+n<b.length-2;
  else if(![196,219,221].includes(marker))return false;
  i+=n;
 }
 return false;
}
const guard='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export async function saveImage(db,session,now,image,expectedID=null){
 if(!validJPEG(image))return null;
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',image)),x=>x.toString(16).padStart(2,'0')).join('');
 if(expectedID!==null&&(!mediaID(expectedID)||id!==expectedID))return null;
 const existing=await db.prepare('SELECT id,bytes FROM axi_media WHERE id=? AND '+guard).bind(id,session,now).first();
 if(existing)return existing;
 return db.prepare('INSERT INTO axi_media(id,bytes,image) SELECT ?,?,? WHERE '+guard+' AND (SELECT COUNT(*) FROM axi_media)<? AND COALESCE((SELECT SUM(bytes) FROM axi_media),0)+?<=? ON CONFLICT(id) DO NOTHING RETURNING id,bytes')
 .bind(id,image.length,image.buffer.slice(image.byteOffset,image.byteOffset+image.byteLength),session,now,MAX_COUNT,image.length,MAX_TOTAL).first();
}
export async function uploadedCatalog(db){
 const r=await db.prepare('SELECT id,bytes FROM axi_media ORDER BY created_at DESC,id LIMIT 80').all();
 return r.results.filter(x=>mediaID(x.id)).map(x=>({path:uploadPath(x.id),kind:'image',bytes:x.bytes,uploaded:true}));
}
export async function readImage(db,id,session,now,publicEnabled){
 if(!mediaID(id))return null;
 return db.prepare("SELECT image,bytes FROM axi_media WHERE id=? AND (("+guard+") OR (?=1 AND EXISTS(SELECT 1 FROM axi_builder b,json_each(b.settings,'$.blocks') j WHERE b.stage='published' AND b.withdrawn=0 AND json_extract(j.value,'$.type')='image' AND json_extract(j.value,'$.path')=?)))")
 .bind(id,session||'',now,publicEnabled?1:0,uploadPath(id)).first();
}
export async function readBounded(request){
 const reader=request.body?.getReader();if(!reader)return null;
 const parts=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_IMAGE){await reader.cancel();return null;}parts.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}return bytes;
}
