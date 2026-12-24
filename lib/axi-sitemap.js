import {publicProjectSlug,publicProjectRows} from './axi-showcase.js';
import {ORIGIN,pairs,staticCards,slugOK} from './axi-public.js';
import {PAGES} from './axi-pages.js';
import {builderSettings} from './axi-builder.js';
export async function sitemapResponse(request,env){
 const paths=new Set(PAGES.filter(p=>p!=='reader'&&p!=='software').map(p=>p==='index'?'/':'/'+p));
 for(const slug of staticCards.explorer.filter(publicProjectSlug))paths.add('/projects/'+slug);
 if(env.DB&&env.AXI_DYNAMIC_ENABLED==='1')try{
  const result=await env.DB.prepare('SELECT slug,lang,category,status,title,description,seo_title,seo_description,sort_order,revision FROM published_projects ORDER BY sort_order,slug,lang LIMIT 401').all();
  for(const p of pairs(publicProjectRows(result.results)))paths.add('/projects/'+p.slug);
 }catch{/* preserve static sitemap */}
 if(env.DB&&env.AXI_BUILDER_ENABLED==='1')try{
  const result=await env.DB.prepare("SELECT slug,settings FROM axi_builder WHERE stage='published' AND withdrawn=0 ORDER BY slug LIMIT 101").all();
  if(result.results.length<=100)for(const p of result.results){try{if(slugOK(p.slug)&&p.slug.length<=64&&builderSettings(JSON.parse(p.settings)))paths.add('/p/'+p.slug);}catch{}}
 }catch{/* preserve static sitemap */}
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...paths].sort().map(p=>'  <url><loc>'+ORIGIN+p+'</loc></url>').join('\n')+'\n</urlset>\n';
 return new Response(request.method==='HEAD'?null:xml,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
