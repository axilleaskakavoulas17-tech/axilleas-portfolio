import {publicProjectSlug,publicProjectRows} from '../lib/axi-showcase.js';
import {sitemapResponse} from '../lib/axi-sitemap.js';
import {collectView} from '../lib/axi-analytics.js';
import {publicNavigation,rewriteNavigation,DEFAULT_NAV} from '../lib/axi-navigation.js';
import {publicBuilder,builderHTML} from '../lib/axi-builder.js';
import {sections,publicLayout,layoutResponse} from '../lib/axi-layout.js';
import {ORIGIN,pageRoute,pairs,rewrite,genericDetail,dynamicResponse,staticCards} from '../lib/axi-public.js';
import {pageName,publicPageRows,rewritePage} from '../lib/axi-pages.js';
function applyAppearance(response){return new HTMLRewriter().on('head',{element(e){e.append('<link rel="stylesheet" href="/api/appearance">',{html:true});}}).transform(response);}
async function renderRequest(context){
 const {request,env,next}=context,url=new URL(request.url),route=pageRoute(url.pathname),page=pageName(url.pathname);
 if(route?.page==='detail'&&!publicProjectSlug(route.slug)&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:'<!doctype html><title>Project not featured</title><p>This project is not part of the current portfolio. <a href="/explorer">View approved work</a></p>',{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
 if(url.origin===ORIGIN&&url.pathname==='/sitemap.xml'&&['GET','HEAD'].includes(request.method))return sitemapResponse(request,env);
 const custom=/^\/p\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(url.pathname);
 if(custom&&url.origin===ORIGIN&&['GET','HEAD'].includes(request.method)){
   const h={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin'};
   let html=null;
   if(env.AXI_BUILDER_ENABLED==='1'&&env.DB)try{html=builderHTML(custom[1],await publicBuilder(env.DB,custom[1]));}catch{}
   if(!html)return new Response(request.method==='HEAD'?null:'<!doctype html><title>Not found</title><p>Page not found. <a href="/">AXI</a></p>',{status:404,headers:h});
   if(env.AXI_APPEARANCE_ENABLED==='1')html=html.replace('</head>','<link rel="stylesheet" href="/api/appearance"></head>');
   h['X-AXI-Content']='d1';
   let response=new Response(request.method==='HEAD'?null:html,{headers:h});
   if(request.method==='GET'&&env.AXI_NAVIGATION_ENABLED==='1'&&env.DB)try{const nav=await publicNavigation(env.DB);if(nav)response=rewriteNavigation(response,{links:DEFAULT_NAV,footer:nav.footer},url.pathname);}catch{}
   return response;
 }
 const navigationOn=env.AXI_NAVIGATION_ENABLED==='1'&&!!(route||page);
 const projectsOn=env.AXI_DYNAMIC_ENABLED==='1'&&!!route;
 const pagesOn=env.AXI_PAGES_ENABLED==='1'&&!!page;
 const layoutOn=env.AXI_LAYOUT_ENABLED==='1'&&!!sections(page);
 const appearanceOn=env.AXI_APPEARANCE_ENABLED==='1'&&!!(route||page);
 if((request.method!=='GET'&&!(request.method==='HEAD'&&projectsOn&&route.page==='detail'&&!staticCards.explorer.includes(route.slug)))||url.origin!==ORIGIN||!env.DB||(!projectsOn&&!pagesOn&&!appearanceOn&&!layoutOn&&!navigationOn))return next();
 let projects=null,fields=null,layout=null,nav=null;
 if(navigationOn)try{nav=await publicNavigation(env.DB);}catch{}
 if(layoutOn)try{layout=await publicLayout(env.DB,page);}catch{}
 if(projectsOn)try{
   const columns='slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision';
   const query=route.page==='detail'?env.DB.prepare('SELECT '+columns+' FROM published_projects WHERE slug=? ORDER BY lang LIMIT 3').bind(route.slug):env.DB.prepare('SELECT '+columns+' FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401');
   const result=await query.all();
   projects=pairs(publicProjectRows(result.results));
 }catch{}
 if(pagesOn)try{fields=await publicPageRows(env.DB,page);}catch{}
 if(!projects&&!fields?.length&&!appearanceOn&&!layout&&!nav)return next();
 if(projects&&route.page==='detail'&&!staticCards.explorer.includes(route.slug)){
   const p=projects.find(x=>x.slug===route.slug);
   if(p){let detail=new Response(request.method==='HEAD'?null:genericDetail(p),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});if(request.method==='GET'){if(appearanceOn)detail=applyAppearance(detail);if(nav)detail=rewriteNavigation(detail,{links:DEFAULT_NAV,footer:nav.footer},url.pathname);}return dynamicResponse(detail);}
   return new Response(request.method==='HEAD'?null:'<!doctype html><title>Not found</title><p>Project not found. <a href="/explorer">Projects</a></p>',{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
 }
 if(request.method==='HEAD')return next();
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
   if(nav)rendered=rewriteNavigation(rendered,{links:DEFAULT_NAV,footer:nav.footer},url.pathname);
   return dynamicResponse(rendered);
 }catch{return response;}
}

import {cleanPublicLinks} from '../lib/axi-clean-links.js';
export async function onRequest(context){return collectView(context,cleanPublicLinks(context.request,await renderRequest(context)));}
