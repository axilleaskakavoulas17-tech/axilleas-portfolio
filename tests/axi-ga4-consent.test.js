import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GA_ID,CONSENT_KEY,CONSENT_MAX_AGE,safePage,safeReferrer,createAnalyticsController,browserPrivacy} from '../assets/axi-ga4.js';
const BASE='https://axilleas.pages.dev';
const record=(choice,at=Date.now())=>JSON.stringify({choice,at});
function fixture(path='/',saved=null,options={}){
 const storage=new Map(saved===null?[]:[[CONSENT_KEY,saved==='granted'||saved==='denied'?record(saved):saved]]);
 const scripts=[],cookies=[],commands=[],sent=[],session=new Map();
 let w;
 const layer=[];
 layer.push=function(...args){
  for(const arg of args){
   const item=Array.from(arg);commands.push(item);
   if(item[0]==='event'&&w['ga-disable-'+GA_ID]===false)sent.push(item);
  }
  return Array.prototype.push.apply(this,args);
 };
 w={location:{href:BASE+path,hostname:'axilleas.pages.dev'},navigator:options.navigator||{},dataLayer:layer,
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},sessionStorage:{getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)}};
 if(options.noStorage)w.localStorage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 const d={referrer:options.referrer??'',prerendering:!!options.prerendering,createElement:name=>({name}),
  head:{append(node){assert.equal(w['ga-disable-'+GA_ID],false);scripts.push(node)}},
  set cookie(value){cookies.push(value)}};
 const c=createAnalyticsController(w,d);
 return {c,w,d,scripts,cookies,commands,sent,storage,session};
}
test('route and referrer allowlist excludes private paths, alternate origins, arbitrary input',()=>{
 for(const route of ['/','/about','/apps','/contact','/projects/maintenance-manager','/projects/pi-server','/websites','/contact?start=web#start-project']) assert.ok(safePage(BASE+route),route);
 for(const route of ['/admin','/admin.html','/api/admin','/p/secret','/reader','/404','/software','/links','/projects/nemesis','/contact?email=private@example.test','/contact?start=web&token=x','/contact#private','/?utm_source=outside','/assets/demo.html','/contact?start=javascript']) assert.equal(safePage(BASE+route),null,route);
 assert.equal(safePage('https://preview.example/contact'),null);
 assert.equal(safeReferrer(BASE+'/contact?start=web#start-project'),BASE+'/');
 assert.equal(safeReferrer(BASE+'/about?name=private'),BASE+'/');
 assert.equal(safeReferrer('https://www.google.gr/search?q=private#hidden'),'https://www.google.gr/');
 assert.equal(safeReferrer('https://www.instagram.com/private-path'),'https://www.instagram.com/');
 assert.equal(safeReferrer('https://other.example/?email=private'),'');
});
test('new visitor, old consent key, refusal and blocked privacy have zero Google script or event egress',()=>{
 for(const value of [null,'denied','true','granted-v1','{"analytics":true}']){
  const f=fixture('/',value);f.storage.set('axi:analytics-consent:v1','granted');f.c.refresh();f.c.lead();
  assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(f.scripts.length,0);assert.equal(f.sent.length,0);
  assert.deepEqual(f.commands[0],['consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}]);
  f.c.setChoice('denied');f.c.refresh();assert.equal(f.scripts.length,0);
 }
 for(const navigator of [{globalPrivacyControl:true},{doNotTrack:'1'},{doNotTrack:'yes'}]){
  assert.equal(browserPrivacy(navigator),true);const f=fixture('/','granted',{navigator});
  f.c.refresh();f.c.setChoice('granted');assert.equal(f.scripts.length,0);assert.equal(f.sent.length,0);
 }
});
test('affirmative opt-in creates one direct Google tag, sends safe project and page events only',()=>{
 const f=fixture('/projects/maintenance-manager',null,{referrer:BASE+'/contact?start=web#start-project'});
 f.c.refresh();assert.equal(f.scripts.length,0);f.c.setChoice('granted');
 assert.equal(JSON.parse(f.storage.get(CONSENT_KEY)).choice,'granted');assert.equal(f.scripts.length,1);
 assert.equal(f.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id='+GA_ID);
 assert.equal(f.scripts[0].referrerPolicy,'no-referrer');
 const update=f.commands.find(c=>c[0]==='consent'&&c[1]==='update');
 assert.deepEqual(update[2],{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 const config=f.commands.find(c=>c[0]==='config')[2];
 assert.equal(config.send_page_view,false);assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);
 assert.equal(config.page_location,BASE+'/projects/maintenance-manager');assert.equal(config.page_referrer,BASE+'/');assert.equal(config.cookie_expires,7776000);assert.equal(config.cookie_update,false);
 assert.deepEqual(f.sent.map(x=>x[1]),['page_view','project_view']);
 assert.equal(f.sent[1][2].project_id,'maintenance-manager');assert.equal(f.sent[1][2].send_to,GA_ID);
 f.c.refresh();f.c.lead();assert.equal(f.sent.length,2);assert.equal(f.scripts.length,1);
 assert.doesNotMatch(JSON.stringify(f.commands),/start=web|#start-project|user_id|private@example/);
});
test('withdrawal disables immediately, clears first-party cookies, blocks further events and new tags',()=>{
 const f=fixture('/contact?start=web#start-project');
 f.c.setChoice('granted');f.c.lead();assert.deepEqual(f.sent.map(x=>x[1]),['page_view','generate_lead']);
 const beforeCommands=f.commands.length;f.c.setChoice('denied');assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(JSON.parse(f.storage.get(CONSENT_KEY)).choice,'denied');
 assert.ok(f.cookies.some(x=>x.startsWith('_ga=; Max-Age=0')));assert.ok(f.cookies.some(x=>x.startsWith('_ga_04MRBYRD04=; Max-Age=0')));
 f.c.lead();f.c.refresh();assert.equal(f.sent.length,2);assert.equal(f.scripts.length,1);
 assert.equal(f.commands.length,beforeCommands,'silent withdrawal queues no vendor ping');
 f.c.setChoice('granted');f.c.lead();assert.deepEqual(f.sent.map(x=>x[1]),['page_view','generate_lead','generate_lead']);assert.equal(f.scripts.length,1);
});
test('saved opt-in activates only eligible paths; sensitive location or cross-tab withdrawal shuts it off',()=>{
 const f=fixture('/contact','granted');f.c.refresh();assert.equal(f.sent.length,1);
 f.w.location.href=BASE+'/contact?email=private@example.test';f.c.refresh();f.c.lead();assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(f.sent.length,1);
 f.w.location.href=BASE+'/contact';f.c.refresh();f.c.lead();assert.equal(f.sent.length,2);
 f.storage.set(CONSENT_KEY,record('denied'));f.c.refresh();f.c.lead();assert.equal(f.sent.length,2);assert.equal(f.w['ga-disable-'+GA_ID],true);
 assert.doesNotMatch(JSON.stringify(f.commands),/private@example/);
 const unsafe=fixture('/contact?email=private@example.test','granted');unsafe.c.refresh();assert.equal(unsafe.scripts.length,0);
 const pre=fixture('/','granted',{prerendering:true});pre.c.refresh();assert.equal(pre.scripts.length,0);pre.d.prerendering=false;pre.c.refresh();assert.equal(pre.scripts.length,1);
});
test('blocked storage fails closed even after explicit grant',()=>{
 const f=fixture('/',null,{noStorage:true});f.c.refresh();assert.equal(f.scripts.length,0);
 assert.equal(f.c.setChoice('granted'),'denied');assert.equal(f.scripts.length,0);assert.equal(f.w['ga-disable-'+GA_ID],true);
});
test('failed denial write cannot revive still-readable old grant on visibility or reload of controller state',()=>{
 const f=fixture('/contact','granted');f.c.refresh();assert.equal(f.scripts.length,1);
 f.w.localStorage.setItem=()=>{throw Error('quota')};f.w.localStorage.removeItem=()=>{throw Error('blocked')};
 const commands=f.commands.length;f.c.setChoice('denied');assert.equal(JSON.parse(f.storage.get(CONSENT_KEY)).choice,'granted');
 assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(f.c.choice(),'denied');f.c.refresh();f.c.lead();
 assert.equal(f.commands.length,commands);assert.deepEqual(f.sent.map(x=>x[1]),['page_view']);
 assert.equal(f.session.get('axi:analytics-denial:v2'),'1');
 const next=createAnalyticsController(f.w,f.d);next.refresh();assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(f.scripts.length,1);
});
test('expired or invalid consent is removed, cookies cleared, and no analytics loads; first choice expires in 180 days',()=>{
 for(const stale of [record('granted',Date.now()-CONSENT_MAX_AGE),record('granted',Date.now()+10000),'granted','true']){
  const f=fixture('/');f.storage.set(CONSENT_KEY,stale);f.c.refresh();assert.equal(f.c.choice(),null);assert.equal(f.scripts.length,0);assert.ok(f.cookies.length);assert.equal(f.storage.has(CONSENT_KEY),false);
 }
 const f=fixture('/');f.c.setChoice('granted');const stored=JSON.parse(f.storage.get(CONSENT_KEY));assert.equal(f.c.expires(),stored.at+CONSENT_MAX_AGE);
 f.storage.set(CONSENT_KEY,record('granted',Date.now()-CONSENT_MAX_AGE));const sent=f.sent.length;f.c.refresh();assert.equal(f.w['ga-disable-'+GA_ID],true);assert.equal(f.sent.length,sent);assert.equal(f.c.choice(),null);
});
test('websites listing produces a page view, not a falsely attributed project view',()=>{
 const f=fixture('/websites','granted');f.c.refresh();assert.deepEqual(f.sent.map(x=>x[1]),['page_view']);
});
// Execute the real production relay in a synthetic DOM with a mocked fetch. No Formspree/Google requests.
test('lead signal only from confirmed Formspree success, never failing or unconfirmed responses',async()=>{
 const source=readFileSync(new URL('../contact.html',import.meta.url),'utf8');
 const inline=[...source.matchAll(/<script(?:\s[^>]*)?>(.*?)<\/script>/gs)].find(m=>m[1].includes('axi:inquiry-confirmed'))[1];
 for(const [response,expected] of [[{ok:true,status:200,json:async()=>({ok:true})},1],[{ok:true,status:200,json:async()=>({ok:false})},0],[{ok:false,status:429,json:async()=>({})},0],[{ok:false,status:500,json:async()=>({})},0]]){
  let submit,signal=0,reset=0,fetches=0;
  const f=fixture('/contact','granted');f.c.refresh();
  const b={innerHTML:'Send',querySelector:()=>null},status={dataset:{}},native={addEventListener(){}};
  const form={action:'https://formspree.io/f/mock-only',checkValidity:()=>true,querySelector:()=>b,reset(){reset++},addEventListener(type,fn){if(type==='submit')submit=fn}};
  const doc={documentElement:{lang:'en'},querySelector:s=>({'#contactForm':form,'#contact-result':status,'#contact-native':native})[s]||null};
  class FakeFormData{constructor(){}}
  const ctx=vm.createContext({document:doc,window:{dispatchEvent(e){if(e.type==='axi:inquiry-confirmed'){assert.equal(reset,1);signal++;f.c.lead()}}},Event,AbortController,FormData:FakeFormData,
   fetch:async()=>{fetches++;return response},setTimeout:()=>0,clearTimeout(){},addEventListener(){}});
  vm.runInContext(inline,ctx);await submit({preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(fetches,1);assert.equal(signal,expected);assert.equal(reset,expected);assert.equal(f.sent.filter(x=>x[1]==='generate_lead').length,expected);
 }
});
test('consent UI uses neutral choices, optional unchecked box, and keyboard focus on reopened settings',async()=>{
 class Node {
  constructor(name){this.name=name;this.children=[];this.dataset={};this.attrs={};this.listeners={};this.hidden=false;this.checked=false;this.disabled=false;this.textContent='';}
  append(...children){this.children.push(...children)}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,f){this.listeners[k]=f}
  focus(){this.focused=true}
  click(){this.listeners.click?.()}
 }
 const body=new Node('body'),head=new Node('head'),footer=new Node('footer'),language=new Node('button'),privacy=new Node('button');
 const storage=new Map(),listener={};
 const document={body,head,referrer:'',documentElement:{lang:'en'},
  querySelector:s=>({"link[rel=\"canonical\"]":{href:BASE+'/privacy'},'.footerlinks':footer,'#language':language})[s]||null,
  querySelectorAll:s=>s==='[data-axi-analytics-settings]'?[privacy]:[],createElement:name=>new Node(name),addEventListener(){}};
 const window={location:{href:BASE+'/privacy',hostname:'axilleas.pages.dev'},navigator:{},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},addEventListener:(k,fn)=>listener[k]=fn};
 window.top=window;
 const old=Object.fromEntries(['window','document','location','navigator','setTimeout','clearTimeout'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 for(const [k,v] of Object.entries({window,document,location:window.location,navigator:window.navigator,setTimeout:()=>0,clearTimeout:()=>{}}))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 try {
  await import('../assets/axi-ga4.js?mock-ui=1');
  const panel=body.children[0],option=panel.children[3],box=option.children[0],actions=panel.children.at(-1),[reject,save,accept]=actions.children,settings=footer.children[0];
  assert.equal(panel.hidden,false);assert.equal(box.checked,false);assert.equal(head.children.length,0);
  assert.equal(reject.textContent,'Essential only');assert.equal(accept.textContent,'Allow analytics');assert.equal(reject.name,accept.name);
  reject.click();assert.equal(panel.hidden,true);assert.equal(head.children.length,0);assert.equal(JSON.parse(storage.get(CONSENT_KEY)).choice,'denied');
  settings.click();assert.equal(panel.hidden,false);assert.equal(box.focused,true);box.checked=true;save.click();
  assert.equal(head.children.length,1);assert.equal(panel.hidden,true);assert.equal(settings.focused,true);
  privacy.click();assert.equal(box.checked,true);reject.click();assert.equal(window['ga-disable-'+GA_ID],true);assert.equal(head.children.length,1);
 } finally {
  for(const [k,v] of Object.entries(old))if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];
 }
});
