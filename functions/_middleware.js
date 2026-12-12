import {ORIGIN,pageRoute,pairs,rewrite,genericDetail,dynamicResponse,staticCards} from '../lib/axi-public.js';
export async function onRequest(context){
 const {request,env,next}=context,url=new URL(request.url),route=pageRoute(url.pathname);
 if(request.method!=='GET'||url.origin!==ORIGIN||env.AXI_DYNAMIC_ENABLED!=='1'||!env.DB||!route)return next();
 // Static fallback remains available if D1 is unavailable. No public mutations.
 let projects;
 try{
   const result=await env.DB.prepare('SELECT slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401').all();
   projects=pairs(result.results);
 }catch{return next();}
 if(route.page==='detail'&&!staticCards.explorer.includes(route.slug)){
   const p=projects.find(x=>x.slug===route.slug);
   if(p){
     return dynamicResponse(new Response(genericDetail(p),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}}));
   }
 }
 const headers=new Headers(request.headers);
 for(const name of ['If-None-Match','If-Modified-Since','Range','If-Range'])headers.delete(name);
 const response=await next(new Request(request,{headers}));
 if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 try{return dynamicResponse(rewrite(response.clone(),route,projects));}catch{return response;}
}
