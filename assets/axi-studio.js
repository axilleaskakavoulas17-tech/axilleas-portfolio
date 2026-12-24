/* Enhancements for the public portfolio. Native links, selects and forms stay in charge. */
(() => {
  'use strict';
  const page = document.body.dataset.studioView;
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const main = one('main');
  if (!main || !page) return;

  const label = (en, el) => document.documentElement.lang === 'el' ? el : en;
  const language = fn => { one('#language')?.addEventListener('click', fn); fn(); };
  function element(tag, cls, copy) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (copy) {
      const span = document.createElement('span');
      [span.dataset.en, span.dataset.el] = copy;
      span.textContent = label(...copy);
      node.append(span);
    }
    return node;
  }
  function button(cls, copy, handler) {
    const node = element('button', cls, copy);
    node.type = 'button';
    node.addEventListener('click', handler);
    return node;
  }
  function link(href, copy, cls) {
    const node = element('a', cls, copy);
    node.href = href;
    return node;
  }
  function jumps(parent, items) {
    const nav = element('nav','studio-jumps');
    language(() => nav.setAttribute('aria-label', label('Page shortcuts','Συντομεύσεις σελίδας')));
    for (const [href, en, el] of items) {
      if (href.startsWith('#') && !document.getElementById(href.slice(1))) continue;
      nav.append(link(href,[en,el]));
    }
    if (nav.childElementCount) parent.append(nav);
  }

  // Only indicate a parent section if the site has no more specific active link.
  const head = one('.pagehead', main);
  const related = ['explorer','journal','gallery','downloads','reader','lab'];
  const slug = location.pathname.split('/').pop().replace(/\.html$/, '');
  const parent = related.includes(page) ? 'explore' :
    page === 'project' ? window.AXI_PROJECTS?.find(item=>item.slug === slug)?.category : null;
  if (parent && !one('#navlinks [aria-current]')) {
    for (const anchor of all('#navlinks a[href]')) {
      if (new URL(anchor.href).pathname.replace(/\.html$/, '') === '/'+parent) {
        anchor.setAttribute('aria-current','location');
      }
    }
  }
  const group = {
    software: ['Projects','Έργα'], apps: ['Apps','Εφαρμογές'], websites: ['Websites','Ιστοσελίδες'], hardware: ['Projects','Έργα'], explorer: ['Project index','Κατάλογος έργων'],
    explore: ['Explore','Εξερεύνηση'], about: ['Profile','Προφίλ'], contact: ['Contact','Επικοινωνία'],
    gallery: ['Site tour','Περιήγηση'], journal: ['Tutorials','Μαθήματα'], lab: ['Hardware','Εξοπλισμός'],
    downloads: ['Library','Βιβλιοθήκη'], reader: ['Reader','Ανάγνωση'], privacy: ['Privacy','Απόρρητο'], '404':['404','404']
  };
  if (head && group[page]) {
    const trail = element('div','studio-trail',group[page]);
    const home = link(page === '404' ? '/index.html' : 'index.html',['AXI','AXI']);
    trail.prepend(home);
    one('h1',head)?.before(trail);
  }

  // Catalog and index. Drive the existing filter events so counts and published items agree.
  function catalog() {
    const search = one('#projectSearch, #work-search');
    const select = one('#focusFilter, #work-category');
    const panel = one('.axi-category-bar, .clean-filter');
    const grid = one('.axi-catalog-grid, #work-grid');
    if (!search || !select || !panel || !grid) return;
    const tools = element('div','studio-tools');
    const reset = button('studio-reset',['Clear','Καθαρισμός'],() => {
      search.value = ''; select.value = '';
      select.dispatchEvent(new Event('change'));
      search.focus({preventScroll:true});
    });
    const compact = button('studio-list',['List','Λίστα'],() => {
      const on = grid.classList.toggle('is-list');
      compact.setAttribute('aria-pressed',String(on));
    });
    compact.setAttribute('aria-pressed','false');
    compact.setAttribute('aria-controls', grid.id ||= 'studio-projects');
    tools.append(reset,compact);
    panel.append(tools);
    const shortcuts = element('div','studio-options');
    const options = Array.from(select.options);
    const pills = options.map(option => {
      const pill = button('studio-option', null, () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change'));
      });
      shortcuts.append(pill);
      return pill;
    });
    function sync() {
      reset.disabled = !select.value && !search.value;
      pills.forEach((pill,i) => {
        pill.textContent = i === 0 ? label('All','Όλα') : options[i].textContent;
        pill.setAttribute('aria-pressed',String(options[i].selected));
      });
    }
    panel.after(shortcuts);
    select.addEventListener('change',sync);
    search.addEventListener('input',sync);
    language(sync);
    window.addEventListener('pageshow',() => select.dispatchEvent(new Event('change')));
    panel.classList.add('studio-filters');
  }
  if (['software','hardware','apps','explorer'].includes(page)) catalog();

  if (page === 'project') {
    const hero = one('.detailhero');
    if (hero && !one('.breadcrumbs',hero) && ['software','hardware'].includes(parent)) {
      const trail = element('p','breadcrumbs');
      const title = one('h1',hero)?.textContent.replace(/\.$/,'') || slug;
      const category = parent === 'software' ? 'Apps' : 'Hardware';
      trail.append(link('../index.html',['Home','Αρχική']),' / ',
        link('../'+(parent==='software'?'apps':parent)+'.html',[category,category]),' / ',title);
      hero.firstElementChild?.prepend(trail);
    }
    const sections = all('main .wrap > section.section');
    const items = [];
    for (const [i,section] of sections.entries()) {
      section.id ||= 'studio-section-'+i;
      let title;
      if (section.id === 'details') title = ['Build guide','Οδηγός'];
      else if (section.classList.contains('v6-related')) title = ['Related work','Σχετικά έργα'];
      else if (one('a[href*="contact.html"]',section)) title = ['Feedback','Επικοινωνία'];
      else if (one('.featurelist',section)) title = ['Goals','Στόχοι'];
      else title = ['Architecture','Αρχιτεκτονική'];
      items.push(['#'+section.id,...title]);
    }
    if (hero) {
      const bar = element('div','studio-map');
      bar.append(link('../explorer.html',['All projects','Όλα τα έργα'],'studio-back'));
      jumps(bar,items);
      hero.after(bar);
    }
    const photo = one('.detailart img[data-photo-fallback]');
    if (photo) {
      const note = one('.detailart .ax-image-note');
      const explain = () => {
        if (!note || !photo.classList.contains('ax-photo-unavailable')) return;
        note.replaceChildren(element('span',null,['Project illustration','Εικονογράφηση έργου']));
      };
      photo.addEventListener('load',explain);
      explain();
    }
  }

  if (page === 'about' && head) {
    jumps(head,[['#ax-journey','Timeline','Διαδρομή'],['#ax-skills','Skills','Δεξιότητες'],
      ['#tech-desk','3D desk','3D γραφείο'],['#axi-cv-downloads','CV','Βιογραφικό']]);
  }
  if (page === 'lab' && head) {
    jumps(head,[['about.html#tech-desk','Interactive desk','Διαδραστικό γραφείο'],
      ['hardware.html','Hardware projects','Έργα hardware']]);
  }
  if (page === 'journal' && head) {
    jumps(head,[['#pages','GitHub Pages','GitHub Pages'],['#ollama','Ollama','Ollama'],
      ['#gpio','GPIO','GPIO'],['#server','Local server','Τοπικός server']]);
  }
  if (page === 'gallery' && head) {
    const tour = one('.axi-new-tour'), chapters = one('.axi-tour-chapters')?.closest('section');
    const images = one('.clean-grid');
    if (tour) tour.id = 'recording';
    if (chapters) chapters.id = 'live-pages';
    if (images) images.id = 'visuals';
    jumps(head,[['#recording','Current portfolio','Τρέχον portfolio'],
      ['#live-pages','Current pages','Τρέχουσες σελίδες'],['#visuals','Images','Εικόνες']]);
  }
  if (page === 'privacy' && head) {
    const toc = element('aside','studio-contents');
    const items = all('main .wrap > section.section').map((section,i) => {
      section.id ||= 'privacy-'+(i+1);
      const h = one('h2 [data-en], h2[data-en], h3 [data-en]',section);
      const title = one('h2,h3',section)?.textContent || String(i+1);
      return ['#'+section.id,h?.dataset.en || title,h?.dataset.el || title];
    });
    jumps(toc,items);
    head.after(toc);
  }
  if (page === 'contact') {
    const kind = one('#axi-kind'), purpose = one('#purpose'), intro = one('.axi-connect-intro');
    if (kind && purpose && intro) {
      const choices = element('div','studio-options');
      const options = Array.from(kind.options).filter(option=>option.value);
      function sync() {
        Array.from(choices.children).forEach((el,i) => {
          el.textContent = options[i].textContent;
          el.setAttribute('aria-pressed', String(options[i].selected && purpose.value==='Project inquiry'));
        });
      }
      for (const option of options) {
        choices.append(button('studio-option',null,() => {
          purpose.value = 'Project inquiry';
          purpose.dispatchEvent(new Event('change'));
          kind.value = option.value;
          kind.dispatchEvent(new Event('change'));
        }));
      }
      one('#axi-start-button')?.before(choices);
      purpose.addEventListener('change',sync);
      kind.addEventListener('change',sync);
      one('#axi-start-button')?.addEventListener('click',sync);
      kind.form?.addEventListener('reset',()=>requestAnimationFrame(sync));
      language(sync);
    }
  }
  if (page === 'downloads') {
    const input = one('#downloadSearch'), rows = all('[data-download-row]');
    const count = element('output','studio-count');
    count.setAttribute('for','downloadSearch');
    const reset = button('studio-reset',['Clear search','Καθαρισμός'],() => {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.focus();
    });
    const bar = element('div','studio-guide-search');
    input.before(bar);
    bar.append(input,count,reset);
    const empty = element('p','studio-no-match',['No matching guides. Try another project or technology.',
      'Δεν βρέθηκε οδηγός. Δοκίμασε άλλο έργο ή τεχνολογία.']);
    bar.after(empty);
    function countRows() {
      const n = rows.filter(row => !row.hidden).length;
      count.textContent = n+' / '+rows.length+' '+label('guides','οδηγοί');
      empty.hidden = n>0;
      reset.disabled = !input.value;
    }
    input.addEventListener('input',countRows);
    language(countRows);
    // Reuse the reader's saved page per guide. No additional storage or requests.
    const normal = new Map();
    function savedPages() {
      for (const anchor of all('.download-row a.v6-read')) {
        if (!normal.has(anchor)) normal.set(anchor,Array.from(anchor.childNodes));
        if (anchor.classList.contains('studio-resume')) {
          anchor.classList.remove('studio-resume');
          anchor.replaceChildren(...normal.get(anchor));
          for (const text of all('[data-en][data-el]',anchor)) text.textContent = label(text.dataset.en, text.dataset.el);
        }
        const id = new URL(anchor.href).searchParams.get('guide');
        if (!id) continue;
        try {
          const state = JSON.parse(localStorage.getItem('axi-reader:'+id));
          if (!Number.isInteger(state?.page) || state.page < 2 || !state.seen?.includes(state.page)) continue;
          const locale = id.endsWith('-el') ? 'EL' : 'EN';
          anchor.classList.add('studio-resume');
          anchor.replaceChildren(element('span',null,[
            'Resume '+locale+' · p. '+state.page,'Συνέχεια '+locale+' · σ. '+state.page]));
        } catch { /* The guide links still work without persistent storage. */ }
      }
    }
    savedPages();
    window.addEventListener('pageshow',e => { input.dispatchEvent(new Event('input')); if(e.persisted) savedPages(); });
  }
  if (page === 'reader' && one('#reader-panel:not([hidden])')) {
    document.addEventListener('keydown',e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat ||
          e.target.closest('input, textarea, select, [contenteditable], dialog, .reader-canvas') ||
          one('.navlinks.open, dialog[open], .reader-canvas.is-enlarged')) return;
      const button = e.key==='ArrowRight' ? one('#reader-next') : e.key==='ArrowLeft' ? one('#reader-prev') : null;
      if (button && !button.disabled) { e.preventDefault(); button.click(); }
    });
  }
})();
