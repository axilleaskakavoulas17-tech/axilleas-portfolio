// Both dates are midnight in Europe/Athens (EET). This season never recurs.
const START_MS = Date.parse('2026-12-27T00:00:00+02:00');
const END_MS = Date.parse('2027-01-10T00:00:00+02:00');
export function winterActive(now = new Date()) {
  const ms = now.getTime();
  return ms >= START_MS && ms < END_MS;
}

function mountHat(signal) {
  const avatar = document.querySelector('#axi-avatar');
  const portrait = document.querySelector('.axi-about-intro figure.portrait');
  const photo = portrait?.querySelector(':scope > img');
  const target = avatar || (photo && /(?:^|\/)portrait\.webp(?:\?.*)?$/.test(photo.getAttribute('src') || '') ? portrait : null);
  if (!target) return;
  const hat = document.createElement('span');
  hat.className = 'axi-winter-hat';
  hat.setAttribute('aria-hidden', 'true');
  // Keep the original media and the brim fixed to the head; only the loose fabric moves.
  for (const [part,file] of [['tail','winter-tail.webp'],['crown','winter-hat.webp']]) {
    const image = document.createElement('img');
    image.className = 'axi-winter-' + part;
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    image.width = 1080;
    image.height = 660;
    image.addEventListener('error', () => { hat.hidden = true; }, {once:true,signal});
    image.src = '/assets/seasonal/' + file + '?v=3';
    hat.append(image);
  }
  if (target === portrait) target.classList.add('axi-winter-portrait');
  target.append(hat);
  let observer;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      hat.classList.toggle('axi-rest', !entry.isIntersecting);
    });
    observer.observe(target);
  }
  signal.addEventListener('abort', () => {
    observer?.disconnect();
    hat.remove();
    portrait?.classList.remove('axi-winter-portrait');
  }, {once:true});
}

function mountSnow(signal) {
  const snow = document.createElement('div');
  snow.className = 'axi-winter-snow';
  snow.setAttribute('aria-hidden', 'true');
  const small = matchMedia('(max-width: 700px)');
  function size() {
    const count = small.matches ? 10 : 18;
    while (snow.children.length > count) snow.lastElementChild.remove();
    for (let i = snow.children.length; i < count; i++) {
      const flake = document.createElement('i');
      const duration = 13 + (i % 7) * 1.45;
      flake.style.setProperty('--x', (3 + (i * 37 + 8) % 94) + '%');
      flake.style.setProperty('--size', (7 + i * 5 % 7) + 'px');
      flake.style.setProperty('--duration', duration + 's');
      flake.style.setProperty('--delay', (-duration * ((i * 61 + 13) % 101) / 101) + 's');
      flake.style.setProperty('--drift', ((i % 5) - 2) * 11 + 'px');
      snow.append(flake);
    }
  }
  size();
  document.body.append(snow);
  small.addEventListener('change', size, {signal});
  const pending = new Map();
  const clear = cluster => {
    clearTimeout(pending.get(cluster));
    pending.delete(cluster);
    cluster.remove();
  };
  function burst(event) {
    if (!event.isTrusted || event.button !== 0 || event.detail < 1 ||
        event.pointerType !== 'mouse' || event.target.closest?.('dialog,form,input,textarea,select,.axi-ga-consent') ||
        document.hidden || !winterActive()) return;
    if (pending.size >= 3) clear(pending.keys().next().value);
    const cluster = document.createElement('span');
    cluster.className = 'axi-winter-puff';
    cluster.setAttribute('aria-hidden', 'true');
    cluster.style.left = event.clientX + 'px';
    cluster.style.top = event.clientY + 'px';
    for (const [x,y] of [[-25,5],[-19,-19],[-6,-31],[11,-24],[26,-4],[9,15]]) {
      const flake = document.createElement('i');
      flake.style.setProperty('--dx', x + 'px');
      flake.style.setProperty('--dy', y + 'px');
      cluster.append(flake);
    }
    document.body.append(cluster);
    pending.set(cluster, setTimeout(() => clear(cluster), 680));
  }
  document.addEventListener('click', burst, {capture:true, passive:true, signal});
  signal.addEventListener('abort', () => {
    pending.forEach((timer,cluster) => clear(cluster));
    snow.remove();
  }, {once:true});
}

function winter() {
  if (window.self !== window.top || !winterActive()) return;
  const life = new AbortController();
  const {signal} = life;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let motion, timer;
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    if (now < START_MS || now >= END_MS) {
      life.abort();
      motion?.abort();
      root.classList.remove('axi-winter-asleep');
      return;
    }
    timer = setTimeout(refresh, END_MS - now);
    root.classList.toggle('axi-winter-asleep', document.hidden);
    if (document.hidden || reduce.matches) {
      motion?.abort();
      motion = null;
    } else if (!motion) {
      motion = new AbortController();
      mountSnow(motion.signal);
    }
  }
  mountHat(signal);
  mountSnowEdge(signal);
  document.addEventListener('visibilitychange', refresh, {signal});
  window.addEventListener('pageshow', refresh, {signal});
  reduce.addEventListener('change', refresh, {signal});
  refresh();
}
if (typeof document !== 'undefined') winter();

function mountSnowEdge(signal) {
  const footer = document.querySelector('footer.footer');
  if (!footer || footer.querySelector('.axi-bank') || signal.aborted) return;
  const bank = document.createElement('div');
  const sill = document.createElement('div');
  bank.className = 'axi-bank';
  sill.className = 'axi-sill';
  bank.setAttribute('aria-hidden', 'true');
  sill.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 10; i++) bank.append(document.createElement('i'));
  footer.classList.add('axi-snow-base');
  footer.append(bank);
  document.body.append(sill);
  // Hide the small corner deposits once the actual footer reaches the viewport.
  let observer;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => { sill.hidden = entry.isIntersecting; });
    observer.observe(footer);
  }
  signal.addEventListener('abort', () => {
    observer?.disconnect();
    footer.classList.remove('axi-snow-base');
    bank.remove();
    sill.remove();
  }, {once:true});
}
