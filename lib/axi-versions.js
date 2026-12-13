import {validateDraft,saveDraft} from './axi-cms.js';
import {manifest,draftInput,savePage} from './axi-pages.js';
import {appearanceDraft,saveAppearance} from './axi-appearance.js';
import {layoutDraft,saveLayout} from './axi-layout.js';
import {builderDraft,saveBuilder,mediaCatalog} from './axi-builder.js';
import {navigationDraft,saveNavigation} from './axi-navigation.js';
const kinds=['project','page','appearance','layout','builder','navigation'];
const pos=n=>Number.isSafeInteger(n)&&n>0;
const rev=n=>Number.isSafeInteger(n)&&n>=0&&n<2147483647;
export async function versionList(db,{before=null,kind=null}={}){
 if(before!==null&&!pos(before)||kind!==null&&!kinds.includes(kind))return null;
 const r=await db.prepare('SELECT id,kind,item,subkey,stage,revision,withdrawn,captured_at FROM axi_versions WHERE (? IS NULL OR id<?) AND (? IS NULL OR kind=?) ORDER BY id DESC LIMIT 51').bind(before,before,kind,kind).all();
 const rows=r.results.slice(0,50);return {rows,next:r.results.length>50?rows.at(-1).id:null};
}
export async function currentDraft(db,row){
 const queries={
 project:["SELECT revision FROM draft_projects WHERE slug=? AND lang=?",[row.item,row.subkey]],
 page:["SELECT revision FROM axi_page_content WHERE page=? AND field_key=? AND stage='draft'",[row.item,row.subkey]],
 appearance:["SELECT revision FROM axi_appearance WHERE stage='draft'",[]],
 layout:["SELECT revision FROM axi_layout WHERE page=? AND stage='draft'",[row.item]],
 builder:["SELECT revision FROM axi_builder WHERE slug=? AND stage='draft'",[row.item]],
 navigation:["SELECT revision FROM axi_navigation WHERE stage='draft'",[]]
 };
 const q=queries[row.kind];if(!q)throw Error('version kind');
 const stmt=db.prepare(q[0]);const current=await(q[1].length?stmt.bind(...q[1]):stmt).first();return current?.revision||0;
}
async function read(db,id){
 if(!pos(id))return null;
 const row=await db.prepare('SELECT id,kind,item,subkey,stage,revision,withdrawn,captured_at,payload FROM axi_versions WHERE id=?').bind(id).first();
 if(!row||!kinds.includes(row.kind))return null;
 const {payload,...meta}=row;return {...meta,content:JSON.parse(payload)};
}
export async function versionDetail(db,id){
 const row=await read(db,id);return row?{...row,expectedRevision:await currentDraft(db,row)}:null;
}
export async function restoreVersion(env,session,now,input){
 if(!pos(input?.id)||!rev(input.expectedRevision))return null;
 const db=env.DB,row=await read(db,input.id);if(!row)return null;
 return restoreContent(env,session,now,row,input.expectedRevision);
}
export async function restoreContent(env,session,now,row,expectedRevision){
 if(!kinds.includes(row?.kind)||!rev(expectedRevision))return null;
 const db=env.DB,s=row.content;let d;
 switch(row.kind){
 case 'project':
  d=validateDraft({...s,slug:row.item,lang:row.subkey,expectedRevision});return d?saveDraft(db,session,now,d):null;
 case 'page':{
  const fields=await manifest(env,row.item);d=fields&&draftInput({page:row.item,key:row.subkey,en:s.en,el:s.el,expectedRevision},fields);return d?savePage(db,session,now,d):null;
 }
 case 'appearance':
  d=appearanceDraft({settings:s,expectedRevision});return d?saveAppearance(db,session,now,d):null;
 case 'layout':
  d=layoutDraft({page:row.item,items:s,expectedRevision});return d?saveLayout(db,session,now,d):null;
 case 'builder':
  d=builderDraft({slug:row.item,settings:s,expectedRevision},await mediaCatalog(env));return d?saveBuilder(db,session,now,d):null;
 case 'navigation':
  d=navigationDraft({settings:s,expectedRevision});return d?saveNavigation(db,session,now,d):null;
 default:return null;
 }
}
