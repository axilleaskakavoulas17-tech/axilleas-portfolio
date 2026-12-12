import {ORIGIN,pageRoute,pairs,rewrite,genericDetail,dynamicResponse,staticCards} from '../lib/axi-public.js';
import {pageName,publicPageRows,rewritePage} from '../lib/axi-pages.js';
export async function onRequest(context){
 const {request,env,next}=context,url=new URL(request.url),route=pageRoute(url.pathname),page=pageName(url.pathname);
 const projectsOn=env.AXI_DYNAMIC_ENABLED==='1'&&!!route;
 const pagesOn=env.AXI_PAGES_ENABLED==='1'&&!!page;
 if(request.method!=='GET'||url.origin!==ORIGIN||!env.DB||(!projectsOn&&!pagesOn))return next();
 let projects=null,fields=null;
 if(projectsOn)try{
   const result=await env.DB.prepare('SELECT slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401').all();
   projects=pairs(result.results);
 }catch{}
 if(pagesOn)try{fields=await publicPageRows(env.DB,page);}catch{}
 if(!projects&&!fields?.length)return next();
 if(projects&&route.page==='detail'&&!staticCards.explorer.includes(route.slug)){
   const p=projects.find(x=>x.slug===route.slug);
   if(p)return dynamicResponse(new Response(genericDetail(p),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}}));
 }
 const headers=new Headers(request.headers);
 for(const name of ['If-None-Match','If-Modified-Since','Range','If-Range'])headers.delete(name);
 const response=await next(new Request(request,{headers}));
 if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 try{
   let rendered=response.clone();
   if(projects)rendered=rewrite(rendered,route,projects);
   if(fields?.length)rendered=rewritePage(rendered,fields);
   return dynamicResponse(rendered);
 }catch{return response;}
}
