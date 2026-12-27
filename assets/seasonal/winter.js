/** Ephemeral decoration in Athens civil time, not a feature flag or stored preference. */
const WINTER_END_MS=Date.parse('2027-01-10T00:00:00+02:00'); // midnight in Europe/Athens
export function winterActive(now = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-GB',{
    timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  const day = values.year+values.month+values.day;
  return day >= '20261227' && now.getTime() < WINTER_END_MS;
}
if(typeof document!=='undefined'){
  const hero=document.querySelector('.hero.axi-home-cinema');
  const avatar=document.querySelector('#axi-avatar');
  const portrait=document.querySelector('.axi-about-intro figure.portrait');
  const portraitPhoto=portrait?.querySelector(':scope > img');
  const portraitTarget=portraitPhoto && /(?:^|\/)portrait\.webp(?:\?.*)?$/.test(portraitPhoto.getAttribute('src')||'') ? portrait : null;
  const target=avatar || portraitTarget;
  if(target){
    let hat,snow,timer;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    function remove(){hat?.remove();snow?.remove();portraitTarget?.classList.remove('axi-winter-portrait');hat=snow=null;}
    function refresh(){
      clearTimeout(timer);
      if(!winterActive()){remove();return;}
      if(!hat){
        hat=document.createElement('span');hat.className='axi-winter-hat';hat.setAttribute('aria-hidden','true');
        for(const [part,file] of [['tail','winter-tail.webp'],['crown','winter-hat.webp']]){
          const image=document.createElement('img');image.className='axi-winter-'+part;image.src='/assets/seasonal/'+file+'?v=3';image.alt='';image.decoding='async';hat.append(image);
        }
        if(target===portraitTarget)target.classList.add('axi-winter-portrait');
        target.append(hat);
      }
      if(reduce.matches || !hero || !avatar){snow?.remove();snow=null;}
      else if(!snow){
        snow=document.createElement('div');snow.className='axi-winter-snow';snow.setAttribute('aria-hidden','true');
        for(let i=0;i<40;i++){
          const flake=document.createElement('i'),duration=12+(i%7)*1.7;
          flake.style.setProperty('--x',((i*37+9)%99)+'%');
          flake.style.setProperty('--size',(2+i%4)+'px');
          flake.style.setProperty('--duration',duration+'s');
          flake.style.setProperty('--delay',(-duration*((i*61+13)%101)/101)+'s');
          flake.style.setProperty('--drift',((i%5)-2)*13+'px');
          snow.append(flake);
        }
        document.body.append(snow);
      }
      timer=setTimeout(refresh,Math.min(15000,Math.max(1,WINTER_END_MS-Date.now())));
    }
    refresh();addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',refresh);reduce.addEventListener?.('change',refresh);
  }
}
