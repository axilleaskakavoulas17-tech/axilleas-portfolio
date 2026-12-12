'use strict';
const byId=id=>document.getElementById(id);
const status=byId('status'), login=byId('login'), dashboard=byId('dashboard');
const buttons=[byId('signin'),byId('enroll'),byId('logout')];
let timer, busy=false;
const messages={disabled:'Η πρόσβαση δεν έχει ενεργοποιηθεί.',device_not_accepted:'Το κλειδί δεν έγινε δεκτό. Χρησιμοποίησε τοπικό Windows Hello, χωρίς συγχρονισμό.',try_later:'Πάρα πολλές προσπάθειες. Δοκίμασε αργότερα.',denied:'Η πρόσβαση απορρίφθηκε.',unavailable:'Η υπηρεσία δεν είναι διαθέσιμη.',login_required:'Χρειάζεται σύνδεση.'};
async function api(action,fields={}){
  const res=await fetch('/api/admin',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
  const data=await res.json();
  if(!res.ok||!data.ok)throw Error(data.error||'unavailable');
  return data;
}
function locked(){
  clearTimeout(timer);
  byId('published').textContent='';
  byId('drafts').textContent='';
  dashboard.hidden=true;login.hidden=false;
}
async function show(){
  const data=await api('dashboard');
  byId('published').textContent='Δημοσιευμένα projects: '+data.published.projects+' ('+data.published.entries+' γλωσσικές εγγραφές)';
  byId('drafts').textContent='Πρόχειρα projects: '+data.drafts.projects+' ('+data.drafts.entries+' εγγραφές)';
  login.hidden=true;dashboard.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>{locked();status.textContent='Η συνεδρία έληξε.';},Math.max(0,data.sessionSeconds)*1000);
}
function compatible(){
  if(!window.isSecureContext||!window.PublicKeyCredential||!PublicKeyCredential.parseCreationOptionsFromJSON||!PublicKeyCredential.parseRequestOptionsFromJSON||!PublicKeyCredential.prototype.toJSON)throw Error('browser');
}
async function run(fn){
  if(busy)return;
  busy=true;buttons.forEach(b=>b.disabled=true);status.textContent='';
  try{await fn();}catch(e){status.textContent=messages[e.message]||(e.message==='browser'?'Χρειάζεται ενημερωμένος Chrome ή Edge.':'Η ενέργεια δεν ολοκληρώθηκε.');}
  finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
byId('enroll').addEventListener('click',()=>run(async()=>{
  compatible();
  const field=byId('secret'), secret=field.value.trim();field.value='';
  const {id,options}=await api('enroll-options',{secret});
  const credential=await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(options)});
  await api('enroll-verify',{id,secret,credential:credential.toJSON()});
  status.textContent='Το κλειδί καταχωρήθηκε. Αφαίρεσε το μυστικό από το Cloudflare και μετά συνδέσου.';
}));
byId('signin').addEventListener('click',()=>run(async()=>{
  compatible();
  const {id,options}=await api('login-options');
  const credential=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
  await api('login-verify',{id,credential:credential.toJSON()});
  await show();status.textContent='Η σύνδεση ολοκληρώθηκε.';
}));
byId('logout').addEventListener('click',()=>run(async()=>{
  try{await api('logout');status.textContent='Αποσυνδέθηκες.';}
  finally{locked();}
}));
window.addEventListener('pagehide',locked);
window.addEventListener('pageshow',()=>{locked();});
