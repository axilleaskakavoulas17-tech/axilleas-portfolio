// Canonical public navigation URLs. Source HTML and D1 selector conventions stay intact.
const ROOTS=new Set(['index','about','contact','apps','websites','software','hardware','explore','explorer','lab','journal','downloads','gallery','privacy','reader','links','card']);
const APPROVED_PROJECTS=new Set(['maintenance-manager','pi-server']);
const ORIGIN='https://axilleas.pages.dev';
export function publicRoute(path){
 const m=/^\/([a-z0-9-]+)(?:\.html)?\/?$/.exec(path);
 if(path==='/'||m&&ROOTS.has(m[1]))return true;
 const p=/^\/projects\/([a-z0-9-]+)(?:\.html)?\/?$/.exec(path);
 return !!(p&&APPROVED_PROJECTS.has(p[1])||/^\/p\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/.test(path));
}
export function canonicalHref(href,base){
 if(typeof href!=='string'||!href||href[0]==='#')return href;
 let u;try{u=new URL(href,base)}catch{return href}
 if(u.origin!==ORIGIN||!u.pathname.endsWith('.html')||!publicRoute(u.pathname)||!/^\/(?:[a-z0-9-]+|projects\/[a-z0-9-]+)\.html$/.test(u.pathname))return href;
 const clean=u.pathname==='/index.html'?'/':u.pathname.slice(0,-5);
 return clean+u.search+u.hash;
}
export function cleanPublicLinks(request,response){
 const u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==ORIGIN||!publicRoute(u.pathname)||response.status!==200||!response.headers.get('Content-Type')?.toLowerCase().includes('text/html'))return response;
 return new HTMLRewriter().on('a[href], area[href]',{element(e){const old=e.getAttribute('href'),next=canonicalHref(old,u);if(old!==next)e.setAttribute('href',next);}}).transform(response);
}
