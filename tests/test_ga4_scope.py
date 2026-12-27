import re
import tempfile
import unittest
from pathlib import Path
from tools.ga4_consent import PAGES,ORIGIN,stage_ga4

class GA4Scope(unittest.TestCase):
    def fixture(self,root):
        for route in PAGES:
            p=root/((route or 'index')+'.html')
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_text(f'<html><head><link rel="canonical" href="{ORIGIN}/{route}"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'sha256-keep\'; img-src \'self\'; connect-src \'self\' https://formspree.io; frame-src \'self\'; object-src \'none\'"></head><body></body></html>')
        for name in ('admin','404','reader','links','card','software','google-verification'):
            (root/(name+'.html')).write_text('<html><head><meta name="robots" content="noindex"></head><body></body></html>')
    def test_only_exact_canonical_public_roster_has_local_loader_and_scoped_csp(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);self.fixture(root);self.assertEqual(stage_ga4(root),15)
            for route in PAGES:
                s=(root/((route or 'index')+'.html')).read_text()
                self.assertIn('<script type="module" src="/assets/axi-ga4.js"></script>',s)
                self.assertNotIn('https://www.googletagmanager.com/gtag/js',s)
                self.assertIn("'sha256-keep' https://www.googletagmanager.com",s)
                self.assertIn('connect-src \'self\' https://formspree.io https://*.google-analytics.com',s)
                self.assertNotIn('doubleclick',s)
                self.assertNotIn("'unsafe-eval'",s)
            for name in ('admin','404','reader','links','card','software','google-verification'):
                self.assertNotIn('axi-ga4', (root/(name+'.html')).read_text())
                self.assertNotIn('googletagmanager', (root/(name+'.html')).read_text())
    def test_mismatch_and_noindex_fail_closed(self):
        for variant in ('wrong-canonical','noindex'):
            with tempfile.TemporaryDirectory() as d:
                root=Path(d);self.fixture(root);p=root/'about.html';s=p.read_text()
                p.write_text(s.replace(ORIGIN+'/about',ORIGIN+'/private') if variant=='wrong-canonical' else s.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>'))
                with self.assertRaisesRegex(ValueError,'not a public canonical page'):stage_ga4(root)
