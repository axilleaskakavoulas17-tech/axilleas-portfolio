"""Static deployment audit. Run after building a fresh dist directory."""
from pathlib import Path
from html.parser import HTMLParser
import base64, hashlib, json, re, unittest

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
class Doc(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True); self.links=[];self.cards=[];self.nav=[];self.in_nav=False;self.tags=[];self.feed(source)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);self.tags.append((tag,a))
        if a.get('id')=='navlinks':self.in_nav=True
        if tag=='a':
            self.links.append(a.get('href',''))
            if self.in_nav:self.nav.append(a.get('href',''))
            if 'data-project' in a:self.cards.append(a.get('href',''))
    def handle_endtag(self,tag):
        if tag=='div' and self.in_nav:self.in_nav=False

class Editorial(unittest.TestCase):
    def test_only_approved_project_pages_and_guides_staged(self):
        self.assertEqual({p.stem for p in (DIST/'projects').glob('*.html')},{'maintenance-manager','pi-server'})
        self.assertTrue((ROOT/'projects/nemesis.html').exists()) # archive retained
        for path in (DIST/'guides').glob('*.pdf'):
            self.assertIn(re.sub(r'-(?:el|en)$','',path.stem),{'maintenance-manager','pi-server','cv'})
        for page in [*DIST.glob('*.html'),*DIST.glob('projects/*.html')]:
            if page.name in ('admin.html','card.html','links.html') or page.name.startswith('google'):continue
            doc=Doc(page.read_text())
            for link in doc.links:
                m=re.search(r'(?:^|/)projects/([a-z0-9-]+?)(?:\.html)?$',link)
                if m:self.assertIn(m[1],{'maintenance-manager','pi-server'},(page.name,link))
    def test_public_catalog_and_navigation(self):
        nav=['index.html','websites.html','apps.html','about.html','contact.html']
        for name in ['index','websites','apps','hardware','about','contact','explorer','gallery','downloads','lab']:
            doc=Doc((DIST/(name+'.html')).read_text());self.assertEqual(doc.nav,nav,name)
        self.assertEqual(Doc((DIST/'apps.html').read_text()).cards,['projects/maintenance-manager.html'])
        self.assertEqual(Doc((DIST/'hardware.html').read_text()).cards,['projects/pi-server.html'])
        self.assertEqual(Doc((DIST/'websites.html').read_text()).cards,[])
        websites=(DIST/'websites.html').read_text()
        self.assertEqual(websites.count('class="buildpanel axi-case axi-case-motion"'),1)
        self.assertIn('href="https://katerina-argyropoulou.gr/" target="_blank" rel="noopener noreferrer"',websites)
        self.assertIn('assets/client-proof/katerina-devices-poster.webp',websites)
        self.assertIn('assets/client-proof/katerina-devices-preview.mp4',websites)
        self.assertTrue((DIST/'assets/client-proof/katerina-devices-preview.mp4').is_file())
        self.assertNotIn('Actual homepage screenshot (cropped)',websites)
        self.assertIn('data-axi-preview-toggle',websites)
        self.assertNotIn('data-axi-demo=',(DIST/'websites.html').read_text())
        self.assertNotIn('data-axi-comparison=',(DIST/'websites.html').read_text())
    def test_contact_endpoint_and_inline_hashes_unchanged_in_intent(self):
        old=(ROOT/'contact.html').read_text();new=(DIST/'contact.html').read_text();old_doc=Doc(old);new_doc=Doc(new)
        old_forms=[a for t,a in old_doc.tags if t=='form'];new_forms=[a for t,a in new_doc.tags if t=='form'];self.assertEqual(old_forms,new_forms)
        consent=[a for t,a in new_doc.tags if t=='input' and a.get('name')=='consent'];self.assertEqual(len(consent),1);self.assertIn('required',consent[0])
        for m in re.finditer(r'<script(?:\s[^>]*)?>(.*?)</script>',new,re.S):
            if 'Connecting securely' in m[1]: self.assertIn('sha256-'+base64.b64encode(hashlib.sha256(m[1].encode()).digest()).decode(),new)
        self.assertIn('class="axi-connect-intro"',new)
        self.assertNotIn('axi-hub-card',new)
        self.assertNotIn('AXI Web Hub',new)
        self.assertNotIn('href="web-hub.html"',new)
        self.assertFalse((DIST/'web-hub.html').exists())
        self.assertIn('Formspree',(DIST/'privacy.html').read_text());self.assertNotIn('>Formspree ↗<',new)
    def test_about_timeline_and_contact_order(self):
        about=(DIST/'about.html').read_text()
        self.assertIn('class="axi-timeline-list"',about)
        self.assertEqual(len(re.findall(r'<time datetime="[0-9]{4}">',about)),5)
        self.assertNotIn('id="tech-desk"',about)
        self.assertNotIn('class="ax-jump"',about)
        self.assertIn('href="guides/cv-en.pdf"',about)
        self.assertIn('href="guides/cv-el.pdf"',about)
        contact=(DIST/'contact.html').read_text()
        self.assertLess(contact.index('name="consent"'),contact.index('type="submit"'))
        self.assertLess(contact.index('type="submit"'),contact.index('id="contact-privacy-note"'))
        self.assertIn('aria-describedby="contact-privacy-note"',contact)
    def test_home_and_public_copy_are_clean(self):
        home=(DIST/'index.html').read_text()
        self.assertIn('class="axi-collaboration"',home)
        self.assertIn('href="contact.html?start=web#start-project"',home)
        self.assertNotIn('Discover the work.',home)
        self.assertNotIn('01 / SELECTED WORK',home)
        self.assertNotIn('02 / EXPLORE',home)
        self.assertIn('Learn by building. Build with purpose.',home)
        for page in [*DIST.glob('*.html'),*DIST.glob('projects/*.html')]:
            if page.name=='admin.html':continue
            self.assertNotIn('id="installApp"',page.read_text(),page.name)
            self.assertNotIn('Completed (owner confirmed)',page.read_text(),page.name)
        self.assertIn('serviceWorker.register',(DIST/'assets/v4.js').read_text())
    def test_no_hover_preview_and_avatar_source_retained(self):
        self.assertNotIn('pointerenter',(DIST/'assets/v6-professional.js').read_text());self.assertNotIn('axi-nav-motion-v2',(DIST/'assets/v6-professional.js').read_text())
        self.assertIn('prefers-reduced-motion',(DIST/'assets/axi-editorial.css').read_text())
        self.assertEqual((DIST/'assets/axi-avatar.js').read_bytes(),(ROOT/'assets/axi-avatar.js').read_bytes())
        self.assertIn('class="axi-avatar-texture"',(DIST/'index.html').read_text())

if __name__=='__main__':unittest.main()
