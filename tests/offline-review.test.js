// Build locally with python3 build_pages.py before testing. No network or accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const script = readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');
const scope='https://example.invalid/';
function fixture(){
  const events={}, stores=new Map(), ctx={URL,Response,Request,Headers};
  ctx.self={location:new URL(scope),registration:{scope},addEventListener:(type,fn)=>{events[type]=fn},skipWaiting(){},clients:{claim(){}}};
  const key=k=>String(k.url||k);
  ctx.caches={open:async name=>{
    if(!stores.has(name))stores.set(name,new Map());
    const m=stores.get(name);
    return {match:async(k,opts)=>m.get(key(k))?.clone()||(opts?.ignoreSearch&&m.get(key(k).split('?')[0])?.clone()),
      put:async(k,v)=>{if(ctx.full)throw Error('quota');m.set(key(k),v.clone())},delete:async k=>m.delete(key(k))};
  },keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)};
  ctx.fetch=async input=>{
    if(ctx.down)throw Error('offline');
    const pdf=key(input).endsWith('.pdf');
    const r=new Response(pdf?'%PDF-fixture':'online',{headers:{'content-type':pdf?'application/pdf':'text/html', ...ctx.headers}});
    Object.defineProperty(r,'type',{value:'basic'});return r;
  };
  runInNewContext(script,ctx);
  const dispatch=(type,args={})=>{let promise;const assign=p=>{promise=p};events[type]({...args,waitUntil:assign,respondWith:assign});return promise};
  const get=(path,init={})=>dispatch('fetch',{request:new Request(new URL(path,scope),init)});
  return {ctx,dispatch,get,stored:()=>[...stores.values()].flatMap(m=>[...m.keys()])};
}
test('offline shell includes the rebuilt edition and clean paths, no admin, private routes or enquiries',async()=>{
  const {ctx,get,dispatch,stored}=fixture();
  await dispatch('install');await dispatch('activate');
  ctx.down=true;
  for(const path of ['','assets/edition.css','assets/edition.js','projects/maintenance-manager','apps','projects/pi-server','assets/type/inter-greek-wght-normal.woff2'])assert.equal(await (await get(path)).text(),'online');
  for(const path of ['admin','admin.html','assets/axi-admin.js','api/anything','p/private','contact/','contact.html','contact','assets/site.js?unknown=1','?extra=1','reader?guide=wrong','projects/unlisted','other.pdf'])assert.equal(get(path),undefined);
  assert.equal(get('apps',{headers:{Authorization:'placeholder'}}),undefined);
  assert.equal(get('apps',{method:'POST'}),undefined);
  assert.equal(get('apps',{cache:'no-store'}),undefined);
  assert.ok(stored().every(k=>!k.includes('contact')&&!k.includes('admin')));
});
test('private and dynamic responses are never saved, quota errors do not mask a live reply',async()=>{
  const {ctx,get,stored}=fixture();
  for(const headers of [{'Cache-Control':'no-store'},{'Cache-Control':'private, max-age=0'},{'X-AXI-Content':'d1'}]){
    ctx.headers=headers;assert.equal(await (await get('gallery')).text(),'online');assert.equal(stored().length,0);
  }
  ctx.headers={};ctx.full=true;assert.equal(await (await get('about')).text(),'online');assert.equal(stored().length,0);
});
test('only the eight listed PDFs are saved, ranges and the offline fallback work',async()=>{
  const {ctx,dispatch,get,stored}=fixture(), messages=[];
  await dispatch('message',{data:{type:'CACHE_GUIDES'},ports:[{postMessage:m=>messages.push(m)}]});
  assert.equal(messages.at(-1).type,'done');assert.equal(messages.at(-2).done,8);assert.equal(stored().length,8);
  assert.ok(stored().every(x=>/\/guides\/(?:maintenance-manager|pi-server|cv)(?:-en|-el)?\.pdf$/.test(x)));
  ctx.down=true;
  const pdf=await get('guides/maintenance-manager-en.pdf',{headers:{range:'bytes=0-3'}});
  assert.equal(pdf.status,206);assert.equal(await pdf.text(),'%PDF');
  assert.equal((await get('guides/pi-server.pdf',{headers:{range:'bytes=980-'}})).status,416);
  const req={url:scope+'gallery',method:'GET',mode:'navigate',headers:new Headers()};
  const fallback=await dispatch('fetch',{request:req});assert.equal(fallback.status,503);assert.match(await fallback.text(),/Maintenance Manager/);
});
