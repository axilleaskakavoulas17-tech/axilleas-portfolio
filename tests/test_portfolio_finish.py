"""Run after python3 build_pages.py. Check only the public surface."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlparse
import unittest
import re, json

DIST=Path(__file__).resolve().parents[1]/'dist'

class Links(HTMLParser):
    def __init__(self,path):
        super().__init__()
        self.refs=[]
        self.ids=set()
        self.feed(path.read_text(encoding='utf-8'))
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if 'id' in attrs:self.ids.add(attrs['id'])
        for attr in ('src','href','poster','data-fallback'):
            value=attrs.get(attr)
            if value and not urlparse(value).scheme and not value.startswith('//'):
                self.refs.append(value)

class PortfolioFinish(unittest.TestCase):
    def test_related_and_local_navigation(self):
        pages={p.relative_to(DIST).as_posix():Links(p) for p in [*DIST.glob('*.html'), *DIST.glob('projects/*.html')]
               if p.name!='admin.html' and not p.name.startswith('google')}
        self.assertIn('contact.html',pages)
        for page,doc in pages.items():
            for href in doc.refs:
                url=urlparse(urljoin('/'+page,href))
                path=url.path.lstrip('/') or 'index.html'
                if path+'.html' in pages:path+='.html'
                self.assertTrue((DIST/path).exists(),(page,href))
                if url.fragment and path in pages:
                    self.assertIn(url.fragment,pages[path].ids,(page,href))

    def test_only_reviewed_work(self):
        for page in ('index','explorer','gallery'):
            text=(DIST/(page+'.html')).read_text(encoding='utf-8')
            self.assertIn('katerina-devices-poster.webp',text)
            self.assertIn('projects/pi-server.html',text)
            self.assertIn('projects/maintenance-manager.html',text)
            self.assertNotIn('web-hub.html',text)
        for name in ('maintenance-manager','pi-server'):
            text=(DIST/'projects'/(name+'.html')).read_text(encoding='utf-8')
            self.assertIn('id="walkthrough"',text)
            self.assertIn('pf-next',text)
            self.assertNotIn('Prototype stage.',text)

    def test_collection_schema_and_canonical(self):
        for view in ('gallery','explorer'):
            text=(DIST/(view+'.html')).read_text(encoding='utf-8')
            data=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',text,re.S).group(1))
            self.assertEqual(data['@type'],'CollectionPage')
            self.assertEqual(data['url'],'https://axilleas.pages.dev/'+view)
            self.assertEqual([x['item']['name'] for x in data['mainEntity']['itemListElement']],
                ['Katerina Argyropoulou professional portfolio','Maintenance Manager','Raspberry Pi Server'])
            self.assertNotIn('website tour',data['description'].lower())
        home=(DIST/'index.html').read_text(encoding='utf-8')
        graph=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',home,re.S).group(1))['@graph']
        self.assertEqual(next(x for x in graph if x['@type']=='WebSite')['alternateName'],'AXI Portfolio')

    def test_form_has_explicit_consent_and_no_persistent_draft(self):
        script=(DIST/'assets/portfolio-finish.js').read_text(encoding='utf-8')
        self.assertIn('sessionStorage.setItem',script)
        self.assertNotIn('localStorage.setItem',script)
        self.assertIn('consent.checked=false',script)
        self.assertNotIn('fetch(',script)
        self.assertIn('pf-forget',(DIST/'contact.html').read_text(encoding='utf-8'))

if __name__=='__main__':unittest.main()
