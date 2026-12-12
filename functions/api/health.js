const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"};
function reply(body,status=200,extra={}){return new Response(JSON.stringify(body),{status,headers:{...headers,...extra}})}
export async function onRequest({request,env}){
 if(request.method!=="GET")return reply({ok:false,error:"method_not_allowed"},405,{Allow:"GET"});
 try{if(!env.DB)return reply({ok:false,error:"unavailable"},503);
 const row=await env.DB.prepare("SELECT 1 AS ready").first();
 if(row?.ready!==1)return reply({ok:false,error:"unavailable"},503);
 return reply({ok:true,database:"connected"});
 }catch{return reply({ok:false,error:"unavailable"},503)}
}
