import {active,rate} from './admin.js';
import {MAX_IMAGE,mediaID,saveImage,readImage,readBounded,validJPEG,uploadPath} from '../../lib/axi-media.js';
const ORIGIN='https://axilleas.pages.dev';
const base={'Cache-Control':'no-store, private, max-age=0','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...base,'Content-Type':'application/json; charset=utf-8'}});
const fail=(status,error)=>reply({ok:false,error},status);
const now=()=>Math.floor(Date.now()/1000);
export async function onRequest({request,env}){
 const url=new URL(request.url);
 if(url.origin!==ORIGIN||!env.DB)return fail(404,'not_found');
 try{
  if(request.method==='POST'){
   if(env.AXI_MEDIA_UPLOAD_ENABLED!=='1')return fail(404,'not_found');
   if(request.headers.get('Origin')!==ORIGIN||(request.headers.has('Sec-Fetch-Site')&&request.headers.get('Sec-Fetch-Site')!=='same-origin'))return fail(403,'denied');
   if(env.AXI_ADMIN_ENABLED!=='1')return fail(503,'disabled');
   const session=await active(env.DB,request);if(!session)return fail(401,'login_required');
   if(env.AXI_CMS_WRITE_ENABLED!=='1'||env.AXI_ENROLLMENT_SECRET)return fail(403,'cms_read_only');
   if(request.headers.get('Content-Type')!=='image/jpeg'||Number(request.headers.get('Content-Length')||0)>MAX_IMAGE)return fail(400,'invalid_image');
   if(!await rate(env.DB,request))return fail(429,'try_later');
   const restore=url.searchParams.get('restore');
   if(url.searchParams.size!==0&&(url.searchParams.size!==1||!mediaID(restore)))return fail(400,'invalid_image');
   const bytes=await readBounded(request);if(!validJPEG(bytes))return fail(400,'invalid_image');
   if(restore!==null){
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
     if(hash!==restore)return fail(400,'backup_checksum');
   }
   const row=await saveImage(env.DB,session.token_hash,now(),bytes,restore);
   return row?reply({ok:true,path:uploadPath(row.id),bytes:row.bytes}):fail(409,'media_limit');
  }
  if(!['GET','HEAD'].includes(request.method))return fail(405,'method_not_allowed');
  const id=url.searchParams.get('id');if(!mediaID(id)||url.searchParams.size!==1)return fail(404,'not_found');
  const session=env.AXI_ADMIN_ENABLED==='1'&&(!request.headers.has('Sec-Fetch-Site')||request.headers.get('Sec-Fetch-Site')==='same-origin')?await active(env.DB,request):null;
  const row=await readImage(env.DB,id,session?.token_hash,now(),env.AXI_BUILDER_ENABLED==='1');
  if(!row)return fail(404,'not_found');
  return new Response(request.method==='HEAD'?null:new Uint8Array(row.image),{headers:{...base,'Content-Type':'image/jpeg','Content-Length':String(row.bytes)}});
 }catch{return fail(503,'unavailable');}
}
