import {renderCSS} from '../../lib/axi-appearance.js';
export async function onRequest({request,env}){
 const headers={'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(new URL(request.url).origin!=='https://axilleas.pages.dev')return new Response('',{status:404,headers});
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
 let css='';
 if(env.AXI_APPEARANCE_ENABLED==='1'&&env.DB)try{
   const row=await env.DB.prepare("SELECT settings FROM axi_appearance WHERE stage='published'").first();
   if(row)css=renderCSS(JSON.parse(row.settings));
 }catch{}
 return new Response(request.method==='HEAD'?null:css,{headers});
}
