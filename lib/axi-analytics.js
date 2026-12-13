import {ORIGIN,pageRoute,staticCards} from './axi-public.js';
import {pageName} from './axi-pages.js';
const date=d=>d.toISOString().slice(0,10);
export function analyticsPath(request,response){
 if(request.method!=='GET'||response.status!==200||!response.headers.get('Content-Type')?.toLowerCase().includes('text/html'))return null;
 const url=new URL(request.url);if(url.origin!==ORIGIN)return null;
 if(request.headers.get('Sec-GPC')==='1'||request.headers.get('DNT')==='1')return null;
 if(request.headers.get('Sec-Fetch-Dest')!=='document'||request.headers.get('Sec-Fetch-Mode')!=='navigate')return null;
 if(/prefetch|prerender/i.test((request.headers.get('Sec-Purpose')||'')+' '+(request.headers.get('Purpose')||'')))return null;
 if(/(?:^|;\s*)__Host-axi_owner=/.test(request.headers.get('Cookie')||''))return null;
 const page=pageName(url.pathname);if(page)return page==='index'?'/':'/'+page;
 const route=pageRoute(url.pathname);
 if(route?.page==='detail')return '/projects/'+route.slug;
 const custom=/^\/p\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(url.pathname);
 return custom&&custom[1].length<=64?'/p/'+custom[1]:null;
}
export async function countView(db,path,now=new Date()){
 // Prevent arbitrary paths (including fallback pages) from creating counter rows.
 if(path.startsWith('/projects/')){
   const slug=path.slice(10);
   if(!staticCards.explorer.includes(slug)&&!await db.prepare("SELECT slug FROM published_projects WHERE slug=? GROUP BY slug HAVING COUNT(*)=2").bind(slug).first())return false;
 }else if(path.startsWith('/p/')){
   if(!await db.prepare("SELECT slug FROM axi_builder WHERE slug=? AND stage='published' AND withdrawn=0").bind(path.slice(3)).first())return false;
 }else if(path!=='/'&&!pageName(path))return false;
 await db.prepare('INSERT INTO axi_analytics_daily(day,path,views) VALUES(?,?,1) ON CONFLICT(day,path) DO UPDATE SET views=MIN(2147483647,views+1)').bind(date(now),path).run();
 return true;
}
export function collectView(context,response){
 if(context.env.AXI_ANALYTICS_ENABLED!=='1'||!context.env.DB||typeof context.waitUntil!=='function')return response;
 const path=analyticsPath(context.request,response);if(path)context.waitUntil(countView(context.env.DB,path).catch(()=>{}));
 return response;
}
export async function analyticsReport(db,days,now=new Date()){
 if(![7,30,90].includes(days))return null;
 const last=date(now),first=date(new Date(now.getTime()-(days-1)*86400000));
 const [daily,top]=await db.batch([
   db.prepare('SELECT day,SUM(views) AS views FROM axi_analytics_daily WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day').bind(first,last),
   db.prepare('SELECT path,SUM(views) AS views FROM axi_analytics_daily WHERE day BETWEEN ? AND ? GROUP BY path ORDER BY views DESC,path LIMIT 15').bind(first,last)
 ]);
 const map=new Map(daily.results.map(r=>[r.day,r.views]));
 const series=Array.from({length:days},(_,i)=>{const day=date(new Date(now.getTime()-(days-1-i)*86400000));return {day,views:map.get(day)||0};});
 return {days,series,top:top.results.map(r=>({path:r.path,views:r.views})),total:series.reduce((n,r)=>n+r.views,0),today:series.at(-1).views};
}
