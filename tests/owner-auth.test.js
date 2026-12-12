import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest,TTL} from '../functions/api/admin.js';
const origin='https://axilleas.pages.dev';
function request(action,{url=origin+'/api/admin',method='POST',site='same-origin',source=origin,headers={},body}={}){
 return new Request(url,{method,headers:{Origin:source,'Sec-Fetch-Site':site,'Content-Type':'application/json',...headers},...(method==='POST'?{body:body??JSON.stringify({action})}:{})});
}
const run=(request,env={})=>onRequest({request,env});
test('preview and alternative origins denied',async()=>assert.equal((await run(request('dashboard',{url:'https://preview.axilleas.pages.dev/api/admin'}))).status,404));
test('GET rejected and never caches',async()=>{const r=await run(request('dashboard',{method:'GET'}));assert.equal(r.status,405);assert.match(r.headers.get('Cache-Control'),/no-store/);});
test('cross-origin request denied',async()=>assert.equal((await run(request('dashboard',{source:'https://evil.example',site:'cross-site'}))).status,403));
test('disabled by default even if binding exists',async()=>assert.equal((await run(request('dashboard'),{DB:{}})).status,503));
test('missing binding fails closed',async()=>assert.equal((await run(request('dashboard'),{AXI_ADMIN_ENABLED:'1'})).status,503));
test('dashboard rejects anonymous without DB access',async()=>assert.equal((await run(request('dashboard'),{AXI_ADMIN_ENABLED:'1',DB:{}})).status,401));
test('malformed and oversized body rejected',async()=>{const env={AXI_ADMIN_ENABLED:'1',DB:{}};assert.equal((await run(request('dashboard',{body:'{'}),env)).status,400);assert.equal((await run(request('dashboard',{body:' '.repeat(33000)}),env)).status,400);});
test('unknown action is rejected',async()=>assert.equal((await run(request('write'),{AXI_ADMIN_ENABLED:'1',DB:{}})).status,400));
test('database error fails closed',async()=>assert.equal((await run(request('login-options'),{AXI_ADMIN_ENABLED:'1',DB:{}})).status,503));
test('logout clears cookie',async()=>{const r=await run(request('logout'),{AXI_ADMIN_ENABLED:'1',DB:{}});assert.equal(r.status,200);assert.match(r.headers.get('Set-Cookie'),/HttpOnly; SameSite=Strict; Max-Age=0/);});

test('owner session has a fixed maximum of 30 minutes',()=>assert.equal(TTL,1800));
