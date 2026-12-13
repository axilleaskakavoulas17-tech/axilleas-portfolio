import {validBackupRow} from '../assets/axi-backup-format.js';
import {currentDraft,restoreContent} from './axi-versions.js';
import {validateDraft} from './axi-cms.js';
import {manifest,draftInput} from './axi-pages.js';
import {appearanceDraft} from './axi-appearance.js';
import {layoutDraft} from './axi-layout.js';
import {builderDraft,mediaCatalog} from './axi-builder.js';
import {navigationDraft} from './axi-navigation.js';
export function backupCandidate(table,row){
 if(!validBackupRow(table,row))return null;
 const {slug,lang,page,field_key}=row;
 try{
 switch(table){
 case 'published_projects':case 'draft_projects':return {kind:'project',item:slug,subkey:lang,content:row};
 case 'axi_page_content':return {kind:'page',item:page,subkey:field_key,content:{en:row.en,el:row.el}};
 case 'axi_appearance':return {kind:'appearance',item:'',subkey:'',content:JSON.parse(row.settings)};
 case 'axi_layout':return {kind:'layout',item:page,subkey:'',content:JSON.parse(row.settings)};
 case 'axi_builder':return {kind:'builder',item:slug,subkey:'',content:JSON.parse(row.settings)};
 case 'axi_navigation':return {kind:'navigation',item:'',subkey:'',content:JSON.parse(row.settings)};
 default:return null;
 }
 }catch{return null;}
}
export async function checkImport(env,table,row){
 const candidate=backupCandidate(table,row);if(!candidate)return null;
 const r=candidate,s=r.content;let d;
 switch(r.kind){
 case 'project':d=validateDraft({...s,expectedRevision:0});break;
 case 'page':{const fields=await manifest(env,r.item);d=fields&&draftInput({page:r.item,key:r.subkey,...s,expectedRevision:0},fields);break;}
 case 'appearance':d=appearanceDraft({settings:s,expectedRevision:0});break;
 case 'layout':d=layoutDraft({page:r.item,items:s,expectedRevision:0});break;
 case 'builder':d=builderDraft({slug:r.item,settings:s,expectedRevision:0},await mediaCatalog(env));break;
 case 'navigation':d=navigationDraft({settings:s,expectedRevision:0});break;
 }
 if(!d)return null;
 return {candidate,expectedRevision:await currentDraft(env.DB,candidate)};
}
export async function importDraft(env,session,now,input){
 if(!Number.isSafeInteger(input?.expectedRevision)||input.expectedRevision<0)return null;
 const checked=await checkImport(env,input.table,input.row);
 if(!checked||checked.expectedRevision!==input.expectedRevision)return null;
 return restoreContent(env,session,now,checked.candidate,input.expectedRevision);
}
