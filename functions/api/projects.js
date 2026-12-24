import {publicProjectRows} from '../../lib/axi-showcase.js';
const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"};
function reply(body,status=200,extra={}){return new Response(JSON.stringify(body),{status,headers:{...headers,...extra}})}
export async function onRequest({request,env}){
 if(request.method!=="GET")return reply({ok:false,error:"method_not_allowed"},405,{Allow:"GET"});
 const lang=new URL(request.url).searchParams.get("lang")??"en";
 if(lang!=="en"&&lang!=="el")return reply({ok:false,error:"invalid_language"},400);
 try{if(!env.DB)return reply({ok:false,error:"unavailable"},503);
 const {results}=await env.DB.prepare("SELECT slug,category,status,title,description,seo_title,seo_description,sort_order FROM published_projects WHERE lang = ? ORDER BY sort_order,slug LIMIT 200").bind(lang).all();
 return reply({ok:true,lang,projects:publicProjectRows(results)});
 }catch{return reply({ok:false,error:"unavailable"},503)}
}
