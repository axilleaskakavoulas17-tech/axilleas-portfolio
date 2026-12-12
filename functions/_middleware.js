import {sections,publicLayout,layoutResponse} from '../lib/axi-layout.js';
import {ORIGIN,pageRoute,pairs,rewrite,genericDetail,dynamicResponse,staticCards} from '../lib/axi-public.js';
import {pageName,publicPageRows,rewritePage} from '../lib/axi-pages.js';
function applyAppearance(response){return new HTMLRewriter().on('head',{element(e){e.append('<link rel="stylesheet" href="/api/appearance">',{html:true});}}).transform(response);}
export async function onRequest(context){
 const {request,env,next}=context,url=new URL(request.url),route=pageRoute(url.pathname),page=pageName(url.pathname);
 const projectsOn=env.AXI_DYNAMIC_ENABLED==='1'&&!!route;
 const pagesOn=env.AXI_PAGES_ENABLED==='1'&&!!page;
 const layoutOn=env.AXI_LAYOUT_ENABLED==='1'&&!!sections(page);
 const appearanceOn=env.AXI_APPEARANCE_ENABLED==='1'&&!!(route||page);
 if(request.method!=='GET'||url.origin!==ORIGIN||!env.DB||(!projectsOn&&!pagesOn&&!appearanceOn&&!layoutOn))return next();
 let projects=null,fields=null,layout=null;
 if(layoutOn)try{layout=await publicLayout(env.DB,page);}catch{}
 if(projectsOn)try{
   const result=await env.DB.prepare('SELECT slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401').all();
   projects=pairs(result.results);
 }catch{}
 if(pagesOn)try{fields=await publicPageRows(env.DB,page);}catch{}
 if(!projects&&!fields?.length&&!appearanceOn&&!layout)return next();
 if(projects&&route.page==='detail'&&!staticCards.explorer.includes(route.slug)){
   const p=projects.find(x=>x.slug===route.slug);
   if(p){const detail=new Response(genericDetail(p),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});return dynamicResponse(appearanceOn?applyAppearance(detail):detail);}
 }
 const headers=new Headers(request.headers);
 for(const name of ['If-None-Match','If-Modified-Since','Range','If-Range'])headers.delete(name);
 const response=await next(new Request(request,{headers}));
 if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 try{
   let rendered=response.clone();
   if(layout)rendered=await layoutResponse(rendered,page,layout);
   if(projects)rendered=rewrite(rendered,route,projects);
   if(fields?.length)rendered=rewritePage(rendered,fields);
   if(appearanceOn)rendered=applyAppearance(rendered);
   return dynamicResponse(rendered);
 }catch{return response;}
}
