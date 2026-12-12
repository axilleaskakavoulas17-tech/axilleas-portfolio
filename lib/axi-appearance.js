// Finite, reviewed tokens only. Never accept arbitrary CSS, HTML, URLs or JavaScript.
export const DEFAULTS=Object.freeze({palette:'original',font:'system',width:'original',corners:'original'});
const palettes=Object.freeze({
 original:null,
 emerald:['#82e8ad','#102619','#17613a','#ffffff'],
 cyan:['#82e5ed','#10272a','#135b64','#ffffff'],
 amber:['#f5cb77','#2b1d08','#80520c','#ffffff'],
 lavender:['#d4b8ff','#25173e','#62419a','#ffffff']
});
const fonts=Object.freeze({system:"system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",arial:"Arial,Helvetica,sans-serif",georgia:"Georgia,'Times New Roman',serif"});
const widths={original:null,compact:'1040px',wide:'1400px'};
const corners={original:null,square:'0px',soft:'16px'};
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
export function settings(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!own(palettes,input.palette)||!own(fonts,input.font)||!own(widths,input.width)||!own(corners,input.corners))return null;
 return {palette:input.palette,font:input.font,width:input.width,corners:input.corners};
}
const rev=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<2147483647;
export function appearanceDraft(input){
 const value=settings(input?.settings);return value&&rev(input.expectedRevision)?{settings:value,expectedRevision:input.expectedRevision}:null;
}
export function appearancePublication(input){
 return input&&rev(input.draftRevision,1)&&rev(input.publishedRevision)?{draftRevision:input.draftRevision,publishedRevision:input.publishedRevision}:null;
}
export function renderCSS(value){
 const s=settings(value);if(!s)return '';
 const p=palettes[s.palette],css=[];
 if(p)css.push(':root,html[data-theme=dark]{--accent:'+p[0]+';--onaccent:'+p[1]+'}html[data-theme=light]{--accent:'+p[2]+';--onaccent:'+p[3]+'}');
 if(s.font!=='system')css.push(':root{--sans:'+fonts[s.font]+'}');
 if(widths[s.width])css.push(':root{--max:'+widths[s.width]+'}');
 if(corners[s.corners])css.push('.project,.clean-card,.axi-avatar-stage,.axi-catalog-controls,.axi-ending-panel{border-radius:'+corners[s.corners]+'}');
 return css.join('\n');
}
const GUARD='EXISTS(SELECT 1 FROM axi_owner_session s JOIN axi_owner_credential c ON c.slot=1 AND c.credential_id=s.credential_id WHERE s.token_hash=? AND s.expires_at>?)';
export async function appearanceRows(db){
 const r=await db.prepare('SELECT stage,settings,revision FROM axi_appearance ORDER BY stage').all();
 const out={draft:null,published:null};
 for(const row of r.results){
   const value=settings(JSON.parse(row.settings));if(!value||!rev(row.revision,1)||!Object.hasOwn(out,row.stage))throw Error('appearance invalid');
   out[row.stage]={settings:value,revision:row.revision};
 }return out;
}
export async function saveAppearance(db,session,now,d){
 return db.prepare(`INSERT INTO axi_appearance(stage,settings,revision) SELECT 'draft',?,1 WHERE ${GUARD}
 AND COALESCE((SELECT revision FROM axi_appearance WHERE stage='draft'),0)=?
 ON CONFLICT(stage) DO UPDATE SET settings=excluded.settings,revision=axi_appearance.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(JSON.stringify(d.settings),session,now,d.expectedRevision).first();
}
export async function publishAppearance(db,session,now,p){
 // Only validated stored settings may be published. Revision prevents a different draft being swapped in.
 const row=await db.prepare("SELECT settings FROM axi_appearance WHERE stage='draft' AND revision=?").bind(p.draftRevision).first();
 if(!row||!settings(JSON.parse(row.settings)))return null;
 return db.prepare(`INSERT INTO axi_appearance(stage,settings,revision) SELECT 'published',settings,1 FROM axi_appearance
 WHERE stage='draft' AND revision=? AND settings=? AND ${GUARD}
 AND COALESCE((SELECT revision FROM axi_appearance WHERE stage='published'),0)=?
 ON CONFLICT(stage) DO UPDATE SET settings=excluded.settings,revision=axi_appearance.revision+1,updated_at=CURRENT_TIMESTAMP RETURNING revision`)
 .bind(p.draftRevision,row.settings,session,now,p.publishedRevision).first();
}
