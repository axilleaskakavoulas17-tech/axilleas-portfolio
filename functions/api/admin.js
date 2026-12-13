import {releaseStatus} from '../../lib/axi-release.js';
import {analyticsReport} from '../../lib/axi-analytics.js';
import {checkImport,importDraft} from '../../lib/axi-import.js';
import {backupState,backupChunk} from '../../lib/axi-backup.js';
import {versionList,versionDetail,restoreVersion} from '../../lib/axi-versions.js';
import {navigationRows,navigationDraft,navigationPublication,saveNavigation,publishNavigation} from '../../lib/axi-navigation.js';
import {mediaCatalog,builderRows,builderDraft,builderPublication,saveBuilder,publishBuilder,builderLifecycle,changeBuilderLifecycle,builderPreview,embedPreviewImages} from '../../lib/axi-builder.js';
import {sections,layoutRows,layoutDraft,layoutPublication,saveLayout,publishLayout} from '../../lib/axi-layout.js';
import {appearanceRows,appearanceDraft,appearancePublication,saveAppearance,publishAppearance} from '../../lib/axi-appearance.js';
import {manifest,pageRows,draftInput,publicationInput,savePage,publishPage} from '../../lib/axi-pages.js';
import { validateDraft, validatePublication, listContent, activity, saveDraft, publishPair } from '../../lib/axi-cms.js';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse
} from '@simplewebauthn/server';

const ORIGIN = 'https://axilleas.pages.dev';
const RP = 'axilleas.pages.dev';
const COOKIE = '__Host-axi_owner';
const USER = new TextEncoder().encode('axi-owner-v1');
export const TTL = 30 * 60;
const CHALLENGE_TTL = 120;
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, private, max-age=0',
  'Pragma': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"
};
const reply = (body,status=200,headers={}) => new Response(JSON.stringify(body),{status,headers:{...HEADERS,...headers}});
const fail = (status=403,error='denied') => reply({ok:false,error},status);
const now = () => Math.floor(Date.now()/1000);
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'=')),c=>c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
const keyFormat = value => typeof value==='string' && /^[A-Za-z0-9_-]{43}$/.test(value);
async function secretOK(supplied,expected) {
  if(!keyFormat(supplied)||!keyFormat(expected))return false;
  const a=await digest(supplied),b=await digest(expected);
  let diff=0; for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
}
function cookie(token,age) {
  return COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
}
function sessionToken(request) {
  const values=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
  if(values.length!==1)return null;
  const token=values[0].slice(COOKIE.length+1);
  return keyFormat(token)?token:null;
}
async function bodyJSON(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))throw Error('type');
  const reader=request.body?.getReader();
  if(!reader)throw Error('body');
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0;
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>32768){await reader.cancel();throw Error('size');}
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
    const data=JSON.parse(text);
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error('body');
    return data;
  }finally{reader.releaseLock();}
}
const owner = db => db.prepare('SELECT credential_id,public_key,counter FROM axi_owner_credential WHERE slot=1').first();
export async function rate(db,request) {
  const t=now(), window=Math.floor(t/60), ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const suffix=':'+window, expiry=(window+2)*60;
  const global=await db.prepare('INSERT INTO axi_owner_rate(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<120 RETURNING hits').bind('global'+suffix,expiry).first();
  if(!global)return false;
  const personal=await db.prepare('INSERT INTO axi_owner_rate(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<12 RETURNING hits').bind('ip:'+await digest(ip)+suffix,expiry).first();
  return !!personal;
}
async function prune(db) {
  const t=now();
  await db.batch([
    db.prepare('DELETE FROM axi_owner_challenge WHERE expires_at<=?').bind(t),
    db.prepare('DELETE FROM axi_owner_session WHERE expires_at<=?').bind(t),
    db.prepare('DELETE FROM axi_owner_rate WHERE expires_at<=?').bind(t)
  ]);
}
async function issue(db,purpose,options) {
  const id=random();
  await db.prepare('INSERT INTO axi_owner_challenge(id,purpose,challenge,expires_at) VALUES(?,?,?,?)').bind(id,purpose,options.challenge,now()+CHALLENGE_TTL).run();
  return reply({ok:true,id,options});
}
async function consume(db,purpose,id) {
  if(!keyFormat(id))return null;
  const row=await db.prepare('DELETE FROM axi_owner_challenge WHERE id=? AND purpose=? AND expires_at>? RETURNING challenge').bind(id,purpose,now()).first();
  return row?.challenge||null;
}
export async function active(db,request) {
  const token=sessionToken(request);
  if(!token)return null;
  return db.prepare('SELECT s.token_hash,s.expires_at FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token),now()).first();
}
export async function onRequest({request,env}) {
  if(new URL(request.url).origin!==ORIGIN)return fail(404,'not_found');
  if(request.method!=='POST')return reply({ok:false,error:'method_not_allowed'},405,{Allow:'POST'});
  if(request.headers.get('Origin')!==ORIGIN || (request.headers.has('Sec-Fetch-Site')&&request.headers.get('Sec-Fetch-Site')!=='same-origin'))return fail();
  if(env.AXI_ADMIN_ENABLED!=='1'||!env.DB)return fail(503,'disabled');
  let data;
  try{data=await bodyJSON(request);}catch{return fail(400,'invalid_request');}
  const db=env.DB;
  try{
    if(data.action==='logout'){
      const token=sessionToken(request);
      if(token)await db.prepare('DELETE FROM axi_owner_session WHERE token_hash=?').bind(await digest(token)).run();
      return reply({ok:true},200,{'Set-Cookie':cookie('',0)});
    }
    if(data.action==='dashboard'){
      const session=await active(db,request);
      if(!session)return fail(401,'login_required');
      const [published,drafts]=await db.batch([
        db.prepare('SELECT COUNT(DISTINCT slug) AS projects,COUNT(*) AS entries FROM published_projects'),
        db.prepare('SELECT COUNT(DISTINCT slug) AS projects,COUNT(*) AS entries FROM draft_projects')
      ]);
      return reply({ok:true,published:published.results[0],drafts:drafts.results[0],sessionSeconds:Math.max(0,session.expires_at-now())});
    }
    if(['cms-list','cms-activity','cms-save','cms-publish-options','cms-publish','pages-list','pages-save','pages-publish-options','pages-publish','appearance-list','appearance-save','appearance-publish-options','appearance-publish','layout-list','layout-save','layout-publish-options','layout-publish','builder-list','builder-save','builder-publish-options','builder-publish','builder-preview','builder-lifecycle-options','builder-lifecycle','media-list','navigation-list','navigation-save','navigation-publish-options','navigation-publish','versions-list','versions-detail','versions-restore','backup-state','backup-chunk','backup-import-check','backup-import-draft','analytics-report','release-status'].includes(data.action)){
      const session=await active(db,request);
      if(!session)return fail(401,'login_required');
      const writing=env.AXI_CMS_WRITE_ENABLED==='1'&&!env.AXI_ENROLLMENT_SECRET;
      const publishing=writing&&env.AXI_CMS_PUBLISH_ENABLED==='1'&&env.AXI_DYNAMIC_ENABLED==='1';
      const pageMode=data.action.startsWith('pages-');
      const appearanceMode=data.action.startsWith('appearance-');
      const layoutMode=data.action.startsWith('layout-');
      const builderMode=data.action.startsWith('builder-');
      const navigationMode=data.action.startsWith('navigation-');
      const navigationPublishing=writing&&env.AXI_NAVIGATION_ENABLED==='1'&&env.AXI_NAVIGATION_PUBLISH_ENABLED==='1';
      if(data.action==='release-status')return reply({ok:true,...await releaseStatus(env)});
      if(data.action==='analytics-report'){
        const report=await analyticsReport(db,data.days);return report?reply({ok:true,enabled:env.AXI_ANALYTICS_ENABLED==='1',...report}):fail(400,'invalid_content');
      }
      if(data.action==='backup-import-check'){
        const result=await checkImport(env,data.table,data.row);
        return result?reply({ok:true,expectedRevision:result.expectedRevision,kind:result.candidate.kind,item:result.candidate.item,subkey:result.candidate.subkey,writing}):fail(400,'invalid_content');
      }
      if(data.action==='backup-state')return reply({ok:true,stamp:await backupState(db)});
      if(data.action==='backup-chunk'){
        const result=await backupChunk(db,data.table,data.after,data.stamp);
        if(!result)return fail(400,'invalid_content');
        return result.changed?fail(409,'backup_changed'):reply({ok:true,...result});
      }
      if(data.action==='versions-list'){
        const result=await versionList(db,{before:data.before??null,kind:data.kind??null});return result?reply({ok:true,...result}):fail(400,'invalid_content');
      }
      if(data.action==='versions-detail'){
        const result=await versionDetail(db,data.id);return result?reply({ok:true,version:result}):fail(404,'not_found');
      }
      if(data.action==='navigation-list')return reply({ok:true,...await navigationRows(db),writing,publishing:navigationPublishing});
      const builderPublishing=writing&&env.AXI_BUILDER_ENABLED==='1'&&env.AXI_BUILDER_PUBLISH_ENABLED==='1';
      if(data.action==='builder-preview'){
        const draft=builderDraft({slug:data.slug,settings:data.settings,expectedRevision:0},await mediaCatalog(env));
        let html=draft&&builderPreview(draft.slug,draft.settings,data.lang,data.theme);
        if(html)html=await embedPreviewImages(html,draft.settings,db,session.token_hash,now());
        return html?reply({ok:true,html}):fail(400,'invalid_content');
      }
      if(data.action==='media-list')return reply({ok:true,media:await mediaCatalog(env),uploadEnabled:writing&&env.AXI_MEDIA_UPLOAD_ENABLED==='1'});
      if(data.action==='builder-list')return reply({ok:true,rows:await builderRows(db),media:await mediaCatalog(env),writing,publishing:builderPublishing});
      const layoutPublishing=writing&&env.AXI_LAYOUT_ENABLED==='1'&&env.AXI_LAYOUT_PUBLISH_ENABLED==='1';
      if(data.action==='layout-list'){
        const available=sections(data.page);if(!available)return fail(400,'invalid_content');
        return reply({ok:true,sections:available,...await layoutRows(db,data.page),writing,publishing:layoutPublishing});
      }
      const appearancePublishing=writing&&env.AXI_APPEARANCE_ENABLED==='1'&&env.AXI_APPEARANCE_PUBLISH_ENABLED==='1';
      if(data.action==='appearance-list')return reply({ok:true,...await appearanceRows(db),writing,publishing:appearancePublishing});
      const pagePublishing=writing&&env.AXI_PAGES_ENABLED==='1'&&env.AXI_PAGES_PUBLISH_ENABLED==='1';
      if(data.action==='pages-list'){
        const fields=await manifest(env,data.page);
        if(!fields)return fail(400,'invalid_content');
        const overrides=await pageRows(db,data.page);
        if(overrides.length>1200)return fail(503,'unavailable');
        return reply({ok:true,fields,overrides,writing,publishing:pagePublishing});
      }
      if(data.action==='cms-list'){
        const rows=await listContent(db);
        return reply({ok:true,...rows,writing,publishing});
      }
      if(data.action==='cms-activity')return reply({ok:true,activity:await activity(db)});
      if(!writing)return fail(403,'cms_read_only');
      if(!await rate(db,request))return fail(429,'try_later');
      if(data.action==='backup-import-draft'){
        const row=await importDraft(env,session.token_hash,now(),data);return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='versions-restore'){
        const row=await restoreVersion(env,session.token_hash,now(),data);return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='cms-save'){
        const draft=validateDraft(data.draft);
        if(!draft)return fail(400,'invalid_content');
        const row=await saveDraft(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='pages-save'){
        const fields=await manifest(env,data.draft?.page);
        const draft=fields&&draftInput(data.draft,fields);
        if(!draft)return fail(400,'invalid_content');
        const row=await savePage(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='appearance-save'){
        const draft=appearanceDraft(data.draft);if(!draft)return fail(400,'invalid_content');
        const row=await saveAppearance(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='layout-save'){
        const draft=layoutDraft(data.draft);if(!draft)return fail(400,'invalid_content');
        const row=await saveLayout(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='builder-save'){
        const draft=builderDraft(data.draft,await mediaCatalog(env));if(!draft)return fail(400,'invalid_content');
        const row=await saveBuilder(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(data.action==='navigation-save'){
        const draft=navigationDraft(data.draft);if(!draft)return fail(400,'invalid_content');
        const row=await saveNavigation(db,session.token_hash,now(),draft);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      const lifecycle=data.action.startsWith('builder-lifecycle');
      const lifecycleInput=lifecycle?builderLifecycle(data.publication):null;
      if(lifecycle&&!lifecycleInput)return fail(400,'invalid_content');
      if(!(navigationMode?navigationPublishing:builderMode?(lifecycle&&lifecycleInput.operation==='archive-draft'?writing:builderPublishing):layoutMode?layoutPublishing:appearanceMode?appearancePublishing:pageMode?pagePublishing:publishing))return fail(403,'publish_disabled');
      const fields=pageMode?await manifest(env,data.publication?.page):null;
      const publication=navigationMode?navigationPublication(data.publication):builderMode?(lifecycle?lifecycleInput:builderPublication(data.publication)):layoutMode?layoutPublication(data.publication):appearanceMode?appearancePublication(data.publication):pageMode?(fields&&publicationInput(data.publication,fields)):validatePublication(data.publication);
      if(!publication)return fail(400,'invalid_content');
      const operation=JSON.stringify({kind:navigationMode?'navigation':builderMode?(lifecycle?'builder-lifecycle':'builder'):layoutMode?'layout':appearanceMode?'appearance':pageMode?'page':'project',publication});
      const current=await owner(db);
      if(!current)return fail();
      if(data.action==='cms-publish-options'||data.action==='pages-publish-options'||data.action==='appearance-publish-options'||data.action==='layout-publish-options'||data.action==='builder-publish-options'||data.action==='navigation-publish-options'||data.action==='builder-lifecycle-options'){
        const options=await generateAuthenticationOptions({rpID:RP,allowCredentials:[{id:current.credential_id,transports:['internal']}],userVerification:'required',timeout:60000});
        const id=random();
        await db.prepare('DELETE FROM axi_cms_stepup WHERE expires_at<=?').bind(now()).run();
        await db.prepare('INSERT INTO axi_cms_stepup(id,session_hash,operation,challenge,expires_at) VALUES(?,?,?,?,?)').bind(id,session.token_hash,operation,options.challenge,now()+CHALLENGE_TTL).run();
        return reply({ok:true,id,options});
      }
      if(!keyFormat(data.id))return fail();
      const challenge=await db.prepare('DELETE FROM axi_cms_stepup WHERE id=? AND session_hash=? AND operation=? AND expires_at>? RETURNING challenge').bind(data.id,session.token_hash,operation,now()).first();
      if(!challenge||data.credential?.id!==current.credential_id||data.credential?.authenticatorAttachment!=='platform')return fail();
      const handle=data.credential.response?.userHandle;
      if(handle!=null&&handle!==b64(USER))return fail();
      let result;
      try{
        result=await verifyAuthenticationResponse({response:data.credential,expectedChallenge:challenge.challenge,expectedOrigin:ORIGIN,expectedRPID:RP,requireUserVerification:true,credential:{id:current.credential_id,publicKey:unb64(current.public_key),counter:current.counter,transports:['internal']}});
      }catch{return fail();}
      const info=result.authenticationInfo;
      if(!result.verified||!info?.userVerified||info.credentialDeviceType!=='singleDevice'||info.credentialBackedUp)return fail();
      const updated=await db.prepare('UPDATE axi_owner_credential SET counter=? WHERE slot=1 AND credential_id=? AND counter=? RETURNING slot').bind(info.newCounter,current.credential_id,current.counter).first();
      if(!updated)return fail();
      if(navigationMode){
        const row=await publishNavigation(db,session.token_hash,now(),publication,env.AXI_BUILDER_ENABLED==='1');
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(lifecycle){
        const row=await changeBuilderLifecycle(db,session.token_hash,now(),publication);
        return row?reply({ok:true,revision:row.revision}):fail(409,publication.operation==='withdraw-page'?'withdrawal_conflict':'conflict');
      }
      if(builderMode){
        const row=await publishBuilder(db,session.token_hash,now(),publication,await mediaCatalog(env));
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(layoutMode){
        const row=await publishLayout(db,session.token_hash,now(),publication);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(appearanceMode){
        const row=await publishAppearance(db,session.token_hash,now(),publication);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      if(pageMode){
        const row=await publishPage(db,session.token_hash,now(),publication);
        return row?reply({ok:true,revision:row.revision}):fail(409,'conflict');
      }
      const rows=await publishPair(db,session.token_hash,now(),publication);
      return rows.length===2?reply({ok:true,revisions:rows}):fail(409,'conflict');
    }
    if(!['enroll-options','enroll-verify','login-options','login-verify'].includes(data.action))return fail(400,'invalid_action');
    if(!await rate(db,request))return fail(429,'try_later');
    await prune(db);
    const current=await owner(db);
    if(data.action.startsWith('enroll-')){
      if(current||!await secretOK(data.secret,env.AXI_ENROLLMENT_SECRET))return fail();
      if(data.action==='enroll-options'){
        const options=await generateRegistrationOptions({
          rpName:'AXI Private Admin',rpID:RP,userName:'owner',userID:USER,userDisplayName:'AXI Owner',
          timeout:60000,attestationType:'none',preferredAuthenticatorType:'localDevice',
          authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'discouraged',userVerification:'required'},
          supportedAlgorithmIDs:[-7,-257]
        });
        return await issue(db,'enroll',options);
      }
      const challenge=await consume(db,'enroll',data.id);
      if(!challenge||data.credential?.authenticatorAttachment!=='platform')return fail();
      let result;
      try{
        result=await verifyRegistrationResponse({response:data.credential,expectedChallenge:challenge,expectedOrigin:ORIGIN,expectedRPID:RP,requireUserVerification:true,supportedAlgorithmIDs:[-7,-257]});
      }catch{return fail();}
      const info=result.registrationInfo;
      if(!result.verified||!info?.userVerified||info.credentialDeviceType!=='singleDevice'||info.credentialBackedUp)return fail(403,'device_not_accepted');
      const c=info.credential;
      const inserted=await db.prepare('INSERT INTO axi_owner_credential(slot,credential_id,public_key,counter,enrolled_at) VALUES(1,?,?,?,?) ON CONFLICT(slot) DO NOTHING RETURNING slot').bind(c.id,b64(c.publicKey),c.counter,now()).first();
      return inserted?reply({ok:true}):fail();
    }
    if(!current)return fail();
    if(data.action==='login-options'){
      const options=await generateAuthenticationOptions({rpID:RP,allowCredentials:[{id:current.credential_id,transports:['internal']}],userVerification:'required',timeout:60000});
      return await issue(db,'login',options);
    }
    const challenge=await consume(db,'login',data.id);
    if(!challenge||data.credential?.id!==current.credential_id||data.credential?.authenticatorAttachment!=='platform')return fail();
    const handle=data.credential.response?.userHandle;
    if(handle!=null&&handle!==b64(USER))return fail();
    let result;
    try{
      result=await verifyAuthenticationResponse({response:data.credential,expectedChallenge:challenge,expectedOrigin:ORIGIN,expectedRPID:RP,requireUserVerification:true,credential:{id:current.credential_id,publicKey:unb64(current.public_key),counter:current.counter,transports:['internal']}});
    }catch{return fail();}
    const info=result.authenticationInfo;
    if(!result.verified||!info?.userVerified||info.credentialDeviceType!=='singleDevice'||info.credentialBackedUp)return fail();
    const updated=await db.prepare('UPDATE axi_owner_credential SET counter=? WHERE slot=1 AND credential_id=? AND counter=? RETURNING slot').bind(info.newCounter,current.credential_id,current.counter).first();
    if(!updated)return fail();
    const token=random();
    await db.prepare('INSERT INTO axi_owner_session(token_hash,credential_id,expires_at) VALUES(?,?,?)').bind(await digest(token),current.credential_id,now()+TTL).run();
    return reply({ok:true},200,{'Set-Cookie':cookie(token,TTL)});
  }catch{return fail(503,'unavailable');}
}
