"""Normalize metadata in the Cloudflare build, leaving the repository source intact."""
import re
import base64
import hashlib
from pathlib import Path
from html import escape
from html.parser import HTMLParser

OLD = 'https://axilleaskakavoulas17-tech.github.io/axilleas-portfolio'
ORIGIN = 'https://axilleas.pages.dev'

def normalize(text):
    text = text.replace(OLD + '/', ORIGIN + '/')
    text = re.sub(re.escape(ORIGIN) + r'/(?:index\.html)(?=[#?"\s<]|$)', ORIGIN + '/', text)
    return re.sub(re.escape(ORIGIN) + r'/((?:projects/)?[a-z0-9-]+)\.html(?=[#?"\s<]|$)', lambda m: ORIGIN + '/' + m.group(1), text)


class HeadMetadata(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta = {}
        self.canonical = None
        self.title = ''
        self.in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title':
            self.in_title = True
        if tag == 'meta':
            key = a.get('property') or a.get('name')
            if key:
                self.meta[key.lower()] = a.get('content') or ''
        if tag == 'link' and a.get('rel', '').lower() == 'canonical':
            self.canonical = a.get('href')

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data

def complete_social(head):
    p = HeadMetadata()
    p.feed(head)
    if not p.canonical or not p.canonical.startswith(ORIGIN + '/') or not p.title.strip() or not p.meta.get('description'):
        return head
    if 'noindex' in p.meta.get('robots', '').lower():
        return head
    image = p.meta.get('og:image') or ORIGIN + '/assets/social-card.jpg'
    title = p.meta.get('og:title') or p.title.strip()
    desc = p.meta.get('og:description') or p.meta['description']
    alt = p.meta.get('og:image:alt') or 'AXI — developer and maker portfolio'
    values = {
        'og:title': title, 'og:description': desc, 'og:type': 'website',
        'og:url': p.canonical, 'og:image': image, 'og:image:alt': alt,
        'og:site_name': 'AXI Portfolio',
        'twitter:card': 'summary_large_image', 'twitter:title': title,
        'twitter:description': desc, 'twitter:image': image, 'twitter:image:alt': alt,
    }
    added = ''.join('<meta ' + ('property' if k.startswith('og:') else 'name') +
                    '="' + k + '" content="' + escape(v, quote=True) + '">\n'
                    for k, v in values.items() if k not in p.meta)
    return re.sub(r'</head\s*>', lambda m: added + m.group(0), head, count=1, flags=re.I)

def schema_csp(head):
    # Origin normalization changes the exact serialized JSON-LD. Preserve the
    # script allowlist and add only its final digest, never an unsafe-inline rule.
    schemas=re.findall(r'<script\b[^>]*type="application/ld\+json"[^>]*>(.*?)</script>',head,re.S|re.I)
    if not schemas:return head
    hashes=["'sha256-"+base64.b64encode(hashlib.sha256(body.encode()).digest()).decode('ascii')+"'" for body in schemas]
    return re.sub(r'(script-src[^;]*)(;)',lambda m:m[1]+''.join(' '+x for x in hashes if x not in m[1])+m[2],head,count=1)

def stage_seo(root):
    root = Path(root)
    count = 0
    for p in [*root.glob('*.html'), *root.glob('projects/*.html')]:
        text = p.read_text(encoding='utf-8')
        result = re.sub(r'<head\b[^>]*>[\s\S]*?</head\s*>', lambda m: schema_csp(complete_social(normalize(m.group(0)))), text, count=1, flags=re.I)
        if result != text:
            p.write_text(result, encoding='utf-8')
            count += 1
    for name in ('robots.txt', 'sitemap.xml'):
        p = root / name
        if p.is_file():
            p.write_text(normalize(p.read_text(encoding='utf-8')), encoding='utf-8')
    return count
