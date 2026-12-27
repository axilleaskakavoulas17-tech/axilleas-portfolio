"""Stage the public design after editable text and layout markers are assigned."""
from html import escape
from pathlib import Path
import re
from .studio_art import PROJECTS, cover

# Each drawing is made of rounded paths in a shared 96-unit coordinate system.
ICONS = {
    'software': 'M14 19h68v58H14zM14 32h68M23 25h1m6 0h1m6 0h1M35 44l-11 10 11 10m26-20 11 10-11 10M52 40l-8 28',
    'hardware': 'M22 22h52v52H22zM34 34h28v28H34zM32 11v11m16-11v11m16-11v11M32 74v11m16-11v11m16-11v11M11 32h11m-11 16h11m-11 16h11M74 32h11m-11 16h11m-11 16h11M41 41h3',
    'explorer': 'M48 9 83 29v39L48 88 13 68V29zM14 29l34 19 34-19M48 48v39M30 19l35 19v20l-17 10-17-10V38l34-19',
    'about': 'M48 12l34 36-34 36L14 48zM25 61l23-43 23 43M31 49h34M48 61v5',
    'explore': 'M48 11a37 37 0 1 0 .1 0M48 11v9m0 56v9M11 48h9m56 0h9M68 28 54 54 28 68l14-26zM42 42l12 12',
    'lab': 'M34 13h28M40 14v27L17 76q-4 7 5 7h52q9 0 5-7L56 41V14M29 58h38M40 69h1m11 5h1M44 25h6m-6 7h6',
    'downloads': 'M48 10v48M30 41l18 18 18-18M15 48v29h66V48M27 68h5m5 0h5',
    'journal': 'M25 17h57v62H25zM14 17h11v62H14zM44 34l21 14-21 14zM9 29h10M9 48h10M9 67h10',
    'gallery': 'M11 24h74v54H11zM22 15h52M11 65l21-20 18 18 12-10 23 22M62 35a6 6 0 1 0 .1 0',
    'contact': 'M10 24h76v50H10zM11 25l37 28 37-28M11 73l25-26m49 26L60 47',
    'privacy': 'M48 10l31 12v23q0 26-31 42Q17 71 17 45V22zM33 46l10 10 20-21',
    'reader': 'M48 28Q33 15 10 20v53q23-5 38 8 15-13 38-8V20q-23-5-38 8v53M21 34l15 3m-15 9 15 3m24-12 15-3m-15 15 15-3',
    '404': 'M12 12l18 18m-10 9 19-19 8 8-19 19zM83 83 65 65M76 56 56 76l-8-8 20-20zM54 54l-9-9m16 2-9-9M22 63l-8 4m15 4-4 9m45-57 8-5m-15-2 2-7'
}

ICONS.update({'websites': ICONS['software'], 'apps': ICONS['explorer']})

def bilingual(en,el):
    return f'<span data-en="{escape(en)}" data-el="{escape(el)}">{escape(en)}</span>'

def drawing(name):
    return f'''<svg class="studio-mark" aria-hidden="true" focusable="false" viewBox="0 0 300 210"
      fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <g opacity=".25"><circle cx="150" cy="105" r="95" stroke-dasharray="1 9" stroke-width="3"/>
      <circle cx="150" cy="105" r="79"/><path d="M8 105h42m200 0h42M28 99v12m244-12v12"/></g>
      <g class="studio-dial"><path d="M71 52a95 95 0 0 1 55-39m100 149a95 95 0 0 1-41 31" stroke-width="2"/>
      <circle cx="71" cy="52" r="3" fill="currentColor"/><circle cx="226" cy="162" r="3" fill="currentColor"/></g>
      <g transform="translate(92.4 47.4) scale(1.2)"><path class="studio-stroke" pathLength="1" stroke-width="2.35" d="{ICONS[name]}"/></g>
    </svg>'''

def cover_tag(match):
    original=match.group()
    image=re.search(r'data-photo-fallback="(?:\.\./)?assets/v6-([a-z0-9-]+)\.svg"', original)
    if not image or image[1] not in PROJECTS or 'src="https://' not in original:
        return original
    slug=image[1]
    result=re.sub(r'\s(?:src|data-photo-fallback|alt)="[^"]*"', '', original)
    # The adjacent title gives each decorative diagram its accessible name.
    return result.replace('<img ', f'<img src="/assets/studio/{slug}.svg" alt="" data-studio-cover="{slug}" ',1)

def cards(source):
    source = re.sub(r'<img\b[^>]*>', cover_tag, source)
    # A drawing must never inherit the old photograph's attribution.
    return re.sub(r'(<img [^>]*data-studio-cover="[^"]+"[^>]*>)'
                  r'<span class="ax-image-note"><span [^>]+>[^<]*</span></span>', r'\1', source)

def project_hero(match):
    original = match[0]
    fallback = re.search(r'data-photo-fallback="\.\./assets/v6-([a-z0-9-]+)\.svg"', original)
    if not fallback or 'src="https://upload.wikimedia.org/' not in original:
        return original
    slug = fallback[1]
    if slug == 'portfolio':
        path = '/assets/site-tour-poster.webp'
        caption = bilingual('Earlier AXI walkthrough', 'Παλαιότερη περιήγηση στο AXI')
    elif slug in PROJECTS:
        path = f'/assets/studio/{slug}.svg'
        if slug in HARDWARE:
            # Keep relevant equipment photos and show the drawing if a photo fails.
            return original.replace(f'../assets/v6-{slug}.svg', path)
        caption = bilingual('Project illustration', 'Εικονογράφηση έργου')
    else:
        return original
    return (f'<div class="detailart"><img src="{path}" alt="" class="ax-photo" '
            f'width="600" height="340" decoding="async">'
            f'<span class="ax-image-note">{caption}</span></div>')

HARDWARE = {'raspberry-pi', 'pi-server', 'pantry-wand', 'sensor-lab', 'home-dashboard',
            'pi-network-monitor', 'pi-camera-lab', 'esp32-desk-display'}

def transform(source,view):
    if 'data-studio-view=' in source:
        raise ValueError('Duplicate public design pass')
    editorial=re.search(r'<link rel="stylesheet" href="(?:\.\./)?assets/axi-editorial\.css">',source)
    if editorial:source=source.replace(editorial[0],'',1)
    source=source.replace('</head>', '<link rel="stylesheet" href="/assets/axi-studio.css">'+(editorial[0] if editorial else '')+'</head>',1)
    source=source.replace('</body>', '<script defer src="/assets/axi-studio.js"></script></body>',1)
    source=source.replace('<body ',f'<body data-studio-view="{view}" ',1)
    # The existing service worker uses cache-first for the motion14 URL.
    source=source.replace('assets/v6-professional.js?v=motion14"', 'assets/v6-professional.js?v=studio1"')
    if view=='404':
        # Cloudflare can return this HTML from an arbitrarily deep missing route.
        source=re.sub(r'((?:src|href)=")(?=assets/|[a-z0-9-]+\.(?:html|webmanifest|txt))',r'\1/',source)
        source=source.replace('data-base=""','data-base="/"')
    if view in ICONS:
        source=re.sub(r'<section class="pagehead[^"]*">',lambda m:m[0]+drawing(view),source,count=1)
    if view in ('software','hardware','apps'):
        bar='<div class="axi-category-bar">'
        search=('<label class="studio-query">'+bilingual('Search projects','Αναζήτηση έργων')+
                '<input type="search" id="projectSearch" autocomplete="off" placeholder="'+
                ('PDF, Excel' if view in ('software','apps') else 'Raspberry Pi')+'"></label>')
        source=source.replace(bar,bar+search,1)
        # Keep the original hashed field identifiers for any owner-published overrides.
        old = 'Software projects' if view == 'software' else 'Hardware projects'
        new = 'Έργα λογισμικού' if view == 'software' else 'Έργα hardware'
        source=source.replace(f'data-el="{old}"', f'data-el="{new}"', 1)
        for option,translation in [('Sensors','Αισθητήρες'),('Network','Δίκτυα'),
                                   ('Camera','Κάμερα'),('Displays','Οθόνες')]:
            source=source.replace(f'<option value="{option}">',
                                  f'<option value="{option}" data-en="{option}" data-el="{translation}">')
    if view=='about':
        source=re.sub(r'<p class="smallprint"><span lang="el">[^<]+</span> · <span lang="en">[^<]+</span></p>','',source,count=1)
    if view=='explore':
        for name in ('lab','downloads','explorer','journal','gallery'):
            # Preserve the hub link and its CMS labels and replace only its stock image.
            source=re.sub(r'(<a class="buildpanel hubcard" href="'+name+r'\.html">.*?)<div class="ax-hub-image">.*?</div>',
                          lambda m:m[1]+'<div class="hub-symbol">'+drawing(name)+'</div>',source,count=1,flags=re.S)
    if view in ('index','software','hardware','explorer','downloads','lab'):
        source=cards(source)
    if view=='explorer':
        source=source.replace('<option value="">All / Όλα</option>',
                              '<option value="" data-en="All categories" data-el="Όλες οι κατηγορίες">All categories</option>')
        source=re.sub(r'<small><span[^>]*data-en="Reference photo"[^>]*>[^<]*</span></small>', '', source)
    if view=='project':
        first,sep,last=source.partition('<section class="section v6-related">')
        first=re.sub(r'<div class="detailart">.*?</div>',project_hero,first,count=1,flags=re.S)
        if 'src="/assets/site-tour-poster.webp"' in first:
            tour = bilingual('Watch the recorded tour', 'Δες την περιήγηση σε βίντεο')
            first=re.sub(r'<figure class="evidence"><img alt="Current AXI portfolio screenshot".*?</figure>',
                         f'<a class="btn secondary" href="../gallery.html#recording">{tour} ↗</a>',
                         first,count=1,flags=re.S)
        source=first+sep+cards(last)
    return source

def stage_studio(root):
    root=Path(root)
    images=root/'assets'/'studio'
    images.mkdir(exist_ok=True)
    for slug in PROJECTS:
        if not (root/'projects'/(slug+'.html')).is_file():continue
        (images/(slug+'.svg')).write_text(cover(slug),encoding='utf-8')
    pages=[(root/(name+'.html'),name) for name in (*ICONS,'index')]
    pages.extend((p,'project') for p in (root/'projects').glob('*.html'))
    count=0
    for page,view in pages:
        if not page.is_file():
            continue
        source=page.read_text(encoding='utf-8')
        page.write_text(transform(source,view),encoding='utf-8')
        count+=1
    return count
