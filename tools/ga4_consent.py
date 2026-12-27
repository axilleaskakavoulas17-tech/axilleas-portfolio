"""Add optional analytics only to reviewed, canonical, indexable static pages."""
from pathlib import Path
import re
ORIGIN='https://axilleas.pages.dev'
PAGES=('', 'about','apps','contact','downloads','explore','explorer','gallery','hardware','journal','lab','privacy','websites','projects/maintenance-manager','projects/pi-server')
CSP={
    'script-src':('https://www.googletagmanager.com',),
    'connect-src':('https://*.google-analytics.com','https://*.analytics.google.com','https://www.googletagmanager.com'),
    'img-src':('https://*.google-analytics.com','https://www.googletagmanager.com'),
}
def stage_ga4(root):
    root=Path(root)
    for route in PAGES:
        file=root/((route or 'index')+'.html')
        source=file.read_text(encoding='utf-8')
        head=source.split('</head>',1)[0]
        canon=re.search(r'<link\b(?=[^>]*\brel="canonical")(?=[^>]*\bhref="([^"]+)")[^>]*>',head)
        if not canon or canon[1]!=ORIGIN+'/'+route or re.search(r'<meta\b(?=[^>]*name="(?:robots|googlebot)")(?=[^>]*content="[^"]*noindex)[^>]*>',head,re.I):
            raise ValueError('Analytics scope is not a public canonical page: '+route)
        def update(m):
            csp=m[1]
            for directive,domains in CSP.items():
                pattern=r'(?<![\w-])'+directive+r'([^;]*)(;|$)'
                csp,n=re.subn(pattern,lambda x:directive+x[1]+' '+ ' '.join(domains)+x[2],csp,count=1)
                if n!=1:raise ValueError('Missing CSP directive: '+directive)
            return m[0].replace(m[1],csp,1)
        source,n=re.subn(r'<meta\b(?=[^>]*http-equiv="Content-Security-Policy")[^>]*\bcontent="([^"]+)"[^>]*>',update,source,count=1,flags=re.I)
        if n!=1:raise ValueError('Missing page CSP: '+route)
        source=source.replace('</head>','<link rel="stylesheet" href="/assets/axi-ga4.css"><script type="module" src="/assets/axi-ga4.js"></script></head>',1)
        file.write_text(source,encoding='utf-8')
    return len(PAGES)
