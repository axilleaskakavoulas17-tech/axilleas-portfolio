/** Ephemeral decoration in Athens civil time, not a feature flag or stored preference. */
export function winterActive(now = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-GB',{
    timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  const day = values.year+values.month+values.day;
  return day >= '20261227' && day <= '20270106';
}
if(typeof document!=='undefined'){
  const hero=document.querySelector('.hero.axi-home-cinema');
  const avatar=document.querySelector('#axi-avatar');
  if(hero && avatar){
    let hat,snow,timer;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    function remove(){hat?.remove();snow?.remove();hat=snow=null;}
    function refresh(){
      clearTimeout(timer);
      if(!winterActive()){remove();return;}
      if(!hat){
        hat=document.createElement('span');hat.className='axi-winter-hat';hat.setAttribute('aria-hidden','true');
        for(const [part,file] of [['tail','winter-tail.webp'],['crown','winter-hat.webp']]){
          const image=document.createElement('img');image.className='axi-winter-'+part;image.src='/assets/seasonal/'+file+'?v=3';image.alt='';image.decoding='async';hat.append(image);
        }
        avatar.append(hat);
      }
      if(reduce.matches){snow?.remove();snow=null;}
      else if(!snow){
        snow=document.createElement('div');snow.className='axi-winter-snow';snow.setAttribute('aria-hidden','true');
        for(let i=0;i<11;i++){const flake=document.createElement('i');flake.style.setProperty('--x',((i*37+9)%97)+'%');flake.style.setProperty('--size',(2+i%3)+'px');flake.style.setProperty('--duration',(12+i%5*2)+'s');flake.style.setProperty('--delay',(-i*1.7)+'s');snow.append(flake);}
        hero.append(snow);
      }
      timer=setTimeout(refresh,15000);
    }
    refresh();addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',refresh);reduce.addEventListener?.('change',refresh);
  }
}
