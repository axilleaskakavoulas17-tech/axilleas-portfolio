/* Basic consent mode: the Google library is never requested before a fresh opt-in. */
export const GA_ID='G-04MRBYRD04';
export const CONSENT_KEY='axi:analytics-consent:v2';
export const CONSENT_MAX_AGE=180*86400000;
const SESSION_DENIED_KEY='axi:analytics-denial:v2';
const ORIGIN='https://axilleas.pages.dev';
const PAGES=Object.freeze({
 '/':'Home','/about':'About','/apps':'Applications','/contact':'Contact',
 '/downloads':'Downloads','/explore':'Explore','/explorer':'Projects','/gallery':'Gallery',
 '/hardware':'Hardware','/journal':'Journal','/lab':'Lab','/privacy':'Privacy',
 '/websites':'Websites','/projects/maintenance-manager':'Maintenance Manager','/projects/pi-server':'Raspberry Pi Server'
});
const PROJECTS=Object.freeze({'/projects/maintenance-manager':'maintenance-manager','/projects/pi-server':'pi-server'});
const REFERRER_ORIGINS=new Set([ORIGIN,'https://www.google.com','https://www.google.gr','https://www.bing.com','https://duckduckgo.com','https://search.yahoo.com','https://www.instagram.com','https://l.instagram.com','https://www.linkedin.com','https://www.facebook.com','https://l.facebook.com','https://x.com','https://t.co','https://www.reddit.com','https://www.youtube.com','https://chatgpt.com','https://www.perplexity.ai']);
const DENIED=Object.freeze({analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
const GRANTED=Object.freeze({...DENIED,analytics_storage:'granted'});
const allowedStarts=new Set(['web','app','automation','hardware','other']);
export function publicPath(raw){
 try{const u=new URL(raw);return u.origin===ORIGIN && !u.username && !u.password && Object.hasOwn(PAGES,u.pathname)?u.pathname:null}catch{return null}
}
export function safePage(raw){
 const path=publicPath(raw);if(!path)return null;
 const u=new URL(raw);
 // Reject arbitrary queries and fragments. Allow only the site's fixed navigation choices.
 if(u.search){
  const entries=[...u.searchParams];
  if(path!=='/contact'||entries.length!==1||entries[0][0]!=='start'||!allowedStarts.has(entries[0][1]))return null;
 }
 if(u.hash && u.hash!=='#main' && !(path==='/contact'&&u.hash==='#start-project') && !(path==='/about'&&u.hash==='#axi-cv-downloads') && !(path==='/privacy'&&u.hash==='#analytics-cookies'))return null;
 return path;
}
export function safeReferrer(raw){
 try{const u=new URL(raw);return !u.username&&!u.password&&REFERRER_ORIGINS.has(u.origin)?u.origin+'/':''}catch{return ''}
}
export function browserPrivacy(navigator){
 return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||navigator.msDoNotTrack==='1'||navigator.doNotTrack==='yes';
}
function expireCookies(doc,host){
 for(const name of ['_ga','_ga_04MRBYRD04']){
  const removal=name+'=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax; Secure';
  try{doc.cookie=removal;doc.cookie=removal+'; Domain='+host}catch{/* cookie storage may be blocked */}
 }
}
export function createAnalyticsController(w,doc) {
 const disabled='ga-disable-'+GA_ID;
 let denyOverride=false,storageBlocked=false,expiryAt=null,configured=false,viewSent=false,active=false;
 try{denyOverride=w.sessionStorage?.getItem(SESSION_DENIED_KEY)==='1'}catch{}
 w[disabled]=true;
 w.dataLayer=w.dataLayer||[];
 function gtag(){w.dataLayer.push(arguments)}
 // Defaults exist locally even before consent, with no tag and no network request.
 gtag('consent','default',DENIED);
 function choice(){
  expiryAt=null;
  if(browserPrivacy(w.navigator)||denyOverride){stop(active);return 'denied'}
  let raw;
  try{raw=w.localStorage.getItem(CONSENT_KEY);storageBlocked=false}
  catch{storageBlocked=true;stop(configured);return null}
  if(raw===null){if(configured)stop(true);return null}
  let record;try{record=JSON.parse(raw)}catch{}
  const now=Date.now();
  if(!record||!['granted','denied'].includes(record.choice)||!Number.isFinite(record.at)||record.at>now||now-record.at>=CONSENT_MAX_AGE){
   stop(true);
   try{w.localStorage.removeItem(CONSENT_KEY)}catch{storageBlocked=true}
   return null;
  }
  expiryAt=record.at+CONSENT_MAX_AGE;
  if(record.choice==='denied'&&active)stop(true);
  return record.choice;
 }
 function route(){return safePage(w.location.href)}
 function payload(path){
  return {page_location:ORIGIN+path,page_title:PAGES[path]+' | AXI Portfolio',page_referrer:safeReferrer(doc.referrer)};
 }
 function stop(clear=false){
  // Google documents this property as the gate before cookie writes and sends.
  w[disabled]=true;
  active=false;
  // Do not push an opt-out consent update to a loaded vendor tag: basic mode
  // remains silent on withdrawal, and the documented disable flag blocks sends.
  if(clear)expireCookies(doc,w.location.hostname);
 }
 function enabled(){return choice()==='granted'&&!!route()&&!browserPrivacy(w.navigator)&&w[disabled]===false}
 function send(name,path,extra={}){
  if(!enabled()||route()!==path)return;
  gtag('event',name,{...payload(path),...extra,send_to:GA_ID});
 }
 function refresh(){
  const path=route();
  if(choice()!=='granted'||browserPrivacy(w.navigator)){stop(configured);return}
  if(!path || doc.prerendering===true){stop();return}
  w[disabled]=false;
  if(!configured){
   gtag('consent','update',GRANTED);
   gtag('js',new Date());
   gtag('set','url_passthrough',false);
   gtag('set','ads_data_redaction',true);
   gtag('config',GA_ID,{
    ...payload(path),send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
    cookie_domain:w.location.hostname,cookie_path:'/',cookie_expires:7776000,cookie_update:false,cookie_flags:'SameSite=Lax;Secure'
   });
   configured=true;
   // This is the only Google script insertion, and it is consent-gated.
   const tag=doc.createElement('script');tag.async=true;tag.referrerPolicy='no-referrer';
   tag.src='https://www.googletagmanager.com/gtag/js?id='+GA_ID;
   doc.head.append(tag);
  }else if(!active) {
   gtag('consent','update',GRANTED);
   gtag('config',GA_ID,{...payload(path),send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,update:true});
  }
  active=true;
  if(!viewSent){
   viewSent=true;send('page_view',path);
   if(PROJECTS[path])send('project_view',path,{project_id:PROJECTS[path]});
  }
 }
 function setChoice(value){
  const next=value==='granted'&&!browserPrivacy(w.navigator)?'granted':'denied';
  if(next==='denied'){denyOverride=true;stop(true)}
  try{
   // A stored, readable choice is required before enabling optional measurement.
   w.localStorage.getItem(CONSENT_KEY);
   const record=JSON.stringify({choice:next,at:Date.now()});
   w.localStorage.setItem(CONSENT_KEY,record);
   if(w.localStorage.getItem(CONSENT_KEY)!==record)throw Error('Preference not saved');
   storageBlocked=false;denyOverride=false;
   try{w.sessionStorage?.removeItem(SESSION_DENIED_KEY)}catch{}
  }catch{
   // Even if an older grant is still readable, a failed write cannot re-enable this tab.
   denyOverride=true;storageBlocked=true;
   try{w.localStorage.removeItem(CONSENT_KEY)}catch{}
   try{w.sessionStorage?.setItem(SESSION_DENIED_KEY,'1')}catch{}
   stop(true);return 'denied';
  }
  if(next==='granted')refresh();
  return next;
 }
 function lead(){
  const path=route();
  if(path==='/contact'&&active)send('generate_lead',path);
 }
 return {choice,setChoice,refresh,lead,storageBlocked:()=>storageBlocked,expires:()=>{choice();return expiryAt}};
}
function install(){
 if(window.top!==window||!publicPath(location.href))return;
 const path=publicPath(location.href);
 const canonical=document.querySelector('link[rel="canonical"]')?.href;
 if(canonical!==ORIGIN+path || [...document.querySelectorAll('meta[name="robots"],meta[name="googlebot"]')].some(m=>/noindex/i.test(m.content)))return;
 const c=createAnalyticsController(window,document);
 const t=(en,el)=>document.documentElement.lang==='el'?el:en;
 function label(el,en,gr){el.dataset.en=en;el.dataset.el=gr;el.textContent=t(en,gr)}
 const banner=document.createElement('aside');banner.className='axi-ga-consent';banner.id='axi-ga-consent';banner.hidden=true;
 banner.setAttribute('role','region');banner.setAttribute('aria-labelledby','axi-ga-title');
 const title=document.createElement('h2');title.id='axi-ga-title';label(title,'Optional analytics','Προαιρετικά στατιστικά');
 const explain=document.createElement('p');label(explain,'Essential site preferences work without analytics. If you allow it, Google Analytics uses cookies to measure visits, project views and confirmed enquiries. No form content or advertising tracking.','Οι βασικές προτιμήσεις λειτουργούν χωρίς στατιστικά. Αν επιτρέψεις τα στατιστικά, το Google Analytics χρησιμοποιεί cookies για επισκέψεις, προβολές έργων και επιβεβαιωμένα αιτήματα. Δεν διαβιβάζεται περιεχόμενο φόρμας και δεν γίνεται διαφημιστική παρακολούθηση.');
 const link=document.createElement('a');link.href='/privacy#analytics-cookies';label(link,'Privacy and cookie details','Απόρρητο και cookies');
 const option=document.createElement('label');option.className='axi-ga-option';
 const check=document.createElement('input');check.type='checkbox';check.id='axi-ga-optional';
 const optionText=document.createElement('span');label(optionText,'Allow optional Google Analytics','Επιτρέπω τα προαιρετικά στατιστικά Google Analytics');
 option.append(check,optionText);
 const notice=document.createElement('p');notice.className='axi-ga-notice';notice.setAttribute('role','status');
 const actions=document.createElement('div');actions.className='axi-ga-actions';
 const reject=document.createElement('button');reject.type='button';label(reject,'Essential only','Μόνο απαραίτητα');
 const save=document.createElement('button');save.type='button';label(save,'Save preferences','Αποθήκευση επιλογών');
 const accept=document.createElement('button');accept.type='button';label(accept,'Allow analytics','Αποδοχή στατιστικών');
 actions.append(reject,save,accept);banner.append(title,explain,link,option,notice,actions);document.body.append(banner);
 const settings=document.createElement('button');settings.type='button';settings.className='axi-ga-settings';settings.setAttribute('aria-controls',banner.id);settings.setAttribute('aria-expanded','false');
 label(settings,'Cookie settings','Ρυθμίσεις cookies');
 (document.querySelector('.footerlinks')||document.querySelector('footer')||document.body).append(settings);
 const triggers=[settings,...document.querySelectorAll('[data-axi-analytics-settings]')];
 let opener=null,expiryTimer;
 function open(trigger=null){
  opener=trigger;check.checked=c.choice()==='granted';const blocked=browserPrivacy(navigator)||c.storageBlocked();
  check.disabled=accept.disabled=blocked;notice.textContent=browserPrivacy(navigator)?t('Your browser privacy signal keeps analytics off.','Η ρύθμιση απορρήτου του browser κρατά τα στατιστικά απενεργοποιημένα.'):c.storageBlocked()?t('Analytics is off because this browser could not save your consent.','Τα στατιστικά παραμένουν απενεργοποιημένα επειδή ο browser δεν μπόρεσε να αποθηκεύσει τη συγκατάθεσή σου.'):'';
  banner.hidden=false;triggers.forEach(x=>x.setAttribute('aria-expanded','true'));
  if(trigger)check.disabled?reject.focus():check.focus();
 }
 function close(){
  banner.hidden=true;triggers.forEach(x=>x.setAttribute('aria-expanded','false'));if(opener)opener.focus();opener=null;
 }
 function sync(){
  clearTimeout(expiryTimer);c.refresh();
  const expiry=c.expires();if(expiry)expiryTimer=setTimeout(sync,Math.min(2147483647,Math.max(1,expiry-Date.now())));
  if(c.choice()===null&&banner.hidden)open();
 }
 function choose(value){const chosen=c.setChoice(value);if(value==='granted'&&chosen!=='granted'){open(opener);return}close();sync()}
 reject.addEventListener('click',()=>choose('denied'));
 accept.addEventListener('click',()=>choose('granted'));
 save.addEventListener('click',()=>choose(check.checked?'granted':'denied'));
 triggers.forEach(x=>x.addEventListener('click',()=>open(x)));
 document.querySelector('#language')?.addEventListener('click',()=>{if(!banner.hidden)notice.textContent=browserPrivacy(navigator)?t('Your browser privacy signal keeps analytics off.','Η ρύθμιση απορρήτου του browser κρατά τα στατιστικά απενεργοποιημένα.'):c.storageBlocked()?t('Analytics is off because this browser could not save your consent.','Τα στατιστικά παραμένουν απενεργοποιημένα επειδή ο browser δεν μπόρεσε να αποθηκεύσει τη συγκατάθεσή σου.'):''});
 document.addEventListener('visibilitychange',sync);
 document.addEventListener('prerenderingchange',sync);
 window.addEventListener('pageshow',sync);
 window.addEventListener('hashchange',sync);
 window.addEventListener('popstate',sync);
 window.addEventListener('storage',e=>{if(e.key===CONSENT_KEY||e.key===null){sync();if(!banner.hidden)check.checked=c.choice()==='granted'}});
 if(path==='/contact')window.addEventListener('axi:inquiry-confirmed',()=>c.lead());
 sync();
}
if(typeof window!=='undefined'&&typeof document!=='undefined')install();
