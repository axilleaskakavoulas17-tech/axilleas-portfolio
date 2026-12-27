(()=>{'use strict';const $=s=>document.querySelector(s),index=window.AXI_GUIDES||{};let id=new URLSearchParams(location.search).get('guide')||'';const L=(en,el)=>document.documentElement.lang==='el'?el:en;const panel=$('#reader-panel'),err=$('#reader-error');if(!Object.hasOwn(index,id)){err.hidden=false;return}let total=index[id],key='axi-reader:'+id;let page=1,seen=[];try{const saved=JSON.parse(localStorage.getItem(key)||'{}');page=Math.max(1,Math.min(total,Math.round(Number(saved.page))||1));seen=Array.isArray(saved.seen)?saved.seen.filter(n=>Number.isInteger(n)&&n>=1&&n<=total):[]}catch{}const asked = new URLSearchParams(location.search).get('page');
if (asked && /^[1-9][0-9]{0,5}$/.test(asked)) page = Math.min(total,Number(asked));
const image=$('#reader-image'),input=$('#reader-page'),status=$('#reader-status'),text=$('#reader-text');let texts=null,failed=false;
function identify(){const name=id.replace(/-(en|el)$/,'').split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');$('#reader-title').textContent=({'Pi Server':'Raspberry Pi Server','Cv':'CV'}[name]||name)+' · '+id.slice(-2).toUpperCase();$('#reader-download').href='guides/'+id+'.pdf';}
identify();
function alternate(){return id.replace(/-(en|el)$/,id.endsWith('-el')?'-en':'-el')}
function syncPageLinks() {
  const other=alternate();
  const url = new URL(location.href);
  url.searchParams.set('guide',id);
  url.searchParams.set('page',String(page));
  try { history.replaceState(history.state,'',url); } catch {}
  url.searchParams.set('guide',other);
  url.searchParams.set('page',String(Math.min(page,index[other] || 1)));
  const link=$('#reader-other');
  link.href=url.href;
  link.hidden=!Object.hasOwn(index,other);
  link.hreflang=other.slice(-2);
  const title=other.endsWith('-el') ? L('Read in Greek','Ανάγνωση στα ελληνικά') : L('Read in English','Ανάγνωση στα αγγλικά');
  link.setAttribute('aria-label',title);
  const label=link.querySelector('span');
  if(label) label.textContent=title;
}
input.max=total;$('#reader-total').textContent='/ '+total;panel.hidden=false;
function report(){const percent=Math.round(new Set(seen).size/total*100);$('#reader-progress').value=percent;status.textContent=L(`Page ${page} of ${total} · ${percent}% of pages visited`,`Σελίδα ${page} από ${total} · Προβολή ${percent}% των σελίδων`)}
function show(n,scroll=false){page=Math.max(1,Math.min(total,Math.round(Number(n)||1)));syncPageLinks();try{localStorage.setItem(key,JSON.stringify({page,seen}))}catch{}input.value=page;image.alt=L(`PDF preview, page ${page}`,`Προεπισκόπηση PDF, σελίδα ${page}`);image.src=`reader-pages/${id}/${page}.webp`;text.textContent=texts?.[page-1]||L('Text will appear if the text layer is available.','Το κείμενο θα εμφανιστεί εφόσον είναι διαθέσιμο.');for(const b of [$('#reader-prev'),$('#reader-prev-bottom')])b.disabled=page===1;for(const b of [$('#reader-next'),$('#reader-next-bottom')])b.disabled=page===total;report();if(scroll)$('#reader-panel').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
image.addEventListener('load',()=>{if(!seen.includes(page))seen.push(page);try{localStorage.setItem(key,JSON.stringify({page,seen}))}catch{}report()});image.addEventListener('error',()=>{status.textContent=L('Preview unavailable. Download the original PDF instead.','Η προεπισκόπηση δεν είναι διαθέσιμη. Κατέβασε το πρωτότυπο PDF.')});
function loadText(){const doc=id;text.lang=id.slice(-2);fetch(`reader-pages/${id}/text.json`).then(r=>{if(!r.ok)throw Error();return r.json()}).then(t=>{if(doc!==id)return;texts=t;text.textContent=texts[page-1]||''}).catch(()=>{if(doc!==id)return;failed=true;text.textContent=L('Text layer unavailable.','Το κείμενο δεν είναι διαθέσιμο.')});}
loadText();
for(const b of [$('#reader-prev'),$('#reader-prev-bottom')])b.addEventListener('click',()=>show(page-1,b.id.endsWith('bottom')));for(const b of [$('#reader-next'),$('#reader-next-bottom')])b.addEventListener('click',()=>show(page+1,b.id.endsWith('bottom')));input.addEventListener('change',()=>show(input.value));const viewer=$('.reader-canvas');let zoom=1,drag=null;
function setZoom(next,cx,cy){const old=zoom;zoom=Math.max(1,Math.min(3,next));const rect=viewer.getBoundingClientRect(),px=cx??rect.left+rect.width/2,py=cy??rect.top+rect.height/2,ox=viewer.scrollLeft+px-rect.left,oy=viewer.scrollTop+py-rect.top;image.style.width=(zoom*100)+'%';image.style.maxWidth='none';viewer.classList.toggle('is-enlarged',zoom>1);$('#reader-zoom').setAttribute('aria-pressed',String(zoom>1));viewer.scrollLeft=ox*zoom/old-(px-rect.left);viewer.scrollTop=oy*zoom/old-(py-rect.top)}
$('#reader-zoom').addEventListener('click',()=>setZoom(zoom>=3?1:zoom+.25));$('#reader-fit')?.addEventListener('click',()=>setZoom(1));
viewer.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey&&zoom<=1)return;e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.002),e.clientX,e.clientY)},{passive:false});
viewer.addEventListener('pointerdown',e=>{if(zoom<=1||e.pointerType==='touch'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:viewer.scrollLeft,t:viewer.scrollTop};viewer.setPointerCapture(e.pointerId);viewer.classList.add('is-dragging');e.preventDefault()});
viewer.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;viewer.scrollLeft=drag.l+drag.x-e.clientX;viewer.scrollTop=drag.t+drag.y-e.clientY});
const release=()=>{drag=null;viewer.classList.remove('is-dragging')};['pointerup','pointercancel','lostpointercapture'].forEach(ev=>viewer.addEventListener(ev,release));image.draggable=false;
$('#reader-full')?.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(panel.classList.contains('axi-reader-expanded'))panel.classList.remove('axi-reader-expanded');else if(panel.requestFullscreen)await panel.requestFullscreen();else panel.classList.add('axi-reader-expanded')}catch{panel.classList.toggle('axi-reader-expanded')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')panel.classList.remove('axi-reader-expanded')});document.addEventListener('fullscreenchange',()=>$('#reader-full')?.setAttribute('aria-pressed',String(!!document.fullscreenElement)));$('#language')?.addEventListener('click',()=>{
  const desired=id.replace(/-(en|el)$/,'-'+document.documentElement.lang);
  if(desired!==id && Object.hasOwn(index,desired)){
    id=desired;
    total=index[id];
    key='axi-reader:'+id;
    seen=[];
    try {
      const o=JSON.parse(localStorage.getItem(key)||'{}');
      if(Array.isArray(o?.seen))seen=o.seen.filter(n=>Number.isInteger(n)&&n>=1&&n<=total);
    } catch {}
    texts=null;
    failed=false;
    identify();
    input.max=total;
    $('#reader-total').textContent='/ '+total;
    loadText();
  }
  show(page);
  if(failed)text.textContent=L('Text layer unavailable.','Το κείμενο δεν είναι διαθέσιμο.');
});
status.setAttribute('aria-live','polite');
viewer.tabIndex=0;
viewer.addEventListener('keydown',e=>{
  if(zoom!==1||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(e.key==='ArrowRight' || e.key==='ArrowLeft'){
    e.preventDefault();show(page+(e.key==='ArrowRight'?1:-1));
  }
});
show(page);
})();
